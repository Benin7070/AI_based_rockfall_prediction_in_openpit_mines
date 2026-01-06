# 🏔️ Rockfall Prediction System v1.0.0

![Status](https://img.shields.io/badge/Status-In%20Development-orange)
![Version](https://img.shields.io/badge/version-1.0.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

A specific-purpose AI-driven desktop application designed to monitor, analyze, and predict rockfall risks in open-pit mines. This system integrates real-time IoT sensor data with advanced machine learning pipelines to provide actionable insights for mining safety.

---

## 🏗️ System Architecture

The system follows a modular architecture, keeping the heavy ML processing and hardware communication separate from the UI thread.

```mermaid
graph TD
    subgraph "Hardware Layer (IoT)"
        ESP[ESP32 Sensors] -->|WiFi/Serial| HS[HardwareService]
        Radar[Radar Modules] -->|Serial| HS
    end

    subgraph "Electron Main Process (Backend)"
        HS -->|Raw Data| DPS[DataProcessingService]
        DPS -->|Sanitized Data| MLS[MLService]
        DPS -->|Sanitized Data| AS[AlertService]
        MLS -->|Risk Scores| DS[(SQLite Database)]
        AS -->|Critical Alert| SMS[Twilio SMS]
        
        subgraph "Offline ML Pipeline"
            Python[Python Scripts]
            Models[TensorFlow/Joblib]
            Python <-->|Child Process| DPS
        end
    end

    subgraph "Renderer Process (Frontend)"
        React[React UI] -->|IPC Invocation| IPC[IPC Handlers]
        IPC -->|Events/Data| React
    end

    HS -.-> IPC
    MLS -.-> IPC
    AS -.-> IPC
```

---

## 🔄 Workflow Activity Diagram

How data flows from the sensor to the decision-maker:

```mermaid
sequenceDiagram
    participant S as Sensors (ESP32)
    participant B as Backend Service
    participant ML as ML Risk Engine
    participant DB as Database
    participant UI as Dashboard

    loop Every 1 Second
        S->>B: Send Telemetry (Vibration, Moisture)
        B->>B: Validate & Sanitize
        
        rect rgb(240, 240, 240)
            Note right of B: Anomaly Detection
            alt Threshold Exceeded
                B->>UI: TRIGGER ALERT (Red)
                B->>DB: Log Critical Event
            end
        end

        B->>ML: Feed Data to Model
        ML->>ML: Calculate Zone Risk Score
        ML->>DB: Store Prediction
        ML-->>UI: Update Heatmap Colors
    end
```

---

## � Business Aspects

### Value Proposition
*   **Operational Continuity**: Traditional slope failures cause massive downtime (weeks to months) for cleanup and investigation. By predicting failures, operations can be paused surgically rather than reactively, saving millions in lost production.
*   **Safety Compliance**: Meets and exceeds modern safety regulations (MSHA/OSHA) for automated slope monitoring, reducing liability insurance premiums.
*   **Cost Efficiency**:
    *   **Competitor**: Ground-based Radar Truck (~$250k - $500k initial + staff).
    *   **Our Solution**: Distributed IoT Grid (~$5k initial + minimal maintenance).

### Target Audinece
*   **Mid-tier Open-Pit Mines**: Operations that cannot justify the CapEx of military-grade radar systems but need reliable safety monitoring.
*   **Quarries & Construction Sites**: Temporary excavation sites needing portable, rapid-deployment monitoring.

---

## 🛠️ Hardware & Rationale

We selected hardware components that balance **cost**, **reliability**, and **availability**.

| Component | Choice | Rationale |
| :--- | :--- | :--- |
| **Microcontroller** | **ESP32-WROOM** | • **Dual-Core**: Handles sensor polling on one core and WiFi communication on the other.<br>• **Low Power**: Can run on solar/battery for weeks.<br>• **Cost**: <$5 per unit makes mass deployment viable. |
| **Vibration Sensor** | **MPU6050** | • **6-Axis**: Measures both acceleration (impact) and gyro (rotation/tilt), critical for detecting "pre-failure" shifting.<br>• **Sensitivity**: Programmable ranges (±2g to ±16g) to detect micro-tremors vs. massive slides. |
| **Moisture Sensor** | **Capacitive v1.2**| • **Corrosion Resistant**: Unlike resistive sensors, capacitive probes don't corrode, essential for long-term soil burial.<br>• **Predictive**: High soil moisture is the #1 leading indicator of slope instability before a rockfall. |
| **Communication** | **WiFi / LoRa** | • **WiFi**: Used for high-bandwidth real-time telemetry near site offices.<br>• **LoRa (Optional)**: For long-range (km+) deployment in deep pits without cellular coverage. |

---

## 🧑‍� Tech Stack

*   **Electron (Cross-Platform Desktop)**: Chosen over a web app because mining sites often have poor internet. Electron allows the app to function 100% offline, processing data locally on the site computer.
*   **React + TypeScript**: Ensures a robust, type-safe frontend that can handle complex state management for the interactive map without crashing.
*   **SQLite (`better-sqlite3`)**: High-performance local storage. We need to write sensor data ~50 times/second; SQLite handles this throughput locally with zero network latency.
*   **Python (Backend Analysis)**: Leverages the mature ecosystem of Data Science libraries (Pandas, TensorFlow) for the heavy calculation parts of the pipeline, bridged seamlessly to the Node.js backend.

---

## ⚠️ Disclaimer

> [!CAUTION]
> **DEVELOPMENT STAGE PRODUCT**
> 
> This software is currently in **v1.0.0 (Beta)** and is intended for testing and development purposes only.
> *   Do not rely solely on this system for critical life-safety decisions.
> *   The Machine Learning models included in the simulation mode are for demonstration; production deployment requires training on site-specific geological data.
> *   Always adhere to standard mining safety protocols and regulations.

---

## 📦 Installation & Setup

### Prerequisites
*   Node.js v18+
*   Python 3.9+ (for ML features)

### Quick Start
```bash
# Clone the repository
git clone https://github.com/your-org/rockfall-prediction-system.git

# Install dependencies
npm install

# Run in development mode
npm run dev
```

### Build for Production
```bash
npm run package:win  # For Windows
npm run package:mac  # For macOS
npm run package:linux # Linux
```

---

*Built with ❤️ for Mining Safety*
