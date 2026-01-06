# DataProcessingService

## Overview

The `DataProcessingService` provides a comprehensive real-time data processing pipeline for sensor data from ESP32 modules. It handles validation, sanitization, anomaly detection, and advanced calculations for both environmental and radar sensor data.

## Key Features

### 1. Data Validation
- Validates all incoming sensor readings against predefined ranges
- Checks for out-of-range values in temperature, pressure, moisture, accelerometer, gyroscope, and radar data
- Identifies invalid or corrupted data packets

### 2. Data Sanitization
- Clamps out-of-range values to acceptable limits
- Filters invalid readings from radar distance arrays
- Ensures data integrity before storage and processing

### 3. Anomaly Detection
- Detects unusual patterns in sensor readings
- Identifies rapid changes in temperature, pressure, and distance
- Monitors sensor connectivity status
- Checks against user-configured thresholds
- Flags heavy rain conditions that may affect radar readings

### 4. Vibration Magnitude Calculation
- Calculates 3D vibration magnitude from accelerometer data
- Uses Euclidean distance formula: `sqrt(x² + y² + z²)`
- Detects high vibration events that may indicate instability

### 5. Deformation Rate Calculation
- Establishes baseline distances for each radar angle
- Calculates deformation by comparing current distances to baseline
- Tracks rock movement over time
- Negative values indicate movement toward sensor (concerning)
- Positive values indicate movement away from sensor

### 6. Data Aggregation for ML
- Aggregates data over configurable time windows
- Calculates statistical measures (average, min, max)
- Prepares data in format suitable for ML model input
- Includes vibration events, deformation rates, and environmental trends

## Usage

### Initialization

```typescript
import { DataProcessingService } from './services/DataProcessingService';
import { DataService } from './services/DataService';

const dataService = DataService.getInstance({ databasePath: './data/rockfall.db' });
const processingService = new DataProcessingService(dataService);
```

### Processing Environmental Data

```typescript
const processedData = processingService.processEnvironmentalData(
  deploymentId,
  rawEnvironmentalData,
  moduleConfiguration
);

console.log('Vibration Magnitude:', processedData.processed.vibrationMagnitude);
console.log('Is Anomaly:', processedData.processed.isAnomaly);
console.log('Anomaly Reasons:', processedData.processed.anomalyReasons);
```

### Processing Radar Data

```typescript
const processedData = processingService.processRadarData(
  deploymentId,
  rawRadarData,
  moduleConfiguration
);

console.log('Deformation Rate:', processedData.processed.deformationRate);
console.log('Average Distance:', processedData.processed.averageDistance);
console.log('Is Anomaly:', processedData.processed.isAnomaly);
```

### Aggregating Data for ML Models

```typescript
// Aggregate last 60 minutes of data
const aggregated = processingService.aggregateDataForML(deploymentId, 60);

if (aggregated) {
  console.log('Environmental Stats:', aggregated.environmental);
  console.log('Radar Stats:', aggregated.radar);
  
  // Pass to ML service for prediction
  mlService.predictRockfallTiming(zoneId, aggregated);
}
```

### Managing Baselines

```typescript
// Reset baseline after maintenance or recalibration
processingService.resetBaseline(deploymentId);

// Clear all history for a deployment
processingService.clearHistory(deploymentId);

// Get processing statistics
const stats = processingService.getStatistics(deploymentId);
console.log('Samples collected:', stats);
```

### Customizing Thresholds

```typescript
// Update validation rules
processingService.updateValidationRules({
  temperature: { min: -30, max: 70 },
  vibration: { min: -40000, max: 40000 }
});

// Update anomaly detection thresholds
processingService.updateAnomalyThresholds({
  vibrationMagnitude: 1500,
  deformationRate: 3,
  temperatureChange: 15
});
```

## Integration with HardwareService

The DataProcessingService should be integrated into the HardwareService polling loop:

