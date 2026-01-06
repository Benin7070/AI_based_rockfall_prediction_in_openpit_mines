# ESP32 Physical Module Integration Testing Guide

This guide provides comprehensive instructions for testing the Rockfall Prediction System with physical ESP32 hardware modules.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Hardware Setup](#hardware-setup)
3. [Test Configuration](#test-configuration)
4. [Running Tests](#running-tests)
5. [Test Descriptions](#test-descriptions)
6. [Troubleshooting](#troubleshooting)
7. [Long-Running Stability Test](#long-running-stability-test)
8. [Reconnection Test](#reconnection-test)
9. [Multiple Module Test](#multiple-module-test)

## Prerequisites

### Hardware Requirements

1. **Environmental Module (ESP32)**
   - BMP280 temperature and pressure sensor
   - MPU6500 accelerometer and gyroscope
   - Soil moisture sensor
   - WiFi connectivity

2. **Radar Module (ESP32)**
   - Servo motor (for 0-180° sweep)
   - HC-SR04 ultrasonic distance sensor
   - Rain sensor
   - WiFi connectivity

3. **Network Setup**
   - Both modules must be on the same network as the test machine
   - Static IP addresses recommended for consistent testing
   - Network must allow HTTP communication on default ports

### Software Requirements

- Node.js and npm installed
- Project dependencies installed (`npm install`)
- ESP32 modules flashed with appropriate firmware
- Network access to ESP32 modules

## Hardware Setup

### 1. Environmental Module Setup

```
ESP32 Environmental Module Connections:
- BMP280: I2C (SDA, SCL)
- MPU6500: I2C (SDA, SCL)
- Soil Moisture: Analog pin A0
- Power: 5V USB or external power supply
```

**Verification Steps:**
1. Power on the module
2. Connect to WiFi (check serial monitor for IP address)
3. Test HTTP endpoint: `http://<module-ip>/data`
4. Verify JSON response contains environmental data

### 2. Radar Module Setup

```
ESP32 Radar Module Connections:
- Servo: PWM pin (typically GPIO 18)
- HC-SR04 Trigger: GPIO pin
- HC-SR04 Echo: GPIO pin
- Rain Sensor: Analog pin A0
- Power: 5V USB or external power supply
```

**Verification Steps:**
1. Power on the module
2. Connect to WiFi (check serial monitor for IP address)
3. Verify servo sweeps from 0° to 180°
4. Test HTTP endpoint: `http://<module-ip>/data`
5. Verify JSON response contains radar data

### 3. Network Configuration

**Find Module IP Addresses:**

Option 1: Check ESP32 Serial Monitor
```
Connecting to WiFi...
Connected! IP address: 192.168.1.100
```

Option 2: Use Network Scanner
```bash
# Windows
arp -a

# Linux/Mac
arp -a | grep esp
```

Option 3: Check Router DHCP Table
- Log into your router admin panel
- Look for devices named "ESP32" or similar

## Test Configuration

Edit `src/services/test-esp32-integration.ts` and update the configuration:

```typescript
const TEST_CONFIG = {
  // UPDATE THESE IP ADDRESSES
  ENVIRONMENTAL_MODULE_IP: '192.168.1.100', // Your environmental module IP
  RADAR_MODULE_IP: '192.168.1.101',         // Your radar module IP
  
  // Test zone configuration
  TEST_ZONE_ID: 'test-zone-1',
  TEST_ZONE_NAME: 'Integration Test Zone',
  
  // Test timeouts
  CONNECTION_TIMEOUT: 10000,      // 10 seconds
  DATA_COLLECTION_TIMEOUT: 30000, // 30 seconds
  STABILITY_TEST_DURATION: 60000, // 1 minute (change to 86400000 for 24 hours)
  
  // Enable/disable specific tests
  ENABLE_LONG_RUNNING_TEST: false,  // Set to true for 24+ hour test
  ENABLE_RECONNECTION_TEST: false,  // Set to true for power cycle test
  ENABLE_MULTIPLE_MODULE_TEST: false, // Set to true for multiple modules
};
```

## Running Tests

### Quick Test (Basic Functionality)

Run all basic tests (connection, data retrieval, calibration):

```bash
npm run test:esp32-integration
```

Or using ts-node directly:

```bash
npx ts-node src/services/test-esp32-integration.ts
```

### Run Specific Test Categories

```bash
# Test only environmental module
npx ts-node src/services/test-esp32-integration.ts --grep "environmental"

# Test only radar module
npx ts-node src/services/test-esp32-integration.ts --grep "radar"

# Test only calibration
npx ts-node src/services/test-esp32-integration.ts --grep "calibration"
```

### Enable Optional Tests

Edit the configuration to enable optional tests:

```typescript
// For 24-hour stability test
ENABLE_LONG_RUNNING_TEST: true,
STABILITY_TEST_DURATION: 86400000, // 24 hours

// For reconnection test (requires manual power cycling)
ENABLE_RECONNECTION_TEST: true,

// For multiple module test
ENABLE_MULTIPLE_MODULE_TEST: true,
```

## Test Descriptions

### Test 1: Environmental Module Connection

**Purpose:** Verify that the system can establish a connection to the environmental module.

**What it tests:**
- HTTP connectivity to module
- Module response validation
- Connection status tracking
- Latency measurement

**Expected output:**
```
[TEST] Environmental Module Connection
Connecting to: 192.168.1.100
✓ Connected successfully
  Status: connected
  Latency: 45ms
```

**Requirements tested:** 2.2, 9.1

---

### Test 2: Radar Module Connection

**Purpose:** Verify that the system can establish a connection to the radar module.

**What it tests:**
- HTTP connectivity to module
- Module response validation
- Connection status tracking
- Latency measurement

**Expected output:**
```
[TEST] Radar Module Connection
Connecting to: 192.168.1.101
✓ Connected successfully
  Status: connected
  Latency: 38ms
```

**Requirements tested:** 3.2, 9.1

---

### Test 3: Environmental Data Retrieval

**Purpose:** Verify continuous data collection from environmental sensors.

**What it tests:**
- Data polling at 1-second intervals
- Data format validation
- Sensor value ranges
- Data consistency
- All sensors responding (BMP280, MPU6500, soil moisture)

**Expected output:**
```
[TEST] Environmental Data Retrieval
Collecting 10 data samples...
  Sample 1/10: Temp=22.3°C, Pressure=1013.2hPa, Moisture=2048
  Sample 2/10: Temp=22.4°C, Pressure=1013.1hPa, Moisture=2050
  ...
✓ Successfully collected and validated 10 samples
```

**Requirements tested:** 2.3

---

### Test 4: Radar Data Retrieval

**Purpose:** Verify continuous data collection from radar module.

**What it tests:**
- Data polling at 500ms intervals
- Radar sweep functionality
- Distance measurements
- Rain sensor readings
- Servo operation

**Expected output:**
```
[TEST] Radar Data Retrieval
Collecting 20 radar samples...
  Sample 1/20: Angle=45°, Distance=125cm, Scanning=true
  Sample 2/20: Angle=50°, Distance=128cm, Scanning=true
  ...
✓ Successfully collected and validated 20 samples
```

**Requirements tested:** 3.3

---

### Test 5: Sensor Calibration

**Purpose:** Verify soil moisture sensor calibration functionality.

**What it tests:**
- Dry calibration command
- Wet calibration command
- Calibration persistence
- Post-calibration data accuracy

**Expected output:**
```
[TEST] Sensor Calibration
Testing dry calibration...
✓ Dry calibration successful
Testing wet calibration...
✓ Wet calibration successful
  Current moisture reading: 2048
✓ Calibration completed and verified
```

**Requirements tested:** 9.2

---

### Test 6: Long-Running Stability Test (Optional)

**Purpose:** Verify system stability over extended periods (24+ hours).

**What it tests:**
- Connection stability
- Data collection reliability
- Memory leaks
- Error recovery
- Performance degradation

**Duration:** Configurable (default: 1 minute, recommended: 24 hours)

**Expected output:**
```
[TEST] Long-running Stability Test
Duration: 86400 seconds
Starting stability test...
[1m] Env: 60 success, 0 failures | Radar: 120 success, 0 failures
[2m] Env: 120 success, 0 failures | Radar: 240 success, 0 failures
...
[1440m] Env: 86400 success, 12 failures | Radar: 172800 success, 8 failures

--- Stability Test Results ---
Environmental Module:
  Success: 86400, Failures: 12
  Success Rate: 99.99%
  Avg Latency: 42.35ms
Radar Module:
  Success: 172800, Failures: 8
  Success Rate: 99.99%
  Avg Latency: 38.12ms
✓ Stability test passed (>95% success rate)
```

**Requirements tested:** 10.3

---

### Test 7: Reconnection Logic (Optional)

**Purpose:** Verify automatic reconnection after module power cycle.

**What it tests:**
- Connection loss detection
- Automatic reconnection attempts
- Exponential backoff
- Data flow resumption

**Manual steps required:**
1. Test starts with module connected
2. Prompt to power OFF module (10 seconds)
3. System detects disconnection
4. Prompt to power ON module
5. System automatically reconnects
6. Data flow resumes

**Expected output:**
```
[TEST] Reconnection Logic (Power Cycle)
⚠️  This test requires manual intervention
1. Verifying initial connection...
✓ Initial connection verified

2. Please POWER OFF the environmental module now
   Waiting 10 seconds for you to disconnect power...
3. Verifying disconnection...
✓ Disconnection detected

4. Please POWER ON the environmental module now
   Waiting for automatic reconnection...
✓ Reconnection successful after 8.3s
5. Verifying data flow...
✓ Data flow resumed successfully
✓ Reconnection test passed
```

**Requirements tested:** 10.3

---

### Test 8: Multiple Module Deployments (Optional)

**Purpose:** Verify simultaneous operation of multiple modules.

**What it tests:**
- Concurrent connections
- Parallel data collection
- Resource management
- No interference between modules

**Expected output:**
```
[TEST] Multiple Module Deployments
Testing 2 modules simultaneously
Connecting all modules...
  ✓ Connected environmental module: env-multi-1
  ✓ Connected radar module: radar-multi-1

Collecting data from all modules...
  Iteration 1/10: All modules responding
  Iteration 2/10: All modules responding
  ...
✓ Multiple module test passed
```

**Requirements tested:** 2.2, 2.3, 3.2, 3.3

---

## Troubleshooting

### Connection Failures

**Problem:** `Connection failed` or `ECONNREFUSED`

**Solutions:**
1. Verify module is powered on
2. Check module IP address is correct
3. Verify module is on same network
4. Check firewall settings
5. Test with curl: `curl http://<module-ip>/data`

### Invalid Data Format

**Problem:** `Invalid environmental/radar data format`

**Solutions:**
1. Verify ESP32 firmware is up to date
2. Check module serial output for errors
3. Test endpoint manually and verify JSON structure
4. Ensure all sensors are properly connected

### Sensor Not Connected

**Problem:** `BMP280 sensor not connected` or similar

**Solutions:**
1. Check physical sensor connections
2. Verify I2C wiring (SDA, SCL)
3. Check sensor power supply
4. Test sensor with Arduino IDE examples
5. Check ESP32 serial monitor for sensor initialization errors

### Timeout Errors

**Problem:** `Request timeout` or slow responses

**Solutions:**
1. Increase `CONNECTION_TIMEOUT` in config
2. Check network congestion
3. Verify WiFi signal strength (check `wifi_rssi` in data)
4. Move module closer to WiFi router
5. Check for interference from other devices

### Calibration Failures

**Problem:** `Failed to calibrate soil sensor`

**Solutions:**
1. Verify module supports calibration endpoint
2. Check ESP32 firmware includes calibration code
3. Ensure sensor is properly connected
4. Try manual calibration via curl: `curl -X POST http://<module-ip>/calibrate -d '{"type":"dry"}'`

## Long-Running Stability Test

### Setup for 24-Hour Test

1. **Prepare Environment:**
   - Ensure stable power supply (UPS recommended)
   - Stable network connection
   - Adequate ventilation for modules
   - Dedicated test machine (not your development machine)

2. **Configure Test:**
   ```typescript
   ENABLE_LONG_RUNNING_TEST: true,
   STABILITY_TEST_DURATION: 86400000, // 24 hours
   ```

3. **Run Test:**
   ```bash
   # Run in background with logging
   npx ts-node src/services/test-esp32-integration.ts > stability-test.log 2>&1 &
   
   # Monitor progress
   tail -f stability-test.log
   ```

4. **Monitor During Test:**
   - Check log file periodically
   - Monitor system resources (CPU, memory)
   - Check module temperatures
   - Verify network stability

### Success Criteria

- **Success Rate:** ≥95% for both modules
- **Average Latency:** <100ms
- **No Memory Leaks:** Stable memory usage throughout test
- **No Crashes:** System remains operational for full duration

## Reconnection Test

### Setup

1. **Enable Test:**
   ```typescript
   ENABLE_RECONNECTION_TEST: true,
   ```

2. **Prepare for Manual Intervention:**
   - Have physical access to module power
   - Be ready to power cycle on command
   - Ensure you can power on/off quickly

### Procedure

1. Test verifies initial connection
2. **YOU POWER OFF** the module when prompted
3. Test detects disconnection
4. **YOU POWER ON** the module when prompted
5. Test verifies automatic reconnection
6. Test verifies data flow resumes

### Success Criteria

- Disconnection detected within 5 seconds
- Reconnection successful within 60 seconds
- Data flow resumes immediately after reconnection
- No manual intervention required for reconnection

## Multiple Module Test

### Setup

1. **Hardware Requirements:**
   - At least 2 ESP32 modules (1 environmental, 1 radar)
   - Or multiple modules of same type with different IPs

2. **Configure Additional Modules:**
   ```typescript
   ENABLE_MULTIPLE_MODULE_TEST: true,
   
   // If you have more modules, add them to the test code:
   const modules = [
     { id: 'env-1', type: 'environmental', ip: '192.168.1.100' },
     { id: 'env-2', type: 'environmental', ip: '192.168.1.102' },
     { id: 'radar-1', type: 'radar', ip: '192.168.1.101' },
     { id: 'radar-2', type: 'radar', ip: '192.168.1.103' },
   ];
   ```

### Success Criteria

- All modules connect successfully
- All modules respond to simultaneous requests
- No data corruption or mixing between modules
- Performance remains acceptable with multiple modules

## Test Results Interpretation

### Success Rate Thresholds

- **95-100%:** Excellent - Production ready
- **90-95%:** Good - Minor issues, investigate failures
- **85-90%:** Fair - Significant issues, needs improvement
- **<85%:** Poor - Not production ready

### Latency Thresholds

- **<50ms:** Excellent
- **50-100ms:** Good
- **100-200ms:** Acceptable
- **>200ms:** Poor - Check network/hardware

### Common Failure Patterns

1. **Intermittent Failures:**
   - Usually network-related
   - Check WiFi signal strength
   - Consider using wired Ethernet adapter for ESP32

2. **Gradual Degradation:**
   - May indicate memory leak
   - Check ESP32 firmware
   - Monitor heap usage on ESP32

3. **Periodic Failures:**
   - May indicate interference
   - Check for other devices on same frequency
   - Consider changing WiFi channel

## Continuous Integration

### Automated Testing

For CI/CD pipelines, you can run basic tests automatically:

```yaml
# .github/workflows/esp32-integration.yml
name: ESP32 Integration Tests

on:
  schedule:
    - cron: '0 0 * * *'  # Daily at midnight

jobs:
  test:
    runs-on: self-hosted  # Requires self-hosted runner with ESP32 access
    steps:
      - uses: actions/checkout@v2
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '18'
      - name: Install dependencies
        run: npm install
      - name: Run ESP32 Integration Tests
        run: npm run test:esp32-integration
        env:
          ESP32_ENV_IP: ${{ secrets.ESP32_ENV_IP }}
          ESP32_RADAR_IP: ${{ secrets.ESP32_RADAR_IP }}
```

## Reporting Issues

When reporting integration test failures, include:

1. **Test Configuration:**
   - Module IP addresses
   - Firmware versions
   - Network setup

2. **Test Output:**
   - Complete console output
   - Error messages
   - Stack traces

3. **Module Information:**
   - ESP32 serial monitor output
   - Sensor connection status
   - WiFi signal strength

4. **Environment:**
   - Network topology
   - Power supply details
   - Physical setup (distances, obstacles)

5. **Reproducibility:**
   - Steps to reproduce
   - Frequency of failure
   - Conditions when it occurs

## Next Steps

After successful integration testing:

1. ✅ Verify all tests pass
2. ✅ Document any hardware-specific quirks
3. ✅ Update configuration for production deployment
4. ✅ Set up monitoring and alerting
5. ✅ Train operators on system behavior
6. ✅ Establish maintenance procedures

## References

- [Hardware Setup Guide](../../docs/HARDWARE-SETUP.md)
- [API Documentation](../../docs/API-DOCUMENTATION.md)
- [Troubleshooting Guide](../../docs/TROUBLESHOOTING.md)
- [Developer Guide](../../docs/DEVELOPER-GUIDE.md)
