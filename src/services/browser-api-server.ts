/**
 * Browser API Server - Provides SMS functionality for browser mode
 * This server runs alongside the Electron app to provide backend services for browser users
 */

import express from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import twilio from 'twilio';
import axios from 'axios';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.BROWSER_API_PORT || 3001;

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'], // Allow Vite dev server
  credentials: true
}));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Rockfall Prediction Browser API',
    timestamp: new Date().toISOString()
  });
});

// Proxy endpoint to fetch sensor data from ESP32 modules (bypasses CORS in browser mode)
app.post('/api/modules/fetch-data', async (req, res) => {
  try {
    const { address, type } = req.body as { address?: string; type?: 'environmental' | 'radar' };
    if (!address || !type) {
      return res.status(400).json({ success: false, error: 'address and type are required' });
    }

    // Normalize base URL
    let base = address.trim();
    if (!/^https?:\/\//.test(base)) {
      base = `http://${base}`;
    }

    // Try common endpoints in order
    const endpoints: string[] = type === 'radar' ? ['/data', '/api/radar', '/api/data'] : ['/data', '/api/data'];
    let lastError: any = null;

    for (const ep of endpoints) {
      const url = `${base}${ep}`;
      try {
        const response = await axios.get(url, {
          timeout: 8000,
          validateStatus: () => true,
          headers: { Accept: 'application/json, text/plain, */*' }
        });

        if (response.status >= 200 && response.status < 500 && response.data) {
          let data: any = response.data;
          if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch {}
          }
          return res.json({ success: true, triedUrl: url, status: response.status, data });
        }
      } catch (err) {
        lastError = err;
      }
    }

    const reason = lastError?.code || lastError?.message || 'fetch failed';
    return res.status(502).json({ success: false, error: `Proxy fetch failed: ${reason}` });
  } catch (err) {
    console.error('Proxy fetch error:', err);
    return res.status(500).json({ success: false, error: (err as Error).message });
  }
});

// ESP32 /api/data endpoint simulation (what ESP32 modules actually provide)
app.get('/api/data', (req, res) => {
  try {
    // Simulate environmental module data (default)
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
      }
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
      uptime: Math.floor(Math.random() * 86400), // Random uptime in seconds
      freeHeap: 200000 + Math.floor(Math.random() * 50000), // Free heap memory
      wifiRSSI: -30 - Math.floor(Math.random() * 40), // WiFi signal strength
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

// ESP32 radar module endpoints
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
      servoPosition: Math.floor(Math.random() * 180)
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

    // Generate mock sensor data based on module type
    let mockData;
    
    if (type === 'environmental') {
      mockData = {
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
        }
      };
    } else if (type === 'radar') {
      mockData = {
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
        servoPosition: Math.floor(Math.random() * 180)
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
      error: (error as Error).message
    });
  }
});

// Module connection endpoint (for browser mode)
app.post('/api/modules/connect', async (req, res) => {
  try {
    const { type, ipAddress, zoneId, configuration } = req.body;

    if (!type || !ipAddress || !zoneId) {
      return res.status(400).json({
        success: false,
        error: 'Type, IP address, and zone ID are required'
      });
    }

    // In browser mode, we can't actually manage persistent connections like Electron
    // But we can simulate the connection process and return success
    console.log(`Simulating module connection:`, {
      type,
      ipAddress,
      zoneId,
      configuration
    });

    // Test the connection first to make sure module is reachable
    let testUrl = ipAddress;
    if (!/^https?:\/\//.test(ipAddress)) {
      const hasPort = ipAddress.includes(':');
      if (!hasPort) {
        testUrl = `http://${ipAddress}:${type === 'environmental' ? '80' : '8080'}`;
      } else {
        testUrl = `http://${ipAddress}`;
      }
    }

    try {
      const response = await axios.get(testUrl, {
        timeout: 5000,
        validateStatus: () => true
      });

      if (response.status >= 200 && response.status < 400) {
        // Connection successful - store the real connection details
        const result = {
          success: true,
          message: 'Module connected successfully',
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
        res.json({
          success: false,
          error: `Module not responding (HTTP ${response.status})`
        });
      }
    } catch (connectionError) {
      const err = connectionError as any;
      res.json({
        success: false,
        error: `Cannot connect to module: ${err?.message || 'Connection failed'}`
      });
    }

  } catch (error) {
    console.error('Module connection error:', error);
    
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Error handling middleware
app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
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

export default app;