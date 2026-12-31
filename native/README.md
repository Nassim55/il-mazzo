# Memento Vocabula for iPhone (trial)

The website's own files in a Capacitor 9 shell, built with Swift Package Manager (no CocoaPods). Nothing here is published with the site; CI ignores this folder. The design and its reasons are in `docs/decisions.md` under *The iPhone app*.

| File | What it does |
|---|---|
| `build-www.js` | Copies everything in `../site-files.txt` into `www/` and adds `native.js` before `data.js` |
| `native.js` | The app-only layer: haptics, no sync yet, progress copied to the app's own files |
| `test-native.js` | Checks `native.js` against a stand-in for Capacitor: `node test-native.js` |
| `icon/make-icons.js` | Draws the icon (4C), its dark and tinted versions, the launch screen, and the website's `icons/` |
| `ios/` | The Xcode project (`ios/App/App.xcodeproj`) |

## Build and run

```bash
cd native && npm install
```

```bash
npm run sync
```

Then open `ios/App/App.xcodeproj` in Xcode and run it on a simulator or a plugged-in iPhone (a free Apple ID signs it for 7 days). From the command line, for the simulator:

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App -sdk iphonesimulator -derivedDataPath build build
```

Run `npm run sync` again after any change to the website's files or to `native.js`.
