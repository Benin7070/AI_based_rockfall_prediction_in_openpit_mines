/*
 * ESP32 Environmental Monitoring Station - Clean Version
 * Compatible with ESP32 Core 3.3.1 using only standard libraries
 * 
 * Hardware Connections:
 * BMP280: VCC→3.3V, GND→GND, SDA→GPIO21, SCL→GPIO22, CSB→3.3V, SDO→GND
 * MPU6500: VCC→3.3V, GND→GND, SDA→GPIO21, SCL→GPIO22, AD0→3.3V
 * Soil Moisture: VCC→3.3V, GND→GND, AOUT→GPIO34
 */

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <ESPmDNS.h>
#include <LittleFS.h>

// Network Configuration
const char *ssid = "...";                   // Put your actual WiFi name here
const char *password = "123454321";         // Put your actual WiFi password here
const char *hostname = "esp32-env-monitor";

// Pin Definitions
#define SOIL_MOISTURE_PIN 34
#define I2C_SDA 21
#define I2C_SCL 22

// I2C Addresses
#define BMP_ADDR_1 0x76  // SDO to GND
#define BMP_ADDR_2 0x77  // SDO to VCC
#define MPU_ADDR_1 0x68  // AD0 to GND
#define MPU_ADDR_2 0x69  // AD0 to VCC

// Sensor variables
uint8_t bmp_addr = 0;
uint8_t mpu_addr = 0;

// Web Server and WebSocket
WebServer server(80);
WebSocketsServer webSocket = WebSocketsServer(81);

// Data Storage
struct SensorData {
  float temperature_bmp;
  float pressure;
  float temperature_mpu;
  float accel_x, accel_y, accel_z;
  float gyro_x, gyro_y, gyro_z;
  int soil_moisture;
  unsigned long timestamp;
  bool bmp_connected;
  bool mpu_connected;
  int wifi_rssi;
  unsigned long uptime;
};

SensorData currentData;
unsigned long lastSensorRead = 0;
unsigned long lastWebSocketSend = 0;
const unsigned long SENSOR_INTERVAL = 500;   // Read sensors every 500ms (2x per second)
const unsigned long WEBSOCKET_INTERVAL = 1000; // Send data every 1 second

// Calibration values
int soil_dry_value = 4095;
int soil_wet_value = 1500;

void setup() {
  Serial.begin(19200);
  Serial.println("ESP32 Environmental Monitoring Station Starting...");

  // Initialize I2C
  Wire.begin(I2C_SDA, I2C_SCL);

  // Initialize LittleFS
  if (!LittleFS.begin(true)) {
    Serial.println("LittleFS initialization failed!");
  }

  // Initialize sensors
  initializeSensors();

  // Setup WiFi
  setupWiFi();

  // Setup mDNS
  if (MDNS.begin(hostname)) {
    Serial.println("mDNS responder started");
    Serial.printf("Access via: http://%s.local\n", hostname);
  }

  // Setup web server
  setupWebServer();

  // Setup WebSocket
  setupWebSocket();

  Serial.println("System initialized successfully!");
  Serial.printf("Web Dashboard: http://%s.local or http://", hostname);
  Serial.println(WiFi.localIP());
}

void loop() {
  unsigned long currentTime = millis();

  // Handle web server
  server.handleClient();

  // Handle WebSocket events
  webSocket.loop();

  // Read sensors at specified interval
  if (currentTime - lastSensorRead >= SENSOR_INTERVAL) {
    readSensors();
    lastSensorRead = currentTime;
  }

  // Send WebSocket data at specified interval
  if (currentTime - lastWebSocketSend >= WEBSOCKET_INTERVAL) {
    sendWebSocketData();
    lastWebSocketSend = currentTime;
  }

  delay(10);
}

// I2C Helper Functions (from your working test code)
bool i2cDeviceExists(uint8_t addr) {
  Wire.beginTransmission(addr);
  return (Wire.endTransmission() == 0);
}

uint8_t readByte(uint8_t addr, uint8_t reg) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.endTransmission();
  Wire.requestFrom(addr, (uint8_t)1);
  if (Wire.available()) {
    return Wire.read();
  }
  return 0;
}

