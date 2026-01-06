// Simple test server to verify the module connect endpoint works
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3002; // Use different port to avoid conflicts

app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Test Server',
    timestamp: new Date().toISOString()
  });
});

// Module connect endpoint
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

    // Simulate successful connection
    const result = {
      success: true,
      message: 'Module connection simulated successfully (test server)',
      moduleId: `${type}_${zoneId}_${Date.now()}`,
      type,
      ipAddress,
      zoneId,
      configuration,
      status: 'connected',
      timestamp: new Date().toISOString()
    };

    console.log('Sending result:', result);
    res.json(result);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Test Server running on http://localhost:${PORT}`);
  console.log(`📱 Module connect: http://localhost:${PORT}/api/modules/connect`);
});

// Test the endpoint
setTimeout(async () => {
  try {
    const response = await fetch(`http://localhost:${PORT}/api/modules/connect`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'environmental',
        ipAddress: '192.168.1.100',
        zoneId: 'test-zone',
        configuration: { pollingInterval: 1000 }
      })
    });
    
    const result = await response.json();
    console.log('✅ Self-test result:', result);
  } catch (error) {
    console.error('❌ Self-test failed:', error.message);
  }
}, 1000);