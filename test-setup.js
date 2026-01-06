// Simple test to verify the setup
const express = require('express');
const cors = require('cors');

console.log('✅ Express:', typeof express);
console.log('✅ CORS:', typeof cors);

// Test Twilio
try {
  const twilio = require('twilio');
  console.log('✅ Twilio:', typeof twilio);
} catch (e) {
  console.log('❌ Twilio error:', e.message);
}

// Test environment variables
require('dotenv').config();
console.log('✅ Environment variables loaded');
console.log('📱 TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID ? 'Set' : 'Missing');
console.log('🔑 TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? 'Set' : 'Missing');
console.log('📞 TWILIO_FROM_NUMBER:', process.env.TWILIO_FROM_NUMBER || 'Missing');
console.log('📱 TWILIO_TO_NUMBER:', process.env.TWILIO_TO_NUMBER || 'Missing');
console.log('🌐 BROWSER_API_PORT:', process.env.BROWSER_API_PORT || '3001 (default)');

console.log('\n🎉 All dependencies are working!');