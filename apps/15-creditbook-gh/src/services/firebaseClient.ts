import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConnection {
  configured: boolean;
  usingEmulator: boolean;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
}

let cachedConnection: FirebaseConnection | null = null;

export function getFirebaseConnection(): FirebaseConnection {
  if (cachedConnection) return cachedConnection;

  const apiKey = import.meta.env?.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env?.VITE_FIREBASE_PROJECT_ID?.trim();
  const authDomain = import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const appId = import.meta.env?.VITE_FIREBASE_APP_ID?.trim();
  const useEmulator = import.meta.env?.VITE_USE_FIREBASE_EMULATOR === 'true';

  if (!useEmulator && (!apiKey || !projectId)) {
    cachedConnection = {
      configured: false,
      usingEmulator: false,
      app: null,
      auth: null,
      db: null,
    };
    return cachedConnection;
  }

  const config = {
    apiKey: apiKey || 'demo-api-key-emulator-only',
    authDomain: authDomain || `${projectId || 'demo-creditbook-gh'}.firebaseapp.com`,
    projectId: projectId || 'demo-creditbook-gh',
    appId: appId || '1:000000000000:web:emulatorcreditbookgh',
  };

  const existing = getApps()[0];
  const app = existing ?? initializeApp(config);
  const auth = getAuth(app);

  let db: Firestore;
  if (existing) {
    db = getFirestore(app);
  } else {
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache(),
      });
    } catch {
      db = getFirestore(app);
    }
  }

  if (useEmulator && !existing) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8085);
  }

  cachedConnection = {
    configured: true,
    usingEmulator: useEmulator,
    app,
    auth,
    db,
  };
  return cachedConnection;
}