void writeByte(uint8_t addr, uint8_t reg, uint8_t value) {
  Wire.beginTransmission(addr);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

void initializeSensors() {
  Serial.println("Initializing sensors...");
  
  // Scan I2C devices first
  Serial.println("Scanning I2C devices...");
  byte error, address;
  int nDevices = 0;
  for(address = 1; address < 127; address++) {
    Wire.beginTransmission(address);
    error = Wire.endTransmission();
    if (error == 0) {
      Serial.printf("I2C device found at address 0x%02X\n", address);
      nDevices++;
    }
  }
  if (nDevices == 0) {
    Serial.println("No I2C devices found!");
  } else {
    Serial.printf("Found %d I2C devices\n", nDevices);
  }

  // Initialize BMP280 using raw I2C (like your working test)
  currentData.bmp_connected = false;
  
  if (i2cDeviceExists(BMP_ADDR_1)) {
    bmp_addr = BMP_ADDR_1;
    Serial.println("BMP280 sensor found at 0x76!");
  } else if (i2cDeviceExists(BMP_ADDR_2)) {
    bmp_addr = BMP_ADDR_2;
    Serial.println("BMP280 sensor found at 0x77!");
  } else {
    Serial.println("BMP280 sensor not found at 0x76 or 0x77!");
    bmp_addr = 0;
  }
  
  if (bmp_addr != 0) {
    // Read chip ID
    uint8_t chipId = readByte(bmp_addr, 0xD0);
    Serial.printf("BMP280 Chip ID: 0x%02X\n", chipId);
    
    // Soft reset
    writeByte(bmp_addr, 0xE0, 0xB6);
    delay(100);
    
    // Configure sensor (same as your test code)
    writeByte(bmp_addr, 0xF2, 0x01); // humidity oversampling x1
    writeByte(bmp_addr, 0xF4, 0x27); // temp and pressure oversampling x1, normal mode
    writeByte(bmp_addr, 0xF5, 0xA0); // config: standby 1000ms, filter off
    
    currentData.bmp_connected = true;
    Serial.println("BMP280 configured successfully");
  }

  // Initialize MPU using raw I2C (like your working test)
  currentData.mpu_connected = false;
  
  if (i2cDeviceExists(MPU_ADDR_1)) {
    mpu_addr = MPU_ADDR_1;
    Serial.println("MPU sensor found at 0x68!");
  } else if (i2cDeviceExists(MPU_ADDR_2)) {
    mpu_addr = MPU_ADDR_2;
    Serial.println("MPU sensor found at 0x69!");
  } else {
    Serial.println("MPU sensor not found!");
    mpu_addr = 0;
  }
  
  if (mpu_addr != 0) {
    // Read WHO_AM_I register
    uint8_t whoami = readByte(mpu_addr, 0x75);
    Serial.printf("MPU WHO_AM_I: 0x%02X\n", whoami);
    
    // Wake up device
    writeByte(mpu_addr, 0x6B, 0x00);
    delay(100);
    
    // Configure gyro and accel ranges (same as your test code)
    writeByte(mpu_addr, 0x1B, 0x00); // Gyro: ±250°/s
    writeByte(mpu_addr, 0x1C, 0x00); // Accel: ±2g
    
    currentData.mpu_connected = true;
    Serial.println("MPU configured successfully");
  }

  // Initialize soil moisture sensor
  pinMode(SOIL_MOISTURE_PIN, INPUT);
  int soil_test = analogRead(SOIL_MOISTURE_PIN);
  Serial.printf("Soil moisture sensor initialized - Test reading: %d\n", soil_test);
  
  Serial.println("Sensor initialization complete!");
}

void setupWiFi() {
  // Connect to your home WiFi network
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);  // Use your WiFi credentials
  
  Serial.print("Connecting to WiFi");
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("WiFi connected successfully!");
    Serial.printf("SSID: %s\n", ssid);
    Serial.printf("ESP32 IP Address: %s\n", WiFi.localIP().toString().c_str());
    Serial.printf("Gateway: %s\n", WiFi.gatewayIP().toString().c_str());
  } else {
    Serial.println();
    Serial.println("WiFi connection failed! Creating fallback Access Point...");
    
    // Fallback to Access Point mode
    WiFi.mode(WIFI_AP);
    IPAddress local_IP(192, 168, 4, 1);
    IPAddress gateway(192, 168, 4, 1);
    IPAddress subnet(255, 255, 255, 0);
    
    WiFi.softAPConfig(local_IP, gateway, subnet);
    WiFi.softAP("ESP32-Fallback", "123454321");
    Serial.printf("Fallback AP IP: %s\n", WiFi.softAPIP().toString().c_str());
  }
}

