# MLService - Machine Learning Service

## Overview

The MLService provides machine learning capabilities for the Rockfall Prediction System. It implements a two-phase approach:

1. **Phase 1 (Current)**: Simulated Random Forest model for zone risk assessment
2. **Phase 2 (Future)**: Transformer model integration for timing prediction

## Features

### Zone Risk Assessment

Simulates a Random Forest model to assess the risk level of mine zones based on multiple factors:

- **Geological Stability**: Structural integrity of rock formations
- **Historical Events**: Past rockfall occurrences in the zone
- **Weather Exposure**: Environmental factors affecting stability
- **Structural Integrity**: Current condition of the zone

The service calculates a risk score (0-100) and categorizes it into five levels:
- `safe` (0-19)
- `low` (20-39)
- `medium` (40-59)
- `high` (60-79)
- `very-high` (80-100)

### Rockfall Timing Prediction

Simulates a Transformer model to predict when a rockfall event will occur based on sensor data:

- Analyzes environmental sensor data (temperature, pressure, moisture, vibration)
- Processes radar data for deformation detection
- Generates predicted date/time with confidence intervals
- Provides risk categorization based on timing and severity
- Recommends actions based on risk level

## Usage

### Basic Zone Risk Assessment

```typescript
import { mlService } from './services/MLService';

// Assess zone risk with auto-generated factors
const assessment = await mlService.assessZoneRisk('zone-001');

console.log(`Risk Score: ${assessment.riskScore}`);
console.log(`Risk Level: ${assessment.riskLevel}`);
console.log(`Factors:`, assessment.factors);
```

### Zone Risk Assessment with Custom Factors

```typescript
const assessment = await mlService.assessZoneRisk('zone-002', {
  geologicalStability: 30,
  historicalEvents: 80,
  weatherExposure: 70,
  structuralIntegrity: 40,
});
```

### Rockfall Timing Prediction

```typescript
import { SensorTimeSeries } from './services/MLService';

const sensorData: SensorTimeSeries = {
  environmentalData: [...], // Array of EnvironmentalData
  radarData: [...],         // Array of RadarData
  timeRange: {
    start: new Date('2025-10-01'),
    end: new Date('2025-10-05'),
  },
};

const prediction = await mlService.predictRockfallTiming('zone-003', sensorData);

console.log(`Predicted Date: ${prediction.predictedDate}`);
console.log(`Risk Level: ${prediction.riskLevel}`);
console.log(`Confidence: ${prediction.confidence * 100}%`);
console.log(`Actions:`, prediction.recommendedActions);
```

### Risk Categorization

```typescript
// Categorize by score only
const level1 = mlService.categorizeRiskByScore(75);
// Returns: 'high'

// Categorize by score and time to event
const level2 = mlService.categorizeRisk(75, 12);
// Returns: 'very-high' (high score + imminent event)
```

## API Reference

### MLService Class

#### Constructor

```typescript
constructor(simulationMode: boolean = true)
```

Creates a new MLService instance.

- `simulationMode`: Enable simulation mode (default: true)

#### Methods

##### assessZoneRisk

```typescript
async assessZoneRisk(
  zoneId: string,
  factors?: Partial<RiskFactors>
): Promise<ZoneRiskAssessment>
```

Assess the risk level of a zone using simulated Random Forest.

**Parameters:**
- `zoneId`: Unique identifier for the zone
- `factors`: Optional custom risk factors

**Returns:** `ZoneRiskAssessment` object with risk score, level, and factors

##### predictRockfallTiming

```typescript
async predictRockfallTiming(
  zoneId: string,
  sensorData: SensorTimeSeries
): Promise<RockfallPrediction>
```

Predict when a rockfall will occur based on sensor data (simulated).

**Parameters:**
- `zoneId`: Unique identifier for the zone
- `sensorData`: Time-series sensor data

**Returns:** `RockfallPrediction` object with predicted date, confidence, and actions

##### calculateRiskScore

```typescript
calculateRiskScore(factors: RiskFactors): number
```

Calculate risk score (0-100) based on weighted factors.

**Parameters:**
- `factors`: Risk factors object

**Returns:** Risk score between 0 and 100

##### categorizeRiskByScore

```typescript
categorizeRiskByScore(score: number): RiskLevel
```

Categorize risk level based on score alone.

**Parameters:**
- `score`: Risk score (0-100)

