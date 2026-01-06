/**
 * Packaging Verification Script
 * Verifies that all packaging configuration is correct before building
 */

const fs = require('fs');
const path = require('path');

const errors = [];
const warnings = [];
const info = [];

console.log('🔍 Verifying Packaging Configuration...\n');

// Check package.json
console.log('📦 Checking package.json...');
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  
  if (!packageJson.name) {
    errors.push('package.json: Missing "name" field');
  } else {
    info.push(`✓ Package name: ${packageJson.name}`);
  }
  
  if (!packageJson.version) {
    errors.push('package.json: Missing "version" field');
  } else {
    info.push(`✓ Version: ${packageJson.version}`);
  }
  
  if (!packageJson.description) {
    warnings.push('package.json: Missing "description" field');
  }
  
  if (!packageJson.author) {
    warnings.push('package.json: Missing "author" field');
  }
  
  if (!packageJson.main) {
    errors.push('package.json: Missing "main" field');
  } else {
    info.push(`✓ Main entry: ${packageJson.main}`);
  }
  
  // Check build scripts
  const requiredScripts = ['build', 'build:renderer', 'build:main', 'package'];
  requiredScripts.forEach(script => {
    if (!packageJson.scripts || !packageJson.scripts[script]) {
      errors.push(`package.json: Missing script "${script}"`);
    }
  });
  
  // Check dependencies
  if (!packageJson.dependencies || !packageJson.dependencies['electron-updater']) {
    warnings.push('electron-updater not found in dependencies (auto-updates will not work)');
  }
  
  if (!packageJson.devDependencies || !packageJson.devDependencies['electron-builder']) {
    errors.push('electron-builder not found in devDependencies');
  }
  
} catch (error) {
  errors.push(`Failed to read package.json: ${error.message}`);
}

// Check electron-builder.json
console.log('\n⚙️  Checking electron-builder.json...');
try {
  const builderConfig = JSON.parse(fs.readFileSync('electron-builder.json', 'utf8'));
  
  if (!builderConfig.appId) {
    errors.push('electron-builder.json: Missing "appId"');
  } else {
    info.push(`✓ App ID: ${builderConfig.appId}`);
  }
  
  if (!builderConfig.productName) {
    errors.push('electron-builder.json: Missing "productName"');
  } else {
    info.push(`✓ Product name: ${builderConfig.productName}`);
  }
  
  // Check platform configurations
  if (!builderConfig.win) {
    warnings.push('electron-builder.json: Missing Windows configuration');
  } else {
    info.push('✓ Windows configuration present');
  }
  
  if (!builderConfig.mac) {
    warnings.push('electron-builder.json: Missing macOS configuration');
  } else {
    info.push('✓ macOS configuration present');
  }
  
  if (!builderConfig.linux) {
    warnings.push('electron-builder.json: Missing Linux configuration');
  } else {
    info.push('✓ Linux configuration present');
  }
  
} catch (error) {
  errors.push(`Failed to read electron-builder.json: ${error.message}`);
}

// Check assets directory
console.log('\n🎨 Checking assets...');
const assetsDir = 'assets';
if (!fs.existsSync(assetsDir)) {
  warnings.push('assets/ directory not found');
} else {
  info.push('✓ assets/ directory exists');
  
  // Check for icon files
  const iconFiles = {
    'icon.ico': 'Windows',
    'icon.icns': 'macOS',
    'icon.png': 'Linux'
  };
  
  Object.entries(iconFiles).forEach(([file, platform]) => {
    const iconPath = path.join(assetsDir, file);
    if (!fs.existsSync(iconPath)) {
      warnings.push(`${platform} icon not found: ${iconPath}`);
    } else {
      info.push(`✓ ${platform} icon present`);
    }
  });
}

// Check build directory for macOS entitlements
console.log('\n🔐 Checking build configuration...');
const buildDir = 'build';
if (!fs.existsSync(buildDir)) {
  warnings.push('build/ directory not found (required for macOS signing)');
} else {
  const entitlementsPath = path.join(buildDir, 'entitlements.mac.plist');
  if (!fs.existsSync(entitlementsPath)) {
    warnings.push('macOS entitlements file not found: build/entitlements.mac.plist');
  } else {
    info.push('✓ macOS entitlements file present');
  }
}

