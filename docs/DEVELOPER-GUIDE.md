# Developer Guide

## Table of Contents

1. [Getting Started](#getting-started)
2. [Architecture Overview](#architecture-overview)
3. [Development Environment](#development-environment)
4. [Code Structure](#code-structure)
5. [Adding New Features](#adding-new-features)
6. [Testing Guidelines](#testing-guidelines)
7. [Code Style and Standards](#code-style-and-standards)
8. [Contributing](#contributing)
9. [Deployment](#deployment)
10. [Future Enhancements](#future-enhancements)

## Getting Started

### Prerequisites

- **Node.js**: v18.x or higher
- **npm**: v9.x or higher
- **Git**: Latest version
- **Code Editor**: VS Code recommended
- **TypeScript**: Knowledge of TypeScript 5.x

### Initial Setup

```bash
# Clone repository
git clone https://github.com/your-org/rockfall-prediction-system.git
cd rockfall-prediction-system

# Install dependencies
npm install

# Initialize database
npm run test:db

# Start development mode
npm run dev
```

### Recommended VS Code Extensions

- **ESLint**: Code linting
- **Prettier**: Code formatting
- **TypeScript**: Enhanced TypeScript support
- **Tailwind CSS IntelliSense**: TailwindCSS autocomplete
- **SQLite Viewer**: View database files
- **GitLens**: Enhanced Git integration

### Project Configuration

Create `.vscode/settings.json`:

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "typescript.tsdk": "node_modules/typescript/lib",
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/build": true
  }
}
```

## Architecture Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                  Electron Application                    │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────────────┐         ┌──────────────────┐     │
│  │  Main Process    │◄───────►│ Renderer Process │     │
│  │  (Node.js)       │   IPC   │  (React)         │     │
│  └────────┬─────────┘         └──────────────────┘     │
│           │                                              │
│  ┌────────▼─────────────────────────────────────┐      │
│  │           Backend Services                    │      │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐   │      │
│  │  │  Data    │  │ Hardware │  │    ML    │   │      │
│  │  │ Service  │  │ Service  │  │ Service  │   │      │
│  │  └──────────┘  └──────────┘  └──────────┘   │      │
│  └───────────────────────────────────────────────┘      │
│           │                                              │
│  ┌────────▼─────────┐                                   │
│  │  SQLite Database │                                   │
│  └──────────────────┘                                   │
└─────────────────────────────────────────────────────────┘
           │
           │ HTTP/WebSocket
           │
    ┌──────▼──────┐
    │ ESP32 Modules│
    └─────────────┘
```

### Technology Stack

**Frontend**:
- React 18 with TypeScript
- Zustand for state management
- TailwindCSS for styling
- Recharts for data visualization
- Leaflet for maps

**Backend**:
- Electron main process
- Node.js services
- SQLite database
- Express for internal APIs

**Build Tools**:
- Vite for frontend bundling
- TypeScript compiler for main process
- Electron Builder for packaging

### Key Design Patterns

1. **Service Layer Pattern**: Business logic in services
2. **Repository Pattern**: Data access abstraction
3. **Observer Pattern**: IPC event communication
4. **State Management**: Zustand stores
5. **Error Handling**: Centralized error handler

## Development Environment

### Directory Structure

See APPLICATION-STRUCTURE.md for complete directory structure.

### Environment Variables

Create `.env` file (not committed):

```bash
# Development
NODE_ENV=development
VITE_DEV_SERVER_PORT=3000

# ML Service
ML_API_ENDPOINT=http://localhost:5000
ML_API_KEY=your_api_key_here

# Database
DB_PATH=./data/rockfall.db

# Logging
LOG_LEVEL=debug
LOG_FILE=./logs/app.log

# Hardware (for testing)
MOCK_ESP32=true
ENV_MODULE_IP=localhost:8080
RADAR_MODULE_IP=localhost:8081
```

### Development Scripts

```bash
# Development
npm run dev              # Start dev mode (hot reload)
npm run dev:renderer     # Start Vite only
npm run dev:main         # Build and start Electron only

# Building
npm run build            # Build for production
npm run build:renderer   # Build frontend only
npm run build:main       # Build main process only

# Testing
npm run test:hardware    # Test hardware communication
npm run test:db          # Test database operations
npm run test:ml          # Test ML service
npm run mock-esp32       # Start mock ESP32 servers

# Packaging
npm run package          # Package for current platform
npm run package:win      # Package for Windows
npm run package:mac      # Package for macOS
npm run package:linux    # Package for Linux
npm run package:dir      # Package without installer

# Utilities
npm run verify:packaging # Verify packaging config
```

## Code Structure

### Main Process

See `src/main/IPC-HANDLERS.md` for IPC communication details.

### Renderer Process

See `src/renderer/LAYOUT.README.md` for UI structure.

### Services

Each service has its own README:
- `src/services/DataService.ts` - Database operations
- `src/services/HardwareService.ts` - ESP32 communication
- `src/services/MLService.ts` - ML integration
- `src/services/AlertService.ts` - Alert management
- `src/services/DataExportService.ts` - Data export
- `src/services/HealthMonitorService.ts` - System health
- `src/services/ErrorHandler.ts` - Error handling
- `src/services/DataProcessingService.ts` - Data processing
- `src/services/TransformerModelService.ts` - ML model integration
- `src/services/ConfigurationService.ts` - Configuration management

## Adding New Features

### Step-by-Step Process

1. **Plan the Feature**
   - Define requirements
   - Design data models
   - Identify affected components
   - Plan testing strategy

2. **Create Feature Branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Implement Backend** (if needed)
   - Add service class
   - Add IPC handlers
   - Update types

4. **Implement Frontend**
   - Create components
   - Add stores (if needed)
   - Update UI

5. **Add Tests**
   - Unit tests
   - Integration tests
   - Manual testing

6. **Update Documentation**
   - User guide (if user-facing)
   - API docs (if API change)
   - README (if significant)

7. **Submit Pull Request**
   ```bash
   git add .
   git commit -m "feat: add feature description"
   git push origin feature/your-feature-name
   ```

## Testing Guidelines

### Unit Testing

Test individual services and components in isolation.

### Integration Testing

```bash
# Start mock ESP32 server
npm run mock-esp32

# Run hardware tests
npm run test:hardware

# Run database tests
npm run test:db

# Run ML tests
npm run test:ml
```

### Manual Testing Checklist

- [ ] Application starts without errors
- [ ] All views load correctly
- [ ] Module connection works
- [ ] Data displays in real-time
- [ ] Alerts trigger appropriately
- [ ] Export functionality works
- [ ] Configuration saves correctly
- [ ] Application closes cleanly

## Code Style and Standards

### TypeScript Guidelines

**Use Strict Types**:
```typescript
// Good
interface User {
  id: string;
  name: string;
}

// Avoid
function getUser(id: any): any
```

**Use Async/Await**:
```typescript
// Good
async function fetchData(): Promise<Data> {
  const response = await axios.get('/api/data');
  return response.data;
}
```

**Error Handling**:
```typescript
try {
  const result = await riskyOperation();
  return result;
} catch (error) {
  logger.error('Operation failed', error);
  throw new ApplicationError('User-friendly message', error);
}
```

### Naming Conventions

- **Files**: PascalCase for components, camelCase for utilities
- **Components**: PascalCase (e.g., `MineMap.tsx`)
- **Functions**: camelCase (e.g., `fetchData`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `MAX_RETRIES`)
- **Interfaces**: PascalCase (e.g., `SensorData`)

### Code Formatting

Use Prettier with default settings. Format on save is recommended.

## Contributing

### Pull Request Process

1. Create feature branch
2. Make changes with tests
3. Update documentation
4. Commit with conventional commits:
   - `feat:` New feature
   - `fix:` Bug fix
   - `docs:` Documentation
   - `style:` Formatting
   - `refactor:` Code restructuring
   - `test:` Adding tests
   - `chore:` Maintenance

5. Push and create PR
6. Address review comments

### Code Review Checklist

- [ ] Code follows style guidelines
- [ ] Tests are included and passing
- [ ] Documentation is updated
- [ ] No console.log statements
- [ ] Error handling is appropriate
- [ ] Performance is acceptable
- [ ] Security considerations addressed

## Deployment

### Building for Production

```bash
npm run build
npm start  # Test built application
npm run package  # Create installer
```

### Release Process

1. Update version: `npm version patch`
2. Update CHANGELOG.md
3. Create git tag: `git tag v1.0.1`
4. Build installers: `npm run package:all`
5. Test on each platform
6. Publish to GitHub Releases

## Future Enhancements

### Phase 2: ML Integration (High Priority)

Connect to actual ML models:
- Set up Python ML service
- Implement REST API endpoints
- Train Random Forest model
- Train Transformer model
- Integrate with application
- Validate predictions

**Estimated Effort**: 4-6 weeks

### Phase 3: Multi-Mine Support (Medium Priority)

Support multiple mine sites:
- Add mine selection UI
- Update database schema
- Implement mine switching
- Add mine-specific configurations

**Estimated Effort**: 2-3 weeks

### Phase 4: Cloud Integration (Medium Priority)

Cloud backup and remote monitoring:
- Set up cloud storage
- Implement sync service
- Add authentication
- Create web dashboard
- Mobile app companion

**Estimated Effort**: 6-8 weeks

### Phase 5: Advanced Analytics (Low Priority)

Enhanced data analysis:
- Trend analysis tools
- Correlation detection
- Predictive maintenance
- Custom reports
- Data visualization improvements

**Estimated Effort**: 3-4 weeks

### Extension Points

The system is designed to be extensible:

**Custom Sensors**: Implement sensor plugin interface
**Custom ML Models**: Implement ML model plugin interface
**Custom Visualizations**: Implement visualization plugin interface

See service README files for plugin interfaces and examples.

---

For user documentation, see [USER-GUIDE.md](USER-GUIDE.md)  
For hardware setup, see [HARDWARE-SETUP.md](HARDWARE-SETUP.md)  
For troubleshooting, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md)  
For API details, see [API-DOCUMENTATION.md](API-DOCUMENTATION.md)