**Returns:** Risk level ('safe', 'low', 'medium', 'high', 'very-high')

##### categorizeRisk

```typescript
categorizeRisk(score: number, hoursToEvent: number): RiskLevel
```

Categorize risk level based on score and time to predicted event.

**Parameters:**
- `score`: Risk score (0-100)
- `hoursToEvent`: Hours until predicted event

**Returns:** Risk level with time factor considered

##### setSimulationMode

```typescript
setSimulationMode(enabled: boolean): void
```

Enable or disable simulation mode.

##### getModelVersion

```typescript
getModelVersion(): string
```

Get the current model version.

##### isSimulationMode

```typescript
isSimulationMode(): boolean
```

Check if running in simulation mode.

## Data Types

### ZoneRiskAssessment

```typescript
interface ZoneRiskAssessment {
  zoneId: string;
  riskScore: number;        // 0-100
  riskLevel: RiskLevel;
  factors: {
    geologicalStability: number;
    historicalEvents: number;
    weatherExposure: number;
    structuralIntegrity: number;
  };
  assessedAt: Date;
}
```

### RiskFactors

```typescript
interface RiskFactors {
  geologicalStability: number;
  historicalEvents: number;
  weatherExposure: number;
  structuralIntegrity: number;
  deformation?: number;
  vibration?: number;
  moisture?: number;
}
```

### SensorTimeSeries

```typescript
interface SensorTimeSeries {
  environmentalData: EnvironmentalData[];
  radarData: RadarData[];
  timeRange: {
    start: Date;
    end: Date;
  };
}
```

## Risk Categorization Logic

### Score-Based Categorization

| Score Range | Risk Level |
|-------------|------------|
| 0-19        | safe       |
| 20-39       | low        |
| 40-59       | medium     |
| 60-79       | high       |
| 80-100      | very-high  |

### Time-Enhanced Categorization

The service considers both risk score and time to event:

- **Very High**: Score ≥70 AND event within 24 hours
- **High**: (Score ≥60 AND event within 72 hours) OR Score ≥75
- **Medium**: Score ≥50
- **Low**: Score ≥30
- **Safe**: Score <30

## Recommended Actions

The service generates context-aware recommended actions based on risk level:

### Very High Risk
- IMMEDIATE EVACUATION REQUIRED
- Close all access to the zone
- Alert emergency response team
- Establish safety perimeter
- Monitor continuously

### High Risk
- Prepare evacuation plan
- Restrict access to essential personnel only
- Increase monitoring frequency
- Alert safety management team
- Position emergency equipment nearby

### Medium Risk
- Increase inspection frequency
- Brief personnel on evacuation procedures
- Monitor sensor readings closely
- Prepare contingency plans

### Low Risk
- Continue routine monitoring
- Review sensor data regularly
- Maintain awareness of zone status

### Safe
- Standard monitoring protocols apply
- No immediate action required

## Testing

Run the test suite:

```bash
npm run test:ml
```

The test suite covers:
1. Zone risk assessment with auto-generated factors
2. Zone risk assessment with custom factors
3. Risk categorization by score
4. Risk categorization with time factor
5. Rockfall timing prediction with sensor data
6. Model information retrieval

## Future Integration

### Phase 2: Real ML Model Integration

When integrating actual ML models:

1. Set `simulationMode` to `false`
2. Implement model endpoint communication
3. Update `predictRockfallTiming` to call actual Transformer model
4. Update `assessZoneRisk` to call actual Random Forest model

Example integration:

```typescript
// In production with real models
const mlService = new MLService(false);

// Configure model endpoints
mlService.setModelEndpoint('http://ml-server:5000/predict');

// Use as normal - implementation will use real models
const prediction = await mlService.predictRockfallTiming(zoneId, sensorData);
```

## Requirements Satisfied

This implementation satisfies the following requirements:

- **Requirement 1.2**: Zone risk identification with ML model
- **Requirement 1.3**: Risk assessment for each zone
- **Requirement 4.1**: Transformer model integration interface (placeholder)
- **Requirement 4.2**: Time-series prediction structure (placeholder)

## Notes

- The current implementation uses simulated models for development and testing
- Risk scores include ±5% variance to simulate Random Forest behavior
- Sensor data analysis includes deformation detection from radar data
- Vibration magnitude is calculated from accelerometer readings
- All predictions include confidence intervals and recommended actions
