// Test the browser API server endpoints
const API_BASE = 'http://localhost:3001';

async function testBrowserAPI() {
  console.log('🧪 Testing Browser API Server Endpoints\n');

  try {
    // Test 1: Health check
    console.log('1. Testing health endpoint...');
    const healthResponse = await fetch(`${API_BASE}/health`);
    const healthData = await healthResponse.json();
    console.log('✅ Health check:', healthData);
    console.log('');

    // Test 2: Module test endpoint
    console.log('2. Testing module test endpoint...');
    const testResponse = await fetch(`${API_BASE}/api/modules/test-connection`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        address: '192.168.1.100',
        type: 'environmental'
      })
    });
    
    console.log('Response status:', testResponse.status);
    console.log('Response headers:', Object.fromEntries(testResponse.headers.entries()));
    
    const testData = await testResponse.json();
    console.log('✅ Module test response:', testData);
    console.log('');

    // Test 3: Module connect endpoint
    console.log('3. Testing module connect endpoint...');
    const connectResponse = await fetch(`${API_BASE}/api/modules/connect`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'environmental',
        ipAddress: '192.168.1.100',
        zoneId: 'test-zone',
        configuration: {
          pollingInterval: 1000,
          thresholds: {}
        }
      })
    });
    
    console.log('Connect response status:', connectResponse.status);
    console.log('Connect response headers:', Object.fromEntries(connectResponse.headers.entries()));
    
    const connectData = await connectResponse.json();
    console.log('✅ Module connect response:', connectData);

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.message.includes('fetch')) {
      console.log('\n💡 Make sure the browser API server is running:');
      console.log('   npm run browser-api');
    }
  }
}

testBrowserAPI();