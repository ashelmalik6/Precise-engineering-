/**
 * Capacitor configuration for exporting Precise Engineering Co. as an Android APK / iOS native wrapper.
 * Build steps:
 *   1. npm run build
 *   2. npx cap init && npx cap add android
 *   3. npx cap sync android && npx cap open android
 */
const config = {
  appId: 'com.preciseengineering.app',
  appName: 'Precise Engineering Co.',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0b2242',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0b2242',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b2242',
    },
  },
};

export default config;
