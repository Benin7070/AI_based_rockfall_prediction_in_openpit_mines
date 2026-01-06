import { app, BrowserWindow } from 'electron';
import path from 'path';
import { setupIpcHandlers, cleanupServices } from './ipc-handlers';
import { initAutoUpdater } from './auto-updater';
import * as dotenv from 'dotenv';

// Load environment variables from .env in project root
dotenv.config();

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  const preloadPath = path.join(__dirname, 'preload.js');
  
  console.log('[Main] Creating window with preload:', preloadPath);
  console.log('[Main] __dirname:', __dirname);
  console.log('[Main] Preload exists:', require('fs').existsSync(preloadPath));
  
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Load the app
  if (!app.isPackaged) {
    console.log('[Main] Loading development URL: http://localhost:3000');
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Initialize auto-updater (only in production)
  if (process.env.NODE_ENV === 'production') {
    initAutoUpdater(mainWindow, true);
  }
}

app.whenReady().then(() => {
  setupIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async (event) => {
  event.preventDefault();
  await cleanupServices();
  app.exit(0);
});
