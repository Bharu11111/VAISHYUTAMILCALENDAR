// Capacitor Android packaging configuration for Vaishyu Tamil Calendar
const config = {
  appId: 'in.vaishyutamilcalendar.app',
  appName: 'Vaishyu Tamil Calendar',
  webDir: '../user-web/dist',
  server: {
    // Production HTTPS origin (https://localhost) matches api.vaishyutamilcalendar.in & analytics CORS allowlist.
    // Ensures live Rasi Palan, Festivals, Calendar & FCM token registration work identically on Website and Android App.
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0A311F',
    allowMixedContent: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['phone'],
    },
  },
};

export default config;
