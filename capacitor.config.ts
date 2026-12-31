import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cardiosurf.runner',
  appName: 'CardioSurf 3D',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#090d1a',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
