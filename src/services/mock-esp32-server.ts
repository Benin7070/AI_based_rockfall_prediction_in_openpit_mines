/**
 * Mock ESP32 Server for Development Testing
 * Simulates both environmental and radar modules
 */

import express, { Express, Request, Response } from 'express';
import type { EnvironmentalData, RadarData } from '../shared/types';

export interface MockServerConfig {
  environmentalPort?: number;
  radarPort?: number;
  verbose?: boolean;
}

export class MockESP32Server {
  private environmentalApp: Express;
  private radarApp: Express;
  private environmentalServer: any;
  private radarServer: any;
  private config: Required<MockServerConfig>;
  
  // Simulated sensor state
  private currentAngle: number = 0;
  private scanDirection: number = 1; // 1 for forward, -1 for backward
  private radarDistances: { angle: number; distance: number }[] = [];
  private uptime: number = 0;
  private uptimeInterval?: NodeJS.Timeout;

  constructor(config?: MockServerConfig) {
    this.config = {
      environmentalPort: config?.environmentalPort || 3001,
      radarPort: config?.radarPort || 3002,
      verbose: config?.verbose || false
    };

    this.environmentalApp = express();
    this.radarApp = express();

    this.setupEnvironmentalRoutes();
    this.setupRadarRoutes();
  }

  /**
   * Setup environmental module routes
   */
  private setupEnvironmentalRoutes(): void {
    this.environmentalApp.use(express.json());

    // Main data endpoint
    this.environmentalApp.get('/data', (_req: Request, res: Response) => {
      const data = this.generateEnvironmentalData();
      
      if (this.config.verbose) {
        console.log('[Environmental Module] Data requested:', {
          temperature: data.environmental.temperature_bmp,
          pressure: data.environmental.pressure,
          moisture: data.environmental.soil_moisture
        });
      }

      res.json(data);
    });

    // Calibration endpoint
    this.environmentalApp.post('/calibrate', (req: Request, res: Response) => {
      const { type } = req.body;
      
      if (this.config.verbose) {
        console.log(`[Environmental Module] Calibration requested: ${type}`);
      }

      if (type !== 'dry' && type !== 'wet') {
        return res.status(400).json({ error: 'Invalid calibration type' });
      }

      res.json({ success: true, type });
    });

    // Health check
    this.environmentalApp.get('/health', (_req: Request, res: Response) => {
      res.json({ status: 'ok', module: 'environmental' });
    });
  }

  /**
   * Setup radar module routes
   */
  private setupRadarRoutes(): void {
    this.radarApp.use(express.json());

    // Main data endpoint
    this.radarApp.get('/data', (_req: Request, res: Response) => {
      const data = this.generateRadarData();
      
      if (this.config.verbose) {
        console.log('[Radar Module] Data requested:', {
          angle: data.radar.current_angle,
          distance: data.radar.current_distance,
          scanning: data.radar.scanning
        });
      }

      res.json(data);
    });

    // Control endpoint (start/stop scanning)
    this.radarApp.post('/control', (req: Request, res: Response) => {
      const { action } = req.body;
      
      if (this.config.verbose) {
        console.log(`[Radar Module] Control action: ${action}`);
      }

      res.json({ success: true, action });
    });

    // Health check
    this.radarApp.get('/health', (_req: Request, res: Response) => {
      res.json({ status: 'ok', module: 'radar' });
    });
  }

  /**
   * Generate simulated environmental data
   */
  private generateEnvironmentalData(): EnvironmentalData {
    // Simulate realistic sensor readings with some variation
    const baseTemp = 22;
    const tempVariation = (Math.random() - 0.5) * 2;
    
    const basePressure = 101325; // Standard atmospheric pressure in Pa
    const pressureVariation = (Math.random() - 0.5) * 1000;

    const baseMoisture = 512; // Mid-range for 10-bit ADC
    const moistureVariation = Math.floor((Math.random() - 0.5) * 100);

    // Simulate small vibrations
    const accelNoise = () => (Math.random() - 0.5) * 0.2;
    const gyroNoise = () => (Math.random() - 0.5) * 0.1;

    return {
      timestamp: Date.now(),
      module: 'environmental',
      environmental: {
        temperature_bmp: parseFloat((baseTemp + tempVariation).toFixed(2)),
        temperature_mpu: parseFloat((baseTemp + tempVariation + 0.5).toFixed(2)),
        pressure: parseFloat((basePressure + pressureVariation).toFixed(2)),
        soil_moisture: Math.max(0, Math.min(1023, baseMoisture + moistureVariation))
      },
      motion: {
        accelerometer: [
          parseFloat(accelNoise().toFixed(3)),
          parseFloat(accelNoise().toFixed(3)),
          parseFloat((9.81 + accelNoise()).toFixed(3)) // Gravity on Z-axis
        ],
        gyroscope: [
          parseFloat(gyroNoise().toFixed(3)),
          parseFloat(gyroNoise().toFixed(3)),
          parseFloat(gyroNoise().toFixed(3))
        ]
      },
      status: {
        bmp_connected: true,
        mpu_connected: true
      },
      wifi_rssi: -50 + Math.floor(Math.random() * 20), // -50 to -70 dBm
      uptime: this.uptime
    };
  }

