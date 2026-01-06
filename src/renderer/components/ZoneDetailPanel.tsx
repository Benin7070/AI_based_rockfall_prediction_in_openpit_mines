import React from 'react';
import { FoSResult } from '../../shared/types';

interface ZoneDetailPanelProps {
  fosResult: FoSResult | null;
  onClose?: () => void;
}

// FoS-based risk level color mapping
const FOS_RISK_COLORS: Record<string, string> = {
  critical: '#1a1a1a',
  high: '#ef4444',
  medium: '#f97316',
  low: '#eab308',
  safe: '#10b981',
};

const FOS_RISK_LABELS: Record<string, string> = {
  critical: 'Critical',
  high: 'High Risk',
  medium: 'Medium Risk',
  low: 'Low Risk',
  safe: 'Safe',
};

/**
 * ZoneDetailPanel Component
 * 
 * Displays detailed information about a selected zone:
 * - Factor of Safety value
 * - Risk level classification
 * - Topological features
 * - Confidence score
 * - Model information
 */
export const ZoneDetailPanel: React.FC<ZoneDetailPanelProps> = ({
  fosResult,
  onClose,
}) => {
  if (!fosResult) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6 text-center text-gray-500">
        <p className="text-lg">No zone selected</p>
        <p className="text-sm mt-2">Click on a zone to view details</p>
      </div>
    );
  }

  const color = FOS_RISK_COLORS[fosResult.riskLevel] || '#9ca3af';
  const label = FOS_RISK_LABELS[fosResult.riskLevel] || 'Unknown';
  const fosValue: number | undefined = (fosResult as any).factorOfSafety ?? (fosResult as any).fosValue;
  const features: any = (fosResult as any).features ?? (fosResult as any).topologicalFeatures ?? {};
  const confidence: number = typeof (fosResult as any).confidence === 'number' ? (fosResult as any).confidence : 0.7;

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-white">Zone {fosResult.zoneId}</h2>
          <p className="text-blue-100 text-sm mt-1">Detailed Analysis</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-white hover:text-blue-100 text-2xl leading-none"
          >
            ×
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-6 space-y-6">
        {/* Factor of Safety */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
            Factor of Safety
          </h3>
          
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div>
              <p className="text-sm text-gray-600 mb-1">FoS Value</p>
              <p className="text-4xl font-bold text-gray-900">
                {typeof fosValue === 'number' ? fosValue.toFixed(2) : 'N/A'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600 mb-2">Risk Level</p>
              <span
                className="inline-block px-4 py-2 rounded-lg text-white font-semibold text-sm"
                style={{ backgroundColor: color }}
              >
                {label}
              </span>
            </div>
          </div>

          {/* FoS Interpretation */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
            <p className="font-semibold text-blue-900 mb-1">Interpretation:</p>
            <p className="text-blue-800">
              {typeof fosValue === 'number' ? (
                <>
                  {fosValue < 1.0 && 'Critical instability. Immediate action required. Slope failure is imminent.'}
                  {fosValue >= 1.0 && fosValue < 1.5 && 'High risk of failure. Close monitoring and mitigation measures recommended.'}
                  {fosValue >= 1.5 && fosValue < 2.0 && 'Moderate stability. Regular monitoring advised.'}
                  {fosValue >= 2.0 && fosValue < 2.5 && 'Good stability. Standard monitoring protocols apply.'}
                  {fosValue >= 2.5 && 'Excellent stability. Low risk of failure.'}
                </>
              ) : 'FoS not available.'}
            </p>
          </div>
        </div>

        {/* Confidence Score */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold text-gray-700">Model Confidence</h3>
            <span className="text-sm font-bold text-gray-900">
              {(confidence * 100).toFixed(0)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${
                confidence >= 0.8 ? 'bg-green-500' :
                confidence >= 0.6 ? 'bg-yellow-500' :
                'bg-red-500'
              }`}
              style={{ width: `${confidence * 100}%` }}
            />
          </div>
          <p className="text-xs text-gray-500">
            {confidence >= 0.8 && 'High confidence in prediction'}
            {confidence >= 0.6 && confidence < 0.8 && 'Moderate confidence'}
            {confidence < 0.6 && 'Low confidence - additional data recommended'}
          </p>
        </div>

        {/* Topological Features */}
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">
            Topological Features
          </h3>
          
          <div className="grid grid-cols-2 gap-3">
            {/* Slope Angle */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Slope Angle</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.slopeAngle === 'number' ? features.slopeAngle.toFixed(1) : 'N/A'}°
              </p>
            </div>

            {/* Slope Length */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Slope Length</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.slopeLength === 'number' ? features.slopeLength.toFixed(0) : 'N/A'}m
              </p>
            </div>

            {/* Slope Height */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Slope Height</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.slopeHeight === 'number' ? features.slopeHeight.toFixed(0) : 'N/A'}m
              </p>
            </div>

            {/* Deformation Rate */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Deformation Rate</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.deformationRate === 'number' ? features.deformationRate.toFixed(1) : 'N/A'} mm/yr
              </p>
            </div>

            {/* Rock Type */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Rock Type</p>
              <p className="text-lg font-bold text-gray-900 capitalize">
                {features.rockType ?? 'N/A'}
              </p>
            </div>

            {/* Weathering Degree */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Weathering</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.weatheringDegree === 'number' ? features.weatheringDegree.toFixed(0) : 'N/A'}%
              </p>
            </div>

            {/* Joint Spacing */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Joint Spacing</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.jointSpacing === 'number' ? features.jointSpacing.toFixed(1) : 'N/A'}m
              </p>
            </div>

            {/* Groundwater Level */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Groundwater</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.groundwaterLevel === 'number' ? features.groundwaterLevel.toFixed(0) : 'N/A'}m
              </p>
            </div>

            {/* Rainfall Intensity */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Rainfall</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.rainfallIntensity === 'number' ? features.rainfallIntensity.toFixed(0) : 'N/A'} mm/yr
              </p>
            </div>

            {/* Seismic Activity */}
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-xs text-gray-600 mb-1">Seismic Activity</p>
              <p className="text-lg font-bold text-gray-900">
                {typeof features.seismicActivity === 'number' ? features.seismicActivity.toFixed(1) : 'N/A'}/10
              </p>
            </div>
          </div>
        </div>

        {/* Model Information */}
        <div className="space-y-2 pt-4 border-t">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Model Version:</span>
            <span className="font-medium text-gray-900">{fosResult.modelVersion}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Calculated:</span>
            <span className="font-medium text-gray-900">
              {new Date(fosResult.calculatedAt).toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
