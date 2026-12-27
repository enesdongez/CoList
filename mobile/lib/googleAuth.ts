import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import firebaseConfig from '../firebaseConfig.json';
import { auth } from './firebase';

export const isGoogleSignInSupported = Platform.OS === 'android' || Platform.OS === 'ios';

const GOOGLE_CLIENT_SUFFIX = '.apps.googleusercontent.com';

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

function parseQuery(url: string): Record<string, string> {
  const query = url.split('?')[1]?.split('#')[0] ?? '';
  const params: Record<string, string> = {};
  for (const pair of query.split('&')) {
    const [key, value = ''] = pair.split('=');
    if (key) params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
  }
  return params;
}

function randomHex(): string {
  return Array.from(Crypto.getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * iOS: native modül yerine sistem tarayıcı penceresi (OAuth + PKCE) kullanılır, böylece Expo Go'da da çalışır.
 * Pencere dönüş adresini kendisi yakalar; URL scheme'i app.json'a eklemek gerekmez.
 */
async function signInWithGoogleOnIos(): Promise<boolean> {
  const clientId = firebaseConfig.iosOAuthClientId;
  if (!clientId.endsWith(GOOGLE_CLIENT_SUFFIX)) {
    throw new Error('iPhone için Google girişi kurulumu henüz tamamlanmadı (iOS istemci kimliği eksik).');
  }

  const redirectUri = `com.googleusercontent.apps.${clientId.slice(0, -GOOGLE_CLIENT_SUFFIX.length)}:/oauthredirect`;
  const state = randomHex();
  const verifier = randomHex();
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  const challenge = digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const encodeForm = (params: Record<string, string>) =>
    Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&');

  const result = await WebBrowser.openAuthSessionAsync(
    `https://accounts.google.com/o/oauth2/v2/auth?${encodeForm({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })}`,
    redirectUri,
  );
  if (result.type !== 'success') return false;

  const params = parseQuery(result.url);
  if (params.error === 'access_denied') return false;
  if (params.state !== state || !params.code) throw new Error('Google ile giriş yapılamadı.');

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: encodeForm({
      client_id: clientId,
      code: params.code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  });
  const tokens = (await response.json()) as { id_token?: string };
  if (!response.ok || !tokens.id_token) throw new Error('Google kimlik bilgisi alınamadı.');

  await signInWithCredential(auth, GoogleAuthProvider.credential(tokens.id_token));
  return true;
}

/** Kullanıcı hesap seçiminden vazgeçerse false döner. */
export async function signInWithGoogle(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    try {
      return await signInWithGoogleOnIos();
    } catch (error) {
      throw describeGoogleError(error);
    }
  }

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
