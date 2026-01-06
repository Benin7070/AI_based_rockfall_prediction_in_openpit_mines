/**
 * Browser API Server - JavaScript version (works without TypeScript compilation issues)
 * Provides SMS and module functionality for browser mode
 */

const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const twilio = require('twilio');
const axios = require('axios');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.BROWSER_API_PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Rockfall Prediction Browser API',
    timestamp: new Date().toISOString(),
  });
});

// Notifications: SMS via Twilio (or simulate if not configured)
app.post('/api/notifications/sms', async (req, res) => {
  try {
    const { to: toRaw, body } = req.body || {};
    if (!body || typeof body !== 'string') {
      return res.status(400).json({ success: false, error: 'Missing body' });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    // Support both naming schemes for compatibility with Electron main
    const from = process.env.TWILIO_FROM || process.env.TWILIO_FROM_NUMBER;
    const to = toRaw || process.env.TWILIO_TO || process.env.TWILIO_TO_NUMBER;

    // If Twilio is not configured, simulate success
    if (!accountSid || !authToken || !from) {
      console.log('📱 [SIMULATED SMS]', { to: to || '(default)', body: body.slice(0, 160) });
      return res.json({ success: true, simulated: true, to: to || null, sid: `sim_${Date.now()}` });
    }

    try {
      const client = twilio(accountSid, authToken);
      if (!to) {
        return res.status(400).json({ success: false, error: 'Missing recipient number (to). Provide in request or set TWILIO_TO/TWILIO_TO_NUMBER' });
      }
      const message = await client.messages.create({ from, to, body });
      return res.json({ success: true, sid: message.sid, to: message.to });
    } catch (err) {
      console.error('Twilio SMS error:', err);
      return res.status(502).json({ success: false, error: err.message || 'Twilio error' });
    }
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Notifications: Push (no-op endpoint to keep API parity; front-end uses Browser Notifications)
app.post('/api/notifications/push', async (req, res) => {
  try {
    const { title, body, options } = req.body || {};
    console.log('🔔 [PUSH REQUEST]', { title, length: (body || '').length, options });
    return res.json({ success: true, simulated: true });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Module test-connection endpoint used by browser UI
app.post('/api/modules/test-connection', async (req, res) => {
  try {
    const { address, type } = req.body || {};
    if (!address || !type) {
      return res.status(400).json({ success: false, error: 'address and type are required' });
    }

    let base = String(address).trim();
    if (!/^https?:\/\//i.test(base)) {
      base = `http://${base}`;
    }
    const endpoints = type === 'radar'
      ? ['/api/data', '/api/system', '/api/radar']
      : ['/api/data', '/api/system'];

    let lastTried = null;
    for (const ep of endpoints) {
      const url = `${base}${ep}`;
      lastTried = url;
      try {
        const response = await axios.get(url, {
          timeout: 5000,
          validateStatus: () => true,
          headers: { Accept: 'application/json, text/plain, */*' }
        });
        if (response.status >= 200 && response.status < 300 && response.data && typeof response.data === 'object') {
          return res.json({ success: true, triedUrl: url, status: response.status, valid: true });
        }
      } catch (e) {
        // continue
      }
    }
    return res.status(502).json({ success: false, error: 'No valid response from known endpoints', lastTried });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Proxy endpoint to fetch sensor data from ESP32 modules (bypasses CORS in browser mode)
app.post('/api/modules/fetch-data', async (req, res) => {
  try {
    const { address, type } = req.body || {};
    if (!address || !type) {
      return res.status(400).json({ success: false, error: 'address and type are required' });
    }

    // Normalize base URL
    let base = String(address).trim();
    if (!/^https?:\/\//i.test(base)) {
      base = `http://${base}`;
    }

    // Endpoints to try on the device (prefer /api/* first based on your firmware)
    const endpoints = type === 'radar'
      ? ['/api/data', '/api/system', '/api/radar', '/data']
      : ['/api/data', '/api/system', '/data'];
    let lastError = null;

    for (const ep of endpoints) {
      const url = `${base}${ep}`;
      try {
        const response = await axios.get(url, {
          timeout: 5000,
          validateStatus: () => true,
          headers: { Accept: 'application/json, text/plain, */*' }
        });
        if (response && response.data) {
          const contentType = (response.headers && response.headers['content-type']) || '';
          const isJson = contentType.includes('application/json');
          let data = response.data;
          if (!isJson && typeof data === 'string') {
            try { data = JSON.parse(data); } catch { data = null; }
          }
          if (response.status >= 200 && response.status < 300 && data && typeof data === 'object') {
            return res.json({ success: true, triedUrl: url, status: response.status, data });
          }
        }
      } catch (err) {
        lastError = err;
      }
    }

    const reason = (lastError && (lastError.code || lastError.message)) || 'fetch failed';
    return res.status(502).json({ success: false, error: `Proxy fetch failed: ${reason}` });
  } catch (err) {
    console.error('Proxy fetch error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Module connection endpoint
app.post('/api/modules/connect', async (req, res) => {
  try {
    const { type, ipAddress, zoneId, configuration } = req.body;

    console.log('Module connect request:', { type, ipAddress, zoneId, configuration });

    if (!type || !ipAddress || !zoneId) {
      return res.status(400).json({
        success: false,
        error: 'Type, IP address, and zone ID are required'
      });
    }

    // Test the connection by probing known endpoints rather than forcing ports
    let base = String(ipAddress).trim();
    if (!/^https?:\/\//i.test(base)) {
      base = `http://${base}`;
    }
    const endpoints = type === 'radar'
      ? ['/api/data', '/api/system', '/api/radar']
      : ['/api/data', '/api/system'];

    let ok = false;
    let lastTried = null;
    for (const ep of endpoints) {
      const url = `${base}${ep}`;
      lastTried = url;
      try {
        const rsp = await axios.get(url, { timeout: 5000, validateStatus: () => true, headers: { Accept: 'application/json, text/plain, */*' } });
        if (rsp.status >= 200 && rsp.status < 300 && rsp.data && typeof rsp.data === 'object') {
          ok = true;
          break;
        }
      } catch (e) {
        // try next
      }
    }

    try {
      if (ok) {
        const result = {
          success: true,
          message: 'Module connection simulated successfully (browser mode)',
          moduleId: `${type}_${zoneId}_${Date.now()}`,
          type,
          ipAddress,
          zoneId,
          configuration,
          status: 'connected',
          timestamp: new Date().toISOString()
        };

        console.log('Module connection result:', result);
        res.json(result);
      } else {
        res.json({ success: false, error: `Module not responding at known endpoints`, lastTried });
      }
    } catch (connectionError) {
      res.json({
        success: false,
        error: `Cannot connect to module: ${connectionError.message || 'Connection failed'}`,
        lastTried
      });
    }

  } catch (error) {
    console.error('Module connection error:', error);
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ESP32 /api/data endpoint simulation (environmental module)
app.get('/api/data', (req, res) => {
  try {
    const mockData = {
      module: 'environmental',
      timestamp: new Date().toISOString(),
      temperature: 20 + Math.random() * 15, // 20-35°C
      pressure: 1000 + Math.random() * 50, // 1000-1050 hPa
      soilMoisture: Math.random() * 100, // 0-100%
      accelerometer: {
        x: (Math.random() - 0.5) * 2, // -1 to 1 g
        y: (Math.random() - 0.5) * 2,
        z: 9.8 + (Math.random() - 0.5) * 0.5 // ~9.8 g with small variation
      },
      gyroscope: {
        x: (Math.random() - 0.5) * 10, // -5 to 5 deg/s
        y: (Math.random() - 0.5) * 10,
        z: (Math.random() - 0.5) * 10
      },
      uptime: Math.floor(Math.random() * 86400), // Random uptime in seconds
      wifiRSSI: -30 - Math.floor(Math.random() * 40) // WiFi signal strength
    };

    res.json(mockData);
  } catch (error) {
    console.error('ESP32 /api/data simulation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ESP32 /api/system endpoint simulation
app.get('/api/system', (req, res) => {
  try {
    const mockSystemData = {
      module: 'environmental',
      version: '1.0.0',
      uptime: Math.floor(Math.random() * 86400),
      freeHeap: 200000 + Math.floor(Math.random() * 50000),
      wifiRSSI: -30 - Math.floor(Math.random() * 40),
      ipAddress: '192.168.1.100',
      macAddress: '24:6F:28:AB:CD:EF',
      status: 'running',
      lastRestart: new Date(Date.now() - Math.random() * 86400000).toISOString()
    };

    res.json(mockSystemData);
  } catch (error) {
    console.error('ESP32 /api/system simulation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ESP32 radar module endpoint
app.get('/api/radar', (req, res) => {
  try {
    const mockRadarData = {
      module: 'radar',
      timestamp: new Date().toISOString(),
      radar: {
        distance: 50 + Math.random() * 200, // 50-250 cm
        angle: Math.floor(Math.random() * 180), // 0-180 degrees
        sweep: Math.floor(Math.random() * 180)
      },
      ultrasonic: {
        distance: 10 + Math.random() * 100 // 10-110 cm
      },
      rain: Math.random() > 0.8 ? 1 : 0, // 20% chance of rain
      servoPosition: Math.floor(Math.random() * 180),
      uptime: Math.floor(Math.random() * 86400),
      wifiRSSI: -30 - Math.floor(Math.random() * 40)
    };

    res.json(mockRadarData);
  } catch (error) {
    console.error('ESP32 /api/radar simulation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mock sensor data endpoint (for browser mode)
app.get('/api/modules/:moduleId/data', (req, res) => {
  try {
    const { moduleId } = req.params;
    const { type } = req.query;

    let mockData;
    
    if (type === 'environmental') {
      mockData = {
        module: 'environmental',
        timestamp: new Date().toISOString(),
        temperature: 20 + Math.random() * 15,
        pressure: 1000 + Math.random() * 50,
        soilMoisture: Math.random() * 100,
        accelerometer: {
          x: (Math.random() - 0.5) * 2,
          y: (Math.random() - 0.5) * 2,
          z: 9.8 + (Math.random() - 0.5) * 0.5
        },
        gyroscope: {
          x: (Math.random() - 0.5) * 10,
          y: (Math.random() - 0.5) * 10,
          z: (Math.random() - 0.5) * 10
        },
        uptime: Math.floor(Math.random() * 86400),
        wifiRSSI: -30 - Math.floor(Math.random() * 40)
      };
    } else if (type === 'radar') {
      mockData = {
        module: 'radar',
        timestamp: new Date().toISOString(),
        radar: {
          distance: 50 + Math.random() * 200,
          angle: Math.floor(Math.random() * 180),
          sweep: Math.floor(Math.random() * 180)
        },
        ultrasonic: {
          distance: 10 + Math.random() * 100
        },
        rain: Math.random() > 0.8 ? 1 : 0,
        servoPosition: Math.floor(Math.random() * 180),
        uptime: Math.floor(Math.random() * 86400),
        wifiRSSI: -30 - Math.floor(Math.random() * 40)
      };
    } else {
      return res.status(400).json({
        success: false,
        error: 'Invalid module type'
      });
    }

    res.json({
      success: true,
      data: mockData,
      moduleId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Mock sensor data error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 Browser API Server running on http://localhost:${PORT}`);
  console.log(`📱 SMS endpoint: http://localhost:${PORT}/api/notifications/sms`);
  console.log(`🔔 Push endpoint: http://localhost:${PORT}/api/notifications/push`);
  console.log(`🔌 Module test: http://localhost:${PORT}/api/modules/test-connection`);
  console.log(`🔗 Module connect: http://localhost:${PORT}/api/modules/connect`);
  console.log(`🌡️ ESP32 Environmental: http://localhost:${PORT}/api/data`);
  console.log(`📡 ESP32 Radar: http://localhost:${PORT}/api/radar`);
  console.log(`🔧 ESP32 System: http://localhost:${PORT}/api/system`);
  console.log(`❤️  Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down Browser API Server...');
  server.close(() => {
    console.log('Browser API Server stopped');
    process.exit(0);
  });
});

module.exports = app;