```typescript
// In HardwareService
private async pollAndProcess(moduleId: string): Promise<void> {
  const connection = this.connections.get(moduleId);
  if (!connection) return;

  let rawData: EnvironmentalData | RadarData | null = null;
  
  if (connection.type === 'environmental') {
    rawData = await this.fetchEnvironmentalData(moduleId);
    if (rawData) {
      // Process the data
      const processed = this.processingService.processEnvironmentalData(
        moduleId,
        rawData,
        connection.configuration
      );
      
      // Store processed data
      this.storeProcessedData(moduleId, processed);
      
      // Notify callbacks with processed data
      this.notifyDataReceived(moduleId, processed);
    }
  } else if (connection.type === 'radar') {
    rawData = await this.fetchRadarData(moduleId);
    if (rawData) {
      // Process the data
      const processed = this.processingService.processRadarData(
        moduleId,
        rawData,
        connection.configuration
      );
      
      // Store processed data
      this.storeProcessedData(moduleId, processed);
      
      // Notify callbacks with processed data
      this.notifyDataReceived(moduleId, processed);
    }
  }
}
```

## Data Flow

```
Raw Sensor Data
      ↓
  Validation
      ↓
  Sanitization
      ↓
  Calculations (Vibration/Deformation)
      ↓
  Anomaly Detection
      ↓
  History Storage
      ↓
  Processed Data Output
      ↓
  [Database Storage | UI Updates | ML Input]
```

## Validation Rules

### Environmental Data
- **Temperature**: -40°C to 85°C
- **Pressure**: 30,000 Pa to 110,000 Pa
- **Soil Moisture**: 0 to 4095 (ADC range)
- **Accelerometer**: -32,768 to 32,767 (16-bit signed)
- **Gyroscope**: -32,768 to 32,767 (16-bit signed)

### Radar Data
- **Angle**: 0° to 180°
- **Distance**: 2 cm to 400 cm
- **Rain Percentage**: 0% to 100%

## Anomaly Detection Thresholds

### Default Thresholds
- **Vibration Magnitude**: 1000 (arbitrary units)
- **Temperature Change**: 10°C per reading
- **Pressure Change**: 5000 Pa per reading
- **Deformation Rate**: 5 cm
- **Distance Change**: 50 cm per reading

These thresholds can be customized based on site-specific conditions and requirements.

## Deformation Calculation Details

### Baseline Establishment
1. Collects first 10 samples at each angle
2. Calculates average distance as baseline
3. Stores baseline per angle (0-180°)

### Deformation Calculation
- **Deformation = Current Distance - Baseline Distance**
- Negative values: Rock moving toward sensor (concerning)
- Positive values: Rock moving away from sensor
- Tracked per angle for detailed spatial analysis

### Rate Calculation
- Deformation rate is in cm per reading
- Can be converted to cm/hour using polling interval
- Example: 500ms polling = 7200 readings/hour
- If deformation = 0.1 cm/reading → 720 cm/hour

## History Management

- Maintains last 100 samples per deployment
- Automatically removes oldest samples when limit reached
- Used for trend analysis and anomaly detection
- Can be cleared manually when needed

## Error Handling

- All processing errors are caught and logged
- Returns data with error flag if processing fails
- Continues operation even with partial failures
- Logs anomalies for review and analysis

## Performance Considerations

- In-memory history storage for fast access
- Efficient calculations using native JavaScript Math
- Minimal overhead per data point
- Suitable for real-time processing at 500ms intervals

## Future Enhancements

1. **Machine Learning Integration**
   - Train anomaly detection models on historical data
   - Adaptive thresholds based on site conditions
   - Predictive anomaly detection

2. **Advanced Calculations**
   - Frequency analysis of vibration data
   - Spatial deformation mapping
   - Correlation analysis between sensors

3. **Data Quality Metrics**
   - Calculate data quality scores
   - Track sensor reliability over time
   - Identify degrading sensors

4. **Real-time Alerts**
   - Trigger alerts directly from processing pipeline
   - Configurable alert rules
   - Multi-level alert severity
