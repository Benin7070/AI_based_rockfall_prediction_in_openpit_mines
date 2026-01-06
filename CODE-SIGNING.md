# Code Signing Guide

This document provides detailed instructions for code signing the Rockfall Prediction System across different platforms.

## Why Code Signing?

Code signing provides:
- **Trust**: Users can verify the application comes from you
- **Security**: Prevents tampering and malware injection
- **Platform Requirements**: Required for auto-updates and some OS features
- **Professional Distribution**: Eliminates security warnings during installation

## Windows Code Signing

### Option 1: Purchase a Certificate (Recommended for Production)

1. **Choose a Certificate Authority**:
   - DigiCert (formerly Symantec)
   - Sectigo (formerly Comodo)
   - GlobalSign
   - GoDaddy

2. **Certificate Types**:
   - **Standard Code Signing**: $200-400/year
   - **EV Code Signing**: $300-600/year (recommended, provides instant SmartScreen reputation)

3. **Purchase Process**:
   - Verify your organization
   - Complete identity validation
   - Receive certificate (PFX/P12 file)

4. **Configure electron-builder**:

   **Method A: Environment Variables**
   ```bash
   # Windows
   set CSC_LINK=C:\path\to\certificate.pfx
   set CSC_KEY_PASSWORD=your_password
   
   # Linux/macOS
   export CSC_LINK=/path/to/certificate.pfx
   export CSC_KEY_PASSWORD=your_password
   ```

   **Method B: electron-builder.json**
   ```json
   {
     "win": {
       "certificateFile": "path/to/certificate.pfx",
       "certificatePassword": "your_password"
     }
   }
   ```
   ⚠️ **Warning**: Never commit passwords to version control!

5. **Build Signed Application**:
   ```bash
   npm run package:win
   ```

### Option 2: Self-Signed Certificate (Development/Testing Only)

1. **Create Self-Signed Certificate** (PowerShell as Administrator):
   ```powershell
   $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=Your Company Name" -CertStoreLocation Cert:\CurrentUser\My
   $pwd = ConvertTo-SecureString -String "YourPassword" -Force -AsPlainText
   Export-PfxCertificate -Cert $cert -FilePath "certificate.pfx" -Password $pwd
   ```

2. **Install Certificate** (for testing):
   ```powershell
   Import-PfxCertificate -FilePath "certificate.pfx" -CertStoreLocation Cert:\LocalMachine\Root -Password $pwd
   ```

3. **Use for Building**:
   ```bash
   set CSC_LINK=certificate.pfx
   set CSC_KEY_PASSWORD=YourPassword
   npm run package:win
   ```

⚠️ **Note**: Self-signed certificates will show security warnings to users.

### Windows SmartScreen

- **New Certificates**: Will show SmartScreen warnings initially
- **Building Reputation**: Requires downloads from many users over time
- **EV Certificates**: Provide instant reputation
- **Workaround**: Distribute through Microsoft Store (no SmartScreen)

## macOS Code Signing

### Prerequisites

1. **Apple Developer Account**:
   - Individual: $99/year
   - Organization: $99/year
   - Sign up at: https://developer.apple.com/

2. **Required Certificates**:
   - **Developer ID Application**: For distribution outside Mac App Store
   - **Developer ID Installer**: For PKG installers (optional)

### Setup Process

1. **Create Certificates in Xcode**:
   ```bash
   # Open Xcode
   Xcode -> Preferences -> Accounts -> Manage Certificates -> + -> Developer ID Application
   ```

2. **Export Certificate** (optional, for CI/CD):
   ```bash
   # Open Keychain Access
   # Find "Developer ID Application: Your Name"
   # Right-click -> Export -> Save as .p12 file
   ```

3. **Configure electron-builder**:

   **Method A: Use Keychain (Recommended)**
   ```bash
   # Certificate is automatically found in Keychain
   npm run package:mac
   ```

   **Method B: Environment Variables**
   ```bash
   export CSC_LINK=/path/to/certificate.p12
   export CSC_KEY_PASSWORD=your_password
   # Or specify by name
   export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"
   ```

4. **Build Signed Application**:
   ```bash
   npm run package:mac
   ```

### macOS Notarization (Required for macOS 10.15+)

Notarization is Apple's malware scanning service.

1. **Create App-Specific Password**:
   - Go to: https://appleid.apple.com/
   - Sign in -> Security -> App-Specific Passwords
   - Generate password for "electron-builder"

