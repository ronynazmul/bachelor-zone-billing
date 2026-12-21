import type { CapacitorConfig } from '@capacitor/cli';

const appUrl =
  process.env.CAPACITOR_SERVER_URL || 'https://bachelor-zone-billing.vercel.app';

const config: CapacitorConfig = {
  appId: 'com.bachelorzone.billing',
  appName: 'Bachelor Zone Billing',
  webDir: 'mobile-shell',
  ...(appUrl
    ? {
        server: {
          url: appUrl,
          cleartext: appUrl.startsWith('http://'),
        },
      }
    : {}),
  plugins: {
    SplashScreen: {
      launchShowDuration: 2200,
      launchAutoHide: true,
      backgroundColor: '#020617',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
