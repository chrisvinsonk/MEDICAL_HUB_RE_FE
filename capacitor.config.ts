import { networkInterfaces } from 'node:os';
import type { CapacitorConfig } from '@capacitor/cli';

// Temporary LAN shell mode: the native app is a full-screen WebView pointed at
// the Vite dev server running on the MacBook. Backend/documents/AI remain on the
// MacBook and are reached through Vite's existing /v1 proxy.
function preferredLanIp(): string | null {
  const candidates: string[] = [];
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family !== 'IPv4' || address.internal) continue;
      const ip = address.address;
      if (/^192\.168\./.test(ip) || /^10\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)) {
        candidates.push(ip);
      }
    }
  }
  const priority = (ip: string) => ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2;
  return candidates.sort((a, b) => priority(a) - priority(b) || a.localeCompare(b))[0] || null;
}

const explicitUrl = process.env.MEDICAL_HUB_SHELL_URL?.trim();
if (explicitUrl && !/^https?:\/\//i.test(explicitUrl)) {
  throw new Error('MEDICAL_HUB_SHELL_URL must start with http:// or https://');
}

const lanIp = process.env.MEDICAL_HUB_LAN_IP?.trim() || preferredLanIp();
const shellUrl = explicitUrl || (lanIp ? `http://${lanIp}:5173` : undefined);

if (!shellUrl) {
  console.warn('[medical-hub] No LAN IPv4 detected; set MEDICAL_HUB_SHELL_URL or MEDICAL_HUB_LAN_IP before `npx cap sync`.');
}

const config: CapacitorConfig = {
  appId: 'com.kunnankada.medicalhub',
  appName: 'Medical Hub',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    ...(shellUrl ? { url: shellUrl, cleartext: true } : {}),
  },
};

export default config;
