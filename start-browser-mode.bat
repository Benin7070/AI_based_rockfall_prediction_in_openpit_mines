@echo off
echo 🚀 Starting Rockfall Prediction System - Browser Mode with SMS Support
echo.

echo 📋 Checking setup...
echo.

REM Check if .env file exists
if not exist .env (
    echo ❌ .env file not found!
    echo Please create .env file with Twilio credentials
    echo See BROWSER-SMS-SETUP.md for details
    pause
    exit /b 1
)

echo ✅ .env file found

REM Check if node_modules exists
if not exist node_modules (
    echo ❌ Dependencies not installed!
    echo Running npm install...
    npm install
)

echo ✅ Dependencies ready

echo.
echo 🔧 Configuration:
type .env
echo.

echo 🚀 Starting Browser API Server and Vite Dev Server...
echo.
echo 📱 SMS API will be available at: http://localhost:3001
echo 🌐 Web App will be available at: http://localhost:3000
echo.
echo Press Ctrl+C to stop both servers
echo.

npm run dev:browser