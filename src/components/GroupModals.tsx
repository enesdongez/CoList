import { useState, type FormEvent } from 'react';
import { Check, ChevronDown, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { createFamilyGroup, inviteMemberByUsername, searchUsersByUsername } from '../lib/api';
import { getInitials, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { GroupMember, UserMembership, UsernameDirectory, UserPrivate } from '../types/models';

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserPrivate;
  onCreated: (groupId: string) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function CreateGroupModal({ open, onClose, profile, onCreated, onToast }: CreateGroupModalProps) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const groupId = await createFamilyGroup(profile, name);
      setName('');
      onCreated(groupId);
      onToast('Aile grubu ve varsayılan listeler oluşturuldu.', 'success');
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Yeni Aile Grubu Oluştur
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Grup Adı
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={LIMITS.groupNameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Yılmaz Ailesi veya Ev Arkadaşları"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Alınacaklar, Yapılacaklar, Gidilecek Yerler ve İzlenecekler listeleri otomatik eklenir.
            </p>
          </div>

          {error && (
            <p className="text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3.5 py-2">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={busy || name.trim().length < 2}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {busy ? 'Oluşturuluyor...' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InviteMemberModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
  profile: UserPrivate;
  existingMembers: GroupMember[];
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function InviteMemberModal({
  open,
  onClose,
  groupId,
  groupName,
  profile,
  existingMembers,
  onToast,
}: InviteMemberModalProps) {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<UsernameDirectory[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [invitingUid, setInvitingUid] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const existingMap = new Map(existingMembers.map((m) => [m.uid, m.status]));

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSearched(false);
    if (queryText.trim().replace(/^@/, '').length < 2) {
      setError('En az 2 karakter girerek arama yapın.');
      return;
    }
    setSearching(true);
    try {
      const found = await searchUsersByUsername(queryText, profile.uid);
      setResults(found);
      setSearched(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setSearching(false);
    }
  };

  const handleInvite = async (target: UsernameDirectory) => {
    setError('');
    setInvitingUid(target.uid);
    try {
      await inviteMemberByUsername({
        groupId,
        groupName,
        inviter: profile,
        target,
      });
      onToast(`@${target.username} kullanıcısına davet gönderildi.`, 'success');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setInvitingUid(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6 max-h-[85vh] flex flex-col">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Üye Davet Et
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{groupName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="@kullanici_adi"
              className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="min-h-[44px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium shrink-0 disabled:opacity-60"
          >
            {searching ? 'Aranıyor' : 'Ara'}
          </button>
        </form>

        {error && (
          <p className="mt-3 text-sm text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3.5 py-2">
            {error}
          </p>
        )}

        <div className="mt-4 overflow-y-auto flex-1 divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
          {results.map((u) => {
            const memberStatus = existingMap.get(u.uid);
            return (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#0D7A6E] dark:text-[#2DD4BF] text-xs font-semibold flex items-center justify-center shrink-0">
                    {getInitials(u.fullName)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {u.fullName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{u.username}</p>
                  </div>
                </div>

                {memberStatus === 'accepted' ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">Üye</span>
                ) : memberStatus === 'pending' ? (
                  <span className="text-xs text-amber-700 dark:text-amber-300 shrink-0">Davet edildi</span>
                ) : (
                  <button
                    type="button"
                    disabled={invitingUid === u.uid}
                    onClick={() => handleInvite(u)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{invitingUid === u.uid ? 'Gönderiliyor' : 'Davet Et'}</span>
                  </button>
                )}
              </div>
            );
          })}

          {searched && results.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Bu kullanıcı adıyla eşleşen hesap bulunamadı.
            </div>
          )}

          {!searched && !searching && (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Kayıtlı aile üyelerini bulmak için kullanıcı adının en az ilk 2 harfini yazıp Ara&apos;ya basın.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface GroupSwitcherProps {
  acceptedMemberships: UserMembership[];
  activeGroupId: string | null;
  onSelectGroup: (groupId: string) => void;
  onCreateGroup: () => void;
  compact?: boolean;
}

export function GroupSwitcher({
  acceptedMemberships,
  activeGroupId,
  onSelectGroup,
  onCreateGroup,
  compact = false,
}: GroupSwitcherProps) {
  const [open, setOpen] = useState(false);
  const active = acceptedMemberships.find((m) => m.groupId === activeGroupId);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full min-h-[42px] px-3 rounded-xl border border-[#E4E9F0] dark:border-[#222B38] bg-white dark:bg-[#131922] hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-2 text-left transition-colors ${
          compact ? 'max-w-[200px]' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#0D7A6E] dark:text-[#2DD4BF] shrink-0" />
          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
            {active?.groupName || 'Grup seçin'}
          </span>
        </div>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] shadow-lg overflow-hidden min-w-[220px]">
            <div className="max-h-60 overflow-y-auto divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
              {acceptedMemberships.map((m) => (
                <button
                  key={m.groupId}
                  type="button"
                  onClick={() => {
                    onSelectGroup(m.groupId);
                    setOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {m.groupName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {m.role === 'admin' ? 'Yönetici' : 'Üye'}
                    </p>
                  </div>
                  {m.groupId === activeGroupId && (
                    <Check className="w-4 h-4 text-[#0D7A6E] dark:text-[#2DD4BF] shrink-0" />
                  )}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateGroup();
              }}
              className="w-full min-h-[44px] px-3.5 border-t border-[#E4E9F0] dark:border-[#222B38] flex items-center gap-2 text-sm font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Plus className="w-4 h-4" />
              <span>Yeni grup oluştur</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
