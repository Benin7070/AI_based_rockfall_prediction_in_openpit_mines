import React, { useEffect, useRef } from 'react';
import { RockfallPrediction } from '../../shared/types';
import { usePredictionsStore } from '../stores/usePredictionsStore';
import { useZonesStore } from '../stores/useZonesStore';
import { useSensorDeploymentsStore } from '../stores/useSensorDeploymentsStore';
import { useSensorDataStore } from '../stores/useSensorDataStore';

interface RiskPredictionProps {
  zoneId: string;
}

const RiskPrediction: React.FC<RiskPredictionProps> = ({ zoneId }) => {
  const getLatestPredictionForZone = usePredictionsStore(
    (state) => state.getLatestPredictionForZone
  );
  const getPredictionsByZone = usePredictionsStore(
    (state) => state.getPredictionsByZone
  );
  const zones = useZonesStore((state) => state.zones);

  const latestPrediction = getLatestPredictionForZone(zoneId);
  const historicalPredictions = getPredictionsByZone(zoneId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10); // Show last 10 predictions

  const zone = zones.find((z) => z.id === zoneId);

  // Live-data fallback wiring
  const { getDeploymentsByZone } = useSensorDeploymentsStore();
  const deployments = getDeploymentsByZone(zoneId);
  const environmentalDeployment = deployments.find((d) => d.moduleType === 'environmental');
  const radarDeployment = deployments.find((d) => d.moduleType === 'radar');
  const environmentalModuleId = environmentalDeployment?.id;
  const radarModuleId = radarDeployment?.id;

  const environmentalHistory = useSensorDataStore((s) =>
    environmentalModuleId ? s.historicalEnvironmental.get(environmentalModuleId) || [] : []
  );
  const radarHistory = useSensorDataStore((s) =>
    radarModuleId ? s.historicalRadar.get(radarModuleId) || [] : []
  );

  const addPrediction = usePredictionsStore((s) => s.addPrediction);
  const attemptedRef = useRef(false);

  const generateApproxFromLive = () => {
    try {
      const now = new Date();

      // Helpers
      const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
      const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
      const median = (arr: number[]) => {
        if (!arr.length) return 0;
        const s = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(s.length / 2);
        return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
      };

      // Environmental-based signals
      const envLast = environmentalHistory[environmentalHistory.length - 1];
      const soilRaw = envLast?.environmental?.soil_moisture ?? 0;
      const moistureNorm = clamp(Number(soilRaw) / 4095);
      const ax = envLast?.motion?.accelerometer?.[0] ?? 0;
      const ay = envLast?.motion?.accelerometer?.[1] ?? 0;
      const az = envLast?.motion?.accelerometer?.[2] ?? 0;
      const accelMag = Math.sqrt(ax * ax + ay * ay + az * az);
      const vibrationNorm = clamp(accelMag / 5); // heuristic scaling

      // Radar-based signals
      const rh = radarHistory.slice(-10);
      const lastRadar = rh[rh.length - 1];
      const lastAvg = lastRadar?.radar?.distances?.length
        ? avg(lastRadar.radar.distances.map((d) => d.distance))
        : 0;
      const priorAvgs = rh.slice(0, -1)
        .filter((r) => r?.radar?.distances?.length)
        .map((r) => avg(r.radar.distances.map((d) => d.distance)));
      const baseAvg = median(priorAvgs);
      const deformationNorm = clamp(Math.abs(lastAvg - baseAvg) / 50); // 50cm scale window
      const weatherNorm = clamp((lastRadar?.rain?.wetness_percent ?? 0) / 100);

      // Weighted risk score then squashed
      const scoreRaw = 0.35 * deformationNorm + 0.3 * vibrationNorm + 0.2 * moistureNorm + 0.15 * weatherNorm;
      const score = 1 / (1 + Math.exp(-6 * (scoreRaw - 0.5))); // push extremes

      const toLevel = (s: number) => (s > 0.75 ? 'high' : s > 0.5 ? 'medium' : s > 0.25 ? 'low' : 'safe') as RockfallPrediction['riskLevel'];
      const riskLevel = toLevel(score);

      // Horizon based on risk (demo-friendly, longer horizons)
      const hoursAhead = riskLevel === 'high' ? 24 : riskLevel === 'medium' ? 24 * 5 : riskLevel === 'low' ? 24 * 10 : 24 * 21;
      const predictedDate = new Date(now.getTime() + hoursAhead * 3600 * 1000);
      const ciSpan = Math.round(hoursAhead * 0.25);
      const lower = new Date(predictedDate.getTime() - ciSpan * 3600 * 1000);
      const upper = new Date(predictedDate.getTime() + ciSpan * 3600 * 1000);

      const confidence = clamp(0.55 + 0.35 * score, 0.55, 0.9);

      const actions: string[] = [];
      if (riskLevel === 'high') {
        actions.push('Evacuate personnel within 100m of the zone');
        actions.push('Suspend operations and isolate nearby equipment');
        actions.push('Deploy emergency response team');
      } else if (riskLevel === 'medium') {
        actions.push('Increase monitoring frequency to every 5 minutes');
        actions.push('Restrict heavy machinery operations');
      } else if (riskLevel === 'low') {
        actions.push('Schedule engineering inspection within 24 hours');
      } else {
        actions.push('Continue routine monitoring and maintain drainage');
      }

      const prediction: RockfallPrediction = {
        id: `live-${zoneId}-${now.getTime()}`,
        zoneId,
        predictedDate,
        confidenceInterval: { lower, upper },
        riskLevel: riskLevel as any,
        confidence,
        contributingFactors: {
          deformation: Math.round(deformationNorm * 100),
          vibration: Math.round(vibrationNorm * 100),
          moisture: Math.round(moistureNorm * 100),
          weather: Math.round(weatherNorm * 100),
        },
        recommendedActions: actions,
        createdAt: now,
        modelVersion: 'live-fallback-0.1',
      };

      addPrediction(prediction);
    } catch (e) {
      // Silent fail keeps page usable
      console.error('Live fallback prediction failed:', e);
    }
  };

  // Auto-attempt once if no predictions and some data exists
  useEffect(() => {
    if (latestPrediction || attemptedRef.current) return;
    const hasData = (environmentalHistory && environmentalHistory.length > 0) || (radarHistory && radarHistory.length > 0);
    if (hasData) {
      attemptedRef.current = true;
      generateApproxFromLive();
    }
  }, [latestPrediction, environmentalHistory?.length, radarHistory?.length]);

  if (!latestPrediction) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-bold mb-4">Risk Prediction</h2>
        <div className="text-center py-8 text-gray-500 space-y-4">
          <div>
            <p>No predictions available for this zone.</p>
            <p className="text-sm mt-2">You can estimate an approximate date using current live sensor data for demo purposes.</p>
          </div>
          <button
            onClick={generateApproxFromLive}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
          >
            Estimate from Live Data
          </button>
          <div className="text-xs text-gray-400">
            Uses latest environmental and radar signals to compute an approximate timeline and confidence.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6 space-y-6">
      {/* Header */}
      <div className="border-b pb-4">
        <h2 className="text-xl font-bold">Risk Prediction</h2>
        {zone && <p className="text-sm text-gray-600 mt-1">Zone: {zone.name}</p>}
      </div>

      {/* Current Prediction */}
      <CurrentPrediction prediction={latestPrediction} />

      {/* Contributing Factors */}
      <ContributingFactors factors={latestPrediction.contributingFactors} />

      {/* Recommended Actions */}
      <RecommendedActions
        actions={latestPrediction.recommendedActions}
        riskLevel={latestPrediction.riskLevel}
      />

      {/* Historical Predictions Timeline */}
      {historicalPredictions.length > 1 && (
        <HistoricalTimeline predictions={historicalPredictions} />
      )}
    </div>
  );
};

