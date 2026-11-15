# Mobile (Capacitor: Android + iOS)

This React/Vite app is wrapped with [Capacitor](https://capacitorjs.com/) for native Android and iOS builds.

## Prerequisites
- **Node/npm** and project deps installed (`npm install`)
- **Android:** Android Studio + Android SDK, Java/JDK configured (`JAVA_HOME`) for Gradle builds
- **iOS:** macOS with Xcode and CocoaPods (for running on iPhone/simulator)
- Backend services reachable from the phone (same Wi‑Fi/LAN as your dev machine, or deployed endpoints)

## API configuration (important for real devices)
In the browser dev setup, Vite proxies `/v1` to local services. On a native device, the app must call your machine’s LAN IP (or a hosted URL) directly.

Create `MEDICAL_HUB_RE_FE/.env.local` (or set env vars at build time):
```bash
# Clinical API base (handles /v1 except documents routes are split below)
VITE_API_BASE_URL=http://<YOUR_LAN_IP>:3333
# Document service base (routes starting with /v1/documents)
VITE_DOCUMENTS_BASE_URL=http://<YOUR_LAN_IP>:3334
```
Then rebuild and sync:
```bash
npm run mobile:build
# or: npm run build && npx cap sync
```
> Ensure the Clinical API and Document Service bind to `0.0.0.0` (or are reachable on LAN) and that firewalls allow ports 3333/3334. The BE may also need `DOCUMENT_SERVICE_URL` configured server-side as usual.

## Build & run
```bash
# 1) Build web assets and sync to native projects
npm run mobile:build

# 2) Open native IDEs
npm run cap:android   # opens Android Studio
npm run cap:ios       # opens Xcode
```
- **Android:** let Gradle sync, select your connected device/emulator, Run.
- **iOS:** select your signing team/device in Xcode, Run. (Testing on a physical iPhone requires an Apple developer setup/signing as applicable.)

## Live reload (optional)
For faster iteration against the Vite dev server, edit `capacitor.config.ts` and set:
```ts
server: {
  url: 'http://<YOUR_LAN_IP>:5173',
  cleartext: true,
  androidScheme: 'http',
}
```
Run `npm run dev -- --host` and then `npx cap sync` / run from the IDE. Remove `server.url` and rebuild for a bundled/offline-webview build.

## Notes
- Android manifest enables cleartext traffic and iOS Info.plist allows arbitrary loads for local/dev HTTP backends; tighten for production.
- The UI uses responsive layouts and safe-area insets for mobile screens/notches.
- Native project folders: `android/`, `ios/`.
