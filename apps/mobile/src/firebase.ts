import Constants from 'expo-constants';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, signInAnonymously } from 'firebase/auth';

// Exportado apenas no bundle React Native (não aparece nos tipos).
const getReactNativePersistence = (
  FirebaseAuth as unknown as { getReactNativePersistence: (s: unknown) => FirebaseAuth.Persistence }
).getReactNativePersistence;
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  storeName?: string;
  firebase?: Record<string, string | undefined>;
};

export const STORE_NAME = extra.storeName ?? 'CompraFácil 60+';
export const firebaseConfigured = Boolean(extra.firebase?.apiKey && extra.firebase?.projectId);

const alreadyStarted = getApps().length > 0;
const app = alreadyStarted
  ? getApp()
  : initializeApp({
      apiKey: extra.firebase?.apiKey ?? 'missing',
      authDomain: extra.firebase?.authDomain,
      projectId: extra.firebase?.projectId ?? 'missing',
      storageBucket: extra.firebase?.storageBucket,
      messagingSenderId: extra.firebase?.messagingSenderId,
      appId: extra.firebase?.appId,
    });

export const auth = alreadyStarted
  ? getAuth(app)
  : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
export const db = getFirestore(app);

/** Login anônimo: o cliente idoso não precisa criar conta nem senha. */
export async function ensureSignedIn(): Promise<string> {
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}
