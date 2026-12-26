import { useState, type FormEvent } from 'react';
import {
  Check,
  LogOut,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  acceptGroupInvite,
  removeOrLeaveMember,
  renameFamilyGroup,
  updateMemberRole,
} from '../lib/api';
import { getInitials, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { GroupMember, UserMembership, UserPrivate } from '../types/models';

interface FamilyViewProps {
  profile: UserPrivate;
  memberships: UserMembership[];
  activeGroupId: string | null;
  members: GroupMember[];
  onSelectGroup: (groupId: string) => void;
  onOpenCreateGroup: () => void;
  onOpenInviteModal: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function FamilyView({
  profile,
  memberships,
  activeGroupId,
  members,
  onSelectGroup,
  onOpenCreateGroup,
  onOpenInviteModal,
  onToast,
}: FamilyViewProps) {
  const [editingName, setEditingName] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const acceptedGroups = memberships.filter((m) => m.status === 'accepted');
  const pendingInvites = memberships.filter((m) => m.status === 'pending');
  const activeMembership = acceptedGroups.find((m) => m.groupId === activeGroupId);
  const isAdmin = activeMembership?.role === 'admin';

  const handleAcceptInvite = async (invite: UserMembership) => {
    setBusyId(invite.groupId);
    try {
      await acceptGroupInvite(profile, invite.groupId);
      onSelectGroup(invite.groupId);
      onToast(`${invite.groupName} grubuna katıldınız.`, 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeclineInvite = async (invite: UserMembership) => {
    setBusyId(invite.groupId);
    try {
      await removeOrLeaveMember(invite.groupId, profile.uid);
      onToast('Davet reddedildi.', 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRenameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeMembership) return;
    setBusyId('rename');
    try {
      await renameFamilyGroup(activeMembership.groupId, groupNameInput, members);
      setEditingName(false);
      onToast('Grup adı güncellendi.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRole = async (member: GroupMember) => {
    if (!activeMembership) return;
    const nextRole = member.role === 'admin' ? 'member' : 'admin';
    setBusyId(member.uid);
    try {
      await updateMemberRole(activeMembership.groupId, member.uid, nextRole);
      onToast(
        `${member.fullName} artık ${nextRole === 'admin' ? 'Yönetici' : 'Üye'}.`,
        'success',
      );
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (member: GroupMember) => {
    if (!activeMembership) return;
    setBusyId(member.uid);
    try {
      await removeOrLeaveMember(activeMembership.groupId, member.uid);
      setConfirmRemoveUid(null);
      onToast(`${member.fullName} gruptan çıkarıldı.`, 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleLeaveGroup = async () => {
    if (!activeMembership) return;
    setBusyId('leave');
    try {
      await removeOrLeaveMember(activeMembership.groupId, profile.uid);
      setConfirmLeave(false);
      onToast(`${activeMembership.groupName} grubundan ayrıldınız.`, 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ailem
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Gruplarınızı yönetin ve kullanıcı adıyla yeni üyeler davet edin.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreateGroup}
          className="min-h-[42px] px-4 rounded-xl border border-[#E4E9F0] dark:border-[#222B38] bg-white dark:bg-[#131922] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-sm font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Grup</span>
        </button>
      </div>

      {pendingInvites.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Bekleyen Davetler ({pendingInvites.length})
          </h2>
          <div className="divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
            {pendingInvites.map((invite) => (
              <div
                key={invite.groupId}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {invite.groupName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {invite.invitedByName} tarafından davet edildiniz
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === invite.groupId}
                    onClick={() => handleDeclineInvite(invite)}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reddet</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === invite.groupId}
                    onClick={() => handleAcceptInvite(invite)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Kabul Et</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {acceptedGroups.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {acceptedGroups.map((g) => (
            <button
              key={g.groupId}
              type="button"
              onClick={() => onSelectGroup(g.groupId)}
              className={`min-h-[40px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                g.groupId === activeGroupId
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {g.groupName}
            </button>
          ))}
        </div>
      )}

      {activeMembership ? (
        <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E4E9F0] dark:border-[#222B38]">
            <div className="min-w-0 flex-1">
              {editingName ? (
                <form onSubmit={handleRenameSubmit} className="flex items-center gap-2 max-w-sm">
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.groupNameMax}
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'rename'}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0D7A6E] text-white text-xs font-medium"
                  >
                    Kaydet
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="min-h-[40px] px-2.5 text-slate-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {activeMembership.groupName}
                  </h2>
                  {isAdmin && (
                    <button
                      type="button"
                      aria-label="Grup adını düzenle"
                      onClick={() => {
                        setGroupNameInput(activeMembership.groupName);
                        setEditingName(true);
                      }}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {members.filter((m) => m.status === 'accepted').length} aktif üye
                {members.some((m) => m.status === 'pending') &&
                  ` · ${members.filter((m) => m.status === 'pending').length} davet bekliyor`}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenInviteModal}
              className="min-h-[42px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Üye Davet Et</span>
            </button>
          </div>

          <div className="divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
            {members.map((member) => {
              const isSelf = member.uid === profile.uid;
              return (
                <div
                  key={member.uid}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {member.avatarUrl ? (
                      <img
                        src={member.avatarUrl}
                        alt={member.fullName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(member.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {member.fullName}
                        {isSelf && (
                          <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                            (Siz)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        @{member.username} · {member.role === 'admin' ? 'Yönetici' : 'Üye'}
                        {member.status === 'pending' ? ' · Davet bekliyor' : ''}
                      </p>
                    </div>
                  </div>

                  {isAdmin && !isSelf && (
                    <div className="flex items-center gap-1 shrink-0">
                      {member.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={busyId === member.uid}
                          onClick={() => handleToggleRole(member)}
                          title={member.role === 'admin' ? 'Üye yap' : 'Yönetici yap'}
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Shield className="w-4 h-4" />
                        </button>
                      )}
                      {confirmRemoveUid === member.uid ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === member.uid}
                            onClick={() => handleRemoveMember(member)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-medium"
                          >
                            Çıkar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(null)}
                            className="min-h-[36px] px-2 text-xs text-slate-500"
                          >
                            İptal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(member.uid)}
                          title="Gruptan çıkar"
                          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#E4E9F0] dark:border-[#222B38] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kendi kullanıcı adınız: <span className="font-medium text-slate-700 dark:text-slate-300">@{profile.username}</span>
            </p>
            {confirmLeave ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-700 dark:text-rose-300">Gruptan ayrılmak istiyor musunuz?</span>
                <button
                  type="button"
                  disabled={busyId === 'leave'}
                  onClick={handleLeaveGroup}
                  className="min-h-[36px] px-3 rounded-lg bg-rose-600 text-white text-xs font-medium"
                >
                  Evet, Ayrıl
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  className="min-h-[36px] px-2 text-xs text-slate-500"
                >
                  Vazgeç
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Gruptan Ayrıl</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-8 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Henüz bir aile grubunuz yok
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Yeni bir grup oluşturun ya da başka bir aile üyesinden sizi @{profile.username} adınızla davet etmesini isteyin.
          </p>
          <button
            type="button"
            onClick={onOpenCreateGroup}
            className="mt-5 min-h-[44px] px-5 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>İlk Grubu Oluştur</span>
          </button>
        </div>
      )}
    </div>
  );
}
