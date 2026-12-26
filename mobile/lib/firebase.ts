import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebaseConfig.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

function createPersistentAuth(): FirebaseAuth.Auth {
  try {
    const authModule = FirebaseAuth as unknown as {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
    };
    if (typeof authModule.getReactNativePersistence === 'function') {
      return FirebaseAuth.initializeAuth(app, {
        persistence: authModule.getReactNativePersistence(AsyncStorage),
      });
    }
  } catch {
    // Fast Refresh or already initialized auth falls through to getAuth(app)
  }
  return FirebaseAuth.getAuth(app);
}

export const auth = createPersistentAuth();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase yapılandırması çevrimdışı görünüyor.');
    }
  }
}

void testConnection();
