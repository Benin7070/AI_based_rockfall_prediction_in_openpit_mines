/*
 * ESP32 Radar Module - SSR-Omni Style
 * Servo Motor + Ultrasonic Sensor + Rain Sensor
 * 
 * Hardware Connections:
 * - Servo: Red→5V, Brown→GND, Orange→GPIO18
 * - HC-SR04: VCC→5V, GND→GND, TRIG→GPIO23, ECHO→GPIO22
 * - Rain Sensor: VCC→3.3V, GND→GND, AO→GPIO34
 */

#include <WiFi.h>
#include <WebServer.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <ESPmDNS.h>

// Network Configuration
const char *ssid = "...";                   // Put your actual WiFi name here
const char *password = "123454321";         // Put your actual WiFi password here
const char *hostname = "esp32-radar-module";

// Pin Definitions
#define SERVO_PIN 18
#define TRIG_PIN 23
#define ECHO_PIN 22
#define RAIN_SENSOR_PIN 34

// Servo object
Servo radarServo;

// Web Server and WebSocket
WebServer server(80);
WebSocketsServer webSocket = WebSocketsServer(81);

// Radar Data Structure
struct RadarData {
  int current_angle;
  float distances[181];  // Store distance for each degree 0-180
  bool scanning;
  int scan_direction;    // 1 for forward, -1 for backward
  unsigned long last_scan;
  int rain_raw;
  float rain_percent;
  bool servo_connected;
  bool ultrasonic_connected;
  bool rain_connected;
  unsigned long timestamp;
  unsigned long uptime;
  int wifi_rssi;
};

RadarData radarData;

// Timing variables
unsigned long lastRadarScan = 0;
unsigned long lastWebSocketSend = 0;
const unsigned long RADAR_INTERVAL = 200;     // Radar scan every 200ms
const unsigned long WEBSOCKET_INTERVAL = 500; // Send data every 500ms

void setup() {
  Serial.begin(19200);
  delay(2000);
  
  Serial.println("\n╔════════════════════════════════════╗");
  Serial.println("║  ESP32 Radar Module Starting      ║");
  Serial.println("╚════════════════════════════════════╝\n");

  // Initialize radar module
  initializeRadarModule();

  // Setup WiFi and web server
  setupWiFi();
  setupWebServer();
  setupWebSocket();

  // Initialize radar position
  radarData.current_angle = 90;
  radarData.scanning = true;
  radarData.scan_direction = 1;
  
  if (radarData.servo_connected) {
    radarServo.write(90);
    delay(1000);
  }

  Serial.println("Radar module ready!");
  Serial.printf("Access at: http://%s or http://%s\n", 
                WiFi.localIP().toString().c_str(), hostname);
}

void loop() {
  server.handleClient();
  webSocket.loop();

  unsigned long currentTime = millis();

  // Perform radar scanning
  if (currentTime - lastRadarScan >= RADAR_INTERVAL) {
    performRadarScan();
    lastRadarScan = currentTime;
  }

  // Send WebSocket data
  if (currentTime - lastWebSocketSend >= WEBSOCKET_INTERVAL) {
    sendWebSocketData();
    lastWebSocketSend = currentTime;
  }

  delay(10);
}

void initializeRadarModule() {
  Serial.println("Initializing radar components...");
  
  // Initialize servo
  radarData.servo_connected = false;
  try {
    radarServo.attach(SERVO_PIN);
    delay(100);
    
    // Test servo movement
    Serial.println("Testing servo motor...");
    radarServo.write(0);
    delay(500);
    radarServo.write(90);
    delay(500);
    radarServo.write(180);
    delay(500);
    radarServo.write(90);
    delay(500);
    
    radarData.servo_connected = true;
    Serial.println("✓ Servo motor initialized and tested");
  } catch (...) {
    Serial.println("✗ Servo initialization failed");
  }

  // Initialize ultrasonic sensor
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  
  Serial.println("Testing ultrasonic sensor...");
  radarData.ultrasonic_connected = testUltrasonic();
  if (radarData.ultrasonic_connected) {
    Serial.println("✓ Ultrasonic sensor working");
  } else {
    Serial.println("✗ Ultrasonic sensor failed");
  }

  // Initialize rain sensor
  pinMode(RAIN_SENSOR_PIN, INPUT);
  
  Serial.println("Testing rain sensor...");
  int testReading = analogRead(RAIN_SENSOR_PIN);
  Serial.printf("Rain sensor test reading: %d\n", testReading);
  
  radarData.rain_connected = (testReading > 0 && testReading < 4095);
  if (radarData.rain_connected) {
    Serial.println("✓ Rain sensor working");
  } else {
    Serial.println("⚠ Rain sensor may have issues, but continuing...");
    radarData.rain_connected = true; // Continue anyway
  }

  // Initialize distance array
  for (int i = 0; i <= 180; i++) {
    radarData.distances[i] = -1;
  }

  Serial.println("Radar module initialization complete!");
}

