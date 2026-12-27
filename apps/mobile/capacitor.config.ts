// Capacitor Android packaging configuration for Vaishyu Tamil Calendar
const config = {
  appId: 'in.vaishyutamilcalendar.app',
  appName: 'Vaishyu Tamil Calendar',
  webDir: '../user-web/dist',
  server: {
    // Local Wi-Fi debug testing uses 'http' so WebView (http://localhost) can call LAN HTTP API without Mixed Content block.
    // Switch back to 'https' before building Play Store production release against https://api.vaishyutamilcalendar.in.
    androidScheme: 'http',
    cleartext: true,
  },
  android: {
    backgroundColor: '#0A311F',
    allowMixedContent: true,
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
