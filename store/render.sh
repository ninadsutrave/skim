#!/bin/sh
# Renders the Chrome Web Store images from the HTML in src/ with headless Chrome.
set -e
cd "$(dirname "$0")"
CHROME=${CHROME:-"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}

shot() { # page size output [scale]
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor="${4:-1}" --virtual-time-budget=3000 \
    --window-size="$2" --screenshot="$PWD/$3" "file://$PWD/src/$1" >/dev/null 2>&1
  echo "$3"
}

shot popup/popup.html 340,560 src/img/popup.png 2
shot shot-1.html 1280,800 screenshot-1-review.png
shot shot-2.html 1280,800 screenshot-2-counts.png
shot shot-3.html 1280,800 screenshot-3-rules.png
shot shot-4.html 1280,800 screenshot-4-languages.png
shot tile-small.html 440,280 promo-small-440x280.png
shot tile-marquee.html 1400,560 promo-marquee-1400x560.png
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 \
  --window-size=128,128 --screenshot="$PWD/icon-128.png" "file://$PWD/src/icon.html" >/dev/null 2>&1
echo icon-128.png
