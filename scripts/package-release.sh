#!/bin/bash
# Builds dist/release/: macOS .app (+ .dmg, .zip) and Windows .exe (+ .zip with defaults).
# Usage: scripts/package-release.sh <version>   (macOS only: needs swiftc, iconutil, hdiutil)
set -euo pipefail
VERSION="${1:?usage: scripts/package-release.sh <version>}"
cd "$(dirname "$0")/.."
OUT=dist/release
rm -rf "$OUT" && mkdir -p "$OUT"
npm run build:standalone

# refuse to ship binaries that contain any value from the local .env / local.settings.json
for f in dist/linebot-richmenu-gui-mac-arm64-pkg dist/linebot-richmenu-gui-win-x64-pkg.exe; do
  for v in $( (grep -hE '^[A-Z_]+=' .env 2>/dev/null | cut -d= -f2-; grep -hoE '"[^"]{12,}"' local.settings.json 2>/dev/null | tr -d '"') | grep -E '.{8,}'); do
    if LC_ALL=C grep -a -q -F -- "$v" "$f"; then echo "ABORT: $f contains a secret value from .env/local.settings.json" >&2; exit 1; fi
  done
done

# app icon
ICONSET="$OUT/AppIcon.iconset" && mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s assets/icon-1024.png --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) assets/icon-1024.png --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$OUT/AppIcon.icns" && rm -rf "$ICONSET"

APP="$OUT/LINE-RichMenu-GUI.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>LINE RichMenu GUI</string>
  <key>CFBundleDisplayName</key><string>LINE RichMenu GUI</string>
  <key>CFBundleIdentifier</key><string>com.local.line-richmenu-gui</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleExecutable</key><string>LINE-RichMenu-GUI</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict>
</plist>
PLIST
swiftc -O scripts/macos-launcher.swift -o "$APP/Contents/MacOS/LINE-RichMenu-GUI"
mv "$OUT/AppIcon.icns" "$APP/Contents/Resources/"
cp dist/linebot-richmenu-gui-mac-arm64-pkg "$APP/Contents/Resources/LINE-RichMenu-GUI-server"
cp richmenu.config.json default-*.png "$APP/Contents/Resources/"
codesign --force --deep -s - "$APP"

STAGE="$OUT/dmg" && mkdir "$STAGE" && cp -R "$APP" "$STAGE/" && ln -s /Applications "$STAGE/Applications"
hdiutil create -quiet -volname "LINE RichMenu GUI" -srcfolder "$STAGE" -ov -format UDZO "$OUT/LINE-RichMenu-GUI-mac-arm64.dmg"
rm -rf "$STAGE"
ditto -c -k --keepParent "$APP" "$OUT/LINE-RichMenu-GUI-mac-arm64-app.zip"

WIN="$OUT/win-staging" && mkdir "$WIN"
cp dist/linebot-richmenu-gui-win-x64-pkg.exe "$WIN/LINE-RichMenu-GUI.exe"
cp "$WIN/LINE-RichMenu-GUI.exe" "$OUT/LINE-RichMenu-GUI-win-x64.exe"
cp richmenu.config.json default-*.png "$WIN/"
cp scripts/windows-README.txt "$WIN/README.txt"
(cd "$OUT" && zip -qr LINE-RichMenu-GUI-win-x64.zip win-staging)
echo "Release files in $OUT"
