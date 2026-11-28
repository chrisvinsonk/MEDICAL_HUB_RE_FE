# Mobile — LAN shell mode (temporary)

The Capacitor app is a **full-screen shell** for the frontend served by the MacBook. Family members install the Android/iOS app; the native WebView loads the MacBook's LAN URL directly. There is no browser chrome and no app-local backend — the backend, document service and AI service all stay on the MacBook and are reached through Vite's `/v1` proxy.

> This is an intentionally janky, synthetic-only deployment for family testing. It is plain HTTP on the LAN, uses the dev-only auth bypass, and is **not** a production deployment. Do not put real records on it.

## 1. Start the MacBook services

Keep the existing services running:

```bash
# Clinical API :3333, Document Service :3334, AI :3355 (as already used locally)
```

In `MEDICAL_HUB_RE_FE/.env.local`, keep:

```bash
VITE_CLERK_PUBLISHABLE_KEY=...
VITE_AUTH_DISABLED=true
```

`VITE_AUTH_DISABLED` only works while Vite is in dev mode; the production bundle remains Clerk-gated.

Start the frontend bound to the LAN:

```bash
npm run dev:lan
```

This runs Vite on `0.0.0.0:5173` and allows the MacBook's IP as a host. The family devices only need access to port `5173`; `/v1` requests are proxied by Vite to the MacBook's localhost services.

## 2. Point the native shell at the MacBook

`capacitor.config.ts` detects a private IPv4 address at sync time and writes:

```json
{
  "server": {
    "url": "http://<MacBook-IP>:5173",
    "cleartext": true,
    "androidScheme": "http"
  }
}
```

Sync it into both native projects:

```bash
npx cap sync
```

Override detection if the wrong interface is picked (for example a VPN/Docker adapter):

```bash
MEDICAL_HUB_LAN_IP=192.168.1.14 npx cap sync
# or a full URL, including a different port
MEDICAL_HUB_SHELL_URL=http://192.168.1.14:5173 npx cap sync
```

If the MacBook IP changes, rerun `npx cap sync`, rebuild the native app, and reinstall it on the family devices.

## 3. Build and install

```bash
npx cap open android   # Android Studio: Run on device
npx cap open ios       # Xcode: Run on device (requires signing setup)
```

Android already has `INTERNET` and `usesCleartextTraffic="true"`. iOS already has `NSAllowsArbitraryLoads=true`. Both are deliberate for this temporary HTTP LAN mode.

## Native-feel details

- WebView launches full-screen with the existing native icon and splash screen.
- `viewport-fit=cover` plus global safe-area padding handle notches and status bars.
- The status-bar/`theme-color` meta follows light/dark (AMOLED) theme.
- Overscroll rubber-banding and tap highlights are suppressed.
- Existing hash routing/back navigation works with the device back button.

## Why not a bundled production build?

A `vite build` bundle keeps the Clerk gate (`import.meta.env.DEV === false`), so it cannot use the dev auth bypass. Serving a built bundle to family members would require a separate, explicit decision to add a local-LAN bypass flag to `devAuth.ts`. That has not been done here.

## Reverting to a bundled/offline shell

Remove `server.url` from `capacitor.config.ts` (or set `MEDICAL_HUB_SHELL_URL` unset with no LAN IP detected), then `npm run mobile:build && npx cap sync`. The app will load the copied `dist/` assets instead of the MacBook.