// Check dist directory exists (build output)
console.log('\n📁 Checking build directories...');
const distDir = 'dist';
if (!fs.existsSync(distDir)) {
  warnings.push('dist/ directory not found (run "npm run build" first)');
} else {
  info.push('✓ dist/ directory exists');
  
  // Check for main and renderer builds
  const mainBuild = path.join(distDir, 'main');
  const rendererBuild = path.join(distDir, 'renderer');
  
  if (!fs.existsSync(mainBuild)) {
    warnings.push('Main process build not found in dist/main/');
  } else {
    info.push('✓ Main process build present');
  }
  
  if (!fs.existsSync(rendererBuild)) {
    warnings.push('Renderer process build not found in dist/renderer/');
  } else {
    info.push('✓ Renderer process build present');
  }
}

// Check for code signing configuration
console.log('\n🔏 Checking code signing configuration...');
const cscLink = process.env.CSC_LINK;
const cscKeyPassword = process.env.CSC_KEY_PASSWORD;

if (!cscLink && !cscKeyPassword) {
  warnings.push('Code signing not configured (CSC_LINK and CSC_KEY_PASSWORD not set)');
  info.push('  ℹ️  Code signing is optional for development but required for production');
} else if (!cscLink) {
  warnings.push('CSC_LINK environment variable not set');
} else if (!cscKeyPassword) {
  warnings.push('CSC_KEY_PASSWORD environment variable not set');
} else {
  info.push('✓ Code signing environment variables configured');
}

// Check auto-updater configuration
console.log('\n🔄 Checking auto-updater...');
try {
  const autoUpdaterPath = path.join('src', 'main', 'auto-updater.ts');
  if (!fs.existsSync(autoUpdaterPath)) {
    warnings.push('Auto-updater module not found: src/main/auto-updater.ts');
  } else {
    info.push('✓ Auto-updater module present');
  }
} catch (error) {
  warnings.push(`Failed to check auto-updater: ${error.message}`);
}

// Print results
console.log('\n' + '='.repeat(60));
console.log('📊 VERIFICATION RESULTS');
console.log('='.repeat(60) + '\n');

if (info.length > 0) {
  console.log('ℹ️  Information:');
  info.forEach(msg => console.log(`   ${msg}`));
  console.log('');
}

if (warnings.length > 0) {
  console.log('⚠️  Warnings:');
  warnings.forEach(msg => console.log(`   ⚠️  ${msg}`));
  console.log('');
}

if (errors.length > 0) {
  console.log('❌ Errors:');
  errors.forEach(msg => console.log(`   ❌ ${msg}`));
  console.log('');
}

// Summary
console.log('='.repeat(60));
if (errors.length === 0 && warnings.length === 0) {
  console.log('✅ All checks passed! Ready to package.');
  console.log('\nRun: npm run package');
} else if (errors.length === 0) {
  console.log(`⚠️  ${warnings.length} warning(s) found. You can proceed but review warnings.`);
  console.log('\nRun: npm run package');
} else {
  console.log(`❌ ${errors.length} error(s) found. Fix errors before packaging.`);
  process.exit(1);
}
console.log('='.repeat(60) + '\n');

// Provide next steps
console.log('📝 Next Steps:');
console.log('   1. Fix any errors or warnings above');
console.log('   2. Create application icons (see assets/icon-placeholder.txt)');
console.log('   3. Configure code signing (see CODE-SIGNING.md)');
console.log('   4. Run: npm run build');
console.log('   5. Run: npm run package (or package:win, package:mac, package:linux)');
console.log('   6. Test packaged application in out/ directory');
console.log('\n📚 Documentation:');
console.log('   - PACKAGING.md - Complete packaging guide');
console.log('   - CODE-SIGNING.md - Code signing instructions');
console.log('');
