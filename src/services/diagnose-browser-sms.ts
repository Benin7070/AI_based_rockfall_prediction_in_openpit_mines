/**
 * Diagnostic script for browser SMS setup
 * Run this to check if everything is configured correctly
 */

import * as fs from 'fs';
import * as path from 'path';
import axios from 'axios';

const API_BASE = 'http://localhost:3001';

async function diagnoseBrowserSMS() {
  console.log('🔍 Diagnosing Browser SMS Setup\n');

  let allGood = true;

  // Check 1: .env file exists
  console.log('1. Checking .env file...');
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    console.log('❌ .env file not found');
    console.log('   Create .env file with Twilio credentials');
    allGood = false;
  } else {
    console.log('✅ .env file exists');
    
    // Check environment variables
    const envContent = fs.readFileSync(envPath, 'utf-8');
    const requiredVars = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_FROM_NUMBER', 'TWILIO_TO_NUMBER'];
    const missingVars = requiredVars.filter(varName => !envContent.includes(varName));
    
    if (missingVars.length > 0) {
      console.log(`❌ Missing environment variables: ${missingVars.join(', ')}`);
      allGood = false;
    } else {
      console.log('✅ All required Twilio variables present');
    }

    // Check port configuration
    if (envContent.includes('BROWSER_API_PORT=3000')) {
      console.log('⚠️  Port conflict: BROWSER_API_PORT should be 3001, not 3000');
      console.log('   Vite dev server uses port 3000');
      allGood = false;
    } else if (envContent.includes('BROWSER_API_PORT=3001')) {
      console.log('✅ Browser API port correctly set to 3001');
    }
  }
  console.log('');

  // Check 2: Dependencies
  console.log('2. Checking dependencies...');
  const packageJsonPath = path.join(process.cwd(), 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    console.log('❌ package.json not found');
    allGood = false;
  } else {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
    const requiredDeps = ['cors', 'express', 'twilio'];
    const missingDeps = requiredDeps.filter(dep => !packageJson.dependencies[dep]);
    
    if (missingDeps.length > 0) {
      console.log(`❌ Missing dependencies: ${missingDeps.join(', ')}`);
      console.log('   Run: npm install');
      allGood = false;
    } else {
      console.log('✅ All required dependencies installed');
    }
  }
  console.log('');

  // Check 3: API Server
  console.log('3. Checking API server...');
  try {
    const response = await axios.get(`${API_BASE}/health`, { timeout: 5000 });
    console.log('✅ API server is running');
    console.log(`   Status: ${response.data.status}`);
    console.log(`   Service: ${response.data.service}`);
  } catch (error) {
    console.log('❌ API server not responding');
    if (error.code === 'ECONNREFUSED') {
      console.log('   Server is not running. Start it with: npm run browser-api');
    } else {
      console.log(`   Error: ${error.message}`);
    }
    allGood = false;
  }
  console.log('');

  // Check 4: SMS endpoint
  if (allGood) {
    console.log('4. Testing SMS endpoint...');
    try {
      const response = await axios.post(`${API_BASE}/api/notifications/sms`, {
        body: '🔍 Diagnostic test SMS from Browser Mode'
      }, { timeout: 10000 });
      
      if (response.data.success) {
        console.log('✅ SMS endpoint working');
        console.log(`   SMS SID: ${response.data.sid}`);
        console.log(`   Sent to: ${response.data.to}`);
      } else {
        console.log('❌ SMS endpoint failed');
        console.log(`   Error: ${response.data.error}`);
        allGood = false;
      }
    } catch (error) {
      console.log('❌ SMS endpoint error');
      if (error.response) {
        console.log(`   Status: ${error.response.status}`);
        console.log(`   Error: ${error.response.data.error}`);
      } else {
        console.log(`   Error: ${error.message}`);
      }
      allGood = false;
    }
  } else {
    console.log('4. Skipping SMS test (previous checks failed)');
  }
  console.log('');

  // Summary
  console.log('📋 Diagnosis Summary:');
  if (allGood) {
    console.log('🎉 Everything looks good! Browser SMS should work.');
    console.log('');
    console.log('🚀 To start the application:');
    console.log('   npm run dev:browser');
    console.log('');
    console.log('🧪 To test SMS manually:');
    console.log('   1. Open http://localhost:3000');
    console.log('   2. Go to Risk Map tab');
    console.log('   3. Click "Send Test SMS" button');
  } else {
    console.log('❌ Issues found. Please fix the problems above.');
    console.log('');
    console.log('📖 For detailed setup instructions, see:');
    console.log('   BROWSER-SMS-SETUP.md');
  }
}

// Run the diagnosis
diagnoseBrowserSMS().catch(console.error);