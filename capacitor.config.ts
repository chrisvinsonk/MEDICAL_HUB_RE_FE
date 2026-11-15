import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kunnankada.medicalhub',
  appName: 'Medical Hub',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    // For live-reload on a device, uncomment and set your machine LAN IP:
    // url: 'http://192.168.x.x:5173',
    // cleartext: true,
  },
};

export default config;
