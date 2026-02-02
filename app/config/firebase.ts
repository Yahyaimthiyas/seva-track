// Firebase configuration for SevaTrack app
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { initializeAuth, getAuth, Auth } from 'firebase/auth';
// @ts-ignore - TypeScript limitation for getReactNativePersistence
import { getReactNativePersistence } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';
import { getAnalytics, Analytics } from 'firebase/analytics';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';

// ✅ Correct Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyAdiRTv5WCtTR8RrLUO4ybPNYdGdFMjNmY",
  authDomain: "civic-e7530.firebaseapp.com",
  projectId: "civic-e7530",
  storageBucket: "civic-e7530.appspot.com", // <-- fixed here
  messagingSenderId: "605889569123",
  appId: "1:605889569123:web:d512240288baa71cf97356",
  measurementId: "G-YXY6T61V5K"
};

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let storage: FirebaseStorage;
let analytics: Analytics | undefined;

// Initialize Firebase only once
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);
  console.log('Firebase app initialized successfully');
} else {
  app = getApp();
  console.log('Using existing Firebase app');
}

// Initialize auth with AsyncStorage persistence for React Native
auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});
db = getFirestore(app);
storage = getStorage(app);

// Initialize analytics only in web environment
if (typeof window !== 'undefined') {
  try {
    analytics = getAnalytics(app);
  } catch {
    console.log('Analytics not available in this environment');
  }
}

export { auth, db, storage, analytics };
export default app;
