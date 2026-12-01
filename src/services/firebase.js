import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectDatabaseEmulator, getDatabase } from 'firebase/database';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

const useEmulators = import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';

const envConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || '',
};

const hasRealEnv =
  Boolean(envConfig.apiKey) &&
  Boolean(envConfig.projectId) &&
  !envConfig.apiKey.startsWith('your_');

export const isFirebaseConfigured = useEmulators || hasRealEnv;

const projectId = envConfig.projectId || 'demo-chatapp';

const firebaseConfig = useEmulators
  ? {
      apiKey: envConfig.apiKey || 'demo-chatapp-api-key',
      authDomain: envConfig.authDomain || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: envConfig.storageBucket || `${projectId}.appspot.com`,
      messagingSenderId: envConfig.messagingSenderId || '123456789012',
      appId: envConfig.appId || '1:123456789012:web:demochatapp',
      databaseURL:
        envConfig.databaseURL || `https://${projectId}-default-rtdb.firebaseio.com`,
    }
  : {
      ...envConfig,
      apiKey: envConfig.apiKey || 'unconfigured',
      projectId,
      databaseURL:
        envConfig.databaseURL || `https://${projectId}-default-rtdb.firebaseio.com`,
      storageBucket: envConfig.storageBucket || `${projectId}.firebasestorage.app`,
    };

export const isStorageEnabled =
  import.meta.env.VITE_ENABLE_STORAGE !== 'false' &&
  Boolean(firebaseConfig.storageBucket) &&
  !firebaseConfig.storageBucket.startsWith('your_');

export const isRealtimeDatabaseConfigured =
  useEmulators ||
  (Boolean(envConfig.databaseURL) && !envConfig.databaseURL.includes('your_project_id'));

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);
export const storage = isStorageEnabled ? getStorage(app) : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback silently if browser restricts local persistence
});

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8088);
  connectDatabaseEmulator(rtdb, '127.0.0.1', 9005);
  if (storage) {
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
}

export { useEmulators };
