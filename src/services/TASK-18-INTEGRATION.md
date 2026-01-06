# Task 18: Transformer Model Integration - Integration Guide

## Overview

This document demonstrates how to integrate the TransformerModelService with the existing Rockfall Prediction System components.

## Integration Points

### 1. With MLService

The TransformerModelService complements the existing MLService:

- **MLService**: Handles zone risk assessment using simulated Random Forest
- **TransformerModelService**: Handles timing prediction using Transformer model API

```typescript
import { mlService } from './MLService';
import { transformerModelService } from './TransformerModelService';

// Step 1: Assess zone risk (Random Forest)
const zoneRisk = await mlService.assessZoneRisk(zoneId);

if (zoneRisk.riskLevel === 'high' || zoneRisk.riskLevel === 'very-high') {
  // Step 2: Get timing prediction (Transformer)
  const input = transformerModelService.prepareTimeSeriesData(
    zoneId,
    environmentalData,
    radarData
  );
  
  try {
    const output = await transformerModelService.requestPrediction(input);
    const prediction = transformerModelService.parsePredictionResult(zoneId, output);
    
    console.log('Rockfall predicted for:', prediction.predictedDate);
    console.log('Risk level:', prediction.riskLevel);
  } catch (error) {
    // Fallback to MLService simulation
    const fallbackPrediction = await mlService.predictRockfallTiming(
      zoneId,
      { environmentalData, radarData, timeRange: { start: new Date(), end: new Date() } }
    );
  }
}
```

### 2. With DataService

Store predictions in the database:

```typescript
import { dataService } from './DataService';
import { transformerModelService } from './TransformerModelService';

// Get prediction
const input = transformerModelService.prepareTimeSeriesData(zoneId, envData, radarData);
const output = await transformerModelService.requestPrediction(input);
const prediction = transformerModelService.parsePredictionResult(zoneId, output);

// Store in database
await dataService.createPrediction({
  id: prediction.id,
  zoneId: prediction.zoneId,
  predictedDate: prediction.predictedDate,
  confidenceLower: prediction.confidenceInterval.lower,
  confidenceUpper: prediction.confidenceInterval.upper,
  riskLevel: prediction.riskLevel,
  confidence: prediction.confidence,
  factors: JSON.stringify(prediction.contributingFactors),
  recommendedActions: JSON.stringify(prediction.recommendedActions),
  createdAt: prediction.createdAt,
});
```

### 3. With IPC Handlers (Electron)

Add IPC handlers for Transformer predictions:

```typescript
// In src/main/ipc-handlers.ts

import { transformerModelService } from '../services/TransformerModelService';

ipcMain.handle('request-transformer-prediction', async (event, data) => {
  const { zoneId, environmentalData, radarData } = data;
  
  try {
    const input = transformerModelService.prepareTimeSeriesData(
      zoneId,
      environmentalData,
      radarData
    );
    
    const output = await transformerModelService.requestPrediction(input);
    const prediction = transformerModelService.parsePredictionResult(zoneId, output);
    
    return { success: true, prediction };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('check-transformer-health', async () => {
  const health = await transformerModelService.checkModelHealth();
  return health;
});

ipcMain.handle('update-transformer-config', async (event, config) => {
  transformerModelService.updateConfig(config);
  return { success: true };
});
```

### 4. With React Components

Use in the RiskPrediction component:

```typescript
// In src/renderer/components/RiskPrediction.tsx

const RiskPrediction: React.FC<RiskPredictionProps> = ({ zoneId }) => {
  const [prediction, setPrediction] = useState<RockfallPrediction | null>(null);
  const [modelHealth, setModelHealth] = useState<any>(null);

  useEffect(() => {
    // Check model health
    window.electron.invoke('check-transformer-health').then(setModelHealth);
  }, []);

  const requestPrediction = async () => {
    const environmentalData = /* get from store */;
    const radarData = /* get from store */;

    const result = await window.electron.invoke('request-transformer-prediction', {
      zoneId,
      environmentalData,
      radarData,
    });

    if (result.success) {
      setPrediction(result.prediction);
    } else {
      console.error('Prediction failed:', result.error);
    }
  };

  return (
    <div>
      <div>Model Status: {modelHealth?.available ? 'Available' : 'Unavailable'}</div>
      <div>Model Version: {modelHealth?.version}</div>
      <button onClick={requestPrediction}>Request Prediction</button>
      {prediction && (
        <div>
          <h3>Prediction Results</h3>
          <p>Predicted Date: {prediction.predictedDate.toLocaleString()}</p>
          <p>Risk Level: {prediction.riskLevel}</p>
          <p>Confidence: {(prediction.confidence * 100).toFixed(1)}%</p>
        </div>
      )}
    </div>
  );
};
```

