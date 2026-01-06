# Transformer Model Service

## Overview

The `TransformerModelService` provides a complete integration interface for connecting the Rockfall Prediction System with an external Transformer-based machine learning model. This service handles all aspects of model communication, including data preparation, API requests, result parsing, and confidence score calculation.

## Features

### 1. Data Preparation
- Extracts and normalizes time-series data from sensor readings
- Calculates derived features (vibration magnitude, deformation rate)
- Prepares data in the format expected by the Transformer model
- Validates data quality and quantity

### 2. API Communication
- RESTful API client for model endpoints
- Configurable retry logic with exponential backoff
- Authentication support (API key)
- Timeout and error handling
- Health check monitoring

### 3. Prediction Parsing
- Converts raw model output to application-specific format
- Calculates risk levels based on predictions
- Generates recommended actions
- Tracks model versions

### 4. Confidence Calculation
- Adjusts confidence based on data quality
- Accounts for prediction uncertainty
- Provides confidence intervals

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│         TransformerModelService                         │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  ┌──────────────────┐      ┌──────────────────┐       │
│  │  Data Preparation │      │  API Client      │       │
│  │  - Extract        │      │  - HTTP requests │       │
│  │  - Normalize      │      │  - Retry logic   │       │
│  │  - Validate       │      │  - Auth          │       │
│  └──────────────────┘      └──────────────────┘       │
│                                                         │
│  ┌──────────────────┐      ┌──────────────────┐       │
│  │  Result Parsing   │      │  Confidence Calc │       │
│  │  - Parse output   │      │  - Adjust scores │       │
│  │  - Risk levels    │      │  - Uncertainty   │       │
│  │  - Actions        │      │  - Quality       │       │
│  └──────────────────┘      └──────────────────┘       │
│                                                         │
└─────────────────────────────────────────────────────────┘
                          │
                          │ HTTP/REST
                          ▼
              ┌───────────────────────┐
              │  Transformer Model    │
              │  API Endpoint         │
              │  (External Service)   │
              └───────────────────────┘
```

## Usage

### Basic Setup

```typescript
import { TransformerModelService } from './services/TransformerModelService';

// Create service with configuration
const modelService = new TransformerModelService({
  endpoint: 'http://ml-server:5000/api/predict',
  apiKey: 'your-api-key',
  timeout: 30000,
  retryAttempts: 3,
  modelVersion: '1.0.0',
  confidenceThreshold: 0.7,
});
```

### Prepare Time-Series Data

```typescript
// Prepare data from sensor readings
const input = modelService.prepareTimeSeriesData(
  zoneId,
  environmentalData,  // Array of EnvironmentalData
  radarData           // Array of RadarData
);

console.log('Prepared input:', {
  dataPoints: input.metadata.dataPoints,
  timeRange: `${new Date(input.metadata.startTime)} to ${new Date(input.metadata.endTime)}`,
  samplingInterval: `${input.metadata.samplingInterval}ms`,
});
```

### Request Prediction

```typescript
try {
  // Send prediction request to model
  const output = await modelService.requestPrediction(input);
  
  console.log('Model prediction:', {
    predictedTime: new Date(output.predictedTimestamp),
    confidence: output.confidence,
    modelVersion: output.modelVersion,
  });
  
  // Parse into application format
  const prediction = modelService.parsePredictionResult(zoneId, output);
  
  console.log('Parsed prediction:', {
    riskLevel: prediction.riskLevel,
    predictedDate: prediction.predictedDate,
    actions: prediction.recommendedActions,
  });
} catch (error) {
  console.error('Prediction failed:', error);
}
```

### Check Model Health

```typescript
const health = await modelService.checkModelHealth();

if (health.available) {
  console.log(`Model available (v${health.version}), latency: ${health.latency}ms`);
} else {
  console.log('Model unavailable');
}
```

### Calculate Confidence Score

```typescript
const confidence = modelService.calculateConfidenceScore(
  rawConfidence,      // 0-1: Raw confidence from model
  dataQuality,        // 0-1: Quality of input data
  uncertaintySpread   // Spread of uncertainty bounds
);
```

## Data Structures

### TransformerInput

```typescript
interface TransformerInput {
  zoneId: string;
  timeSeriesData: {
    timestamps: number[];
    features: {
      temperature: number[];
      pressure: number[];
      soilMoisture: number[];
      vibrationMagnitude: number[];
      deformationRate: number[];
      rainfallIntensity: number[];
    };
  };
  metadata: {
    startTime: number;
    endTime: number;
    samplingInterval: number;
    dataPoints: number;
  };
}
```

### TransformerOutput

```typescript
interface TransformerOutput {
  predictedTimestamp: number;
  confidence: number;
  uncertaintyBounds: {
    lower: number;
    upper: number;
  };
  featureImportance: {
    temperature: number;
    pressure: number;
    soilMoisture: number;
    vibration: number;
    deformation: number;
    rainfall: number;
  };
  modelVersion: string;
  processingTime: number;
}
```

## Configuration

### TransformerModelConfig

```typescript
interface TransformerModelConfig {
  endpoint: string;           // API endpoint URL
  apiKey?: string;            // Optional API key for authentication
  timeout: number;            // Request timeout in milliseconds
  retryAttempts: number;      // Number of retry attempts
  modelVersion: string;       // Expected model version
  confidenceThreshold: number; // Minimum confidence threshold (0-1)
}
```

### Default Configuration

```typescript
{
  endpoint: 'http://localhost:5000/api/predict',
  timeout: 30000,              // 30 seconds
  retryAttempts: 3,
  modelVersion: '1.0.0',
  confidenceThreshold: 0.7,    // 70%
}
```

## API Endpoints

The service expects the following endpoints on the model server:

### POST /predict

Request prediction from the model.

**Request Body:**
```json
{
  "zoneId": "zone-1",
  "timeSeriesData": {
    "timestamps": [1234567890000, ...],
    "features": {
      "temperature": [25.5, ...],
      "pressure": [1013.25, ...],
      "soilMoisture": [450, ...],
      "vibrationMagnitude": [0.5, ...],
      "deformationRate": [0.01, ...],
      "rainfallIntensity": [10, ...]
    }
  },
  "metadata": {
    "startTime": 1234567890000,
    "endTime": 1234567990000,
    "samplingInterval": 1000,
    "dataPoints": 100
  }
}
```

**Response:**
```json
{
  "predictedTimestamp": 1234567890000,
  "confidence": 0.85,
  "uncertaintyBounds": {
    "lower": 1234567880000,
    "upper": 1234567900000
  },
  "featureImportance": {
    "temperature": 0.1,
    "pressure": 0.1,
    "soilMoisture": 0.15,
    "vibration": 0.25,
    "deformation": 0.3,
    "rainfall": 0.1
  },
  "modelVersion": "1.0.0",
  "processingTime": 1500
}
```

### GET /health

Check model availability and version.

**Response:**
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "uptime": 3600000
}
```

