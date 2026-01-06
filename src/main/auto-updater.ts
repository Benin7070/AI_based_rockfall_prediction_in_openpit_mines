/**
 * Auto-updater configuration for Electron application
 * Handles automatic updates for the Rockfall Prediction System
 */

// import { autoUpdater } from 'electron-updater';
import { BrowserWindow, dialog } from 'electron';
// import log from 'electron-log';

// Mock dependencies for development
const log = {
  info: (...args: any[]) => console.log('[INFO]', ...args),
  error: (...args: any[]) => console.error('[ERROR]', ...args),
  warn: (...args: any[]) => console.warn('[WARN]', ...args),
  transports: {
    file: { level: 'info' }
  }
};

const autoUpdater = {
  logger: log,
  autoDownload: false,
  autoInstallOnAppQuit: true,
  currentVersion: { version: '1.0.0' },
  on: (event: string, callback: (...args: any[]) => void) => {},
  checkForUpdates: () => Promise.resolve(),
  downloadUpdate: () => Promise.resolve(),
  quitAndInstall: (isSilent: boolean, isForceRunAfter: boolean) => {},
  setFeedURL: (options: any) => {}
};

// Configure logging
autoUpdater.logger = log;
(autoUpdater.logger as typeof log).transports.file.level = 'info';

// Configure auto-updater
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

export class AutoUpdater {
  private mainWindow: BrowserWindow | null = null;
  private updateCheckInterval: NodeJS.Timeout | null = null;

  constructor(mainWindow: BrowserWindow) {
    this.mainWindow = mainWindow;
    this.setupEventHandlers();
  }

  /**
   * Setup event handlers for auto-updater
   */
  private setupEventHandlers(): void {
    // Update available
    autoUpdater.on('update-available', (info) => {
      log.info('Update available:', info);
      
      if (this.mainWindow) {
        dialog.showMessageBox(this.mainWindow, {
          type: 'info',
          title: 'Update Available',
          message: `A new version (${info.version}) is available. Would you like to download it now?`,
          buttons: ['Download', 'Later'],
          defaultId: 0,
          cancelId: 1
        }).then((result) => {
          if (result.response === 0) {
            autoUpdater.downloadUpdate();
          }
        });
      }
    });

    // Update not available
    autoUpdater.on('update-not-available', (info) => {
      log.info('Update not available:', info);
    });

    // Update error
    autoUpdater.on('error', (err) => {
      log.error('Update error:', err);
      
      if (this.mainWindow) {
        dialog.showMessageBox(this.mainWindow, {
          type: 'error',
          title: 'Update Error',
          message: 'An error occurred while checking for updates.',
          detail: err.message
        });
      }
    });

    // Download progress
    autoUpdater.on('download-progress', (progressObj) => {
      const logMessage = `Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent}% (${progressObj.transferred}/${progressObj.total})`;
      log.info(logMessage);
      
      // Send progress to renderer
      if (this.mainWindow) {
        this.mainWindow.webContents.send('update-download-progress', {
          percent: progressObj.percent,
          transferred: progressObj.transferred,
          total: progressObj.total
        });
      }
    });

    // Update downloaded
    autoUpdater.on('update-downloaded', (info) => {
      log.info('Update downloaded:', info);
      
      if (this.mainWindow) {
        dialog.showMessageBox(this.mainWindow, {
          type: 'info',
          title: 'Update Ready',
          message: 'Update downloaded. The application will restart to install the update.',
          buttons: ['Restart Now', 'Later'],
          defaultId: 0,
          cancelId: 1
        }).then((result) => {
          if (result.response === 0) {
            // Quit and install update
            setImmediate(() => autoUpdater.quitAndInstall(false, true));
          }
        });
      }
    });
  }

  /**
   * Check for updates manually
   */
  public checkForUpdates(): void {
    log.info('Checking for updates...');
    autoUpdater.checkForUpdates().catch((err) => {
      log.error('Failed to check for updates:', err);
    });
  }

  /**
   * Start automatic update checks
   * @param intervalHours - Hours between update checks (default: 24)
   */
  public startAutoUpdateChecks(intervalHours: number = 24): void {
    // Check immediately on start
    this.checkForUpdates();

    // Setup periodic checks
    const intervalMs = intervalHours * 60 * 60 * 1000;
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates();
    }, intervalMs);

    log.info(`Auto-update checks started (every ${intervalHours} hours)`);
  }

  /**
   * Stop automatic update checks
   */
  public stopAutoUpdateChecks(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
      log.info('Auto-update checks stopped');
    }
  }

  /**
   * Get current version
   */
  public getCurrentVersion(): string {
    return autoUpdater.currentVersion.version;
  }

  /**
   * Set update feed URL (for custom update servers)
   */
  public setFeedURL(url: string): void {
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: url
    });
    log.info(`Update feed URL set to: ${url}`);
  }
}

/**
 * Initialize auto-updater
 * Call this from main process after app is ready
 */
export function initAutoUpdater(mainWindow: BrowserWindow, enableAutoCheck: boolean = true): AutoUpdater {
  const updater = new AutoUpdater(mainWindow);
  
  if (enableAutoCheck && process.env.NODE_ENV === 'production') {
    // Only enable auto-updates in production
    updater.startAutoUpdateChecks(24); // Check every 24 hours
  }
  
  return updater;
}
