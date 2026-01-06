# Hardware Setup and Configuration Guide

## Table of Contents

1. [Overview](#overview)
2. [Hardware Requirements](#hardware-requirements)
3. [Environmental Module Setup](#environmental-module-setup)
4. [Radar Module Setup](#radar-module-setup)
5. [Network Configuration](#network-configuration)
6. [Module Deployment](#module-deployment)
7. [Calibration Procedures](#calibration-procedures)
8. [Troubleshooting Hardware](#troubleshooting-hardware)
9. [Maintenance](#maintenance)

## Overview

The Rockfall Prediction System integrates with two types of ESP32-based hardware modules:

1. **Environmental Module**: Monitors temperature, pressure, soil moisture, and motion
2. **Radar Module**: Detects rock deformation using SSR-Omni radar with servo sweep

Both modules communicate over WiFi using HTTP APIs and WebSocket connections.

## Hardware Requirements

### Environmental Module

#### Components

- **ESP32 Development Board** (ESP32-WROOM-32 or similar)
- **BMP280 Sensor**: Temperature and atmospheric pressure
- **MPU6500 Sensor**: 6-axis accelerometer and gyroscope
- **Soil Moisture Sensor**: Capacitive or resistive type
- **Power Supply**: 5V USB or battery pack
- **Weatherproof Enclosure**: IP65 rated or better

#### Wiring Diagram

```
ESP32 Pin Connections:
├── BMP280 (I2C)
│   ├── SDA → GPIO 21
│   ├── SCL → GPIO 22
│   ├── VCC → 3.3V
│   └── GND → GND
├── MPU6500 (I2C)
│   ├── SDA → GPIO 21
│   ├── SCL → GPIO 22
│   ├── VCC → 3.3V
│   └── GND → GND
└── Soil Moisture Sensor (Analog)
    ├── Signal → GPIO 34 (ADC1_CH6)
    ├── VCC → 3.3V
    └── GND → GND
```

### Radar Module

#### Components

- **ESP32 Development Board**
- **SG90 Servo Motor**: For radar sweep (0-180°)
- **HC-SR04 Ultrasonic Sensor**: Distance measurement
- **Rain Sensor**: Analog moisture detection
- **Power Supply**: 5V with sufficient current for servo (>1A recommended)
- **Weatherproof Enclosure**: IP65 rated or better

#### Wiring Diagram

```
ESP32 Pin Connections:
├── Servo Motor
│   ├── Signal → GPIO 13
│   ├── VCC → 5V (external power recommended)
│   └── GND → GND
├── HC-SR04 Ultrasonic
│   ├── Trigger → GPIO 12
│   ├── Echo → GPIO 14
│   ├── VCC → 5V
│   └── GND → GND
└── Rain Sensor (Analog)
    ├── Signal → GPIO 35 (ADC1_CH7)
    ├── VCC → 3.3V
    └── GND → GND
```

## Environmental Module Setup

### Step 1: Flash Firmware

1. **Download Firmware**:
   - Get the latest firmware from `esp32_environmental_clean/` directory
   - File: `esp32_environmental_clean.ino`

2. **Install Arduino IDE**:
   - Download from [arduino.cc](https://www.arduino.cc/en/software)
   - Install ESP32 board support:
     - File > Preferences
     - Add to "Additional Board Manager URLs":
       ```
       https://dl.espressif.com/dl/package_esp32_index.json
       ```
     - Tools > Board > Boards Manager
     - Search "ESP32" and install

3. **Install Required Libraries**:
   - Sketch > Include Library > Manage Libraries
   - Install:
     - `Adafruit BMP280 Library`
     - `Adafruit MPU6050` (or MPU6500 compatible)
     - `WiFi` (built-in)
     - `WebServer` (built-in)

4. **Configure WiFi Credentials**:
   ```cpp
   // In the .ino file, update these lines:
   const char* ssid = "YOUR_WIFI_SSID";
   const char* password = "YOUR_WIFI_PASSWORD";
   ```

5. **Upload Firmware**:
   - Connect ESP32 via USB
   - Select board: Tools > Board > ESP32 Dev Module
   - Select port: Tools > Port > (your COM port)
   - Click Upload button
   - Wait for "Done uploading" message

### Step 2: Verify Operation

1. **Open Serial Monitor**:
   - Tools > Serial Monitor
   - Set baud rate to 115200

2. **Check Output**:
   ```
   Connecting to WiFi...
   WiFi connected
   IP address: 192.168.1.100
   BMP280 initialized
   MPU6500 initialized
   HTTP server started
   ```

3. **Note the IP Address**: You'll need this to connect from the application

### Step 3: Test Sensors

1. **Test HTTP Endpoint**:
   - Open browser
   - Navigate to: `http://[ESP32_IP]/data`
   - Should see JSON response with sensor readings

2. **Verify Sensor Data**:
   ```json
   {
     "timestamp": 1234567890,
     "module": "environmental",
     "environmental": {
       "temperature_bmp": 22.5,
       "temperature_mpu": 22.3,
       "pressure": 1013.25,
       "soil_moisture": 450
     },
     "motion": {
       "accelerometer": [0.1, 0.2, 9.8],
       "gyroscope": [0.0, 0.0, 0.0]
     },
     "status": {
       "bmp_connected": true,
       "mpu_connected": true
     },
     "wifi_rssi": -45,
     "uptime": 12345
   }
   ```

### Step 4: Physical Installation

1. **Enclosure Preparation**:
   - Drill holes for sensors (ensure weatherproofing)
   - Install cable glands for power and sensors
   - Add desiccant pack to prevent moisture

2. **Sensor Mounting**:
   - **BMP280**: Inside enclosure, with vent hole for pressure
   - **MPU6500**: Firmly mounted to enclosure (for accurate motion detection)
   - **Soil Moisture**: Extended cable to insertion point in ground

3. **Power Connection**:
   - Use weatherproof power supply or battery pack
   - For battery: Consider solar panel for extended operation
   - Recommended: 5V 2A power supply or 10,000mAh battery

4. **Deployment Location**:
   - Mount on stable surface (rock face, post, or platform)
   - Ensure good WiFi signal strength (RSSI > -70 dBm)
   - Protect from direct water exposure
   - Accessible for maintenance

## Radar Module Setup

### Step 1: Flash Firmware

1. **Download Firmware**:
   - Get firmware from `esp32_radar_module/` directory
   - File: `esp32_radar_module.ino`

2. **Install Required Libraries**:
   - `ESP32Servo` library for servo control
   - `WiFi` (built-in)
   - `WebServer` (built-in)
   - `WebSocketsServer` library

3. **Configure WiFi**:
   ```cpp
   const char* ssid = "YOUR_WIFI_SSID";
   const char* password = "YOUR_WIFI_PASSWORD";
   ```

4. **Upload Firmware**: Same process as Environmental Module

### Step 2: Verify Operation

1. **Serial Monitor Output**:
   ```
   Connecting to WiFi...
   WiFi connected
   IP address: 192.168.1.101
   Servo initialized
   Ultrasonic sensor ready
   HTTP server started
   WebSocket server started on port 81
   ```

2. **Test HTTP Endpoint**:
   - Navigate to: `http://[ESP32_IP]/data`
   - Verify JSON response with radar data

3. **Test WebSocket**:
   - Use WebSocket client or browser console
   - Connect to: `ws://[ESP32_IP]:81`
   - Should receive real-time distance updates

### Step 3: Mechanical Assembly

1. **Servo Mount**:
   - Securely attach servo to mounting bracket
   - Ensure smooth rotation without obstruction
   - Verify 0-180° range of motion

2. **Ultrasonic Sensor Mount**:
   - Attach HC-SR04 to servo horn
   - Align sensor perpendicular to sweep plane
   - Secure with screws or strong adhesive
   - Ensure no wobble during sweep

3. **Rain Sensor Placement**:
   - Mount horizontally on top of enclosure
   - Exposed to rain but protected from direct impact
   - Angled slightly for water runoff

4. **Enclosure**:
   - Large enough for ESP32 and servo
   - Opening for servo/sensor assembly
   - Weatherproof seal around moving parts
   - Ventilation to prevent overheating

### Step 4: Calibration

1. **Servo Calibration**:
   - Power on module
   - Observe sweep motion
   - Adjust servo limits in code if needed:
     ```cpp
     #define SERVO_MIN_ANGLE 0
     #define SERVO_MAX_ANGLE 180
     ```

2. **Distance Calibration**:
   - Place known object at measured distance
   - Compare sensor reading to actual distance
   - Adjust calibration factor if needed:
     ```cpp
     float distance = duration * 0.034 / 2; // Speed of sound
     ```

3. **Rain Sensor Calibration**:
   - Note dry reading (typically 4095 for 12-bit ADC)
   - Apply water and note wet reading
   - Adjust thresholds in code:
     ```cpp
     #define RAIN_DRY_THRESHOLD 3500
     #define RAIN_WET_THRESHOLD 2000
     ```

## Network Configuration

### WiFi Setup

#### Option 1: Static IP (Recommended)

Configure static IP in ESP32 code:

```cpp
IPAddress local_IP(192, 168, 1, 100);
IPAddress gateway(192, 168, 1, 1);
IPAddress subnet(255, 255, 255, 0);
IPAddress primaryDNS(8, 8, 8, 8);

if (!WiFi.config(local_IP, gateway, subnet, primaryDNS)) {
  Serial.println("STA Failed to configure");
}
```

#### Option 2: DHCP with Reservation

1. Find ESP32 MAC address (printed in Serial Monitor)
2. Log into your router
3. Create DHCP reservation for the MAC address
4. Assign desired IP address

### Firewall Configuration

Ensure the following ports are accessible:

- **HTTP**: Port 80 (for data API)
- **WebSocket**: Port 81 (for real-time updates)

If using a firewall:
- Allow incoming connections from application computer
- Allow outgoing connections from ESP32 modules

### Network Troubleshooting

**Module won't connect to WiFi**:
- Verify SSID and password are correct
- Check WiFi signal strength at deployment location
- Ensure 2.4GHz WiFi is enabled (ESP32 doesn't support 5GHz)
- Try connecting to a mobile hotspot for testing

**Intermittent connections**:
- Check for WiFi interference
- Reduce distance to access point
- Use WiFi extender if needed
- Consider using directional antenna

## Module Deployment

### Pre-Deployment Checklist

- [ ] Firmware flashed and tested
- [ ] WiFi credentials configured
- [ ] Sensors verified working
- [ ] Enclosure weatherproofed
- [ ] Power supply tested
- [ ] IP address documented
- [ ] Mounting hardware prepared
- [ ] Safety equipment ready

### Deployment Procedure

1. **Site Survey**:
   - Identify optimal mounting location
   - Check WiFi signal strength
   - Assess environmental hazards
   - Plan cable routing

2. **Physical Installation**:
   - Mount enclosure securely
   - Install sensors in appropriate positions
   - Connect power supply
   - Verify all connections are weatherproof

3. **Power On and Test**:
   - Apply power to module
   - Wait for WiFi connection (LED indicator)
   - Test HTTP endpoint from laptop
   - Verify sensor readings are reasonable

4. **Application Connection**:
   - Open Rockfall Prediction System
   - Navigate to Configuration panel
   - Click "Add Module"
   - Enter IP address and zone assignment
   - Click "Test Connection"
   - If successful, click "Connect"

5. **Verification**:
   - Monitor data for 15-30 minutes
   - Verify readings are stable
   - Check connection status remains green
   - Document deployment details

### Deployment Best Practices

- **Environmental Module**:
  - Place in representative location for zone
  - Soil moisture sensor inserted 10-15cm deep
  - Protected from direct sunlight and rain
  - Stable mounting for accurate motion detection

- **Radar Module**:
  - Clear line of sight to rock face
  - Distance: 2-10 meters from target
  - Mounted on stable platform
  - Protected from weather but with clear sweep path

## Calibration Procedures

### Soil Moisture Calibration

Required for accurate moisture readings.

#### Dry Calibration

1. In application, select Environmental Module
2. Click "Calibrate Soil Sensor"
3. Select "Dry Calibration"
4. Remove sensor from soil
5. Ensure sensor is completely dry
6. Click "Start Calibration"
7. Wait 10 seconds for readings to stabilize
8. Click "Save Dry Value"

#### Wet Calibration

1. Select "Wet Calibration"
2. Submerge sensor in water (only the sensor, not electronics)
3. Click "Start Calibration"
4. Wait 10 seconds
5. Click "Save Wet Value"

#### Verification

- Dry reading should be ~3800-4095
- Wet reading should be ~1000-1500
- If values are outside this range, check wiring

### Temperature Calibration

Usually not required, but if readings seem off:

1. Compare BMP280 and MPU6500 temperatures
2. Should be within 1-2°C of each other
3. Compare to known accurate thermometer
4. If offset is consistent, note for reference
5. Contact support if offset is >5°C

### Accelerometer Calibration

For accurate motion detection:

1. Place module on level, stable surface
2. Let sit for 5 minutes
3. Z-axis should read ~9.8 m/s² (gravity)
4. X and Y axes should read ~0 m/s²
5. If significantly different, module may need firmware recalibration

### Radar Distance Calibration

1. Place known object at measured distance (e.g., 2.00 meters)
2. Note radar reading
3. Calculate error: `error = measured - actual`
4. If error is consistent, apply offset in application settings
5. Repeat at multiple distances to verify linearity

## Troubleshooting Hardware

### Environmental Module Issues

#### No sensor readings

**Symptoms**: All values show 0 or null

**Solutions**:
1. Check I2C connections (SDA, SCL)
2. Verify 3.3V power to sensors
3. Check Serial Monitor for initialization errors
4. Try different I2C pins if available
5. Test sensors individually with example sketches

#### Erratic accelerometer readings

**Symptoms**: Constant high values, random spikes

**Solutions**:
1. Ensure module is firmly mounted
2. Check for loose connections
3. Verify sensor is not damaged
4. Reduce vibration from external sources
5. Adjust sensitivity thresholds in application

#### Soil moisture always reads max/min

**Symptoms**: Stuck at 0% or 100%

**Solutions**:
1. Check sensor wiring
2. Verify sensor is not damaged (corrosion)
3. Recalibrate sensor
4. Try different ADC pin
5. Replace sensor if faulty

### Radar Module Issues

#### Servo not moving

**Symptoms**: No sweep motion, stuck at one angle

**Solutions**:
1. Check servo power (needs 5V, sufficient current)
2. Verify signal wire connection
3. Test servo with simple sketch
4. Check for mechanical obstruction
5. Replace servo if faulty

#### Inconsistent distance readings

**Symptoms**: Readings jump around, many null values

**Solutions**:
1. Check ultrasonic sensor alignment
2. Verify trigger and echo pins
3. Ensure target surface is reflective enough
4. Check for interference from other ultrasonics
5. Adjust timeout values in code

#### WebSocket disconnects

**Symptoms**: Connection drops frequently

**Solutions**:
1. Check WiFi signal strength
2. Reduce WebSocket update frequency
3. Verify router can handle WebSocket connections
4. Check for network congestion
5. Use HTTP polling as fallback

### General Issues

#### Module keeps rebooting

**Symptoms**: Frequent disconnections, uptime resets

**Solutions**:
1. Check power supply (needs stable 5V, >500mA)
2. Add capacitor across power pins (100µF)
3. Check for short circuits
4. Verify code doesn't have infinite loops
5. Monitor Serial output for crash messages

#### Poor WiFi signal

**Symptoms**: RSSI < -80 dBm, frequent disconnects

**Solutions**:
1. Move module closer to access point
2. Use WiFi extender or mesh network
3. Add external antenna to ESP32
4. Reduce obstacles between module and AP
5. Switch to less congested WiFi channel

#### High power consumption

**Symptoms**: Battery drains quickly

**Solutions**:
1. Implement deep sleep between readings
2. Reduce WiFi transmission power
3. Increase polling intervals
4. Disable unused sensors
5. Use larger battery or solar panel

## Maintenance

### Regular Maintenance Schedule

#### Weekly

- Check connection status in application
- Verify readings are within expected ranges
- Inspect for physical damage (if accessible)

#### Monthly

- Clean sensor surfaces (dust, debris)
- Check enclosure seals
- Verify mounting stability
- Test battery voltage (if battery powered)
- Recalibrate soil moisture sensor

#### Quarterly

- Full system test and calibration
- Replace desiccant packs
- Inspect all wiring and connections
- Update firmware if new version available
- Document any issues or anomalies

### Sensor Replacement

#### When to Replace

- Readings consistently out of range
- Physical damage visible
- Calibration doesn't improve accuracy
- Sensor age >2 years (environmental exposure)

#### Replacement Procedure

1. Power off module
2. Document current wiring
3. Disconnect old sensor
4. Connect new sensor (same wiring)
5. Power on and verify in Serial Monitor
6. Recalibrate if needed
7. Update deployment notes

### Firmware Updates

1. Download latest firmware from repository
2. Note current configuration (WiFi, calibration values)
3. Flash new firmware
4. Reconfigure WiFi and settings
5. Test all functionality
6. Redeploy if needed

### Winterization (Cold Climates)

- Use insulated enclosures
- Add heating element if temperature < -10°C
- Use cold-rated batteries
- Increase polling intervals to reduce power
- Monitor battery voltage more frequently

### Weatherproofing Maintenance

- Inspect seals and gaskets
- Reapply silicone sealant if needed
- Check cable glands for tightness
- Verify drainage holes are clear
- Replace damaged enclosures

---

For application configuration, see [USER-GUIDE.md](USER-GUIDE.md)  
For troubleshooting software issues, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)  
For development and customization, see [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md)
