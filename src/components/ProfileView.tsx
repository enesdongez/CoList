import { useState, type FormEvent } from 'react';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { KeyRound, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { auth } from '../lib/firebase';
import { updateUserProfile } from '../lib/api';
import { getInitials, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { ThemeMode, UserMembership, UserPrivate } from '../types/models';

interface ProfileViewProps {
  profile: UserPrivate;
  memberships: UserMembership[];
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function ProfileView({
  profile,
  memberships,
  themeMode,
  onChangeTheme,
  onToast,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? '');
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateUserProfile(
        profile,
        { fullName, avatarUrl },
        memberships,
      );
      onToast('Profil bilgileriniz güncellendi.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleThemeSelect = async (mode: ThemeMode) => {
    onChangeTheme(mode);
    try {
      await updateUserProfile(profile, { theme: mode }, memberships);
    } catch {
      // Local theme remains applied even if sync fails
    }
  };

  const handlePasswordReset = async () => {
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, profile.email);
      onToast('Şifre sıfırlama bağlantısı e-postanıza gönderildi.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profil
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Hesap bilgilerinizi ve uygulama temasını yönetin.
        </p>
      </div>

      <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-4 pb-5 border-b border-[#E4E9F0] dark:border-[#222B38]">
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#0D7A6E] dark:text-[#2DD4BF] text-lg font-semibold flex items-center justify-center shrink-0">
              {getInitials(profile.fullName)}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {profile.fullName}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
              @{profile.username} · {profile.email}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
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
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Profil Fotoğrafı Bağlantısı (isteğe bağlı)
            </label>
            <input
              type="url"
              maxLength={LIMITS.urlMax}
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {busy ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Görünüm
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Uygulama temasını seçin. Cihaz temasına uyumlu çalışabilir.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14]">
          {(
            [
              { mode: 'light', label: 'Açık', icon: Sun },
              { mode: 'dark', label: 'Koyu', icon: Moon },
              { mode: 'system', label: 'Sistem', icon: Monitor },
            ] as const
          ).map(({ mode, label, icon: Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => void handleThemeSelect(mode)}
              className={`min-h-[42px] rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                themeMode === mode
                  ? 'bg-white dark:bg-[#131922] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          disabled={resetBusy}
          onClick={handlePasswordReset}
          className="min-h-[44px] px-4 rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 disabled:opacity-60"
        >
          <KeyRound className="w-4 h-4" />
          <span>{resetBusy ? 'Gönderiliyor...' : 'Şifre Sıfırlama Gönder'}</span>
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>Çıkış Yap</span>
        </button>
      </section>
    </div>
  );
}
