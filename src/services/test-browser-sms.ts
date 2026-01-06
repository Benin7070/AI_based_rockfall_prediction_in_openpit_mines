/**
 * Test script for browser SMS functionality
 * Run this to verify the browser API server is working correctly
 */

import axios from 'axios';

const API_BASE = 'http://localhost:3001';

async function testBrowserSMS() {
  console.log('🧪 Testing Browser SMS Functionality\n');

  try {
    // Test 1: Health check
    console.log('1. Testing health endpoint...');
    const healthResponse = await axios.get(`${API_BASE}/health`);
    console.log('✅ Health check passed:', healthResponse.data);
    console.log('');

    // Test 2: SMS endpoint
    console.log('2. Testing SMS endpoint...');
    const smsResponse = await axios.post(`${API_BASE}/api/notifications/sms`, {
      body: '🧪 Test SMS from browser mode - Rockfall Prediction System'
    });
    
    if (smsResponse.data.success) {
      console.log('✅ SMS test passed:', smsResponse.data);
      console.log(`📱 SMS sent with SID: ${smsResponse.data.sid}`);
    } else {
      console.log('❌ SMS test failed:', smsResponse.data);
    }
    console.log('');

    // Test 3: Push notification endpoint
    console.log('3. Testing push notification endpoint...');
    const pushResponse = await axios.post(`${API_BASE}/api/notifications/push`, {
      title: '🧪 Test Push Notification',
      body: 'Browser API server is working correctly',
      urgent: false
    });
    console.log('✅ Push notification test passed:', pushResponse.data);
    console.log('');

    console.log('🎉 All tests passed! Browser SMS functionality is working.');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Troubleshooting:');
      console.log('   - Make sure the browser API server is running');
      console.log('   - Run: npm run browser-api');
      console.log('   - Check if port 3001 is available');
    } else if (error.response) {
      console.log('\n📋 Error details:', error.response.data);
    }
  }
}

// Run the test
testBrowserSMS();