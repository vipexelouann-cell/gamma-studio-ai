#!/bin/bash
set -euo pipefail
ARCH="$1"
NOM="$2"
KIT="$(cd "$(dirname "$0")" && pwd)"
IN="$PWD/entree"
W="$PWD/travail"
OUT="$PWD/sortie"
rm -rf "$W" "$OUT"
mkdir -p "$W" "$OUT"
VERSION="$(node "$KIT/deballer.mjs" "$IN" "$W/gamma" version)"
ELECTRON="$(node "$KIT/deballer.mjs" "$IN" "$W/gamma" electron)"
echo "Gamma $VERSION, moteur $ELECTRON, $ARCH"
BASE="https://github.com/electron/electron/releases/download/v$ELECTRON"
FILE="electron-v$ELECTRON-darwin-$ARCH.zip"
curl -fsSL --retry 3 -o "$W/$FILE" "$BASE/$FILE"
curl -fsSL --retry 3 -o "$W/SHASUMS256.txt" "$BASE/SHASUMS256.txt"
(cd "$W" && grep " \*$FILE\$" SHASUMS256.txt | shasum -a 256 -c -)
ditto -x -k "$W/$FILE" "$W/moteur"
APP="$W/dmg/Gamma Studio AI.app"
mkdir -p "$W/dmg"
mv "$W/moteur/Electron.app" "$APP"
RES="$APP/Contents/Resources"
rm -f "$RES/default_app.asar" "$RES/electron.icns"
cp -R "$W/gamma/$VERSION/app" "$W/gamma/$VERSION/core" "$W/gamma/$VERSION/ui" "$W/gamma/$VERSION/icon.png" "$RES/"
cp "$KIT/boot.cjs" "$RES/app/dist/boot.cjs"
cp "$KIT/icone.icns" "$RES/icone.icns"
printf '{"name":"gamma-studio-ai","productName":"Gamma Studio AI","version":"%s","main":"dist/boot.cjs","private":true}\n' "$VERSION" > "$RES/app/package.json"
mv "$APP/Contents/MacOS/Electron" "$APP/Contents/MacOS/Gamma Studio AI"
P="$APP/Contents/Info.plist"
regler() { /usr/libexec/PlistBuddy -c "Set :$1 $2" "$P" 2>/dev/null || /usr/libexec/PlistBuddy -c "Add :$1 string $2" "$P"; }
regler CFBundleName "Gamma Studio AI"
regler CFBundleDisplayName "Gamma Studio AI"
regler CFBundleExecutable "Gamma Studio AI"
regler CFBundleIdentifier "ai.gamma.studio"
regler CFBundleIconFile "icone.icns"
regler CFBundleShortVersionString "$VERSION"
regler CFBundleVersion "$VERSION"
/usr/libexec/PlistBuddy -c "Delete :ElectronAsarIntegrity" "$P" 2>/dev/null || true
echo "macOS minimum : $(/usr/libexec/PlistBuddy -c 'Print :LSMinimumSystemVersion' "$P")"
xattr -cr "$APP"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"
echo "Signature locale valide"
cp "$KIT/LISEZ-MOI.txt" "$W/dmg/LISEZ-MOI.txt"
ln -s /Applications "$W/dmg/Applications"
DMG="$OUT/Gamma-Studio-AI-$VERSION-$NOM.dmg"
for essai in 1 2 3 4; do
  hdiutil create -volname "Gamma Studio AI" -srcfolder "$W/dmg" -ov -format UDZO "$DMG" && break
  [ "$essai" = 4 ] && exit 1
  sleep 5
done
ls -lh "$OUT"
