#!/bin/bash

echo "🚀 Starting Rockfall Prediction System - Browser Mode with SMS Support"
echo ""

echo "📋 Checking setup..."
echo ""

# Check if .env file exists
if [ ! -f .env ]; then
    echo "❌ .env file not found!"
    echo "Please create .env file with Twilio credentials"
    echo "See BROWSER-SMS-SETUP.md for details"
    exit 1
fi

echo "✅ .env file found"

# Check if node_modules exists
if [ ! -d node_modules ]; then
    echo "❌ Dependencies not installed!"
    echo "Running npm install..."
    npm install
fi

echo "✅ Dependencies ready"

echo ""
echo "🔧 Configuration:"
cat .env
echo ""

echo "🚀 Starting Browser API Server and Vite Dev Server..."
echo ""
echo "📱 SMS API will be available at: http://localhost:3001"
echo "🌐 Web App will be available at: http://localhost:3000"
echo ""
echo "Press Ctrl+C to stop both servers"
echo ""

npm run dev:browser