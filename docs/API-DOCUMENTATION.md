# API Documentation - ML Model Integration

## Table of Contents

1. [Overview](#overview)
2. [ML Service Architecture](#ml-service-architecture)
3. [Random Forest Integration](#random-forest-integration)
4. [Transformer Model Integration](#transformer-model-integration)
5. [Data Preparation](#data-preparation)
6. [API Endpoints](#api-endpoints)
7. [Request/Response Formats](#requestresponse-formats)
8. [Error Handling](#error-handling)
9. [Testing and Validation](#testing-and-validation)
10. [Performance Optimization](#performance-optimization)

## Overview

The Rockfall Prediction System uses a two-stage machine learning approach:

1. **Random Forest Model**: Identifies high-risk zones based on geological and historical data
2. **Transformer Model**: Predicts timing and severity of rockfall events using time-series sensor data

This document describes how to integrate external ML models with the application.

### Current Implementation

- **Phase 1** (Current): Simulated ML models for development and testing
- **Phase 2** (Integration Ready): Connect to actual ML models via REST API

### Integration Methods

1. **REST API**: External ML service (recommended for production)
2. **Python Child Process**: Local Python script execution
3. **TensorFlow.js**: Browser-based inference (for lightweight models)

## ML Service Architecture

### Service Location

```
src/services/MLService.ts
```

### Key Components

```typescript
class MLService {
  // Zone risk assessment (Random Forest)
  async assessZoneRisk(zoneId: string): Promise<ZoneRiskAssessment>
  
  // Rockfall timing prediction (Transformer)
  async predictRockfallTiming(
    zoneId: string,
    sensorData: SensorTimeSeries
  ): Promise<RockfallPrediction>
  
  // Helper methods
  calculateRiskScore(factors: RiskFactors): number
  categorizeRisk(score: number, timeToEvent: number): RiskLevel
}
```

### Configuration

Edit `config.json`:

```json
{
  "ml": {
    "simulationMode": false,
    "randomForestEndpoint": "http://localhost:5000/api/assess-zone",
    "transformerEndpoint": "http://localhost:5000/api/predict-timing",
    "confidenceThreshold": 0.7,
    "timeout": 30000,
    "retryAttempts": 3
  }
}
```

## Random Forest Integration

### Purpose

Assess zone-level risk based on:
- Geological characteristics
- Historical rockfall events
- Weather exposure
- Structural integrity
- Proximity to previous events

### Input Data Format

```typescript
interface ZoneAssessmentRequest {
  zoneId: string;
  features: {
    // Geological features
    rockType: string;              // e.g., "limestone", "sandstone"
    slopeAngle: number;            // degrees (0-90)
    weatheringGrade: number;       // 1-5 scale
    jointSpacing: number;          // cm
    jointOrientation: number;      // degrees
    
    // Historical data
    previousEvents: number;        // count
    daysSinceLastEvent: number;    // days
    eventSeverity: number[];       // array of past severities (1-5)
    
    // Environmental
    annualRainfall: number;        // mm
    freezeThawCycles: number;      // per year
    exposureDirection: string;     // "N", "NE", "E", etc.
    
    // Structural
    crackDensity: number;          // cracks per m²
    maxCrackWidth: number;         // mm
    overburdenHeight: number;      // meters
    
    // Operational
    blastingProximity: number;     // meters to nearest blast
    trafficLoad: number;           // vehicles per day
  };
  timestamp: number;
}
```

### API Endpoint

**POST** `/api/assess-zone`

**Request Headers**:
```
Content-Type: application/json
Authorization: Bearer <api_key>  // if required
```

**Request Body**:
```json
{
  "zoneId": "zone-001",
  "features": {
    "rockType": "limestone",
    "slopeAngle": 65,
    "weatheringGrade": 3,
    "jointSpacing": 15,
    "jointOrientation": 45,
    "previousEvents": 2,
    "daysSinceLastEvent": 180,
    "eventSeverity": [2, 3],
    "annualRainfall": 450,
    "freezeThawCycles": 25,
    "exposureDirection": "NE",
    "crackDensity": 3.5,
    "maxCrackWidth": 5,
    "overburdenHeight": 120,
    "blastingProximity": 500,
    "trafficLoad": 50
  },
  "timestamp": 1696608000000
}
```

### Expected Response

```json
{
  "success": true,
  "zoneId": "zone-001",
  "assessment": {
    "riskScore": 72.5,
    "riskLevel": "high",
    "confidence": 0.85,
    "factors": {
      "geologicalStability": 65,
      "historicalEvents": 80,
      "weatherExposure": 70,
      "structuralIntegrity": 75
    },
    "featureImportance": {
      "slopeAngle": 0.25,
      "previousEvents": 0.20,
      "crackDensity": 0.18,
      "weatheringGrade": 0.15,
      "jointSpacing": 0.12,
      "other": 0.10
    },
    "recommendations": [
      "Deploy environmental sensors",
      "Increase monitoring frequency",
      "Consider radar deployment"
    ]
  },
  "modelVersion": "rf-v1.2.0",
  "timestamp": 1696608001234
}
```

### Integration Code Example

```typescript
async assessZoneRisk(zoneId: string): Promise<ZoneRiskAssessment> {
  // Get zone data from database
  const zone = await this.dataService.getZone(zoneId);
  
  // Prepare features
  const features = this.prepareZoneFeatures(zone);
  
  // Call ML API
  const response = await axios.post(
    this.config.ml.randomForestEndpoint,
    {
      zoneId,
      features,
      timestamp: Date.now()
    },
    {
      timeout: this.config.ml.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.ml.apiKey}`
      }
    }
  );
  
  // Validate response
  if (!response.data.success) {
    throw new Error('Risk assessment failed');
  }
  
  // Transform to internal format
  return {
    zoneId,
    riskScore: response.data.assessment.riskScore,
    riskLevel: this.mapRiskLevel(response.data.assessment.riskLevel),
    confidence: response.data.assessment.confidence,
    factors: response.data.assessment.factors,
    timestamp: new Date(response.data.timestamp)
  };
}
```

## Transformer Model Integration

### Purpose

Predict timing and severity of rockfall events using time-series sensor data:
- Environmental readings (temperature, pressure, moisture)
- Motion data (accelerometer, gyroscope)
- Radar deformation measurements
- Weather conditions

### Input Data Format

```typescript
interface TimingPredictionRequest {
  zoneId: string;
  timeSeries: {
    // Time range
    startTime: number;           // Unix timestamp
    endTime: number;             // Unix timestamp
    interval: number;            // seconds between readings
    
    // Environmental data
    temperature: number[];       // °C
    pressure: number[];          // hPa
    soilMoisture: number[];      // 0-100%
    
    // Motion data
    accelerationMagnitude: number[];  // m/s²
    vibrationFrequency: number[];     // Hz
    
    // Deformation data
    deformationRate: number[];        // mm/hour
    cumulativeDeformation: number[];  // mm
    
    // Weather data
    rainfall: number[];          // mm/hour
    temperature_ambient: number[]; // °C
    
    // Metadata
    dataQuality: number;         // 0-1 (completeness)
    sensorCount: number;         // number of active sensors
  };
  contextFeatures: {
    // From Random Forest assessment
    baselineRiskScore: number;
    geologicalFactors: object;
    
    // Recent events
    recentVibrations: number;
    recentDeformation: number;
  };
  timestamp: number;
}
```

### API Endpoint

**POST** `/api/predict-timing`

**Request Headers**:
```
Content-Type: application/json
Authorization: Bearer <api_key>
```

**Request Body**:
```json
{
  "zoneId": "zone-001",
  "timeSeries": {
    "startTime": 1696521600000,
    "endTime": 1696608000000,
    "interval": 60,
    "temperature": [22.5, 22.3, 22.1, ...],
    "pressure": [1013.2, 1013.5, 1013.8, ...],
    "soilMoisture": [45, 46, 47, ...],
    "accelerationMagnitude": [0.1, 0.15, 0.2, ...],
    "vibrationFrequency": [0, 0, 2.5, ...],
    "deformationRate": [0.5, 0.6, 0.8, ...],
    "cumulativeDeformation": [10.2, 10.8, 11.6, ...],
    "rainfall": [0, 0, 2.5, ...],
    "temperature_ambient": [18, 19, 20, ...],
    "dataQuality": 0.95,
    "sensorCount": 2
  },
  "contextFeatures": {
    "baselineRiskScore": 72.5,
    "geologicalFactors": {
      "slopeAngle": 65,
      "rockType": "limestone"
    },
    "recentVibrations": 15,
    "recentDeformation": 5.2
  },
  "timestamp": 1696608000000
}
```

### Expected Response

```json
{
  "success": true,
  "zoneId": "zone-001",
  "prediction": {
    "predictedTime": 1696694400000,
    "confidenceInterval": {
      "lower": 1696672800000,
      "upper": 1696716000000
    },
    "confidence": 0.78,
    "severity": {
      "level": "high",
      "estimatedVolume": 150,
      "estimatedRadius": 25
    },
    "contributingFactors": {
      "deformation": 0.35,
      "vibration": 0.25,
      "moisture": 0.20,
      "weather": 0.15,
      "other": 0.05
    },
    "riskLevel": "very-high",
    "recommendedActions": [
      "Evacuate area within 50m radius",
      "Increase monitoring to continuous",
      "Alert emergency services",
      "Restrict access to zone"
    ],
    "attentionWeights": {
      "recent_24h": 0.45,
      "recent_7d": 0.30,
      "recent_30d": 0.15,
      "baseline": 0.10
    }
  },
  "modelVersion": "transformer-v2.1.0",
  "timestamp": 1696608002345
}
```

### Integration Code Example

```typescript
async predictRockfallTiming(
  zoneId: string,
  sensorData: SensorTimeSeries
): Promise<RockfallPrediction> {
  // Prepare time series data
  const timeSeries = await this.prepareTimeSeriesData(zoneId, sensorData);
  
  // Get context from Random Forest assessment
  const zoneAssessment = await this.assessZoneRisk(zoneId);
  
  // Call Transformer API
  const response = await axios.post(
    this.config.ml.transformerEndpoint,
    {
      zoneId,
      timeSeries,
      contextFeatures: {
        baselineRiskScore: zoneAssessment.riskScore,
        geologicalFactors: zoneAssessment.factors,
        recentVibrations: this.calculateRecentVibrations(timeSeries),
        recentDeformation: this.calculateRecentDeformation(timeSeries)
      },
      timestamp: Date.now()
    },
    {
      timeout: this.config.ml.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.ml.apiKey}`
      }
    }
  );
  
  // Validate and transform response
  if (!response.data.success) {
    throw new Error('Timing prediction failed');
  }
  
  return {
    id: uuidv4(),
    zoneId,
    predictedDate: new Date(response.data.prediction.predictedTime),
    confidenceInterval: {
      lower: new Date(response.data.prediction.confidenceInterval.lower),
      upper: new Date(response.data.prediction.confidenceInterval.upper)
    },
    riskLevel: response.data.prediction.riskLevel,
    confidence: response.data.prediction.confidence,
    contributingFactors: response.data.prediction.contributingFactors,
    recommendedActions: response.data.prediction.recommendedActions,
    createdAt: new Date(),
    modelVersion: response.data.modelVersion
  };
}
```

## Data Preparation

### Extracting Sensor Data

```typescript
async prepareTimeSeriesData(
  zoneId: string,
  timeRange: { start: Date; end: Date }
): Promise<TimeSeriesData> {
  // Get all sensor deployments for zone
  const deployments = await this.dataService.getSensorDeployments(zoneId);
  
  // Extract environmental data
  const envData = await this.dataService.getEnvironmentalReadings(
    deployments.filter(d => d.moduleType === 'environmental'),
    timeRange
  );
  
  // Extract radar data
  const radarData = await this.dataService.getRadarReadings(
    deployments.filter(d => d.moduleType === 'radar'),
    timeRange
  );
  
  // Aggregate and interpolate
  return {
    startTime: timeRange.start.getTime(),
    endTime: timeRange.end.getTime(),
    interval: 60, // 1 minute intervals
    temperature: this.interpolate(envData.map(d => d.temperature_bmp)),
    pressure: this.interpolate(envData.map(d => d.pressure)),
    soilMoisture: this.interpolate(envData.map(d => d.soil_moisture)),
    accelerationMagnitude: this.calculateMagnitude(
      envData.map(d => d.accelerometer)
    ),
    vibrationFrequency: this.calculateFrequency(
      envData.map(d => d.accelerometer)
    ),
    deformationRate: this.calculateDeformationRate(radarData),
    cumulativeDeformation: this.calculateCumulativeDeformation(radarData),
    rainfall: this.interpolate(radarData.map(d => d.rain_percent)),
    temperature_ambient: this.interpolate(envData.map(d => d.temperature_mpu)),
    dataQuality: this.assessDataQuality(envData, radarData),
    sensorCount: deployments.length
  };
}
```

### Data Quality Assessment

```typescript
assessDataQuality(
  envData: EnvironmentalReading[],
  radarData: RadarReading[]
): number {
  const totalExpected = this.calculateExpectedReadings(timeRange);
  const totalReceived = envData.length + radarData.length;
  
  const completeness = totalReceived / totalExpected;
  const consistency = this.checkDataConsistency(envData, radarData);
  const validity = this.checkDataValidity(envData, radarData);
  
  return (completeness * 0.5 + consistency * 0.3 + validity * 0.2);
}
```

### Handling Missing Data

```typescript
interpolate(data: number[]): number[] {
  const interpolated = [];
  
  for (let i = 0; i < data.length; i++) {
    if (data[i] === null || data[i] === undefined) {
      // Linear interpolation
      const prev = this.findPreviousValid(data, i);
      const next = this.findNextValid(data, i);
      
      if (prev !== null && next !== null) {
        interpolated[i] = prev + (next - prev) * 0.5;
      } else {
        interpolated[i] = prev || next || 0;
      }
    } else {
      interpolated[i] = data[i];
    }
  }
  
  return interpolated;
}
```

## API Endpoints

### Health Check

**GET** `/api/health`

**Response**:
```json
{
  "status": "healthy",
  "models": {
    "randomForest": {
      "loaded": true,
      "version": "rf-v1.2.0",
      "lastUpdated": "2024-10-01T00:00:00Z"
    },
    "transformer": {
      "loaded": true,
      "version": "transformer-v2.1.0",
      "lastUpdated": "2024-10-01T00:00:00Z"
    }
  },
  "timestamp": 1696608000000
}
```

### Model Information

**GET** `/api/models/info`

**Response**:
```json
{
  "models": [
    {
      "name": "Random Forest Zone Assessor",
      "version": "rf-v1.2.0",
      "type": "classification",
      "inputFeatures": 15,
      "outputClasses": 5,
      "accuracy": 0.92,
      "trainingDate": "2024-09-15",
      "trainingDataSize": 10000
    },
    {
      "name": "Transformer Timing Predictor",
      "version": "transformer-v2.1.0",
      "type": "time-series-regression",
      "sequenceLength": 1440,
      "predictionHorizon": 168,
      "mae": 3.2,
      "trainingDate": "2024-09-20",
      "trainingDataSize": 5000
    }
  ]
}
```

### Batch Prediction

**POST** `/api/predict-batch`

For processing multiple zones at once:

```json
{
  "zones": [
    {
      "zoneId": "zone-001",
      "features": {...},
      "timeSeries": {...}
    },
    {
      "zoneId": "zone-002",
      "features": {...},
      "timeSeries": {...}
    }
  ]
}
```

**Response**:
```json
{
  "success": true,
  "predictions": [
    {
      "zoneId": "zone-001",
      "assessment": {...},
      "prediction": {...}
    },
    {
      "zoneId": "zone-002",
      "assessment": {...},
      "prediction": {...}
    }
  ],
  "processingTime": 2345
}
```

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_DATA",
    "message": "Not enough sensor data for reliable prediction",
    "details": {
      "required": 1440,
      "received": 720,
      "missingPercentage": 50
    },
    "timestamp": 1696608000000
  }
}
```

### Error Codes

| Code | Description | HTTP Status | Action |
|------|-------------|-------------|--------|
| `INSUFFICIENT_DATA` | Not enough data points | 400 | Collect more data |
| `INVALID_INPUT` | Malformed request | 400 | Check request format |
| `MODEL_NOT_LOADED` | ML model unavailable | 503 | Wait and retry |
| `PREDICTION_FAILED` | Model execution error | 500 | Check logs, retry |
| `TIMEOUT` | Request took too long | 504 | Increase timeout |
| `UNAUTHORIZED` | Invalid API key | 401 | Check credentials |
| `RATE_LIMIT_EXCEEDED` | Too many requests | 429 | Slow down requests |

### Retry Logic

```typescript
async callMLAPI<T>(
  endpoint: string,
  data: any,
  maxRetries: number = 3
): Promise<T> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await axios.post(endpoint, data, {
        timeout: this.config.ml.timeout
      });
      
      return response.data;
    } catch (error) {
      if (attempt === maxRetries - 1) {
        throw error;
      }
      
      // Exponential backoff
      const delay = Math.pow(2, attempt) * 1000;
      await this.sleep(delay);
      
      // Log retry attempt
      this.logger.warn(`ML API retry attempt ${attempt + 1}/${maxRetries}`);
    }
  }
}
```

## Testing and Validation

### Unit Testing

```typescript
describe('MLService', () => {
  it('should assess zone risk correctly', async () => {
    const mlService = new MLService(mockConfig, mockDataService);
    
    const assessment = await mlService.assessZoneRisk('zone-001');
    
    expect(assessment.riskScore).toBeGreaterThanOrEqual(0);
    expect(assessment.riskScore).toBeLessThanOrEqual(100);
    expect(assessment.riskLevel).toMatch(/safe|low|medium|high|very-high/);
  });
  
  it('should handle insufficient data gracefully', async () => {
    const mlService = new MLService(mockConfig, mockDataService);
    
    await expect(
      mlService.predictRockfallTiming('zone-001', insufficientData)
    ).rejects.toThrow('Insufficient data');
  });
});
```

### Integration Testing

```bash
# Test with mock ML server
npm run test:ml

# Test with actual ML service
ML_ENDPOINT=http://ml-server:5000 npm run test:ml
```

### Validation Metrics

Track these metrics to validate ML integration:

```typescript
interface ValidationMetrics {
  // Prediction accuracy
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
  
  // Timing accuracy
  meanAbsoluteError: number;      // hours
  rootMeanSquareError: number;    // hours
  
  // Performance
  averageResponseTime: number;    // ms
  successRate: number;            // 0-1
  
  // Data quality
  averageDataQuality: number;     // 0-1
  predictionCoverage: number;     // percentage of zones
}
```

## Performance Optimization

### Caching

```typescript
class MLService {
  private cache: Map<string, CachedPrediction> = new Map();
  private cacheTimeout: number = 3600000; // 1 hour
  
  async assessZoneRisk(zoneId: string): Promise<ZoneRiskAssessment> {
    // Check cache
    const cached = this.cache.get(zoneId);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.assessment;
    }
    
    // Call API
    const assessment = await this.callRandomForestAPI(zoneId);
    
    // Cache result
    this.cache.set(zoneId, {
      assessment,
      timestamp: Date.now()
    });
    
    return assessment;
  }
}
```

### Batch Processing

Process multiple zones in parallel:

```typescript
async assessMultipleZones(zoneIds: string[]): Promise<ZoneRiskAssessment[]> {
  // Use batch endpoint if available
  if (this.config.ml.supportsBatch) {
    return this.callBatchAPI(zoneIds);
  }
  
  // Otherwise, parallel individual requests
  return Promise.all(
    zoneIds.map(zoneId => this.assessZoneRisk(zoneId))
  );
}
```

### Request Throttling

```typescript
class RateLimiter {
  private queue: Array<() => Promise<any>> = [];
  private processing: number = 0;
  private maxConcurrent: number = 5;
  
  async throttle<T>(fn: () => Promise<T>): Promise<T> {
    while (this.processing >= this.maxConcurrent) {
      await this.sleep(100);
    }
    
    this.processing++;
    try {
      return await fn();
    } finally {
      this.processing--;
    }
  }
}
```

### Data Compression

For large time-series data:

```typescript
compressTimeSeries(data: number[]): CompressedData {
  // Use delta encoding
  const deltas = [data[0]];
  for (let i = 1; i < data.length; i++) {
    deltas.push(data[i] - data[i - 1]);
  }
  
  // Compress with gzip
  return {
    compressed: gzip(JSON.stringify(deltas)),
    originalLength: data.length,
    compressionRatio: deltas.length / data.length
  };
}
```

---

For usage examples, see [USER-GUIDE.md](USER-GUIDE.md)  
For development details, see [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md)  
For troubleshooting, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
