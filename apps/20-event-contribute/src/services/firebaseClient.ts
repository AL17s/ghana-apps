import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  enableIndexedDbPersistence,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConnection {
  configured: boolean;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
}

let cached: FirebaseConnection | null = null;
let emulatorsBound = false;

export function getFirebaseConnection(): FirebaseConnection {
  if (cached) return cached;

  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !projectId || !appId) {
    cached = { configured: false, app: null, auth: null, db: null };
    return cached;
  }

  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({ apiKey, authDomain, projectId, appId });

  const auth = getAuth(app);
  const db = getFirestore(app);

  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' && !emulatorsBound) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9098', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8088);
    emulatorsBound = true;
  } else if (typeof window !== 'undefined') {
    enableIndexedDbPersistence(db).catch(() => {
      // Multi-tab or unsupported browser; fail gracefully
    });
  }

  cached = { configured: true, app, auth, db };
  return cached;
}