### 5. With Configuration Service

Manage Transformer configuration:

```typescript
// In src/services/ConfigurationService.ts

export interface SystemConfiguration {
  // ... existing config
  transformerModel?: {
    enabled: boolean;
    endpoint: string;
    apiKey?: string;
    timeout: number;
    retryAttempts: number;
    confidenceThreshold: number;
  };
}

// Load configuration
const config = await configService.loadConfiguration();
if (config.transformerModel?.enabled) {
  transformerModelService.updateConfig({
    endpoint: config.transformerModel.endpoint,
    apiKey: config.transformerModel.apiKey,
    timeout: config.transformerModel.timeout,
    retryAttempts: config.transformerModel.retryAttempts,
    confidenceThreshold: config.transformerModel.confidenceThreshold,
  });
}
```

## Usage Patterns

### Pattern 1: Hybrid Prediction

Use both Random Forest (zone risk) and Transformer (timing):

```typescript
async function getCompletePrediction(zoneId: string) {
  // Phase 1: Zone risk assessment
  const zoneRisk = await mlService.assessZoneRisk(zoneId);
  
  // Phase 2: Timing prediction (only for high-risk zones)
  if (zoneRisk.riskLevel === 'high' || zoneRisk.riskLevel === 'very-high') {
    const sensorData = await getSensorData(zoneId);
    
    const input = transformerModelService.prepareTimeSeriesData(
      zoneId,
      sensorData.environmental,
      sensorData.radar
    );
    
    const output = await transformerModelService.requestPrediction(input);
    const prediction = transformerModelService.parsePredictionResult(zoneId, output);
    
    return {
      zoneRisk,
      timingPrediction: prediction,
    };
  }
  
  return { zoneRisk, timingPrediction: null };
}
```

### Pattern 2: Fallback to Simulation

Gracefully handle model unavailability:

```typescript
async function getPredictionWithFallback(zoneId: string, sensorData: any) {
  try {
    // Try Transformer model first
    const input = transformerModelService.prepareTimeSeriesData(
      zoneId,
      sensorData.environmental,
      sensorData.radar
    );
    
    const output = await transformerModelService.requestPrediction(input);
    return transformerModelService.parsePredictionResult(zoneId, output);
  } catch (error) {
    console.warn('Transformer model unavailable, using simulation:', error);
    
    // Fallback to MLService simulation
    return mlService.predictRockfallTiming(zoneId, {
      environmentalData: sensorData.environmental,
      radarData: sensorData.radar,
      timeRange: {
        start: new Date(Date.now() - 24 * 60 * 60 * 1000),
        end: new Date(),
      },
    });
  }
}
```

### Pattern 3: Batch Processing

Process multiple zones:

```typescript
async function batchPredictions(zones: string[]) {
  const results = [];
  
  for (const zoneId of zones) {
    const sensorData = await getSensorData(zoneId);
    
    if (sensorData.environmental.length >= 10) {
      try {
        const input = transformerModelService.prepareTimeSeriesData(
          zoneId,
          sensorData.environmental,
          sensorData.radar
        );
        
        const output = await transformerModelService.requestPrediction(input);
        const prediction = transformerModelService.parsePredictionResult(zoneId, output);
        
        results.push({ zoneId, prediction, success: true });
      } catch (error) {
        results.push({ zoneId, error: error.message, success: false });
      }
    }
  }
  
  return results;
}
```

### Pattern 4: Continuous Monitoring

Update predictions periodically:

