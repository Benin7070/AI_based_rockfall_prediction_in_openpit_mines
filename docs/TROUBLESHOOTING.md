# Troubleshooting Guide

## Table of Contents

1. [Quick Diagnostics](#quick-diagnostics)
2. [Application Issues](#application-issues)
3. [Connection Problems](#connection-problems)
4. [Data Issues](#data-issues)
5. [Performance Problems](#performance-problems)
6. [Database Errors](#database-errors)
7. [UI/Display Issues](#ui-display-issues)
8. [Alert and Notification Issues](#alert-and-notification-issues)
9. [Export and Backup Issues](#export-and-backup-issues)
10. [Error Messages](#error-messages)
11. [Getting Help](#getting-help)

## Quick Diagnostics

### System Health Check

Run these quick checks first:

1. **Check System Status**:
   - Open application
   - Look at header status indicator
   - Green = All systems operational
   - Yellow = Minor issues
   - Red = Critical issues

2. **View System Health**:
   - Navigate to Configuration > System Health
   - Check all indicators
   - Note any red or yellow warnings

3. **Check Logs**:
   - Configuration > View Logs
   - Look for recent errors (red entries)
   - Note timestamps and error messages

### Common Quick Fixes

Try these before detailed troubleshooting:

1. **Restart Application**: Close and reopen
2. **Reconnect Modules**: Configuration > Reconnect All
3. **Check Network**: Verify WiFi/Ethernet connection
4. **Clear Cache**: Configuration > Clear Cache
5. **Check Disk Space**: Ensure >1GB free space

## Application Issues

### Application Won't Start

#### Symptoms
- Application doesn't open
- Splash screen appears then closes
- Error message on startup

#### Solutions

**Check Node.js Version**:
```bash
node --version
# Should be v18.x or higher
```

**Reinstall Dependencies**:
```bash
cd rockfall-prediction-system
rm -rf node_modules
npm install
```

**Check for Port Conflicts**:
```bash
# On Windows
netstat -ano | findstr :3000

# On macOS/Linux
lsof -i :3000
```

**Run in Debug Mode**:
```bash
npm run dev
# Check console for error messages
```

**Check Permissions**:
- Windows: Run as Administrator
- macOS: Check Security & Privacy settings
- Linux: Verify execute permissions

### Application Crashes

#### Symptoms
- Application closes unexpectedly
- Freeze then crash
- "Application Not Responding"

#### Solutions

**Check Error Logs**:
- Windows: `%APPDATA%/rockfall-prediction-system/logs/`
- macOS: `~/Library/Logs/rockfall-prediction-system/`
- Linux: `~/.config/rockfall-prediction-system/logs/`

**Common Causes**:

1. **Memory Issues**:
   - Close other applications
   - Increase system RAM
   - Reduce data retention period

2. **Database Corruption**:
   ```bash
   # Backup current database
   cp data/rockfall.db data/rockfall.db.backup
   
   # Test database integrity
   npm run test:db
   ```

3. **Corrupted Configuration**:
   - Rename `config.json` to `config.json.old`
   - Restart application (will create new config)

**Prevent Future Crashes**:
- Enable auto-save: Configuration > Auto-save enabled
- Reduce polling frequency if many modules connected
- Archive old data regularly

### Application Runs Slowly

#### Symptoms
- Laggy UI
- Delayed responses
- High CPU/memory usage

#### Solutions

**Check System Resources**:
- Configuration > System Health
- Look for high CPU or memory usage

**Optimize Performance**:

1. **Reduce Data Load**:
   - Archive data older than 30 days
   - Limit chart time ranges
   - Reduce number of visible zones

2. **Adjust Polling Intervals**:
   - Configuration > Module Settings
   - Increase intervals (e.g., 2000ms instead of 1000ms)

3. **Disable Animations**:
   - Configuration > Display Settings
   - Disable chart animations
   - Reduce map refresh rate

4. **Clear Old Data**:
   ```bash
   # Archive and clear old data
   npm run test:db
   ```

**Hardware Recommendations**:
- Close unnecessary applications
- Upgrade RAM if <4GB
- Use SSD instead of HDD
- Ensure adequate cooling

## Connection Problems

### Cannot Connect to ESP32 Module

#### Symptoms
- "Connection failed" error
- Module shows as disconnected
- Timeout errors

#### Diagnostic Steps

**1. Verify Module is Powered On**:
- Check power LED on ESP32
- Verify power supply voltage (5V)
- Check for loose connections

**2. Test Network Connectivity**:
```bash
# Ping the module
ping 192.168.1.100

# Should see replies
# If "Request timeout", module is not reachable
```

**3. Check IP Address**:
- Verify IP address is correct
- Check if IP changed (DHCP)
- Try accessing in browser: `http://[IP]/data`

**4. Test with Mock Server**:
```bash
# Start mock ESP32 server
npm run mock-esp32

# Try connecting to localhost in application
```

#### Solutions

**Module Not on Network**:
1. Check WiFi credentials in ESP32 code
2. Verify 2.4GHz WiFi is enabled (ESP32 doesn't support 5GHz)
3. Check router DHCP settings
4. Try connecting ESP32 to mobile hotspot for testing

**Firewall Blocking**:
1. Windows: Allow application through firewall
   - Settings > Update & Security > Windows Security
   - Firewall & network protection > Allow an app
2. macOS: System Preferences > Security & Privacy > Firewall
3. Linux: Check iptables rules

**Wrong IP Address**:
1. Connect ESP32 via USB
2. Open Serial Monitor (115200 baud)
3. Note IP address printed on startup
4. Update in application

**Network Isolation**:
- Ensure computer and ESP32 on same network
- Check for AP isolation on router
- Verify no VLAN separation

### Intermittent Connections

#### Symptoms
- Module connects then disconnects
- "Connection lost" alerts
- Unstable data stream

#### Solutions

**Check WiFi Signal Strength**:
- In application, view module RSSI
- Should be > -70 dBm
- If weaker, improve signal:
  - Move module closer to AP
  - Use WiFi extender
  - Add external antenna to ESP32

**Reduce Network Congestion**:
- Limit other devices on network
- Use 5GHz WiFi for computer (ESP32 stays on 2.4GHz)
- Change WiFi channel to less congested one

**Adjust Timeouts**:
- Configuration > Advanced Settings
- Increase connection timeout (default: 5000ms)
- Increase retry attempts (default: 3)

**Power Issues**:
- Check power supply stability
- Add capacitor to ESP32 power (100µF)
- Use regulated power supply

### WebSocket Connection Fails

#### Symptoms
- Radar module connects but no real-time updates
- "WebSocket error" in logs
- Only HTTP polling works

#### Solutions

**Check WebSocket Port**:
- Default: Port 81
- Verify not blocked by firewall
- Test with WebSocket client

**Router Configuration**:
- Some routers block WebSocket
- Try different port in ESP32 code
- Update router firmware

**Fallback to HTTP**:
- Application automatically falls back
- Slightly higher latency
- Still functional for monitoring

## Data Issues

### No Sensor Data Displayed

#### Symptoms
- Blank sensor dashboard
- "No data available" message
- Zeros for all readings

#### Solutions

**Verify Module Connection**:
- Check connection status (should be green)
- Reconnect module if needed

**Check Data Flow**:
1. Open browser
2. Navigate to `http://[MODULE_IP]/data`
3. Verify JSON response with data
4. If no data, issue is with ESP32 (see Hardware Setup guide)

**Clear Cache and Refresh**:
- Configuration > Clear Cache
- Refresh dashboard (F5)

**Check Database**:
```bash
npm run test:db
# Verify data is being stored
```

### Inaccurate Sensor Readings

#### Symptoms
- Readings don't match reality
- Extreme values
- Constant values (not changing)

#### Solutions

**Temperature Issues**:
- Compare BMP280 and MPU6500 readings
- Should be within 1-2°C
- If different, one sensor may be faulty
- Verify sensor not in direct sunlight

**Pressure Issues**:
- Normal range: 950-1050 hPa
- If outside range, recalibrate or replace sensor
- Check for air leaks in enclosure

**Soil Moisture Issues**:
- Recalibrate sensor (see Hardware Setup guide)
- Verify sensor is in soil, not air
- Check for corrosion on sensor
- Replace if readings don't change with watering

**Accelerometer Issues**:
- Z-axis should read ~9.8 m/s² when level
- If not, module may need recalibration
- Check mounting is secure
- Verify no constant vibration source

**Radar Distance Issues**:
- Verify clear line of sight
- Check for obstacles in sweep path
- Ensure target surface is reflective
- Recalibrate distance (see Hardware Setup guide)

### Missing Historical Data

#### Symptoms
- Charts show gaps
- "No data for selected range"
- Recent data missing

#### Solutions

**Check Data Retention**:
- Configuration > Data Management
- Verify retention period
- Check if data was archived

**Database Issues**:
```bash
# Check database integrity
npm run test:db

# Check database size
# Windows
dir data\rockfall.db

# macOS/Linux
ls -lh data/rockfall.db
```

**Restore from Backup**:
- Configuration > Restore
- Select recent backup
- Restore database only

**Connection Gaps**:
- If module was disconnected, no data collected
- Check system logs for disconnection events
- Review connection history

## Performance Problems

### High CPU Usage

#### Symptoms
- CPU usage >80%
- Fan running constantly
- System sluggish

#### Solutions

**Identify Cause**:
- Configuration > System Health
- Check which process is using CPU

**Reduce Load**:
1. **Limit Active Modules**:
   - Disconnect unused modules
   - Increase polling intervals

2. **Reduce Visualization**:
   - Limit chart time ranges
   - Disable real-time animations
   - Close unused tabs/views

3. **Optimize Database**:
   ```bash
   # Archive old data
   npm run test:db
   ```

4. **Update Application**:
   - Check for updates
   - Newer versions may have optimizations

### High Memory Usage

#### Symptoms
- Memory usage >1GB
- "Out of memory" errors
- Application becomes unresponsive

#### Solutions

**Clear Memory**:
- Restart application
- Configuration > Clear Cache

**Reduce Memory Footprint**:
1. Limit data retention to 30 days
2. Reduce number of chart data points
3. Archive old data
4. Limit concurrent module connections

**Check for Memory Leaks**:
- Note memory usage over time
- If constantly increasing, may be a bug
- Report to developers with logs

### Slow Database Queries

#### Symptoms
- Slow data loading
- Delayed chart updates
- "Query timeout" errors

#### Solutions

**Optimize Database**:
```bash
# Run database maintenance
npm run test:db
```

**Reduce Query Complexity**:
- Limit date ranges
- Query specific zones instead of all
- Use data aggregation

**Archive Old Data**:
- Configuration > Data Management
- Archive data older than 90 days
- Reduces database size

**Check Disk Speed**:
- Move database to SSD if on HDD
- Ensure adequate free space (>10%)

## Database Errors

### "Database is locked"

#### Symptoms
- Error message: "database is locked"
- Cannot save data
- Application hangs

#### Solutions

**Close Other Connections**:
- Ensure only one instance of application running
- Close any database tools accessing the file

**Restart Application**:
- Close application completely
- Wait 10 seconds
- Reopen

**Check File Permissions**:
- Verify write access to `data/` directory
- Windows: Right-click > Properties > Security
- macOS/Linux: `chmod 755 data/`

**Repair Database**:
```bash
# Backup first
cp data/rockfall.db data/rockfall.db.backup

# Test integrity
npm run test:db
```

### "Database disk image is malformed"

#### Symptoms
- Error on startup
- Cannot access data
- Application crashes

#### Solutions

**Restore from Backup**:
1. Configuration > Restore
2. Select most recent backup
3. Restore database

**Manual Recovery**:
```bash
# Backup corrupted database
mv data/rockfall.db data/rockfall.db.corrupted

# Try to recover
sqlite3 data/rockfall.db.corrupted ".recover" | sqlite3 data/rockfall.db

# Test recovered database
npm run test:db
```

**Start Fresh** (last resort):
```bash
# Backup old database
mv data/rockfall.db data/rockfall.db.old

# Application will create new database on startup
npm start
```

### Cannot Create Backup

#### Symptoms
- "Backup failed" error
- Insufficient space warning
- Permission denied

#### Solutions

**Check Disk Space**:
- Ensure >1GB free space
- Clear old backups if needed

**Check Permissions**:
- Verify write access to backup location
- Try different backup location

**Manual Backup**:
```bash
# Copy database file
cp data/rockfall.db backups/rockfall-$(date +%Y%m%d).db

# Compress to save space
zip backups/rockfall-$(date +%Y%m%d).zip data/rockfall.db
```

## UI/Display Issues

### Map Not Loading

#### Symptoms
- Blank map area
- "Failed to load map" error
- Map tiles not displaying

#### Solutions

**Check Internet Connection**:
- Map tiles require internet
- Verify connection is active
- Try refreshing (F5)

**Clear Map Cache**:
- Configuration > Clear Cache
- Select "Map tiles"
- Refresh application

**Try Different Map Provider**:
- Configuration > Display Settings
- Change map style
- Some providers may be down

**Offline Mode**:
- If no internet available
- Map will show zones but no base map
- Functionality still works

### Charts Not Displaying

#### Symptoms
- Empty chart areas
- "No data" message
- Chart rendering errors

#### Solutions

**Check Data Availability**:
- Verify data exists for selected time range
- Try different time range
- Check if module was connected during period

**Refresh Charts**:
- Click refresh button on chart
- Change time range and back
- Restart application

**Browser Compatibility** (if using web version):
- Update browser to latest version
- Try different browser
- Clear browser cache

### UI Elements Misaligned

#### Symptoms
- Overlapping text
- Buttons cut off
- Scrollbars missing

#### Solutions

**Check Window Size**:
- Minimum resolution: 1280x720
- Resize window
- Try fullscreen mode

**Reset UI Layout**:
- Configuration > Display Settings
- Click "Reset Layout"
- Restart application

**Check Zoom Level**:
- Ensure browser zoom is 100%
- Ctrl+0 (Windows/Linux) or Cmd+0 (macOS)

**Update Display Drivers**:
- Outdated drivers can cause rendering issues
- Update graphics drivers

## Alert and Notification Issues

### Not Receiving Alerts

#### Symptoms
- No alerts despite critical conditions
- Alert count shows 0
- Missing notifications

#### Solutions

**Check Alert Settings**:
- Configuration > Alert Settings
- Verify alerts are enabled
- Check thresholds are appropriate

**Check Notification Permissions**:
- Windows: Settings > System > Notifications
- macOS: System Preferences > Notifications
- Linux: Check notification daemon

**Test Alert System**:
- Configuration > Alert Settings
- Click "Test Alert"
- Should see test notification

**Check Alert Rules**:
- Verify conditions that trigger alerts
- Adjust thresholds if too high
- Check if quiet hours are active

### Too Many Alerts

#### Symptoms
- Constant alert notifications
- Alert fatigue
- Difficult to identify critical alerts

#### Solutions

**Adjust Thresholds**:
- Configuration > Alert Settings
- Increase thresholds for non-critical alerts
- Focus on high-priority alerts

**Enable Alert Grouping**:
- Configuration > Alert Settings
- Group similar alerts
- Reduce notification frequency

**Set Quiet Hours**:
- Configuration > Alert Settings
- Define quiet hours (e.g., nighttime)
- Only critical alerts during quiet hours

**Acknowledge Alerts**:
- Review and acknowledge alerts regularly
- Prevents repeat notifications
- Keeps alert panel manageable

### Audio Alerts Not Working

#### Symptoms
- No sound for alerts
- Silent notifications

#### Solutions

**Check Audio Settings**:
- Configuration > Alert Settings
- Verify "Enable Audio Alerts" is checked
- Test audio with test button

**Check System Volume**:
- Ensure system volume is not muted
- Check application volume in mixer
- Test with other applications

**Check Audio File**:
- Verify alert sound file exists
- Try different alert sound
- Configuration > Alert Settings > Sound

## Export and Backup Issues

### Export Fails

#### Symptoms
- "Export failed" error
- Empty export file
- Incomplete data

#### Solutions

**Check Disk Space**:
- Ensure adequate free space
- Large exports need significant space

**Check Permissions**:
- Verify write access to export location
- Try different export location
- Windows: Avoid system directories

**Reduce Export Size**:
- Limit date range
- Export specific zones only
- Export in smaller chunks

**Try Different Format**:
- If CSV fails, try JSON
- If JSON fails, try CSV
- Check file isn't corrupted

### Cannot Open Exported File

#### Symptoms
- File won't open
- Corrupted data
- Wrong format

#### Solutions

**Verify File Format**:
- Check file extension (.csv or .json)
- Open with appropriate application
- CSV: Excel, Google Sheets
- JSON: Text editor, JSON viewer

**Check File Size**:
- Very large files may not open in Excel
- Try splitting export into smaller ranges
- Use specialized tools for large datasets

**Encoding Issues**:
- Try opening with UTF-8 encoding
- Use text editor to verify content
- Re-export if corrupted

### Backup Restoration Fails

#### Symptoms
- "Restore failed" error
- Application won't start after restore
- Data missing after restore

#### Solutions

**Verify Backup File**:
- Check backup file is not corrupted
- Verify file size is reasonable
- Try different backup file

**Manual Restoration**:
```bash
# Stop application
# Backup current database
cp data/rockfall.db data/rockfall.db.current

# Extract backup
unzip backup-20241006.zip

# Copy database
cp rockfall.db data/rockfall.db

# Restart application
npm start
```

**Partial Restore**:
- Restore only configuration
- Restore only database
- Restore only specific data

## Error Messages

### "Failed to initialize database"

**Cause**: Database file missing or corrupted

**Solution**:
1. Check if `data/rockfall.db` exists
2. If missing, application will create new one
3. If corrupted, restore from backup
4. Check file permissions

### "Module connection timeout"

**Cause**: Cannot reach ESP32 module

**Solution**:
1. Verify module is powered on
2. Check IP address is correct
3. Test network connectivity (ping)
4. Check firewall settings

### "Insufficient data for prediction"

**Cause**: Not enough sensor data collected

**Solution**:
1. Ensure module has been connected for >24 hours
2. Verify data is being collected (check database)
3. Check for connection gaps
4. Wait for more data to accumulate

### "Export location not writable"

**Cause**: No write permission to export directory

**Solution**:
1. Choose different export location
2. Check folder permissions
3. Run application with appropriate permissions
4. Avoid system directories

### "Configuration file corrupted"

**Cause**: config.json is malformed

**Solution**:
1. Rename `config.json` to `config.json.old`
2. Restart application (creates new config)
3. Manually edit config.json.old to fix issues
4. Copy settings from old to new config

## Getting Help

### Before Contacting Support

Gather this information:

1. **System Information**:
   - Operating system and version
   - Application version
   - Node.js version

2. **Error Details**:
   - Exact error message
   - When error occurs
   - Steps to reproduce

3. **Logs**:
   - Application logs (Configuration > View Logs)
   - System logs (see locations above)
   - Screenshots of errors

4. **Configuration**:
   - Number of modules connected
   - Database size
   - Recent changes made

### Self-Help Resources

- **Documentation**: Check all docs in `docs/` directory
- **GitHub Issues**: Search for similar issues
- **Community Forum**: Ask questions and share solutions
- **FAQ**: Check frequently asked questions

### Contacting Support

**Email**: support@miningsafety.example.com

**Include**:
- System information
- Error logs
- Steps to reproduce
- Screenshots
- Configuration details

**Response Time**:
- Critical issues: 24 hours
- Normal issues: 2-3 business days
- Feature requests: Varies

### Reporting Bugs

**GitHub Issues**: https://github.com/your-org/rockfall-prediction-system/issues

**Bug Report Template**:
```
**Description**
Clear description of the bug

**Steps to Reproduce**
1. Step one
2. Step two
3. ...

**Expected Behavior**
What should happen

**Actual Behavior**
What actually happens

**Environment**
- OS: Windows 10
- App Version: 1.0.0
- Node.js: v18.17.0

**Logs**
Paste relevant log entries

**Screenshots**
Attach if applicable
```

### Emergency Support

For critical safety issues:

**Phone**: +1-XXX-XXX-XXXX (24/7 hotline)

**When to call**:
- Very High risk alert not displaying
- Complete system failure during critical monitoring
- Data loss affecting safety decisions

---

For normal usage, see [USER-GUIDE.md](USER-GUIDE.md)  
For hardware issues, see [HARDWARE-SETUP.md](HARDWARE-SETUP.md)  
For development help, see [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md)
