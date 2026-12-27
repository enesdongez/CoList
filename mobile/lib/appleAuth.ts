import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';
import {
  OAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  updateProfile,
  type OAuthCredential,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../firebaseConfig.json';
import { auth } from './firebase';

// Expo Go'da Apple, kimliği Expo Go'nun kendi adına verir ve Firebase bunu reddeder.
export const isAppleSignInSupported =
  Platform.OS === 'ios' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

interface AppleResult {
  credential: OAuthCredential;
  authorizationCode: string | null;
  fullName: string;
}

/** Kullanıcı vazgeçerse null döner. */
async function requestAppleCredential(): Promise<AppleResult | null> {
  const rawNonce = Crypto.randomUUID();
  const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const result = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce,
    });
    if (!result.identityToken) throw new Error('Apple kimlik bilgisi alınamadı.');
    return {
      credential: new OAuthProvider('apple.com').credential({ idToken: result.identityToken, rawNonce }),
      authorizationCode: result.authorizationCode,
      fullName: [result.fullName?.givenName, result.fullName?.familyName].filter(Boolean).join(' '),
    };
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'ERR_REQUEST_CANCELED') return null;
    throw error;
  }
}

/** Kullanıcı vazgeçerse false döner. Adı Apple yalnızca ilk girişte verir. */
export async function signInWithApple(onFullName: (fullName: string) => void): Promise<boolean> {
  const result = await requestAppleCredential();
  if (!result) return false;
  if (result.fullName) onFullName(result.fullName);
  try {
    const { user } = await signInWithCredential(auth, result.credential);
    if (result.fullName && !user.displayName) {
      await updateProfile(user, { displayName: result.fullName }).catch(() => undefined);
    }
    return true;
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'auth/operation-not-allowed') {
      throw new Error('Apple ile giriş Firebase Console üzerinde aktif değil.');
    }
    throw error;
  }
}

export function usesAppleSignIn(user: User): boolean {
  return isAppleSignInSupported && user.providerData.some((p) => p.providerId === 'apple.com');
}

/** Hesap silmeden önce kimliği yeniler. Vazgeçilirse null, yoksa Apple iznini kaldırmak için kod döner. */
export async function reauthenticateWithApple(user: User): Promise<{ authorizationCode: string | null } | null> {
  const result = await requestAppleCredential();
  if (!result) return null;
  await reauthenticateWithCredential(user, result.credential);
  return { authorizationCode: result.authorizationCode };
}

/**
 * Apple, hesap silinince verilen iznin de kaldırılmasını ister. Firebase JS SDK bu kodu desteklemediği için
 * REST ile gönderilir; Firebase'deki Apple sağlayıcısında Team ID, Key ID ve özel anahtar dolu olmalı.
 */
export async function revokeAppleAccess(user: User, authorizationCode: string): Promise<void> {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v2/accounts:revokeToken?key=${firebaseConfig.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerId: 'apple.com',
        tokenType: 'CODE',
        token: authorizationCode,
        idToken: await user.getIdToken(),
      }),
    },
  );
  if (!response.ok) throw new Error(`Apple izni kaldırılamadı (${response.status}).`);
}