2. **Configure Notarization**:
   ```bash
   export APPLE_ID=your@email.com
   export APPLE_ID_PASSWORD=xxxx-xxxx-xxxx-xxxx  # App-specific password
   export APPLE_TEAM_ID=XXXXXXXXXX  # Find in Apple Developer account
   ```

3. **Update electron-builder.json**:
   ```json
   {
     "mac": {
       "hardenedRuntime": true,
       "gatekeeperAssess": false,
       "entitlements": "build/entitlements.mac.plist",
       "entitlementsInherit": "build/entitlements.mac.plist"
     },
     "afterSign": "scripts/notarize.js"
   }
   ```

4. **Create Notarization Script** (`scripts/notarize.js`):
   ```javascript
   const { notarize } = require('@electron/notarize');
   
   exports.default = async function notarizing(context) {
     const { electronPlatformName, appOutDir } = context;
     if (electronPlatformName !== 'darwin') {
       return;
     }
   
     const appName = context.packager.appInfo.productFilename;
   
     return await notarize({
       appBundleId: 'com.mining.rockfall-prediction',
       appPath: `${appOutDir}/${appName}.app`,
       appleId: process.env.APPLE_ID,
       appleIdPassword: process.env.APPLE_ID_PASSWORD,
       teamId: process.env.APPLE_TEAM_ID,
     });
   };
   ```

5. **Install Notarization Package**:
   ```bash
   npm install --save-dev @electron/notarize
   ```

6. **Build and Notarize**:
   ```bash
   npm run package:mac
   ```
   
   This process takes 5-15 minutes as Apple scans the app.

### Troubleshooting macOS Signing

**Certificate Not Found**:
```bash
# List available certificates
security find-identity -v -p codesigning

# Ensure certificate is in login keychain
# Open Keychain Access and check
```

**Notarization Fails**:
```bash
# Check notarization status
xcrun altool --notarization-history 0 -u "your@email.com" -p "xxxx-xxxx-xxxx-xxxx"

# Get detailed error info
xcrun altool --notarization-info <RequestUUID> -u "your@email.com" -p "xxxx-xxxx-xxxx-xxxx"
```

**Hardened Runtime Issues**:
- Ensure entitlements file includes necessary permissions
- Check `build/entitlements.mac.plist` is properly configured

## Linux Code Signing

Linux doesn't have a centralized code signing system like Windows/macOS, but you can sign packages:

### Signing DEB Packages

1. **Create GPG Key**:
   ```bash
   gpg --gen-key
   # Follow prompts to create key
   ```

2. **Sign Package**:
   ```bash
   dpkg-sig --sign builder package.deb
   ```

3. **Verify Signature**:
   ```bash
   dpkg-sig --verify package.deb
   ```

### Signing RPM Packages

1. **Create GPG Key** (same as above)

2. **Configure RPM Signing**:
   ```bash
   echo "%_gpg_name Your Name <your@email.com>" >> ~/.rpmmacros
   ```

3. **Sign Package**:
   ```bash
   rpm --addsign package.rpm
   ```

4. **Verify Signature**:
   ```bash
   rpm --checksig package.rpm
   ```

### Signing AppImage

AppImage doesn't have built-in signing, but you can:

1. **Create Checksum**:
   ```bash
   sha256sum package.AppImage > package.AppImage.sha256
   ```

2. **Sign Checksum**:
   ```bash
   gpg --detach-sign --armor package.AppImage.sha256
   ```

3. **Distribute Both Files**:
   - `package.AppImage`
   - `package.AppImage.sha256`
   - `package.AppImage.sha256.asc`

## CI/CD Code Signing

### GitHub Actions

**Secrets to Add**:
- `WIN_CSC_LINK`: Base64-encoded Windows certificate
- `WIN_CSC_KEY_PASSWORD`: Windows certificate password
- `MAC_CSC_LINK`: Base64-encoded macOS certificate
- `MAC_CSC_KEY_PASSWORD`: macOS certificate password
- `APPLE_ID`: Apple ID email
- `APPLE_ID_PASSWORD`: App-specific password
- `APPLE_TEAM_ID`: Apple Team ID

**Encode Certificates**:
```bash
# Windows/macOS
base64 -i certificate.pfx -o certificate.txt
# Linux
base64 certificate.pfx > certificate.txt
```

