const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const e = process.env;

module.exports = {
  expo: {
    name: e.EXPO_PUBLIC_STORE_NAME || 'CompraFácil 60+',
    slug: 'mercado-facil',
    version: '0.1.0',
    icon: './assets/icon.png',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    plugins: ['expo-status-bar'],
    android: {
      package: 'br.com.mercadofacil.app',
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/icon.png',
        backgroundColor: '#FFFFFF',
      },
    },
    extra: {
      eas: {
        projectId: '51ad657c-02f6-4771-9952-17ba53aef0f4',
      },
      storeName: e.EXPO_PUBLIC_STORE_NAME || 'CompraFácil 60+',
      firebase: {
        apiKey: e.EXPO_PUBLIC_FIREBASE_API_KEY,
        authDomain: e.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: e.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
        storageBucket: e.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: e.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
        appId: e.EXPO_PUBLIC_FIREBASE_APP_ID,
      },
    },
  },
};
