import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mathagorom.game',
  appName: 'Matha Gorom',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#06060a',
    allowMixedContent: false,
  },
};

export default config;
