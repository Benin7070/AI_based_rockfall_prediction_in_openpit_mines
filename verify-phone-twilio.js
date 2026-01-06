// Script to help verify your phone number with Twilio
require('dotenv').config();
const twilio = require('twilio');

async function checkPhoneVerification() {
  console.log('📱 Checking Twilio Phone Number Verification\n');

  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const phoneNumber = process.env.TWILIO_TO_NUMBER;

  if (!accountSid || !authToken || !phoneNumber) {
    console.log('❌ Missing Twilio configuration');
    return;
  }

  try {
    const client = twilio(accountSid, authToken);
    
    console.log('🔍 Checking verified phone numbers...');
    
    // List verified phone numbers (using correct API)
    const outgoingCallerIds = await client.outgoingCallerIds.list();
    
    console.log(`📋 Found ${outgoingCallerIds.length} verified numbers:`);
    
    let isVerified = false;
    outgoingCallerIds.forEach((callerId, index) => {
      console.log(`${index + 1}. ${callerId.phoneNumber} - Friendly Name: ${callerId.friendlyName}`);
      if (callerId.phoneNumber === phoneNumber) {
        isVerified = true;
      }
    });
    
    console.log('');
    
    if (isVerified) {
      console.log('✅ Your phone number is verified!');
      console.log('   SMS should work normally (may still have trial delays)');
    } else {
      console.log('❌ Your phone number is NOT verified');
      console.log('');
      console.log('🔧 To verify your number:');
      console.log('1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/verified');
      console.log('2. Click "Add a new Caller ID"');
      console.log(`3. Enter: ${phoneNumber}`);
      console.log('4. Complete the verification process');
      console.log('');
      console.log('💡 Alternative: Upgrade to a paid account ($20 minimum)');
    }
    
    // Check recent messages
    console.log('📨 Checking recent SMS messages...');
    const messages = await client.messages.list({ limit: 5 });
    
    if (messages.length > 0) {
      console.log('📋 Recent messages:');
      messages.forEach((msg, index) => {
        console.log(`${index + 1}. To: ${msg.to} | Status: ${msg.status} | Date: ${msg.dateCreated}`);
        if (msg.errorCode) {
          console.log(`   Error: ${msg.errorCode} - ${msg.errorMessage}`);
        }
      });
    } else {
      console.log('📭 No recent messages found');
    }

  } catch (error) {
    console.error('❌ Error checking verification:', error.message);
  }
}

checkPhoneVerification();