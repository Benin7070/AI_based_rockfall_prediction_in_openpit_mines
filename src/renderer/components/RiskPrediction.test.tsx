import React from 'react';
import RiskPrediction from './RiskPrediction';
import { RockfallPrediction, Zone } from '../../shared/types';

/**
 * Test/Demo file for RiskPrediction component
 * 
 * This file demonstrates the component with sample data.
 * To test visually, import this component in App.tsx temporarily.
 */

// Sample prediction data for testing
const samplePredictions: RockfallPrediction[] = [
  {
    id: 'pred-1',
    zoneId: 'zone-1',
    predictedDate: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48 hours from now
    confidenceInterval: {
      lower: new Date(Date.now() + 36 * 60 * 60 * 1000),
      upper: new Date(Date.now() + 60 * 60 * 60 * 1000),
    },
    riskLevel: 'high',
    confidence: 0.85,
    contributingFactors: {
      deformation: 75,
      vibration: 60,
      moisture: 45,
      weather: 30,
    },
    recommendedActions: [
      'Evacuate personnel from the affected zone immediately',
      'Establish a 500m safety perimeter around the zone',
      'Monitor sensor readings every 15 minutes',
      'Prepare emergency response team',
      'Notify mine management and safety officers',
    ],
    createdAt: new Date(),
    modelVersion: 'v1.0.0-simulated',
  },
  {
    id: 'pred-2',
    zoneId: 'zone-1',
    predictedDate: new Date(Date.now() + 72 * 60 * 60 * 1000),
    confidenceInterval: {
      lower: new Date(Date.now() + 60 * 60 * 60 * 1000),
      upper: new Date(Date.now() + 84 * 60 * 60 * 1000),
    },
    riskLevel: 'medium',
    confidence: 0.72,
    contributingFactors: {
      deformation: 55,
      vibration: 48,
      moisture: 38,
      weather: 25,
    },
    recommendedActions: [
      'Increase monitoring frequency',
      'Restrict access to non-essential personnel',
      'Review evacuation procedures',
    ],
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    modelVersion: 'v1.0.0-simulated',
  },
  {
    id: 'pred-3',
    zoneId: 'zone-1',
    predictedDate: new Date(Date.now() + 96 * 60 * 60 * 1000),
    confidenceInterval: {
      lower: new Date(Date.now() + 84 * 60 * 60 * 1000),
      upper: new Date(Date.now() + 108 * 60 * 60 * 1000),
    },
    riskLevel: 'low',
    confidence: 0.65,
    contributingFactors: {
      deformation: 35,
      vibration: 30,
      moisture: 25,
      weather: 20,
    },
    recommendedActions: [
      'Continue routine monitoring',
      'Review sensor calibration',
    ],
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    modelVersion: 'v1.0.0-simulated',
  },
];

const sampleZone: Zone = {
  id: 'zone-1',
  name: 'North Wall Section A',
  coordinates: [],
  riskLevel: 'high',
  riskScore: 75,
  lastUpdated: new Date(),
  deployedSensors: [],
};

// Demo component that sets up the stores with sample data
export const RiskPredictionDemo: React.FC = () => {
  // In a real scenario, this data would be in the Zustand stores
  // For testing, you would need to populate the stores before rendering
  
  return (
    <div className="p-8 bg-gray-100 min-h-screen">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Risk Prediction Component Demo</h1>
        
        <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded">
          <p className="text-sm text-blue-800">
            <strong>Note:</strong> To test this component, populate the usePredictionsStore 
            and useZonesStore with the sample data provided in this file.
          </p>
        </div>

        <RiskPrediction zoneId="zone-1" />
      </div>
    </div>
  );
};

export { samplePredictions, sampleZone };