## Feature Extraction

### Temperature
- Extracted from BMP280 sensor readings
- Used to detect thermal variations that may indicate instability

### Pressure
- Atmospheric pressure from BMP280
- Can indicate weather patterns affecting stability

### Soil Moisture
- Raw ADC values from soil moisture sensor
- Higher moisture can reduce rock stability

### Vibration Magnitude
- Calculated from 3-axis accelerometer data
- Formula: `sqrt(x² + y² + z²)`
- Indicates seismic activity or structural vibrations

### Deformation Rate
- Calculated from radar distance measurements over time
- Compares distances at similar angles between consecutive scans
- Formula: `|distance_current - distance_previous| / time_diff`
- Key indicator of structural movement

### Rainfall Intensity
- Extracted from rain sensor wetness percentage
- Correlated with increased rockfall risk

## Risk Categorization

Risk levels are determined by combining:
1. Risk score (0-100) calculated from feature importance
2. Time to predicted event (hours)
3. Model confidence (0-1)

### Risk Levels

- **Very High**: Score ≥70 AND event within 24 hours
- **High**: (Score ≥60 AND event within 72 hours) OR score ≥75
- **Medium**: Score ≥50
- **Low**: Score ≥30
- **Safe**: Score <30

## Error Handling

The service handles various error scenarios:

### Network Errors
- Connection timeout
- Connection refused
- DNS resolution failures
- Automatic retry with exponential backoff

### Data Validation Errors
- Insufficient data points (minimum 10 required)
- Invalid data format
- Missing required fields

### Model Errors
- Invalid response format
- Model unavailable
- Processing timeout

All errors are logged through the ErrorHandler service and include context for debugging.

## Integration with MLService

The TransformerModelService is designed to work alongside the existing MLService:

```typescript
import { MLService } from './MLService';
import { TransformerModelService } from './TransformerModelService';

// Use MLService for zone risk assessment (Random Forest simulation)
const zoneRisk = await mlService.assessZoneRisk(zoneId);

// Use TransformerModelService for timing prediction
const transformerService = new TransformerModelService(config);
const input = transformerService.prepareTimeSeriesData(
  zoneId,
  environmentalData,
  radarData
);
const output = await transformerService.requestPrediction(input);
const prediction = transformerService.parsePredictionResult(zoneId, output);
```

## Testing

### Unit Tests

Test individual methods:

```typescript
describe('TransformerModelService', () => {
  it('should prepare time-series data correctly', () => {
    const input = service.prepareTimeSeriesData(zoneId, envData, radarData);
    expect(input.metadata.dataPoints).toBeGreaterThan(0);
  });

  it('should calculate confidence score', () => {
    const confidence = service.calculateConfidenceScore(0.8, 0.9, 10);
    expect(confidence).toBeGreaterThan(0);
    expect(confidence).toBeLessThanOrEqual(1);
  });
});
```

### Integration Tests

Test with mock API server:

```typescript
// Mock server setup
const mockServer = nock('http://localhost:5000')
  .post('/api/predict')
  .reply(200, mockTransformerOutput);

// Test prediction flow
const prediction = await service.requestPrediction(input);
expect(prediction.confidence).toBeDefined();
```

## Future Enhancements

1. **Batch Predictions**: Support for multiple zones in single request
2. **Streaming**: WebSocket support for real-time predictions
3. **Model A/B Testing**: Compare multiple model versions
4. **Feature Engineering**: Additional derived features
5. **Caching**: Cache recent predictions to reduce API calls
6. **Offline Mode**: Fallback to simpler models when API unavailable

## Requirements Satisfied

This implementation satisfies the following requirements:

- **4.1**: Feeds sensor and radar data to Transformer model for time-series prediction
- **4.2**: Outputs predicted timeframe with confidence intervals
- **4.3**: Displays predicted date/time with confidence intervals

## Related Files

- `src/services/MLService.ts` - Random Forest simulation for zone risk
- `src/services/DataProcessingService.ts` - Data validation and processing
- `src/services/ErrorHandler.ts` - Error handling and logging
- `src/shared/types.ts` - Type definitions
