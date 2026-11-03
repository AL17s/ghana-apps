import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  connectFirestoreEmulator,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseBundle {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  isConfigured: boolean;
}

let cachedBundle: FirebaseBundle | null = null;

export function getFirebaseBundle(): FirebaseBundle {
  if (cachedBundle) return cachedBundle;

  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;
  const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

  if (!projectId || (!apiKey && !useEmulators)) {
    cachedBundle = { app: null, auth: null, db: null, isConfigured: false };
    return cachedBundle;
  }

  const existing = getApps()[0];
  const app =
    existing ??
    initializeApp({
      apiKey: apiKey || 'demo-api-key',
      authDomain: authDomain || `${projectId}.firebaseapp.com`,
      projectId,
      appId: appId || '1:000000000000:web:rentrightgh',
    });

  const auth = getAuth(app);
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache(),
  });

  if (useEmulators && !existing) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9094', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8084);
  }

  cachedBundle = { app, auth, db, isConfigured: true };
  return cachedBundle;
}
