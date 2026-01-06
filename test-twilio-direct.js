// Direct Twilio test to check if SMS delivery works
require('dotenv').config();
const twilio = require('twilio');

async function testTwilioDirectly() {
  console.log('🧪 Testing Twilio SMS directly...\n');

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  const to = process.env.TWILIO_TO_NUMBER;

  console.log('📋 Configuration:');
  console.log('Account SID:', accountSid ? `${accountSid.substring(0, 10)}...` : 'Missing');
  console.log('Auth Token:', authToken ? `${authToken.substring(0, 10)}...` : 'Missing');
  console.log('From Number:', from);
  console.log('To Number:', to);
  console.log('');

  if (!accountSid || !authToken || !from || !to) {
    console.log('❌ Missing Twilio configuration');
    return;
  }

  try {
    const client = twilio(accountSid, authToken);
    
    console.log('📱 Sending test SMS...');
    const message = await client.messages.create({
      body: '🧪 Direct Twilio Test - If you receive this, Twilio is working correctly!',
      from: from,
      to: to
    });

    console.log('✅ SMS sent successfully!');
    console.log('📋 Message details:');
    console.log('  SID:', message.sid);
    console.log('  Status:', message.status);
    console.log('  Direction:', message.direction);
    console.log('  From:', message.from);
    console.log('  To:', message.to);
    console.log('  Date Created:', message.dateCreated);
    
    console.log('\n🔍 Check your phone for the test message!');
    console.log('📊 You can also check delivery status at:');
    console.log(`   https://console.twilio.com/us1/monitor/logs/messaging/${message.sid}`);

  } catch (error) {
    console.error('❌ Twilio error:', error.message);
    
    if (error.code) {
      console.log('📋 Error details:');
      console.log('  Code:', error.code);
      console.log('  More info:', error.moreInfo);
      
      // Common error codes
      switch (error.code) {
        case 21211:
          console.log('💡 This means the "To" number is invalid or not verified');
          break;
        case 21608:
          console.log('💡 This means the "From" number is not a valid Twilio number');
          break;
        case 20003:
          console.log('💡 Authentication failed - check your Account SID and Auth Token');
          break;
        case 21614:
          console.log('💡 The "To" number is not a mobile number or cannot receive SMS');
          break;
      }
    }
  }
}

testTwilioDirectly();