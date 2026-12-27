import logoMark from '../assets/logo-mark.png';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowRight, Check, MailCheck, Moon, Sun } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { checkUsernameAvailability, createUserProfile } from '../lib/api';
import { LIMITS, normalizeUsername, USERNAME_REGEX } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthViewProps {
  firebaseUser: User | null;
  needsProfileSetup: boolean;
  needsVerification: boolean;
  pendingSignupData: { username: string; fullName: string } | null;
  onPendingSignupData: (data: { username: string; fullName: string } | null) => void;
  onProfileCreated: () => void;
  onVerifiedRefresh: () => Promise<void>;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function AuthView({
  firebaseUser,
  needsProfileSetup,
  needsVerification,
  pendingSignupData,
  onPendingSignupData,
  onProfileCreated,
  onVerifiedRefresh,
  isDark,
  onToggleTheme,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(
    pendingSignupData?.fullName || firebaseUser?.displayName || '',
  );
  const [username, setUsername] = useState(pendingSignupData?.username || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (needsProfileSetup) {
      if (pendingSignupData?.fullName) {
        setFullName(pendingSignupData.fullName);
      } else if (firebaseUser?.displayName) {
        setFullName((prev) => prev || firebaseUser.displayName || '');
      }
      if (pendingSignupData?.username) {
        setUsername(pendingSignupData.username);
      }
    }
  }, [needsProfileSetup, pendingSignupData, firebaseUser]);

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'register') {
        const cleanUser = normalizeUsername(username);
        const cleanName = fullName.trim();
        if (cleanName.length < LIMITS.fullNameMin) {
          throw new Error('Görünen ad en az 2 karakter olmalıdır.');
        }
        if (!USERNAME_REGEX.test(cleanUser)) {
          throw new Error('Kullanıcı adı 3-20 karakter, sadece küçük harf, rakam ve alt çizgi olabilir.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        onPendingSignupData({ username: cleanUser, fullName: cleanName });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification mail attempt handled gracefully on gate
        }
        setNotice('Doğrulama bağlantısı e-posta adresinize gönderildi.');
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.');
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!firebaseUser) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await reload(firebaseUser);
      await firebaseUser.getIdToken(true);
      await onVerifiedRefresh();
      if (!auth.currentUser?.emailVerified) {
        setError('E-posta adresiniz henüz doğrulanmamış. Gelen kutunuzu ve spam klasörünü kontrol edin.');
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await sendEmailVerification(firebaseUser);
      setNotice('Yeni doğrulama e-postası gönderildi.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    setError('');
    setNotice('');
    setBusy(true);

    try {
      const cleanName = fullName.trim();
      const cleanUser = normalizeUsername(username);
      if (cleanName.length < LIMITS.fullNameMin) {
        throw new Error('Görünen ad en az 2 karakter olmalıdır.');
      }
      if (!USERNAME_REGEX.test(cleanUser)) {
        throw new Error('Kullanıcı adı 3-20 karakter, yalnızca küçük harf, rakam ve alt çizgi (_) olabilir.');
      }
      const available = await checkUsernameAvailability(cleanUser);
      if (!available) {
        throw new Error(`@${cleanUser} kullanıcı adı zaten alınmış. Farklı bir kullanıcı adı deneyin.`);
      }
      await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        username: cleanUser,
        fullName: cleanName,
        avatarUrl: firebaseUser.photoURL ?? undefined,
      });
      onPendingSignupData(null);
      onProfileCreated();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const renderCard = () => {
    if (firebaseUser && needsVerification) {
      return (
        <div className="space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 flex items-center justify-center text-[#0D7A6E] dark:text-[#2DD4BF]">
            <MailCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              E-postanızı doğrulayın
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Güvenli aile alanınızı oluşturmak için <span className="font-medium text-slate-900 dark:text-slate-100">{firebaseUser.email}</span> adresine gönderilen doğrulama bağlantısına tıklayın.
            </p>
          </div>
          {error && (
            <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-sm text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/40 rounded-xl px-3.5 py-2.5">
              {notice}
            </p>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckVerified}
              className="w-full min-h-[46px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {busy ? 'Kontrol ediliyor...' : 'Doğruladım, Devam Et'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="w-full min-h-[44px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              Bağlantıyı Tekrar Gönder
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full min-h-[40px] text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Farklı hesapla giriş yap
            </button>
          </div>
        </div>
      );
    }

    if (firebaseUser && needsProfileSetup) {
      return (
        <form onSubmit={handleCompleteProfile} className="space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Profilinizi tamamlayın
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Aile üyelerinizin sizi kolayca bulup gruba davet edebilmesi için benzersiz bir kullanıcı adı belirleyin.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Görünen Ad
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.fullNameMax}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Örn: Ahmet Yılmaz"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Kullanıcı Adı (benzersiz)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">@</span>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.usernameMax}
                  value={username}
                  onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                  placeholder="ahmet_yilmaz"
                  className="w-full min-h-[44px] pl-8 pr-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                3–20 karakter · küçük harf, rakam ve alt çizgi (_)
              </p>
            </div>
          </div>

          {error && (
            <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <span>{busy ? 'Kaydediliyor...' : 'Başla'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full min-h-[40px] text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              Çıkış yap
            </button>
          </div>
        </form>
      );
    }

    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === 'login' ? 'Tekrar hoş geldiniz' : mode === 'register' ? 'Hesap oluşturun' : 'Şifrenizi sıfırlayın'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'login'
              ? 'Aile listelerinize ve aylık harcama özetinize erişin.'
              : mode === 'register'
                ? 'Ailenizi davet etmek için bilgilerinizi girin.'
                : 'Sıfırlama bağlantısı için kayıtlı e-postanızı yazın.'}
          </p>
        </div>

        {mode !== 'forgot' && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[46px] rounded-xl bg-white dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-100 text-sm font-medium flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Google ile devam et</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-[#E4E9F0] dark:bg-[#222B38]" />
              <span>veya e-posta ile</span>
              <div className="h-px flex-1 bg-[#E4E9F0] dark:bg-[#222B38]" />
            </div>
          </div>
        )}

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Görünen Ad
                </label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.fullNameMax}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Örn: Zeynep Yılmaz"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Kullanıcı Adı
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">@</span>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.usernameMax}
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="zeynep_yilmaz"
                    className="w-full min-h-[44px] pl-8 pr-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              E-posta
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="adiniz@ornek.com"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Şifre</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline"
                  >
                    Şifremi unuttum
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="En az 6 karakter"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {error}
            </p>
          )}
          {notice && (
            <p className="text-sm text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/40 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {busy
              ? 'İşleniyor...'
              : mode === 'login'
                ? 'Giriş Yap'
                : mode === 'register'
                  ? 'Kayıt Ol'
                  : 'Sıfırlama Bağlantısı Gönder'}
          </button>
        </form>

        <div className="text-center text-xs text-slate-600 dark:text-slate-400">
          {mode === 'login' ? (
            <>
              Hesabınız yok mu?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                  setNotice('');
                }}
                className="font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline"
              >
                Kayıt olun
              </button>
            </>
          ) : (
            <>
              Zaten hesabınız var mı?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline"
              >
                Giriş yapın
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] dark:bg-[#0B0F14] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <span className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          <img src={logoMark} alt="" className="h-7 w-auto" />
          CoList
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Temayı değiştir"
          className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#131922] transition-colors"
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-16 grid lg:grid-cols-12 gap-12 items-center">
        <section className="hidden lg:flex lg:col-span-6 flex-col gap-8 pr-6">
          <div className="space-y-4">
            <h1 className="font-display text-4xl xl:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.15] [text-wrap:balance]">
              Evin tüm planları ve harcamaları tek ortak alanda.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-lg">
              Aile üyelerinizi kullanıcı adıyla davet edin; alışveriş, yapılacaklar, mekan ve izlenecek listelerini anlık olarak birlikte yönetin.
            </p>
          </div>

          <div className="space-y-4 border-t border-[#E4E9F0] dark:border-[#222B38] pt-6">
            {[
              {
                title: 'Gerçek zamanlı ortak listeler',
                desc: 'Bir üye listeye ekleme yaptığında veya işaretlediğinde tüm ekranlar anında güncellenir.',
              },
              {
                title: 'Her maddeye özel aile notları',
                desc: 'Ürün detaylarını, rezervasyon uyarılarını ve kimin ne zaman yazdığını tek bakışta görün.',
              },
              {
                title: 'Aylık bütçe ve harcama dağılımı',
                desc: 'Tamamlanan alışverişleri tek dokunuşla harcamaya dönüştürün, kategori ve kişi bazlı takip edin.',
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <div className="mt-0.5 w-5 h-5 rounded-full bg-teal-50 dark:bg-teal-950/70 flex items-center justify-center text-[#0D7A6E] dark:text-[#2DD4BF] shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 w-full max-w-md mx-auto">
          <div className="rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6 sm:p-8 shadow-sm">
            {renderCard()}
          </div>
        </section>
      </main>
    </div>
  );
}
