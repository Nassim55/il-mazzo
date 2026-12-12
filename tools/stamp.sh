#!/bin/sh
# Stamp a release: the same build mark in app.js (const BUILD), in index.html (the ?v= on app.css,
# data.js, scenes.js and app.js) and in version.json. The app compares BUILD with the published version.json and
# offers to reload when that's newer; the ?v= gives each release's files their own address, so neither
# a browser nor the service worker can pair a new page with an old script. tests/update.test.js checks
# the marks match. (Until Dec 2026 the script was inline and this also refreshed its hash in the
# page's security policy; scripts now come from the site's own files, so there's no hash to keep.)
cd "$(dirname "$0")/.." || exit 1
stamp=$(date -u +%Y-%m-%dT%H:%MZ)
sed -i.bak "s/const BUILD = '[^']*';/const BUILD = '$stamp';/" app.js && rm -f app.js.bak
sed -i.bak -E "s/((href|src)=\"(app\.css|data\.js|scenes\.js|app\.js))\?v=[^\"]*\"/\1?v=$stamp\"/g" index.html && rm -f index.html.bak
printf '{ "build": "%s" }\n' "$stamp" > version.json
grep -q "const BUILD = '$stamp';" app.js && [ "$(grep -c "?v=$stamp\"" index.html)" -eq 4 ] || { echo "stamp: app.js or index.html wasn't stamped" >&2; exit 1; }
echo "stamped $stamp"
