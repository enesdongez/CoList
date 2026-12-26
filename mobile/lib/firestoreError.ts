import { auth } from './firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

function describeFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): string {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  return JSON.stringify(errInfo);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const message = describeFirestoreError(error, operationType, path);
  console.error('Firestore Error:', message);
  throw new Error(message);
}

/** onSnapshot hata geri çağrıları için: burada fırlatılan hatayı kimse yakalayamaz ve uygulama kapanır. */
export function logFirestoreListenerError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): void {
  console.warn('Firestore Listener Error:', describeFirestoreError(error, operationType, path));
}

export function getFriendlyErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const raw = error.message;
    if (raw.includes('Quota exceeded')) {
      return 'Günlük veritabanı kullanım kotası doldu.';
    }
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      return 'Bu işlem için yetkiniz yok. E-posta doğrulamasını ve grup üyeliğinizi kontrol edin.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return 'E-posta/şifre girişi Firebase Console üzerinde aktif değil. Authentication → Sign-in method bölümünden açabilirsiniz.';
    }
    if (
      raw.includes('auth/invalid-credential') ||
      raw.includes('auth/wrong-password') ||
      raw.includes('auth/user-not-found')
    ) {
      return 'E-posta veya şifre hatalı.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return 'Bu e-posta adresi zaten kayıtlı.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Şifre en az 6 karakter olmalıdır.';
    }
    if (raw.includes('auth/network-request-failed')) {
      return 'İnternet bağlantınızı kontrol edin.';
    }
    if (raw.startsWith('{') && raw.includes('"operationType"')) {
      try {
        const parsed = JSON.parse(raw) as FirestoreErrorInfo;
        return getFriendlyErrorMessage(new Error(parsed.error));
      } catch {
        return 'Beklenmeyen bir veritabanı hatası oluştu.';
      }
    }
    return raw;
  }
  return 'Beklenmeyen bir hata oluştu.';
}
