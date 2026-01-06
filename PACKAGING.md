# Packaging Guide - Rockfall Prediction System

This guide covers building and packaging the Rockfall Prediction System for distribution across Windows, macOS, and Linux platforms.

## Prerequisites

### All Platforms
- Node.js 18+ installed
- npm or yarn package manager
- All project dependencies installed (`npm install`)

### Windows
- Windows 10 or later
- No additional tools required for basic packaging
- For code signing: Windows SDK and valid code signing certificate

### macOS
- macOS 10.13 or later
- Xcode Command Line Tools (`xcode-select --install`)
- For code signing: Apple Developer account and valid certificates

### Linux
- Ubuntu 18.04+ or equivalent
- Standard build tools (`build-essential`)
- For AppImage: `fuse` library

## Building the Application

### Development Build
```bash
npm run build
```

This compiles both the renderer (React) and main (Electron) processes.

### Production Build
```bash
# Build for current platform
npm run package

# Build for specific platform
npm run package:win    # Windows
npm run package:mac    # macOS
npm run package:linux  # Linux

# Build for all platforms (requires appropriate OS or CI/CD)
npm run package:all

# Build unpacked directory (for testing)
npm run package:dir
```

## Output Files

Built applications are placed in the `out/` directory:

### Windows
- `Rockfall Prediction System-1.0.0-x64.exe` - NSIS installer (64-bit)
- `Rockfall Prediction System-1.0.0-ia32.exe` - NSIS installer (32-bit)
- `Rockfall Prediction System-1.0.0-portable.exe` - Portable executable

### macOS
- `Rockfall Prediction System-1.0.0-x64.dmg` - Intel DMG installer
- `Rockfall Prediction System-1.0.0-arm64.dmg` - Apple Silicon DMG installer
- `Rockfall Prediction System-1.0.0-x64.zip` - Intel ZIP archive
- `Rockfall Prediction System-1.0.0-arm64.zip` - Apple Silicon ZIP archive

### Linux
- `Rockfall Prediction System-1.0.0-x64.AppImage` - AppImage (universal)
- `Rockfall Prediction System-1.0.0-x64.deb` - Debian package
- `Rockfall Prediction System-1.0.0-x64.rpm` - RPM package

## Application Icons

Icons are located in the `assets/` directory. You need to create platform-specific icons:

### Creating Icons from Source Image

1. **Prepare a high-resolution source image** (1024x1024 PNG recommended)
   - Transparent background
   - Clear, recognizable design
   - Represents rockfall prediction/mining safety

2. **Generate Windows ICO** (requires ImageMagick):
   ```bash
   convert source-icon.png -define icon:auto-resize=256,128,64,48,32,16 assets/icon.ico
   ```

3. **Generate macOS ICNS** (on macOS):
   ```bash
   mkdir icon.iconset
   sips -z 16 16 source-icon.png --out icon.iconset/icon_16x16.png
   sips -z 32 32 source-icon.png --out icon.iconset/icon_16x16@2x.png
   sips -z 32 32 source-icon.png --out icon.iconset/icon_32x32.png
   sips -z 64 64 source-icon.png --out icon.iconset/icon_32x32@2x.png
   sips -z 128 128 source-icon.png --out icon.iconset/icon_128x128.png
   sips -z 256 256 source-icon.png --out icon.iconset/icon_128x128@2x.png
   sips -z 256 256 source-icon.png --out icon.iconset/icon_256x256.png
   sips -z 512 512 source-icon.png --out icon.iconset/icon_256x256@2x.png
   sips -z 512 512 source-icon.png --out icon.iconset/icon_512x512.png
   sips -z 1024 1024 source-icon.png --out icon.iconset/icon_512x512@2x.png
   iconutil -c icns icon.iconset -o assets/icon.icns
   rm -rf icon.iconset
   ```

4. **Generate Linux PNG**:
   ```bash
   convert source-icon.png -resize 512x512 assets/icon.png
   ```

## Code Signing

### Windows Code Signing

1. **Obtain a Code Signing Certificate**
   - Purchase from a Certificate Authority (DigiCert, Sectigo, etc.)
   - Or use a self-signed certificate for testing

2. **Configure Signing**:
   ```bash
   # Set environment variables
   export CSC_LINK=/path/to/certificate.pfx
   export CSC_KEY_PASSWORD=your_password
   
   # Or use Windows certificate store
   export WIN_CSC_LINK=/path/to/certificate.pfx
   export WIN_CSC_KEY_PASSWORD=your_password
   ```

3. **Build with Signing**:
   ```bash
   npm run package:win
   ```

### macOS Code Signing

1. **Obtain Apple Developer Certificates**
   - Join Apple Developer Program ($99/year)
   - Create "Developer ID Application" certificate in Xcode

2. **Configure Signing**:
   ```bash
   # Set environment variables
   export CSC_LINK=/path/to/certificate.p12
   export CSC_KEY_PASSWORD=your_password
   
   # Or specify certificate name
   export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"
   ```