  /**
   * Generate simulated radar data
   */
  private generateRadarData(): RadarData {
    // Update scanning angle
    this.currentAngle += this.scanDirection * 5; // Move 5 degrees per request

    // Reverse direction at boundaries
    if (this.currentAngle >= 180) {
      this.currentAngle = 180;
      this.scanDirection = -1;
    } else if (this.currentAngle <= 0) {
      this.currentAngle = 0;
      this.scanDirection = 1;
    }

    // Generate distance reading (simulate wall at varying distances)
    const baseDistance = 200; // cm
    const distanceVariation = Math.sin(this.currentAngle * Math.PI / 180) * 50;
    const currentDistance = parseFloat((baseDistance + distanceVariation + (Math.random() - 0.5) * 10).toFixed(2));

    // Update distances array
    const existingIndex = this.radarDistances.findIndex(d => d.angle === this.currentAngle);
    if (existingIndex >= 0) {
      this.radarDistances[existingIndex].distance = currentDistance;
    } else {
      this.radarDistances.push({ angle: this.currentAngle, distance: currentDistance });
    }

    // Keep only last 37 readings (0-180 in 5-degree increments)
    if (this.radarDistances.length > 37) {
      this.radarDistances.shift();
    }

    // Simulate rain sensor
    const rainValue = Math.floor(Math.random() * 4095); // 12-bit ADC
    const wetnessPercent = parseFloat(((4095 - rainValue) / 4095 * 100).toFixed(2));
    
    let rainStatus: 'DRY' | 'LIGHT_RAIN' | 'MODERATE_RAIN' | 'HEAVY_RAIN';
    if (wetnessPercent < 10) rainStatus = 'DRY';
    else if (wetnessPercent < 30) rainStatus = 'LIGHT_RAIN';
    else if (wetnessPercent < 60) rainStatus = 'MODERATE_RAIN';
    else rainStatus = 'HEAVY_RAIN';

    return {
      timestamp: Date.now(),
      module: 'radar',
      radar: {
        current_angle: this.currentAngle,
        current_distance: currentDistance,
        distances: [...this.radarDistances],
        scanning: true,
        servo_connected: true,
        ultrasonic_connected: true
      },
      rain: {
        raw_value: rainValue,
        wetness_percent: wetnessPercent,
        status: rainStatus,
        connected: true
      },
      wifi_rssi: -55 + Math.floor(Math.random() * 20), // -55 to -75 dBm
      uptime: this.uptime
    };
  }

  /**
   * Start both mock servers
   */
  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        // Start uptime counter
        this.uptime = 0;
        this.uptimeInterval = setInterval(() => {
          this.uptime += 1000; // Increment by 1 second
        }, 1000);

        // Start environmental server
        this.environmentalServer = this.environmentalApp.listen(
          this.config.environmentalPort,
          () => {
            console.log(`[Mock Environmental Module] Running on http://localhost:${this.config.environmentalPort}`);
          }
        );

        // Start radar server
        this.radarServer = this.radarApp.listen(
          this.config.radarPort,
          () => {
            console.log(`[Mock Radar Module] Running on http://localhost:${this.config.radarPort}`);
            resolve();
          }
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Stop both mock servers
   */
  stop(): Promise<void> {
    return new Promise((resolve) => {
      // Stop uptime counter
      if (this.uptimeInterval) {
        clearInterval(this.uptimeInterval);
      }

      let closed = 0;
      const checkComplete = () => {
        closed++;
        if (closed === 2) {
          console.log('[Mock ESP32 Servers] Stopped');
          resolve();
        }
      };

      if (this.environmentalServer) {
        this.environmentalServer.close(() => {
          console.log('[Mock Environmental Module] Stopped');
          checkComplete();
        });
      } else {
        checkComplete();
      }

      if (this.radarServer) {
        this.radarServer.close(() => {
          console.log('[Mock Radar Module] Stopped');
          checkComplete();
        });
      } else {
        checkComplete();
      }
    });
  }

  /**
   * Get server URLs
   */
  getUrls(): { environmental: string; radar: string } {
    return {
      environmental: `http://localhost:${this.config.environmentalPort}`,
      radar: `http://localhost:${this.config.radarPort}`
    };
  }
}

// CLI interface for running mock servers standalone
if (require.main === module) {
  const server = new MockESP32Server({ verbose: true });
  
  server.start().then(() => {
    const urls = server.getUrls();
    console.log('\n=== Mock ESP32 Servers Started ===');
    console.log(`Environmental Module: ${urls.environmental}/data`);
    console.log(`Radar Module: ${urls.radar}/data`);
    console.log('\nPress Ctrl+C to stop\n');
  }).catch(error => {
    console.error('Failed to start mock servers:', error);
    process.exit(1);
  });

  // Handle shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    await server.stop();
    process.exit(0);
  });
}