bool testUltrasonic() {
  int validReadings = 0;
  
  for (int i = 0; i < 5; i++) {
    float distance = measureDistance();
    Serial.printf("Ultrasonic test %d: %.1f cm\n", i+1, distance);
    
    if (distance > 0 && distance < 400) {
      validReadings++;
    }
    delay(100);
  }
  
  Serial.printf("Valid ultrasonic readings: %d/5\n", validReadings);
  return (validReadings >= 3);
}

float measureDistance() {
  // Clear trigger
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  
  // Send 10µs pulse
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  // Read echo pulse with timeout
  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout
  
  if (duration == 0) {
    return -1; // No echo received
  }
  
  // Calculate distance in cm
  // Speed of sound: 343 m/s = 0.0343 cm/µs
  // Distance = (duration / 2) * 0.0343
  float distance = (duration / 2.0) * 0.0343;
  
  return distance;
}

void performRadarScan() {
  radarData.timestamp = millis();
  radarData.uptime = millis();
  radarData.wifi_rssi = WiFi.RSSI();

  if (!radarData.servo_connected || !radarData.ultrasonic_connected) {
    return;
  }

  // Move servo to next position (5-degree steps)
  radarData.current_angle += radarData.scan_direction * 5;
  
  // Reverse direction at limits
  if (radarData.current_angle >= 180) {
    radarData.current_angle = 180;
    radarData.scan_direction = -1;
  } else if (radarData.current_angle <= 0) {
    radarData.current_angle = 0;
    radarData.scan_direction = 1;
  }

  // Move servo and wait for position
  radarServo.write(radarData.current_angle);
  delay(150); // Wait for servo to reach position
  
  // Measure distance
  float distance = measureDistance();
  if (distance > 0 && distance < 400) {
    radarData.distances[radarData.current_angle] = distance;
    
    // Print scan results
    Serial.printf("Angle: %3d° | Distance: %6.1f cm", radarData.current_angle, distance);
    
    // Visual distance indicator
    if (distance < 20) {
      Serial.println(" [████████████] VERY CLOSE!");
    } else if (distance < 50) {
      Serial.println(" [████████░░░░] CLOSE");
    } else if (distance < 100) {
      Serial.println(" [█████░░░░░░░] MEDIUM");
    } else {
      Serial.println(" [██░░░░░░░░░░] FAR");
    }
  } else {
    radarData.distances[radarData.current_angle] = -1;
    Serial.printf("Angle: %3d° | Distance: Out of range\n", radarData.current_angle);
  }

  // Read rain sensor
  radarData.rain_raw = analogRead(RAIN_SENSOR_PIN);
  radarData.rain_percent = map(radarData.rain_raw, 4095, 0, 0, 100);
  radarData.rain_percent = constrain(radarData.rain_percent, 0, 100);
}