3. **Notarization** (required for macOS 10.15+):
   ```bash
   # Set Apple ID credentials
   export APPLE_ID=your@email.com
   export APPLE_ID_PASSWORD=app-specific-password
   export APPLE_TEAM_ID=your_team_id
   ```

4. **Build with Signing and Notarization**:
   ```bash
   npm run package:mac
   ```

### Linux Code Signing

Linux packages typically don't require code signing, but you can sign packages:

```bash
# Sign DEB package
dpkg-sig --sign builder package.deb

# Sign RPM package
rpm --addsign package.rpm
```

## Auto-Updates

The application includes auto-update functionality using `electron-updater`.

### Setting Up Update Server

1. **Configure Update URL** in `electron-builder.json`:
   ```json
   "publish": {
     "provider": "generic",
     "url": "https://your-update-server.com/releases"
   }
   ```

2. **Supported Update Providers**:
   - Generic HTTP server
   - GitHub Releases
   - Amazon S3
   - Custom server

3. **Update Server Structure**:
   ```
   releases/
   ├── latest.yml (Windows/Linux)
   ├── latest-mac.yml (macOS)
   ├── Rockfall-Prediction-System-1.0.0-x64.exe
   ├── Rockfall-Prediction-System-1.0.0.dmg
   └── Rockfall-Prediction-System-1.0.0.AppImage
   ```

4. **Testing Updates**:
   - Build version 1.0.0
   - Update version in package.json to 1.0.1
   - Build version 1.0.1
   - Upload to update server
   - Run version 1.0.0 and test update

### Disabling Auto-Updates

To disable auto-updates during development:

```typescript
// In src/main/main.ts
const updater = initAutoUpdater(mainWindow, false); // Disable auto-check
```

## Testing Packaged Application

### Windows
```bash
# Install and run
out/Rockfall Prediction System-1.0.0-x64.exe

# Or run portable version
out/Rockfall Prediction System-1.0.0-portable.exe
```

### macOS
```bash
# Mount DMG and drag to Applications
open out/Rockfall\ Prediction\ System-1.0.0-x64.dmg

# Or extract ZIP
unzip out/Rockfall\ Prediction\ System-1.0.0-x64.zip
open Rockfall\ Prediction\ System.app
```

### Linux
```bash
# Run AppImage
chmod +x out/Rockfall\ Prediction\ System-1.0.0-x64.AppImage
./out/Rockfall\ Prediction\ System-1.0.0-x64.AppImage

# Install DEB
sudo dpkg -i out/Rockfall\ Prediction\ System-1.0.0-x64.deb

# Install RPM
sudo rpm -i out/Rockfall\ Prediction\ System-1.0.0-x64.rpm
```

## Troubleshooting

### Build Fails on Windows
- Ensure Windows SDK is installed
- Check antivirus isn't blocking electron-builder
- Run as administrator if permission errors occur

### Build Fails on macOS
- Install Xcode Command Line Tools
- Check certificate validity: `security find-identity -v -p codesigning`
- Ensure proper entitlements in `build/entitlements.mac.plist`

### Build Fails on Linux
- Install required dependencies: `sudo apt-get install -y libfuse2`
- Check file permissions on build directory
- Ensure sufficient disk space

### Large Package Size
- Remove unnecessary dependencies
- Use `package:dir` to inspect what's being packaged
- Add exclusions to `electron-builder.json` files array

### Auto-Update Not Working
- Check update server URL is accessible
- Verify `latest.yml` files are generated
- Check console logs for update errors
- Ensure code signing is properly configured

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Build and Release

on:
  push:
    tags:
      - 'v*'

jobs:
  build:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [windows-latest, macos-latest, ubuntu-latest]
    
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - run: npm install
      - run: npm run build
      - run: npm run package
      
      - uses: actions/upload-artifact@v3
        with:
          name: ${{ matrix.os }}-build
          path: out/*
```

## Distribution Checklist

Before distributing the application:

- [ ] Update version number in `package.json`
- [ ] Create/update application icons for all platforms
- [ ] Configure code signing certificates
- [ ] Test build on target platforms
- [ ] Verify auto-update functionality
- [ ] Update CHANGELOG.md
- [ ] Create release notes
- [ ] Test installation on clean systems
- [ ] Verify all features work in packaged app
- [ ] Check file associations and shortcuts
- [ ] Test uninstallation process

## Security Considerations

1. **Code Signing**: Always sign production releases
2. **Update Server**: Use HTTPS for update server
3. **Certificate Storage**: Never commit certificates to version control
4. **Environment Variables**: Use secure CI/CD secrets for credentials
5. **Dependency Audit**: Run `npm audit` before building

## Support

For issues with packaging:
1. Check electron-builder documentation: https://www.electron.build/
2. Review build logs in `out/` directory
3. Test with `package:dir` for debugging
4. Check platform-specific requirements

## Version History

- 1.0.0 - Initial release with packaging configuration
