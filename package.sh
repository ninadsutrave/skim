#!/bin/sh
# Builds the Chrome Web Store upload: builds/skim-<version>.zip
set -e
cd "$(dirname "$0")"
version=$(node -p "require('./manifest.json').version")
mkdir -p builds
rm -f "builds/skim-$version.zip"
zip -qr "builds/skim-$version.zip" manifest.json background.js content.js content.css lib.js popup.html popup.css popup.js icons
echo "builds/skim-$version.zip"
