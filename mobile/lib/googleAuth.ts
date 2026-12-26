import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import firebaseConfig from '../firebaseConfig.json';
import { auth } from './firebase';

// iOS ayrıca bir iOS OAuth istemcisi ve URL scheme ister; henüz yapılandırılmadı.
export const isGoogleSignInSupported = Platform.OS === 'android';

function describeGoogleError(error: unknown): Error {
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') {
    return new Error('Bu cihazda Google Play Hizmetleri yok veya güncel değil.');
  }
  if (code === '10' || code === 'DEVELOPER_ERROR') {
    return new Error(
      'Google girişi yapılandırılmamış: Firebase Console’a Android uygulamasını ve SHA-1 parmak izini ekleyin.',
    );
  }
  if (code === '7' || code === 'NETWORK_ERROR') {
    return new Error('İnternet bağlantınızı kontrol edin.');
  }
  if (code === 'auth/operation-not-allowed') {
    return new Error('Google girişi Firebase Console üzerinde aktif değil.');
  }
  return error instanceof Error ? error : new Error('Google ile giriş yapılamadı.');
}

/** Kullanıcı hesap seçiminden vazgeçerse false döner. */
export async function signInWithGoogle(): Promise<boolean> {
  // Expo Go native modülü içermez; üst seviyede import etmek uygulamayı çökertir.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('Google girişi Expo Go içinde çalışmaz. Uygulamanın kendi derlemesini (APK) kullanın.');
  }

  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    GoogleSignin.configure({ webClientId: firebaseConfig.oAuthClientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Önceki seçimi unut ki her girişte hesap seçilebilsin.
    await GoogleSignin.signOut();
    const response = await GoogleSignin.signIn();
    if (response.type !== 'success') return false;
    if (!response.data.idToken) throw new Error('Google kimlik bilgisi alınamadı.');
    await signInWithCredential(auth, GoogleAuthProvider.credential(response.data.idToken));
    return true;
  } catch (error) {
    throw describeGoogleError(error);
  }
}