```typescript
class PredictionMonitor {
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  
  startMonitoring(zoneId: string, intervalMs: number = 60000) {
    const interval = setInterval(async () => {
      try {
        const sensorData = await getSensorData(zoneId);
        
        const input = transformerModelService.prepareTimeSeriesData(
          zoneId,
          sensorData.environmental,
          sensorData.radar
        );
        
        const output = await transformerModelService.requestPrediction(input);
        const prediction = transformerModelService.parsePredictionResult(zoneId, output);
        
        // Emit update event
        this.emit('prediction-updated', { zoneId, prediction });
        
        // Check for critical risk
        if (prediction.riskLevel === 'very-high') {
          this.emit('critical-alert', { zoneId, prediction });
        }
      } catch (error) {
        console.error(`Monitoring error for zone ${zoneId}:`, error);
      }
    }, intervalMs);
    
    this.intervals.set(zoneId, interval);
  }
  
  stopMonitoring(zoneId: string) {
    const interval = this.intervals.get(zoneId);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(zoneId);
    }
  }
}
```

## Configuration Examples

### Development Configuration

```json
{
  "transformerModel": {
    "enabled": false,
    "endpoint": "http://localhost:5000/api/predict",
    "timeout": 30000,
    "retryAttempts": 3,
    "confidenceThreshold": 0.7
  }
}
```

### Production Configuration

```json
{
  "transformerModel": {
    "enabled": true,
    "endpoint": "https://ml-api.example.com/api/predict",
    "apiKey": "your-production-api-key",
    "timeout": 60000,
    "retryAttempts": 5,
    "confidenceThreshold": 0.8
  }
}
```

## Error Handling

### Handle Network Errors

```typescript
try {
  const output = await transformerModelService.requestPrediction(input);
  const prediction = transformerModelService.parsePredictionResult(zoneId, output);
} catch (error) {
  if (error.message.includes('timeout')) {
    // Handle timeout
    console.error('Model request timed out');
  } else if (error.message.includes('connection')) {
    // Handle connection error
    console.error('Cannot connect to model server');
  } else {
    // Handle other errors
    console.error('Prediction error:', error);
  }
}
```

### Monitor Model Health

```typescript
setInterval(async () => {
  const health = await transformerModelService.checkModelHealth();
  
  if (!health.available) {
    console.warn('Transformer model is unavailable');
    // Switch to simulation mode
  } else if (health.latency > 10000) {
    console.warn('Model latency is high:', health.latency);
  }
}, 60000); // Check every minute
```

## Testing Integration

### Mock Transformer API

```typescript
// For testing, create a mock server
import express from 'express';

const mockServer = express();
mockServer.use(express.json());

mockServer.post('/api/predict', (req, res) => {
  const input = req.body;
  
  // Simulate processing delay
  setTimeout(() => {
    res.json({
      predictedTimestamp: Date.now() + 7 * 24 * 60 * 60 * 1000,
      confidence: 0.85,
      uncertaintyBounds: {
        lower: Date.now() + 5 * 24 * 60 * 60 * 1000,
        upper: Date.now() + 9 * 24 * 60 * 60 * 1000,
      },
      featureImportance: {
        temperature: 0.1,
        pressure: 0.1,
        soilMoisture: 0.15,
        vibration: 0.25,
        deformation: 0.3,
        rainfall: 0.1,
      },
      modelVersion: '1.0.0',
      processingTime: 1500,
    });
  }, 1000);
});

mockServer.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    uptime: 3600000,
  });
});

mockServer.listen(5000, () => {
  console.log('Mock Transformer API running on port 5000');
});
```

## Next Steps

1. **Deploy Model Server**: Set up the actual Transformer model API endpoint
2. **Configure Production**: Update configuration with production endpoint and API key
3. **Monitor Performance**: Track prediction accuracy and latency
4. **Optimize Features**: Refine feature extraction based on model feedback
5. **A/B Testing**: Compare Transformer predictions with simulation results

## Related Files

- `src/services/TransformerModelService.ts` - Main service implementation
- `src/services/TransformerModel.README.md` - Detailed documentation
- `src/services/test-transformer-model.ts` - Test suite
- `src/services/MLService.ts` - Existing ML service for zone risk
- `src/main/ipc-handlers.ts` - IPC communication handlers
