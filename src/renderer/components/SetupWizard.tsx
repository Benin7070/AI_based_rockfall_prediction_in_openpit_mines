import { useState } from 'react';
import { Zone, ModuleConfiguration } from '../../shared/types';

interface SetupWizardProps {
  onComplete: (config: SetupConfiguration) => void;
  onSkip?: () => void;
}

export interface SetupConfiguration {
  mineName: string;
  mapCenter: [number, number];
  zones: Zone[];
  modules: ModuleSetup[];
}

interface ModuleSetup {
  ipAddress: string;
  moduleType: 'environmental' | 'radar';
  zoneId: string;
  configuration: ModuleConfiguration;
}

type WizardStep = 'welcome' | 'mine-config' | 'zone-definition' | 'module-discovery' | 'review' | 'complete';

export function SetupWizard({ onComplete, onSkip }: SetupWizardProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('welcome');
  const [mineName, setMineName] = useState('Bingham Canyon Mine');
  const [mapCenter, setMapCenter] = useState<[number, number]>([40.5233, -112.1508]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [modules, setModules] = useState<ModuleSetup[]>([]);
  const [isValidating, setIsValidating] = useState(false);

  const handleNext = () => {
    const steps: WizardStep[] = ['welcome', 'mine-config', 'zone-definition', 'module-discovery', 'review', 'complete'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex < steps.length - 1) {
      setCurrentStep(steps[currentIndex + 1]);
    }
  };

  const handleBack = () => {
    const steps: WizardStep[] = ['welcome', 'mine-config', 'zone-definition', 'module-discovery', 'review', 'complete'];
    const currentIndex = steps.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(steps[currentIndex - 1]);
    }
  };

  const handleComplete = () => {
    setIsValidating(true);
    
    // Validate configuration
    const config: SetupConfiguration = {
      mineName,
      mapCenter,
      zones,
      modules,
    };

    // Simulate validation delay
    setTimeout(() => {
      setIsValidating(false);
      setCurrentStep('complete');
      
      // Complete setup after showing success message
      setTimeout(() => {
        onComplete(config);
      }, 2000);
    }, 1000);
  };

  return (
    <div className="fixed inset-0 bg-gray-900 z-50 flex items-center justify-center">
      <div className="bg-gray-800 rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-800 p-6 text-white">
          <h1 className="text-3xl font-bold mb-2">Rockfall Prediction System</h1>
          <p className="text-blue-100">Initial Setup Wizard</p>
        </div>

        {/* Progress Bar */}
        <div className="bg-gray-700 px-6 py-4">
          <div className="flex items-center justify-between mb-2">
            <StepIndicator step="welcome" current={currentStep} label="Welcome" />
            <StepIndicator step="mine-config" current={currentStep} label="Mine Config" />
            <StepIndicator step="zone-definition" current={currentStep} label="Zones" />
            <StepIndicator step="module-discovery" current={currentStep} label="Modules" />
            <StepIndicator step="review" current={currentStep} label="Review" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentStep === 'welcome' && (
            <WelcomeStep onNext={handleNext} onSkip={onSkip} />
          )}
          
          {currentStep === 'mine-config' && (
            <MineConfigStep
              mineName={mineName}
              mapCenter={mapCenter}
              onMineNameChange={setMineName}
              onMapCenterChange={setMapCenter}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}
          
          {currentStep === 'zone-definition' && (
            <ZoneDefinitionStep
              zones={zones}
              onZonesChange={setZones}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}
          
          {currentStep === 'module-discovery' && (
            <ModuleDiscoveryStep
              zones={zones}
              modules={modules}
              onModulesChange={setModules}
              onNext={handleNext}
              onBack={handleBack}
            />
          )}
          
          {currentStep === 'review' && (
            <ReviewStep
              mineName={mineName}
              mapCenter={mapCenter}
              zones={zones}
              modules={modules}
              isValidating={isValidating}
              onComplete={handleComplete}
              onBack={handleBack}
            />
          )}
          
          {currentStep === 'complete' && (
            <CompleteStep />
          )}
        </div>
      </div>
    </div>
  );
}

// Step Indicator Component
interface StepIndicatorProps {
  step: WizardStep;
  current: WizardStep;
  label: string;
}

function StepIndicator({ step, current, label }: StepIndicatorProps) {
  const steps: WizardStep[] = ['welcome', 'mine-config', 'zone-definition', 'module-discovery', 'review', 'complete'];
  const stepIndex = steps.indexOf(step);
  const currentIndex = steps.indexOf(current);
  
  const isActive = step === current;
  const isCompleted = stepIndex < currentIndex;
  
  return (
    <div className="flex items-center">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-colors ${
          isActive
            ? 'bg-blue-600 text-white'
            : isCompleted
            ? 'bg-green-600 text-white'
            : 'bg-gray-600 text-gray-400'
        }`}
      >
        {isCompleted ? '✓' : stepIndex + 1}
      </div>
      <span className={`ml-2 text-sm ${isActive ? 'text-white font-semibold' : 'text-gray-400'}`}>
        {label}
      </span>
    </div>
  );
}

// Welcome Step
interface WelcomeStepProps {
  onNext: () => void;
  onSkip?: () => void;
}

function WelcomeStep({ onNext, onSkip }: WelcomeStepProps) {
  return (
    <div className="text-center py-8">
      <div className="text-6xl mb-6">🏔️</div>
      <h2 className="text-3xl font-bold text-white mb-4">Welcome to Rockfall Prediction System</h2>
      <p className="text-gray-300 text-lg mb-8 max-w-2xl mx-auto">
        This wizard will help you set up your mine monitoring system. We'll configure your mine layout,
        define monitoring zones, and connect your sensor modules.
      </p>
      
      <div className="bg-gray-700 rounded-lg p-6 max-w-2xl mx-auto mb-8">
        <h3 className="text-xl font-semibold text-white mb-4">What you'll need:</h3>
        <ul className="text-left text-gray-300 space-y-2">
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Mine name and location coordinates</span>
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>Zone boundaries for monitoring areas</span>
          </li>
          <li className="flex items-start">
            <span className="text-green-500 mr-2">✓</span>
            <span>IP addresses of ESP32 sensor modules (optional)</span>
          </li>
        </ul>
      </div>

      <div className="flex gap-4 justify-center">
        {onSkip && (
          <button
            onClick={onSkip}
            className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            Skip Setup
          </button>
        )}
        <button
          onClick={onNext}
          className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
        >
          Get Started →
        </button>
      </div>
    </div>
  );
}

// Mine Configuration Step
interface MineConfigStepProps {
  mineName: string;
  mapCenter: [number, number];
  onMineNameChange: (name: string) => void;
  onMapCenterChange: (center: [number, number]) => void;
  onNext: () => void;
  onBack: () => void;
}

function MineConfigStep({
  mineName,
  mapCenter,
  onMineNameChange,
  onMapCenterChange,
  onNext,
  onBack,
}: MineConfigStepProps) {
  const [lat, setLat] = useState(mapCenter[0].toString());
  const [lng, setLng] = useState(mapCenter[1].toString());

  const handleNext = () => {
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    
    if (!isNaN(latitude) && !isNaN(longitude)) {
      onMapCenterChange([latitude, longitude]);
      onNext();
    }
  };

  const isValid = mineName.trim().length > 0 && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng));

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6">Configure Your Mine</h2>
      
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">
            Mine Name
          </label>
          <input
            type="text"
            value={mineName}
            onChange={(e) => onMineNameChange(e.target.value)}
            className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-blue-500 focus:outline-none"
            placeholder="Enter mine name"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Latitude
            </label>
            <input
              type="text"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-blue-500 focus:outline-none"
              placeholder="40.5233"
            />
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Longitude
            </label>
            <input
              type="text"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-blue-500 focus:outline-none"
              placeholder="-112.1508"
            />
          </div>
        </div>

        <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4">
          <p className="text-sm text-blue-200">
            💡 <strong>Tip:</strong> The map center coordinates will be used as the default view when displaying your mine map.
            You can find coordinates using Google Maps or other mapping services.
          </p>
        </div>
      </div>

      <div className="flex gap-4 justify-end mt-8">
        <button
          onClick={onBack}
          className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
        >
          ← Back
        </button>
        <button
          onClick={handleNext}
          disabled={!isValid}
          className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
            isValid
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-gray-700 text-gray-500 cursor-not-allowed'
          }`}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

// Zone Definition Step
interface ZoneDefinitionStepProps {
  zones: Zone[];
  onZonesChange: (zones: Zone[]) => void;
  onNext: () => void;
  onBack: () => void;
}

function ZoneDefinitionStep({ zones, onZonesChange, onNext, onBack }: ZoneDefinitionStepProps) {
  const [editingZone, setEditingZone] = useState<Partial<Zone> | null>(null);

  const handleAddZone = () => {
    setEditingZone({
      id: `zone-${Date.now()}`,
      name: '',
      coordinates: [],
      riskLevel: 'safe',
      riskScore: 0,
      lastUpdated: new Date(),
      deployedSensors: [],
    });
  };

  const handleSaveZone = () => {
    if (editingZone && editingZone.name && editingZone.coordinates && editingZone.coordinates.length >= 3) {
      const newZone = editingZone as Zone;
      const existingIndex = zones.findIndex(z => z.id === newZone.id);
      
      if (existingIndex >= 0) {
        const updated = [...zones];
        updated[existingIndex] = newZone;
        onZonesChange(updated);
      } else {
        onZonesChange([...zones, newZone]);
      }
      
      setEditingZone(null);
    }
  };

  const handleDeleteZone = (zoneId: string) => {
    onZonesChange(zones.filter(z => z.id !== zoneId));
  };

  const handleLoadDefaults = () => {
    const defaultZones: Zone[] = [
      {
        id: 'zone-1',
        name: 'North Wall Zone A',
        coordinates: [
          [40.5280, -112.1550],
          [40.5290, -112.1530],
          [40.5270, -112.1510],
          [40.5260, -112.1530],
        ],
        riskLevel: 'high',
        riskScore: 72.5,
        lastUpdated: new Date(),
        deployedSensors: [],
      },
      {
        id: 'zone-2',
        name: 'East Bench Zone B',
        coordinates: [
          [40.5250, -112.1480],
          [40.5260, -112.1460],
          [40.5240, -112.1450],
          [40.5230, -112.1470],
        ],
        riskLevel: 'medium',
        riskScore: 55.3,
        lastUpdated: new Date(),
        deployedSensors: [],
      },
      {
        id: 'zone-3',
        name: 'South Slope Zone C',
        coordinates: [
          [40.5200, -112.1520],
          [40.5210, -112.1500],
          [40.5190, -112.1490],
          [40.5180, -112.1510],
        ],
        riskLevel: 'low',
        riskScore: 35.8,
        lastUpdated: new Date(),
        deployedSensors: [],
      },
    ];
    
    onZonesChange(defaultZones);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6">Define Monitoring Zones</h2>
      
      <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4 mb-6">
        <p className="text-sm text-blue-200">
          💡 Define zones within your mine that you want to monitor for rockfall risk. Each zone should represent
          a distinct area with specific geological characteristics.
        </p>
      </div>

      {/* Zone List */}
      <div className="space-y-4 mb-6">
        {zones.map(zone => (
          <div key={zone.id} className="bg-gray-700 rounded-lg p-4 flex items-center justify-between">
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white">{zone.name}</h3>
              <p className="text-sm text-gray-400">
                {zone.coordinates.length} coordinates • Risk: {zone.riskLevel}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditingZone(zone)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Edit
              </button>
              <button
                onClick={() => handleDeleteZone(zone.id)}
                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Zone Form */}
      {editingZone && (
        <ZoneEditor
          zone={editingZone}
          onZoneChange={setEditingZone}
          onSave={handleSaveZone}
          onCancel={() => setEditingZone(null)}
        />
      )}

      {/* Action Buttons */}
      <div className="flex gap-4 justify-between mt-8">
        <div className="flex gap-4">
          <button
            onClick={handleAddZone}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            + Add Zone
          </button>
          <button
            onClick={handleLoadDefaults}
            className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            Load Default Zones
          </button>
        </div>
        
        <div className="flex gap-4">
          <button
            onClick={onBack}
            className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
          >
            ← Back
          </button>
          <button
            onClick={onNext}
            disabled={zones.length === 0}
            className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
              zones.length > 0
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-gray-700 text-gray-500 cursor-not-allowed'
            }`}
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}

// Zone Editor Component
interface ZoneEditorProps {
  zone: Partial<Zone>;
  onZoneChange: (zone: Partial<Zone>) => void;
  onSave: () => void;
  onCancel: () => void;
}

function ZoneEditor({ zone, onZoneChange, onSave, onCancel }: ZoneEditorProps) {
  const [coordInput, setCoordInput] = useState('');

  const handleAddCoordinate = () => {
    const parts = coordInput.split(',').map(s => s.trim());
    if (parts.length === 2) {
      const lat = parseFloat(parts[0]);
      const lng = parseFloat(parts[1]);
      
      if (!isNaN(lat) && !isNaN(lng)) {
        const newCoords = [...(zone.coordinates || []), [lat, lng] as [number, number]];
        onZoneChange({ ...zone, coordinates: newCoords });
        setCoordInput('');
      }
    }
  };

  const handleRemoveCoordinate = (index: number) => {
    const newCoords = zone.coordinates?.filter((_, i) => i !== index) || [];
    onZoneChange({ ...zone, coordinates: newCoords });
  };

  const isValid = zone.name && zone.name.trim().length > 0 && (zone.coordinates?.length || 0) >= 3;

  return (
    <div className="bg-gray-700 rounded-lg p-6 mb-6">
      <h3 className="text-xl font-semibold text-white mb-4">
        {zone.id ? 'Edit Zone' : 'Add New Zone'}
      </h3>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">
            Zone Name
          </label>
          <input
            type="text"
            value={zone.name || ''}
            onChange={(e) => onZoneChange({ ...zone, name: e.target.value })}
            className="w-full px-4 py-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-500 focus:outline-none"
            placeholder="e.g., North Wall Zone A"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">
            Coordinates (minimum 3 points)
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={coordInput}
              onChange={(e) => setCoordInput(e.target.value)}
              className="flex-1 px-4 py-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-500 focus:outline-none"
              placeholder="lat, lng (e.g., 40.5280, -112.1550)"
              onKeyPress={(e) => e.key === 'Enter' && handleAddCoordinate()}
            />
            <button
              onClick={handleAddCoordinate}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              Add
            </button>
          </div>
          
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {zone.coordinates?.map((coord, index) => (
              <div key={index} className="flex items-center justify-between bg-gray-600 px-3 py-2 rounded">
                <span className="text-sm text-gray-300">
                  Point {index + 1}: {coord[0]}, {coord[1]}
                </span>
                <button
                  onClick={() => handleRemoveCoordinate(index)}
                  className="text-red-400 hover:text-red-300 text-sm"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-4 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-500 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={!isValid}
            className={`px-4 py-2 rounded font-semibold transition-colors ${
              isValid
                ? 'bg-green-600 text-white hover:bg-green-700'
                : 'bg-gray-600 text-gray-500 cursor-not-allowed'
            }`}
          >
            Save Zone
          </button>
        </div>
      </div>
    </div>
  );
}

// Module Discovery Step (continued in next part)

// Module Discovery Step
interface ModuleDiscoveryStepProps {
  zones: Zone[];
  modules: ModuleSetup[];
  onModulesChange: (modules: ModuleSetup[]) => void;
  onNext: () => void;
  onBack: () => void;
}

function ModuleDiscoveryStep({ zones, modules, onModulesChange, onNext, onBack }: ModuleDiscoveryStepProps) {
  const [scanning, setScanning] = useState(false);
  const [discoveredModules, setDiscoveredModules] = useState<string[]>([]);
  const [manualIp, setManualIp] = useState('');
  const [selectedModuleType, setSelectedModuleType] = useState<'environmental' | 'radar'>('environmental');
  const [selectedZone, setSelectedZone] = useState<string>(zones[0]?.id || '');

  const handleScan = async () => {
    setScanning(true);
    setDiscoveredModules([]);
    
    // Simulate network scan
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Mock discovered modules
    const mockDiscovered = ['192.168.1.100', '192.168.1.101', '192.168.1.102'];
    setDiscoveredModules(mockDiscovered);
    setScanning(false);
  };

  const handleAddModule = (ipAddress: string) => {
    if (!selectedZone) return;
    
    const newModule: ModuleSetup = {
      ipAddress,
      moduleType: selectedModuleType,
      zoneId: selectedZone,
      configuration: {
        pollingInterval: selectedModuleType === 'environmental' ? 1000 : 500,
        thresholds: {
          temperature: { min: -20, max: 60 },
          pressure: { min: 800, max: 1100 },
          vibration: 50,
          deformation: 10,
        },
      },
    };
    
    onModulesChange([...modules, newModule]);
  };

  const handleRemoveModule = (index: number) => {
    onModulesChange(modules.filter((_, i) => i !== index));
  };

  const handleAddManual = () => {
    if (manualIp && selectedZone) {
      handleAddModule(manualIp);
      setManualIp('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6">Discover and Configure Modules</h2>
      
      <div className="bg-blue-900 bg-opacity-30 border border-blue-700 rounded-lg p-4 mb-6">
        <p className="text-sm text-blue-200">
          💡 Connect your ESP32 sensor modules. You can scan your network for modules or add them manually.
          This step is optional - you can add modules later from the Configuration panel.
        </p>
      </div>

      {/* Network Scan */}
      <div className="bg-gray-700 rounded-lg p-6 mb-6">
        <h3 className="text-lg font-semibold text-white mb-4">Network Scan</h3>
        <button
          onClick={handleScan}
          disabled={scanning}
          className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
            scanning
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {scanning ? '🔍 Scanning...' : '🔍 Scan Network'}
        </button>
        
        {discoveredModules.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-gray-300 mb-2">Found {discoveredModules.length} device(s):</p>
            {discoveredModules.map(ip => (
              <div key={ip} className="flex items-center justify-between bg-gray-600 px-4 py-3 rounded">
                <span className="text-white">{ip}</span>
                <button
                  onClick={() => handleAddModule(ip)}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors text-sm"
                >
                  Add Module
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Add */}
      <div className="bg-gray-700 rounded-lg p-6 mb-6">
        <h3 className="text-lg font-semibold text-white mb-4">Add Module Manually</h3>
        
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Module Type
            </label>
            <select
              value={selectedModuleType}
              onChange={(e) => setSelectedModuleType(e.target.value as 'environmental' | 'radar')}
              className="w-full px-4 py-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-500 focus:outline-none"
            >
              <option value="environmental">🌡️ Environmental</option>
              <option value="radar">📡 Radar</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Assign to Zone
            </label>
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              className="w-full px-4 py-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-500 focus:outline-none"
            >
              {zones.map(zone => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="flex gap-2">
          <input
            type="text"
            value={manualIp}
            onChange={(e) => setManualIp(e.target.value)}
            className="flex-1 px-4 py-2 bg-gray-600 text-white rounded border border-gray-500 focus:border-blue-500 focus:outline-none"
            placeholder="IP Address (e.g., 192.168.1.100)"
            onKeyPress={(e) => e.key === 'Enter' && handleAddManual()}
          />
          <button
            onClick={handleAddManual}
            disabled={!manualIp || !selectedZone}
            className={`px-6 py-2 rounded font-semibold transition-colors ${
              manualIp && selectedZone
                ? 'bg-green-600 text-white hover:bg-green-700'
                : 'bg-gray-600 text-gray-500 cursor-not-allowed'
            }`}
          >
            Add
          </button>
        </div>
      </div>

      {/* Configured Modules */}
      {modules.length > 0 && (
        <div className="bg-gray-700 rounded-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            Configured Modules ({modules.length})
          </h3>
          <div className="space-y-2">
            {modules.map((module, index) => {
              const zone = zones.find(z => z.id === module.zoneId);
              return (
                <div key={index} className="flex items-center justify-between bg-gray-600 px-4 py-3 rounded">
                  <div>
                    <span className="text-white font-semibold">
                      {module.moduleType === 'environmental' ? '🌡️' : '📡'} {module.ipAddress}
                    </span>
                    <span className="text-gray-400 text-sm ml-3">
                      → {zone?.name || 'Unknown Zone'}
                    </span>
                  </div>
                  <button
                    onClick={() => handleRemoveModule(index)}
                    className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-sm"
                  >
                    Remove
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-4 justify-end mt-8">
        <button
          onClick={onBack}
          className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors"
        >
          ← Back
        </button>
        <button
          onClick={onNext}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
        >
          Next →
        </button>
      </div>
    </div>
  );
}

// Review Step
interface ReviewStepProps {
  mineName: string;
  mapCenter: [number, number];
  zones: Zone[];
  modules: ModuleSetup[];
  isValidating: boolean;
  onComplete: () => void;
  onBack: () => void;
}

function ReviewStep({
  mineName,
  mapCenter,
  zones,
  modules,
  isValidating,
  onComplete,
  onBack,
}: ReviewStepProps) {
  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-white mb-6">Review Configuration</h2>
      
      <div className="space-y-6">
        {/* Mine Configuration */}
        <div className="bg-gray-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Mine Configuration</h3>
          <div className="space-y-2 text-gray-300">
            <div className="flex justify-between">
              <span className="font-semibold">Mine Name:</span>
              <span>{mineName}</span>
            </div>
            <div className="flex justify-between">
              <span className="font-semibold">Map Center:</span>
              <span>{mapCenter[0]}, {mapCenter[1]}</span>
            </div>
          </div>
        </div>

        {/* Zones */}
        <div className="bg-gray-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            Monitoring Zones ({zones.length})
          </h3>
          <div className="space-y-2">
            {zones.map(zone => (
              <div key={zone.id} className="bg-gray-600 px-4 py-3 rounded">
                <div className="flex items-center justify-between">
                  <span className="text-white font-semibold">{zone.name}</span>
                  <span className="text-sm text-gray-400">
                    {zone.coordinates.length} coordinates
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modules */}
        <div className="bg-gray-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4">
            Sensor Modules ({modules.length})
          </h3>
          {modules.length === 0 ? (
            <p className="text-gray-400 text-sm">No modules configured (can be added later)</p>
          ) : (
            <div className="space-y-2">
              {modules.map((module, index) => {
                const zone = zones.find(z => z.id === module.zoneId);
                return (
                  <div key={index} className="bg-gray-600 px-4 py-3 rounded">
                    <div className="flex items-center justify-between">
                      <span className="text-white">
                        {module.moduleType === 'environmental' ? '🌡️' : '📡'} {module.ipAddress}
                      </span>
                      <span className="text-sm text-gray-400">
                        {zone?.name || 'Unknown Zone'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="bg-green-900 bg-opacity-30 border border-green-700 rounded-lg p-4">
          <p className="text-sm text-green-200">
            ✓ Configuration looks good! Click "Complete Setup" to save your configuration and start monitoring.
          </p>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex gap-4 justify-end mt-8">
        <button
          onClick={onBack}
          disabled={isValidating}
          className="px-6 py-3 bg-gray-700 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ← Back
        </button>
        <button
          onClick={onComplete}
          disabled={isValidating}
          className={`px-8 py-3 rounded-lg font-semibold transition-colors ${
            isValidating
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-green-600 text-white hover:bg-green-700'
          }`}
        >
          {isValidating ? '⏳ Validating...' : '✓ Complete Setup'}
        </button>
      </div>
    </div>
  );
}

// Complete Step
function CompleteStep() {
  return (
    <div className="text-center py-12">
      <div className="text-6xl mb-6 animate-bounce">✓</div>
      <h2 className="text-3xl font-bold text-white mb-4">Setup Complete!</h2>
      <p className="text-gray-300 text-lg mb-8 max-w-2xl mx-auto">
        Your Rockfall Prediction System is now configured and ready to use.
        You'll be redirected to the main dashboard shortly.
      </p>
      
      <div className="flex items-center justify-center gap-2 text-blue-400">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-400"></div>
        <span>Loading dashboard...</span>
      </div>
    </div>
  );
}
