# Rockfall Prediction System - User Guide

## Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [User Interface Overview](#user-interface-overview)
4. [Mine Map View](#mine-map-view)
5. [Sensor Dashboard](#sensor-dashboard)
6. [Risk Predictions](#risk-predictions)
7. [Configuration Panel](#configuration-panel)
8. [Alert Management](#alert-management)
9. [Data Export](#data-export)
10. [System Health Monitoring](#system-health-monitoring)
11. [Best Practices](#best-practices)

## Introduction

The Rockfall Prediction System is designed to help mine safety managers and operators monitor and predict rockfall events in open pit mines. The system uses a two-stage approach:

1. **Zone Risk Identification**: Machine learning models identify high-risk zones
2. **Real-Time Monitoring**: ESP32 sensor modules provide continuous monitoring and timing predictions

This guide will walk you through all features and workflows of the application.

## Getting Started

### First Launch

When you first launch the application, you'll be greeted with a **Setup Wizard** that guides you through:

1. **Welcome Screen**: Overview of the setup process
2. **Zone Configuration**: Define monitoring zones on the mine map
3. **Module Discovery**: (Optional) Connect ESP32 hardware modules
4. **Configuration Review**: Confirm settings and complete setup

### Initial Configuration

#### Step 1: Define Zones

1. Click on the map to create zone boundaries
2. Name each zone (e.g., "North Wall", "East Bench")
3. Set initial risk thresholds for each zone
4. Save zone configuration

#### Step 2: Connect Modules (Optional)

If you have ESP32 hardware modules:

1. Power on your ESP32 modules
2. Note their IP addresses (displayed on module or from router)
3. In the wizard, click "Add Module"
4. Enter IP address and test connection
5. Assign module to a zone

You can skip this step and add modules later from the Configuration panel.

## User Interface Overview

The application has four main views accessible from the top navigation:

### Navigation Tabs

- **Map**: Interactive mine map with zone risk visualization
- **Sensors**: Real-time sensor data and historical trends
- **Predictions**: Risk assessments and predicted events
- **Configuration**: Module management and system settings

### Header Elements

- **System Status**: Overall system health indicator
- **Active Alerts**: Count of unacknowledged alerts
- **Connection Status**: Number of connected modules
- **Current Time**: System timestamp

### Sidebar

- **Zone List**: Quick access to all defined zones
- **Quick Actions**: Common tasks and shortcuts
- **Recent Alerts**: Latest system notifications

## Mine Map View

### Overview

The Mine Map view displays an interactive map of your mine site with color-coded risk zones.

### Risk Level Colors

- **Green**: Safe - No significant risk detected
- **Yellow**: Low Risk - Monitor conditions
- **Orange**: Medium Risk - Increased monitoring recommended
- **Red**: High Risk - Deploy sensors and monitor closely
- **Dark Red**: Very High Risk - Critical condition, immediate action required

### Interacting with the Map

#### Viewing Zone Details

1. Click on any zone polygon
2. A popup displays:
   - Zone name
   - Current risk level and score
   - Last assessment time
   - Deployed sensors (if any)
   - Quick actions (Deploy Sensor, View Details)

#### Map Controls

- **Zoom**: Use mouse wheel or +/- buttons
- **Pan**: Click and drag to move around
- **Reset View**: Click home button to return to default view
- **Legend**: Toggle legend visibility with legend button

#### Sensor Markers

- **Blue Marker**: Environmental module deployed
- **Purple Marker**: Radar module deployed
- **Gray Marker**: Module disconnected or inactive

Click on a marker to view module status and quick actions.

### Zone Actions

From the zone popup or sidebar:

- **Assess Risk**: Trigger ML risk assessment for the zone
- **Deploy Sensor**: Add a new sensor module to the zone
- **View History**: See historical risk assessments
- **Export Data**: Export zone-specific data

## Sensor Dashboard

### Overview

The Sensor Dashboard provides real-time monitoring of all deployed sensor modules.

### Environmental Module Display

#### Temperature Readings

- **BMP280 Temperature**: Ambient temperature from pressure sensor
- **MPU6500 Temperature**: Temperature from motion sensor
- **Trend Chart**: Historical temperature over last 24 hours

#### Atmospheric Pressure

- **Current Reading**: Pressure in hPa
- **Trend Indicator**: Rising, falling, or stable
- **Historical Chart**: Pressure trends

#### Soil Moisture

- **Moisture Level**: Percentage (0-100%)
- **Status**: Dry, Moderate, Wet
- **Calibration**: Access calibration controls

#### Motion Sensors

**Accelerometer (X, Y, Z)**:
- Real-time acceleration values
- Magnitude calculation
- Vibration detection threshold indicator

**Gyroscope (X, Y, Z)**:
- Angular velocity readings
- Rotation detection
- Stability indicator

### Radar Module Display

#### Radar Sweep Visualization

- **Polar Chart**: 180° sweep visualization
- **Current Angle**: Real-time servo position
- **Distance Readings**: Color-coded by distance
- **Animation**: Live sweep animation when scanning

#### Deformation Detection

- **Rate of Change**: mm/hour deformation rate
- **Cumulative Deformation**: Total movement detected
- **Alert Threshold**: Visual indicator when exceeded

#### Rain Sensor

- **Wetness Percentage**: 0-100% moisture level
- **Status**: Dry, Light Rain, Moderate Rain, Heavy Rain
- **Impact on Predictions**: How rain affects risk assessment

### Connection Status

Each module displays:

- **Status Indicator**: Green (connected), Yellow (connecting), Red (disconnected)
- **Last Seen**: Time since last successful data fetch
- **Signal Strength**: WiFi RSSI value
- **Latency**: Response time in milliseconds

### Historical Trends

Click "View Trends" to see:

- **Time Range Selector**: 1 hour, 6 hours, 24 hours, 7 days, 30 days
- **Multi-Sensor Charts**: Compare multiple sensors
- **Export Chart Data**: Download chart data as CSV

## Risk Predictions

### Overview

The Risk Predictions view displays ML-generated predictions for potential rockfall events.

### Prediction Display

For each zone with a prediction:

#### Predicted Event

- **Date and Time**: When rockfall is predicted to occur
- **Confidence Interval**: Range of possible times (e.g., ±6 hours)
- **Confidence Score**: Model confidence (0-100%)

#### Risk Categorization

- **Risk Level**: Low, Medium, High, or Very High
- **Risk Score**: Numerical score (0-100)
- **Time to Event**: Countdown to predicted time

#### Contributing Factors

Visual breakdown of factors influencing the prediction:

- **Deformation**: Rock movement rate
- **Vibration**: Seismic activity level
- **Moisture**: Soil and rock moisture content
- **Weather**: Environmental conditions

Each factor shows:
- Current value
- Contribution percentage to overall risk
- Trend indicator

#### Recommended Actions

Based on risk level, the system suggests:

**Low Risk**:
- Continue routine monitoring
- Review data weekly

**Medium Risk**:
- Increase monitoring frequency
- Prepare contingency plans
- Review safety protocols

**High Risk**:
- Deploy additional sensors
- Increase inspection frequency
- Restrict access to affected areas
- Alert safety personnel

**Very High Risk**:
- Immediate evacuation of affected areas
- Emergency response activation
- Continuous monitoring
- Notify all stakeholders

### Prediction History

View past predictions and outcomes:

1. Click "View History" button
2. Timeline shows all predictions for the zone
3. Color-coded by accuracy:
   - Green: Accurate prediction
   - Yellow: Partially accurate
   - Red: Inaccurate (false positive/negative)

### Managing Predictions

- **Acknowledge**: Mark prediction as reviewed
- **Add Notes**: Attach observations or actions taken
- **Export**: Download prediction details
- **Share**: Generate report for stakeholders

## Configuration Panel

### Module Management

#### Adding a New Module

1. Click "Add Module" button
2. Select module type:
   - Environmental Module
   - Radar Module
3. Enter configuration:
   - **IP Address**: Module's network address
   - **Zone Assignment**: Which zone to monitor
   - **Polling Interval**: Data fetch frequency (default recommended)
4. Click "Test Connection"
5. If successful, click "Connect"

#### Module Configuration

For each connected module:

**Environmental Module**:
- Polling interval (default: 1000ms)
- Temperature thresholds
- Vibration thresholds
- Soil moisture calibration

**Radar Module**:
- Polling interval (default: 500ms)
- Scan range (0-180°)
- Deformation threshold
- Rain sensitivity

#### Calibrating Soil Moisture Sensor

1. Select environmental module
2. Click "Calibrate Soil Sensor"
3. Follow on-screen instructions:
   - **Dry Calibration**: Sensor in dry air
   - **Wet Calibration**: Sensor in water
4. Save calibration values

#### Module Actions

- **Reconnect**: Attempt to reconnect disconnected module
- **Edit**: Modify module configuration
- **Remove**: Disconnect and remove module
- **View Logs**: See module communication logs

### System Configuration

#### Alert Settings

- **Enable Audio Alerts**: Play sound for critical alerts
- **Enable Notifications**: Show system notifications
- **Alert Thresholds**: Configure when alerts trigger
- **Quiet Hours**: Disable non-critical alerts during specified times

#### Data Management

- **Auto-Archive**: Enable automatic data archival
- **Archive Interval**: How often to archive (default: daily)
- **Retention Period**: How long to keep data (default: 90 days)
- **Storage Location**: Where to save archived data

#### ML Model Settings

- **Simulation Mode**: Use simulated ML models (for testing)
- **Model Endpoint**: URL for external ML service
- **Confidence Threshold**: Minimum confidence for predictions (default: 0.7)
- **Update Frequency**: How often to run predictions

#### Display Settings

- **Theme**: Light or Dark mode
- **Map Style**: Choose base map appearance
- **Chart Colors**: Customize visualization colors
- **Units**: Metric or Imperial

### Backup and Restore

#### Creating a Backup

1. Go to Configuration > Backup
2. Click "Create Backup"
3. Choose backup location
4. Backup includes:
   - Zone configurations
   - Module settings
   - Historical data (optional)
   - System preferences

#### Restoring from Backup

1. Go to Configuration > Restore
2. Click "Select Backup File"
3. Choose backup file (.zip)
4. Select what to restore
5. Click "Restore"
6. Application will restart

## Alert Management

### Alert Types

#### Threshold Exceeded

Triggered when sensor readings exceed configured thresholds:
- High temperature
- Excessive vibration
- Rapid deformation
- Low pressure (potential instability)

#### Critical Prediction

Triggered when:
- Risk level reaches High or Very High
- Predicted event within 24 hours
- Confidence score above threshold

#### Connection Lost

Triggered when:
- Module becomes unresponsive
- Connection timeout
- Network issues detected

#### System Error

Triggered for:
- Database errors
- Service failures
- Resource constraints

### Alert Panel

Access alerts from:
- Header alert icon (shows count)
- Sidebar "Recent Alerts" section
- Dedicated Alerts view

### Alert Details

Each alert shows:
- **Timestamp**: When alert was triggered
- **Severity**: Info, Warning, or Critical
- **Zone/Module**: Affected area or device
- **Message**: Description of the alert
- **Details**: Additional context
- **Actions**: Recommended responses

### Managing Alerts

#### Acknowledging Alerts

1. Click on alert
2. Review details
3. Click "Acknowledge"
4. (Optional) Add notes about actions taken

#### Filtering Alerts

- **By Severity**: Show only Critical, Warning, or Info
- **By Type**: Filter by alert category
- **By Zone**: Show alerts for specific zones
- **By Status**: Acknowledged or Unacknowledged

#### Alert History

View past alerts:
- Date range selector
- Search functionality
- Export to CSV
- Generate alert reports

## Data Export

### Exporting Sensor Data

1. Navigate to Configuration > Data Export
2. Select data type:
   - Environmental readings
   - Radar readings
   - Predictions
   - System logs
3. Choose date range
4. Select zones/modules (or all)
5. Choose format:
   - CSV (for spreadsheets)
   - JSON (for programmatic access)
6. Click "Export"

### Export Options

#### Date Range

- Last hour
- Last 24 hours
- Last 7 days
- Last 30 days
- Custom range

#### Data Filtering

- Specific zones only
- Specific modules only
- Specific sensor types
- Include/exclude errors

#### File Format

**CSV Format**:
- Headers included
- Timestamp in ISO format
- One reading per row
- Compatible with Excel, Google Sheets

**JSON Format**:
- Structured data
- Nested objects for complex data
- Includes metadata
- Suitable for analysis tools

### Scheduled Exports

Set up automatic exports:

1. Go to Configuration > Scheduled Exports
2. Click "Add Schedule"
3. Configure:
   - Frequency (daily, weekly, monthly)
   - Time of day
   - Data types to include
   - Export location
4. Enable schedule

## System Health Monitoring

### Health Dashboard

Access from Configuration > System Health

### Module Health

For each connected module:

- **Connectivity**: Connection status and uptime
- **Signal Strength**: WiFi RSSI with quality indicator
- **Response Time**: Average latency
- **Error Rate**: Percentage of failed requests
- **Last Successful Read**: Timestamp

### System Resources

Monitor application performance:

- **CPU Usage**: Percentage of CPU utilized
- **Memory Usage**: RAM consumption
- **Disk Space**: Available storage
- **Network Bandwidth**: Data transfer rates

### Database Health

- **Database Size**: Current size and growth rate
- **Query Performance**: Average query time
- **Connection Pool**: Active connections
- **Last Backup**: When database was last backed up

### Health Alerts

Configure alerts for:
- Module offline for > X minutes
- High CPU usage (> 80%)
- Low disk space (< 10%)
- Database errors

## Best Practices

### Daily Operations

1. **Morning Check**:
   - Review overnight alerts
   - Check all module connections
   - Verify system health status

2. **Throughout the Day**:
   - Monitor active alerts
   - Review new predictions
   - Check sensor trends for anomalies

3. **End of Day**:
   - Acknowledge all reviewed alerts
   - Export daily data (if needed)
   - Review prediction accuracy

### Weekly Maintenance

1. **Data Review**:
   - Analyze weekly trends
   - Compare predictions to actual events
   - Identify patterns

2. **System Maintenance**:
   - Check for software updates
   - Review system logs
   - Verify backup completion

3. **Hardware Check**:
   - Inspect physical modules (if accessible)
   - Verify sensor calibration
   - Test backup modules

### Monthly Tasks

1. **Comprehensive Review**:
   - Generate monthly reports
   - Analyze prediction accuracy
   - Review alert patterns

2. **Configuration Audit**:
   - Review and update thresholds
   - Optimize alert settings
   - Update zone boundaries if needed

3. **Data Management**:
   - Archive old data
   - Clean up unnecessary logs
   - Verify backup integrity

### Safety Protocols

1. **Always prioritize safety over data collection**
2. **Never ignore Very High risk alerts**
3. **Maintain backup communication channels**
4. **Regularly test emergency procedures**
5. **Keep stakeholders informed of critical predictions**

### Troubleshooting Tips

1. **Module Connection Issues**:
   - Check module power
   - Verify network connectivity
   - Restart module if needed
   - Check firewall settings

2. **Inaccurate Readings**:
   - Recalibrate sensors
   - Check for physical obstructions
   - Verify module placement
   - Review environmental conditions

3. **Performance Issues**:
   - Close unnecessary applications
   - Clear old data
   - Restart application
   - Check system resources

4. **Prediction Concerns**:
   - Verify sufficient data collected
   - Check sensor accuracy
   - Review contributing factors
   - Consult with safety engineers

---

For technical issues, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)  
For hardware setup, see [HARDWARE-SETUP.md](HARDWARE-SETUP.md)  
For development, see [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md)
