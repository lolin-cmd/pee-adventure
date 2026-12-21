import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lolin.peeadventure',
  appName: 'PEE ADVENTURE',
  webDir: 'dist',
  backgroundColor: '#87ceeb',
  android: { allowMixedContent: false },
  ios: { contentInset: 'always' },
};

export default config;
