import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

const rawApiKey = import.meta.env.VITE_FIREBASE_API_KEY || '';
const rawProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || '';

// Detect if real, valid Firebase credentials have been configured
export const isFirebaseConfigured = Boolean(
  rawApiKey &&
  rawProjectId &&
  rawApiKey !== 'your-api-key-here' &&
  !rawApiKey.includes('Placeholder') &&
  !rawApiKey.includes('dummy')
);

// Fallback configuration object so Firebase SDK never crashes on import
export const firebaseConfig = {
  apiKey: rawApiKey || 'AIzaSyPlaceholderKeyForFirebaseInit00000000',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'stockwise-demo.firebaseapp.com',
  projectId: rawProjectId || 'stockwise-demo-project',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'stockwise-demo-project.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '123456789012',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:123456789012:web:abcdef1234567890',
};

// Initialize Firebase App instance safely
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

// Connect to emulators if explicitly requested in environment
if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true') {
  try {
    const authUrl = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL || 'http://localhost:9099';
    const firestoreHost = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST || 'localhost';
    const firestorePort = 8080;

    connectAuthEmulator(auth, authUrl, { disableWarnings: true });
    connectFirestoreEmulator(db, firestoreHost, firestorePort);
    connectStorageEmulator(storage, 'localhost', 9199);
    connectFunctionsEmulator(functions, 'localhost', 5001);
    console.info('Connected to Firebase Local Emulators');
  } catch (err) {
    console.warn('Failed to connect to Firebase emulators:', err);
  }
}