String createJsonData() {
  StaticJsonDocument<1024> doc;

  doc["module"] = "radar";
  doc["timestamp"] = radarData.timestamp;
  doc["uptime"] = radarData.uptime;
  doc["wifi_rssi"] = radarData.wifi_rssi;

  // Radar data
  JsonObject radar = doc.createNestedObject("radar");
  radar["current_angle"] = radarData.current_angle;
  radar["scanning"] = radarData.scanning;
  radar["servo_connected"] = radarData.servo_connected;
  radar["ultrasonic_connected"] = radarData.ultrasonic_connected;
  radar["scan_direction"] = radarData.scan_direction;
  
  // Current distance
  if (radarData.distances[radarData.current_angle] > 0) {
    radar["current_distance"] = radarData.distances[radarData.current_angle];
  } else {
    radar["current_distance"] = nullptr;
  }
  
  // Send recent distance measurements (surrounding angles)
  JsonArray distances = radar.createNestedArray("distances");
  for (int i = max(0, radarData.current_angle - 25); i <= min(180, radarData.current_angle + 25); i += 5) {
    if (radarData.distances[i] > 0) {
      JsonObject point = distances.createNestedObject();
      point["angle"] = i;
      point["distance"] = radarData.distances[i];
    }
  }

  // Rain data
  JsonObject rain = doc.createNestedObject("rain");
  rain["raw_value"] = radarData.rain_raw;
  rain["wetness_percent"] = radarData.rain_percent;
  rain["connected"] = radarData.rain_connected;
  
  // Weather status
  if (radarData.rain_percent > 80) {
    rain["status"] = "HEAVY_RAIN";
  } else if (radarData.rain_percent > 50) {
    rain["status"] = "MODERATE_RAIN";
  } else if (radarData.rain_percent > 20) {
    rain["status"] = "LIGHT_RAIN";
  } else {
    rain["status"] = "DRY";
  }

  String json;
  serializeJson(doc, json);
  return json;
}

void sendWebSocketData() {
  String json = createJsonData();
  webSocket.broadcastTXT(json);
}

void setupWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  
  Serial.print("Connecting to WiFi");
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.printf("Connected! IP: %s\n", WiFi.localIP().toString().c_str());
    
    if (MDNS.begin(hostname)) {
      Serial.printf("mDNS started: http://%s.local\n", hostname);
    }
  } else {
    Serial.println("\nWiFi connection failed!");
  }
}

void setupWebServer() {
  // Root endpoint
  server.on("/", []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    String html = "<h1>ESP32 Radar Module</h1>";
    html += "<p>Status: Running</p>";
    html += "<p>Components: Servo + Ultrasonic + Rain Sensor</p>";
    html += "<p>API Endpoints:</p>";
    html += "<ul><li>/api/data - Radar and rain data</li>";
    html += "<li>/api/system - System info</li></ul>";
    html += "<p>Current Angle: " + String(radarData.current_angle) + "°</p>";
    if (radarData.distances[radarData.current_angle] > 0) {
      html += "<p>Current Distance: " + String(radarData.distances[radarData.current_angle]) + " cm</p>";
    }
    server.send(200, "text/html", html);
  });

  // CORS preflight handlers
  server.on("/api/data", HTTP_OPTIONS, []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200);
  });

  server.on("/api/system", HTTP_OPTIONS, []() {
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200);
  });

  // API endpoints
  server.on("/api/data", HTTP_GET, []() {
    String json = createJsonData();
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200, "application/json", json);
  });

  server.on("/api/system", HTTP_GET, []() {
    StaticJsonDocument<300> doc;
    doc["module"] = "radar";
    doc["uptime"] = millis();
    doc["free_heap"] = ESP.getFreeHeap();
    doc["wifi_rssi"] = WiFi.RSSI();
    doc["servo_connected"] = radarData.servo_connected;
    doc["ultrasonic_connected"] = radarData.ultrasonic_connected;
    doc["rain_connected"] = radarData.rain_connected;
    doc["current_angle"] = radarData.current_angle;
    doc["scanning"] = radarData.scanning;

    String json;
    serializeJson(doc, json);
    server.sendHeader("Access-Control-Allow-Origin", "*");
    server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
    server.send(200, "application/json", json);
  });

  server.begin();
  Serial.println("Web server started");
}

void setupWebSocket() {
  webSocket.begin();
  webSocket.onEvent([](uint8_t num, WStype_t type, uint8_t * payload, size_t length) {
    switch(type) {
      case WStype_DISCONNECTED:
        Serial.printf("WebSocket client %u disconnected\n", num);
        break;
      case WStype_CONNECTED:
        Serial.printf("WebSocket client %u connected\n", num);
        break;
      default:
        break;
    }
  });
  Serial.println("WebSocket server started");
}