void setupWebServer() {
  // Simple status page (not a full dashboard)
  server.on("/", []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    String html = "<h1>ESP32 Environmental Module</h1>";
    html += "<p>Status: Running</p>";
    html += "<p>API Endpoints:</p>";
    html += "<ul><li>/api/data - Sensor data</li>";
    html += "<li>/api/system - System info</li></ul>";
    html += "<p>Use your computer dashboard to view data</p>";
    server.send(200, "text/html", html);
  });

  // Handle CORS preflight requests
  server.on("/api/data", HTTP_OPTIONS, []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200);
  });

  // API endpoint for current data
  server.on("/api/data", HTTP_GET, []() {
    String json = createJsonData();
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200, "application/json", json);
  });

  // Handle CORS preflight for system info
  server.on("/api/system", HTTP_OPTIONS, []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200);
  });

  // API endpoint for system info
  server.on("/api/system", HTTP_GET, []() {
    StaticJsonDocument<200> doc;
    doc["module"] = "environmental";
    doc["uptime"] = millis();
    doc["free_heap"] = ESP.getFreeHeap();
    doc["wifi_rssi"] = WiFi.RSSI();
    doc["bmp_connected"] = currentData.bmp_connected;
    doc["mpu_connected"] = currentData.mpu_connected;

    String json;
    serializeJson(doc, json);
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200, "application/json", json);
  });

  // Calibration endpoints
  server.on("/api/calibrate/soil/dry", HTTP_POST, []() {
    soil_dry_value = analogRead(SOIL_MOISTURE_PIN);
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.send(200, "text/plain", "Dry value calibrated: " + String(soil_dry_value));
  });

  server.on("/api/calibrate/soil/wet", HTTP_POST, []() {
    soil_wet_value = analogRead(SOIL_MOISTURE_PIN);
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.send(200, "text/plain", "Wet value calibrated: " + String(soil_wet_value));
  });
  server.begin();
  Serial.println("Web server started on port 80");
}

void setupWebSocket() {
  webSocket.begin();
  webSocket.onEvent(webSocketEvent);
  Serial.println("WebSocket server started on port 81");
}

void webSocketEvent(uint8_t num, WStype_t type, uint8_t *payload, size_t length) {
  switch (type) {
    case WStype_DISCONNECTED:
      Serial.printf("WebSocket client %u disconnected\n", num);
      break;

    case WStype_CONNECTED:
      {
        IPAddress ip = webSocket.remoteIP(num);
        Serial.printf("WebSocket client %u connected from %s\n", num, ip.toString().c_str());
        String json = createJsonData();
        webSocket.sendTXT(num, json);
        break;
      }

    case WStype_TEXT:
      Serial.printf("Received from client %u: %s\n", num, payload);
      break;

    default:
      break;
  }
}

