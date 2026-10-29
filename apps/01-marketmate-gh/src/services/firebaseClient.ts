import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConnection {
  configured: boolean;
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
}

let cached: FirebaseConnection | null = null;

export function getFirebaseConnection(): FirebaseConnection {
  if (cached) return cached;
  const apiKey = import.meta.env?.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env?.VITE_FIREBASE_PROJECT_ID?.trim();
  const authDomain = import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const appId = import.meta.env?.VITE_FIREBASE_APP_ID?.trim();
  const useEmulator = import.meta.env?.VITE_USE_FIREBASE_EMULATOR === 'true';

  if (!useEmulator && (!apiKey || !projectId)) {
    cached = { configured: false, app: null, auth: null, db: null };
    return cached;
  }

  const existing = getApps()[0];
  const app =
    existing ??
    initializeApp({
      apiKey: apiKey || 'demo-marketmate-key',
      authDomain: authDomain || `${projectId || 'demo-marketmate-gh'}.firebaseapp.com`,
      projectId: projectId || 'demo-marketmate-gh',
      appId: appId || '1:000000000000:web:marketmategh',
    });
  const auth = getAuth(app);
  let db: Firestore;
  if (existing) {
    db = getFirestore(app);
  } else {
    try {
      db = initializeFirestore(app, { localCache: persistentLocalCache() });
    } catch {
      db = getFirestore(app);
    }
  }
  if (useEmulator && !existing) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8081);
  }
  cached = { configured: true, app, auth, db };
  return cached;
}