**GitHub Actions Workflow**:
```yaml
name: Build and Sign

on:
  push:
    tags:
      - 'v*'

jobs:
  build-windows:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Decode certificate
        run: |
          echo "${{ secrets.WIN_CSC_LINK }}" | base64 --decode > certificate.pfx
      
      - name: Build and sign
        env:
          CSC_LINK: certificate.pfx
          CSC_KEY_PASSWORD: ${{ secrets.WIN_CSC_KEY_PASSWORD }}
        run: |
          npm install
          npm run package:win
      
      - name: Upload artifacts
        uses: actions/upload-artifact@v3
        with:
          name: windows-build
          path: out/*.exe

  build-macos:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      
      - name: Decode certificate
        run: |
          echo "${{ secrets.MAC_CSC_LINK }}" | base64 --decode > certificate.p12
      
      - name: Build, sign, and notarize
        env:
          CSC_LINK: certificate.p12
          CSC_KEY_PASSWORD: ${{ secrets.MAC_CSC_KEY_PASSWORD }}
          APPLE_ID: ${{ secrets.APPLE_ID }}
          APPLE_ID_PASSWORD: ${{ secrets.APPLE_ID_PASSWORD }}
          APPLE_TEAM_ID: ${{ secrets.APPLE_TEAM_ID }}
        run: |
          npm install
          npm run package:mac
      
      - name: Upload artifacts
        uses: actions/upload-artifact@v3
        with:
          name: macos-build
          path: out/*.dmg
```

## Security Best Practices

1. **Never Commit Certificates**:
   - Add to `.gitignore`: `*.pfx`, `*.p12`, `*.pem`
   - Use environment variables or CI/CD secrets

2. **Protect Private Keys**:
   - Store in secure password manager
   - Limit access to authorized personnel
   - Rotate certificates before expiration

3. **Use Strong Passwords**:
   - Minimum 16 characters
   - Mix of letters, numbers, symbols
   - Unique for each certificate

4. **Backup Certificates**:
   - Store encrypted backups
   - Document recovery procedures
   - Test restoration process

5. **Monitor Certificate Expiration**:
   - Set calendar reminders
   - Renew 30 days before expiration
   - Test new certificates before old ones expire

6. **Audit Signed Builds**:
   - Verify signatures after building
   - Check certificate details
   - Test on clean systems

## Verification

### Windows
```bash
# PowerShell
Get-AuthenticodeSignature "Rockfall Prediction System-1.0.0-x64.exe"

# Should show:
# Status: Valid
# SignerCertificate: CN=Your Company Name
```

### macOS
```bash
# Check code signature
codesign -dv --verbose=4 "Rockfall Prediction System.app"

# Check notarization
spctl -a -vv "Rockfall Prediction System.app"

# Should show: accepted
```

### Linux
```bash
# DEB
dpkg-sig --verify package.deb

# RPM
rpm --checksig package.rpm
```

## Cost Summary

| Platform | Certificate Type | Annual Cost | Notes |
|----------|-----------------|-------------|-------|
| Windows | Standard | $200-400 | SmartScreen warnings initially |
| Windows | EV | $300-600 | Instant SmartScreen reputation |
| macOS | Developer ID | $99 | Includes notarization |
| Linux | GPG Key | Free | Self-managed |

## Troubleshooting

### "Certificate not found" Error
- Check environment variables are set correctly
- Verify certificate file path exists
- Ensure certificate is not expired

### "Invalid password" Error
- Double-check password (case-sensitive)
- Ensure no extra spaces in password
- Try re-exporting certificate

### SmartScreen Warning (Windows)
- Normal for new certificates
- Use EV certificate for instant reputation
- Or distribute through Microsoft Store

### Gatekeeper Blocking (macOS)
- Ensure app is notarized
- Check notarization status with `spctl`
- Verify entitlements are correct

### Build Succeeds but App Won't Run
- Check code signature: `codesign -dv app`
- Verify entitlements match app requirements
- Test on clean system without development tools

## Resources

- [electron-builder Code Signing](https://www.electron.build/code-signing)
- [Apple Notarization Guide](https://developer.apple.com/documentation/security/notarizing_macos_software_before_distribution)
- [Windows Code Signing](https://docs.microsoft.com/en-us/windows/win32/seccrypto/cryptography-tools)
- [Electron Security](https://www.electronjs.org/docs/latest/tutorial/security)