// Current Prediction Display Component
const CurrentPrediction: React.FC<{ prediction: RockfallPrediction }> = ({
  prediction,
}) => {
  const getRiskLevelColor = (level: string) => {
    switch (level) {
      case 'very-high':
        return 'bg-red-100 text-red-800 border-red-300';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      default:
        return 'bg-green-100 text-green-800 border-green-300';
    }
  };

  const getRiskLevelLabel = (level: string) => {
    switch (level) {
      case 'very-high':
        return 'Very High';
      case 'high':
        return 'High';
      case 'medium':
        return 'Medium';
      case 'low':
        return 'Low';
      default:
        return 'Safe';
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const confidencePercent = Math.round(prediction.confidence * 100);

  return (
    <div className="space-y-4">
      {/* Risk Level Badge */}
      <div className="flex items-center justify-between">
        <span
          className={`px-4 py-2 rounded-lg font-semibold text-lg border-2 ${getRiskLevelColor(
            prediction.riskLevel
          )}`}
        >
          {getRiskLevelLabel(prediction.riskLevel)} Risk
        </span>
        <div className="text-right">
          <p className="text-sm text-gray-600">Confidence</p>
          <p className="text-2xl font-bold text-gray-800">{confidencePercent}%</p>
        </div>
      </div>

      {/* Predicted Date and Time */}
      <div className="bg-gray-50 rounded-lg p-4">
        <p className="text-sm text-gray-600 mb-2">Predicted Rockfall Event</p>
        <p className="text-2xl font-bold text-gray-900">
          {formatDate(prediction.predictedDate)}
        </p>

        {/* Confidence Interval Visualization */}
        <div className="mt-4">
          <p className="text-xs text-gray-600 mb-2">Confidence Interval</p>
          <div className="relative h-8 bg-gray-200 rounded-lg overflow-hidden">
            {/* Visual representation of confidence interval */}
            <div className="absolute inset-y-0 left-0 right-0 flex items-center px-2">
              <div className="w-full relative">
                {/* Lower bound marker */}
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500" />
                {/* Upper bound marker */}
                <div className="absolute right-0 top-0 bottom-0 w-1 bg-blue-500" />
                {/* Center line */}
                <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-blue-700 transform -translate-x-1/2" />
                {/* Confidence range */}
                <div className="absolute inset-0 bg-blue-300 opacity-50" />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>{formatDate(prediction.confidenceInterval.lower)}</span>
            <span>{formatDate(prediction.confidenceInterval.upper)}</span>
          </div>
        </div>
      </div>

      {/* Model Info */}
      <div className="text-xs text-gray-500">
        <p>Model Version: {prediction.modelVersion}</p>
        <p>Generated: {formatDate(prediction.createdAt)}</p>
      </div>
    </div>
  );
};

// Contributing Factors Component
const ContributingFactors: React.FC<{
  factors: RockfallPrediction['contributingFactors'];
}> = ({ factors }) => {
  const factorData = [
    { name: 'Deformation', value: factors.deformation, color: 'bg-red-500' },
    { name: 'Vibration', value: factors.vibration, color: 'bg-orange-500' },
    { name: 'Moisture', value: factors.moisture, color: 'bg-blue-500' },
    { name: 'Weather', value: factors.weather, color: 'bg-purple-500' },
  ];

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-gray-800">Contributing Factors</h3>
      <div className="space-y-2">
        {factorData.map((factor) => (
          <div key={factor.name}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-700">{factor.name}</span>
              <span className="font-semibold text-gray-900">
                {Math.round(factor.value)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full ${factor.color} transition-all duration-500`}
                style={{ width: `${factor.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Recommended Actions Component
const RecommendedActions: React.FC<{
  actions: string[];
  riskLevel: string;
}> = ({ actions, riskLevel }) => {
  const getActionIcon = (riskLevel: string) => {
    if (riskLevel === 'very-high' || riskLevel === 'high') {
      return '⚠️';
    } else if (riskLevel === 'medium') {
      return '⚡';
    }
    return 'ℹ️';
  };

  const getActionStyle = (riskLevel: string) => {
    if (riskLevel === 'very-high') {
      return 'bg-red-50 border-red-200';
    } else if (riskLevel === 'high') {
      return 'bg-orange-50 border-orange-200';
    } else if (riskLevel === 'medium') {
      return 'bg-yellow-50 border-yellow-200';
    }
    return 'bg-blue-50 border-blue-200';
  };

  if (actions.length === 0) {
    return null;
  }

  return (
    <div className={`rounded-lg border-2 p-4 ${getActionStyle(riskLevel)}`}>
      <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
        <span>{getActionIcon(riskLevel)}</span>
        Recommended Actions
      </h3>
      <ul className="space-y-2">
        {actions.map((action, index) => (
          <li key={index} className="flex items-start gap-2 text-sm text-gray-700">
            <span className="text-gray-500 mt-0.5">•</span>
            <span>{action}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// Historical Timeline Component
const HistoricalTimeline: React.FC<{ predictions: RockfallPrediction[] }> = ({
  predictions,
}) => {
  const getRiskColor = (level: string) => {
    switch (level) {
      case 'very-high':
        return 'bg-red-500';
      case 'high':
        return 'bg-orange-500';
      case 'medium':
        return 'bg-yellow-500';
      case 'low':
        return 'bg-blue-500';
      default:
        return 'bg-green-500';
    }
  };

  const formatShortDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-gray-800">Historical Predictions</h3>
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-300" />

        {/* Timeline items */}
        <div className="space-y-4">
          {predictions.map((prediction) => (
            <div key={prediction.id} className="relative pl-10">
              {/* Timeline dot */}
              <div
                className={`absolute left-2.5 top-1.5 w-3 h-3 rounded-full ${getRiskColor(
                  prediction.riskLevel
                )} ring-4 ring-white`}
              />

              {/* Content */}
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between items-start mb-1">
                  <span className="font-semibold text-gray-800">
                    {formatShortDate(prediction.predictedDate)}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      prediction.riskLevel === 'very-high'
                        ? 'bg-red-100 text-red-800'
                        : prediction.riskLevel === 'high'
                        ? 'bg-orange-100 text-orange-800'
                        : prediction.riskLevel === 'medium'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {prediction.riskLevel}
                  </span>
                </div>
                <p className="text-xs text-gray-600">
                  Confidence: {Math.round(prediction.confidence * 100)}%
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Created: {formatShortDate(prediction.createdAt)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default RiskPrediction;
