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
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getFriendlyErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    const raw = error.message;
    if (raw.includes('Quota exceeded')) {
      return 'Günlük veritabanı kullanım kotası doldu. Kota yarın sıfırlanacaktır.';
    }
    if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
      return 'Bu işlem için yetkiniz bulunmuyor. E-postanızın doğrulandığından ve grup üyesi olduğunuzdan emin olun.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return 'E-posta/şifre girişi Firebase Console üzerinde henüz aktif edilmemiş. Authentication → Sign-in method bölümünden etkinleştirebilir veya Google ile giriş yapabilirsiniz.';
    }
    if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
      return 'E-posta veya şifre hatalı.';
    }
    if (raw.includes('auth/email-already-in-use')) {
      return 'Bu e-posta adresi zaten kayıtlı.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Şifre en az 6 karakter olmalıdır.';
    }
    if (raw.includes('auth/popup-closed-by-user')) {
      return 'Giriş penceresi kapatıldı.';
    }
    if (raw.includes('auth/popup-blocked')) {
      return 'Tarayıcı açılır pencereyi engelledi. Lütfen izin verip tekrar deneyin.';
    }
    if (raw.includes('auth/network-request-failed')) {
      return 'İnternet bağlantınızı kontrol edip tekrar deneyin.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin.';
    }
    if (raw.startsWith('{') && raw.includes('"operationType"')) {
      try {
        const parsed = JSON.parse(raw) as FirestoreErrorInfo;
        return getFriendlyErrorMessage(new Error(parsed.error));
      } catch {
        return 'İşlem sırasında beklenmeyen bir veritabanı hatası oluştu.';
      }
    }
    return raw;
  }
  return 'Beklenmeyen bir hata oluştu.';
}
