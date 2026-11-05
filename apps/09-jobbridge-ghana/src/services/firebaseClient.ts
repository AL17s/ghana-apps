import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  Firestore,
  connectFirestoreEmulator,
  enableIndexedDbPersistence,
  getFirestore
} from 'firebase/firestore';

export interface FirebaseBundle {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  isConfigured: boolean;
}

let cachedBundle: FirebaseBundle | null = null;
let emulatorsConnected = false;

export function getFirebaseBundle(): FirebaseBundle | null {
  if (cachedBundle) return cachedBundle;

  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) || '';
  const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

  if (!apiKey && !useEmulators) {
    return null;
  }

  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: apiKey || 'demo-jobbridge-key',
      authDomain:
        (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
        `${projectId || 'demo-jobbridge-ghana'}.firebaseapp.com`,
      projectId: projectId || 'demo-jobbridge-ghana',
      appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || '1:000000:web:demo09'
    });

  const auth = getAuth(app);
  const db = getFirestore(app);

  if (useEmulators && !emulatorsConnected) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9102', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8092);
    emulatorsConnected = true;
  } else if (!useEmulators && typeof window !== 'undefined') {
    enableIndexedDbPersistence(db).catch(() => {
      // Multi-tab or unsupported browser fallback
    });
  }

  cachedBundle = { app, auth, db, isConfigured: true };
  return cachedBundle;
}