void readSensors() {
  currentData.timestamp = millis();
  currentData.uptime = millis();
  currentData.wifi_rssi = WiFi.RSSI();

  // Read BMP280 using raw I2C (same as your working test)
  if (currentData.bmp_connected && bmp_addr != 0) {
    // Read raw temperature
    Wire.beginTransmission(bmp_addr);
    Wire.write(0xFA); // temp register
    Wire.endTransmission();
    Wire.requestFrom(bmp_addr, (uint8_t)3);
    
    uint32_t temp_raw = 0;
    if (Wire.available() >= 3) {
      temp_raw = ((uint32_t)Wire.read() << 12) | ((uint32_t)Wire.read() << 4) | ((uint32_t)Wire.read() >> 4);
    }
    
    // Simple temperature calculation (same as your test)
    currentData.temperature_bmp = (temp_raw / 5243.0) - 50.0;
    
    // Read pressure
    Wire.beginTransmission(bmp_addr);
    Wire.write(0xF7);
    Wire.endTransmission();
    Wire.requestFrom(bmp_addr, (uint8_t)3);
    
    uint32_t press_raw = 0;
    if (Wire.available() >= 3) {
      press_raw = ((uint32_t)Wire.read() << 12) | ((uint32_t)Wire.read() << 4) | ((uint32_t)Wire.read() >> 4);
    }
    
    currentData.pressure = press_raw / 256.0 / 100.0;
  } else {
    currentData.temperature_bmp = 0;
    currentData.pressure = 0;
  }

  // Read MPU using raw I2C (same as your working test)
  if (currentData.mpu_connected && mpu_addr != 0) {
    // Read accelerometer and gyroscope
    Wire.beginTransmission(mpu_addr);
    Wire.write(0x3B); // ACCEL_XOUT_H
    Wire.endTransmission();
    Wire.requestFrom(mpu_addr, (uint8_t)14);
    
    int16_t ax = 0, ay = 0, az = 0, temp_raw = 0, gx = 0, gy = 0, gz = 0;
    
    if (Wire.available() >= 14) {
      ax = (Wire.read() << 8) | Wire.read();
      ay = (Wire.read() << 8) | Wire.read();
      az = (Wire.read() << 8) | Wire.read();
      temp_raw = (Wire.read() << 8) | Wire.read();
      gx = (Wire.read() << 8) | Wire.read();
      gy = (Wire.read() << 8) | Wire.read();
      gz = (Wire.read() << 8) | Wire.read();
    }
    
    // Convert to g (±2g range) - same as your test
    currentData.accel_x = ax / 16384.0;
    currentData.accel_y = ay / 16384.0;
    currentData.accel_z = az / 16384.0;
    
    // Convert to °/s (±250°/s range) - same as your test
    currentData.gyro_x = gx / 131.0;
    currentData.gyro_y = gy / 131.0;
    currentData.gyro_z = gz / 131.0;
    
    // Temperature - same as your test
    currentData.temperature_mpu = (temp_raw / 340.0) + 36.53;
  } else {
    currentData.accel_x = 0;
    currentData.accel_y = 0;
    currentData.accel_z = 0;
    currentData.gyro_x = 0;
    currentData.gyro_y = 0;
    currentData.gyro_z = 0;
    currentData.temperature_mpu = 0;
  }

  // Read soil moisture
  int soil_raw = analogRead(SOIL_MOISTURE_PIN);
  currentData.soil_moisture = map(soil_raw, soil_dry_value, soil_wet_value, 0, 100);
  currentData.soil_moisture = constrain(currentData.soil_moisture, 0, 100);
  
  // Optional: Uncomment for debugging
  // static unsigned long lastSoilDebug = 0;
  // if (millis() - lastSoilDebug > 5000) {
  //   Serial.printf("Soil - Raw: %d, Mapped: %d%%, Dry: %d, Wet: %d\n", 
  //                 soil_raw, currentData.soil_moisture, soil_dry_value, soil_wet_value);
  //   lastSoilDebug = millis();
  // }
}

String createJsonData() {
  StaticJsonDocument<512> doc;

  doc["module"] = "environmental";
  doc["timestamp"] = currentData.timestamp;
  doc["uptime"] = currentData.uptime;
  doc["wifi_rssi"] = currentData.wifi_rssi;

  JsonObject env = doc.createNestedObject("environmental");
  env["temperature_bmp"] = currentData.temperature_bmp;
  env["pressure"] = currentData.pressure;
  env["temperature_mpu"] = currentData.temperature_mpu;
  env["soil_moisture"] = currentData.soil_moisture;

  JsonObject motion = doc.createNestedObject("motion");
  JsonArray accel = motion.createNestedArray("accelerometer");
  accel.add(currentData.accel_x);
  accel.add(currentData.accel_y);
  accel.add(currentData.accel_z);

  JsonArray gyro = motion.createNestedArray("gyroscope");
  gyro.add(currentData.gyro_x);
  gyro.add(currentData.gyro_y);
  gyro.add(currentData.gyro_z);

  JsonObject status = doc.createNestedObject("status");
  status["bmp_connected"] = currentData.bmp_connected;
  status["mpu_connected"] = currentData.mpu_connected;

  String json;
  serializeJson(doc, json);
  return json;
}

void sendWebSocketData() {
  String json = createJsonData();
  webSocket.broadcastTXT(json);
}

// Dashboard function removed - ESP32 now only serves API data
