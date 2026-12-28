import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Ellipsis, LogOut, Plus, Shield, Trash2, UserPlus, X } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import {
  acceptGroupInvite,
  removeOrLeaveMember,
  updateMemberRole,
} from '../../lib/api';
import { getInitials } from '../../lib/constants';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';
import { unblockUser } from '../../lib/moderation';
import { CreateGroupModal, InviteMemberModal } from '../../components/GroupModals';
import { ReportModal } from '../../components/ReportModal';
import type { ReportTarget } from '../../types/models';

export default function FamilyScreen() {
  const {
    profile,
    acceptedMemberships,
    pendingInvites,
    activeGroupId,
    activeMembership,
    isAdmin,
    members,
    blockedUids,
    blockPerson,
    selectGroup,
    colors,
    showToast,
  } = useApp();

  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const handleAccept = async (groupId: string, name: string) => {
    if (!profile) return;
    try {
      await acceptGroupInvite(profile, groupId);
      selectGroup(groupId);
      showToast(`${name} grubuna katıldınız.`, 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleDecline = async (groupId: string) => {
    if (!profile) return;
    try {
      await removeOrLeaveMember(groupId, profile.uid);
      showToast('Davet reddedildi.', 'info');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const confirmBlock = (person: { uid: string; name: string }) => {
    Alert.alert(
      `${person.name} engellensin mi?`,
      'Sizi gruplara davet edemez, eklediği maddeleri ve notları görmezsiniz. Grup toplamı doğru kalsın diye harcamaları görünür. Engeli Profil sekmesinden kaldırabilirsiniz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Engelle',
          style: 'destructive',
          onPress: async () => {
            try {
              await blockPerson(person);
              showToast(`${person.name} engellendi.`, 'success');
            } catch (err) {
              showToast(getFriendlyErrorMessage(err), 'error');
            }
          },
        },
      ],
    );
  };

  const handleUnblock = async (person: { uid: string; name: string }) => {
    if (!profile) return;
    try {
      await unblockUser(profile.uid, person.uid);
      showToast(`${person.name} için engel kaldırıldı.`, 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  // Android'de Alert en fazla 3 düğme gösterir.
  const openPersonMenu = (target: ReportTarget) => {
    const blocked = blockedUids.has(target.uid);
    Alert.alert(target.name, undefined, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Bildir', onPress: () => setReportTarget(target) },
      blocked
        ? { text: 'Engeli Kaldır', onPress: () => void handleUnblock(target) }
        : { text: 'Engelle', style: 'destructive', onPress: () => confirmBlock(target) },
    ]);
  };

  const handleLeave = () => {
    if (!profile || !activeMembership) return;
    Alert.alert('Gruptan Ayrıl', `${activeMembership.groupName} grubundan ayrılmak istiyor musunuz?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Ayrıl',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeOrLeaveMember(activeMembership.groupId, profile.uid);
            showToast('Gruptan ayrıldınız.', 'info');
          } catch (err) {
            showToast(getFriendlyErrorMessage(err), 'error');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.heading, { color: colors.text }]}>Ailem</Text>
          <Text style={{ fontSize: 13, color: colors.textSubtle, marginTop: 2 }}>
            @{profile?.username}
          </Text>
        </View>
        <Pressable
          onPress={() => setCreateOpen(true)}
          style={[styles.newBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Plus size={16} color={colors.text} />
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Yeni Grup</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {pendingInvites.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16 }]}>
            <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 10 }]}>
              Bekleyen Davetler ({pendingInvites.length})
            </Text>
            {pendingInvites.map((inv) => (
              <View key={inv.groupId} style={[styles.inviteRow, { borderTopColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                    {inv.groupName}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                    {inv.invitedByName} davet etti
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Daveti bildir veya kişiyi engelle"
                  onPress={() =>
                    openPersonMenu({
                      type: 'invite',
                      uid: inv.invitedBy,
                      name: inv.invitedByName,
                      groupId: inv.groupId,
                      path: `users/${profile?.uid}/memberships/${inv.groupId}`,
                      content: `Grup daveti: ${inv.groupName}`,
                    })
                  }
                  style={styles.smallBtn}
                >
                  <Ellipsis size={18} color={colors.textMuted} />
                </Pressable>
                <Pressable
                  onPress={() => handleDecline(inv.groupId)}
                  style={[styles.iconCircle, { borderColor: colors.border }]}
                >
                  <X size={16} color={colors.textMuted} />
                </Pressable>
                <Pressable
                  onPress={() => handleAccept(inv.groupId, inv.groupName)}
                  style={[styles.iconCircle, { backgroundColor: colors.accent, borderColor: colors.accent }]}
                >
                  <Check size={16} color={colors.accentText} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {acceptedMemberships.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {acceptedMemberships.map((g) => {
                const active = g.groupId === activeGroupId;
                return (
                  <Pressable
                    key={g.groupId}
                    onPress={() => selectGroup(g.groupId)}
                    style={[
                      styles.groupChip,
                      {
                        backgroundColor: active ? colors.inverseBg : colors.surface,
                        borderColor: active ? colors.inverseBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '600',
                        color: active ? colors.inverseText : colors.textMuted,
                      }}
                    >
                      {g.groupName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        ) : null}

        {activeMembership ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.groupHeader}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                  {activeMembership.groupName}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                  {members.filter((m) => m.status === 'accepted').length} aktif üye
                </Text>
              </View>
              <Pressable
                onPress={() => setInviteOpen(true)}
                style={[styles.inviteBtn, { backgroundColor: colors.accent }]}
              >
                <UserPlus size={15} color={colors.accentText} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accentText }}>Davet Et</Text>
              </Pressable>
            </View>

            {members.map((m) => {
              const isSelf = m.uid === profile?.uid;
              return (
                <View key={m.uid} style={[styles.memberRow, { borderTopColor: colors.border }]}>
                  <View style={[styles.avatar, { backgroundColor: colors.canvas }]}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      {getInitials(m.fullName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                      {m.fullName}{isSelf ? ' (Siz)' : ''}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                      @{m.username} · {m.role === 'admin' ? 'Yönetici' : 'Üye'}
                      {m.status === 'pending' ? ' · Bekliyor' : ''}
                      {blockedUids.has(m.uid) ? ' · Engellendi' : ''}
                    </Text>
                  </View>
                  {isAdmin && !isSelf ? (
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      {m.status === 'accepted' ? (
                        <Pressable
                          onPress={() =>
                            void updateMemberRole(
                              activeMembership.groupId,
                              m.uid,
                              m.role === 'admin' ? 'member' : 'admin',
                            )
                          }
                          style={styles.smallBtn}
                        >
                          <Shield size={16} color={colors.textSubtle} />
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() =>
                          Alert.alert('Üyeyi Çıkar', `${m.fullName} gruptan çıkarılsın mı?`, [
                            { text: 'Vazgeç', style: 'cancel' },
                            {
                              text: 'Çıkar',
                              style: 'destructive',
                              onPress: () => void removeOrLeaveMember(activeMembership.groupId, m.uid),
                            },
                          ])
                        }
                        style={styles.smallBtn}
                      >
                        <Trash2 size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  ) : null}
                  {isSelf ? null : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${m.fullName}: bildir veya engelle`}
                      onPress={() =>
                        openPersonMenu({
                          type: 'member',
                          uid: m.uid,
                          name: m.fullName,
                          groupId: activeMembership.groupId,
                          path: `groups/${activeMembership.groupId}/members/${m.uid}`,
                          content: `Kullanıcı: ${m.fullName} (@${m.username})`,
                        })
                      }
                      style={styles.smallBtn}
                    >
                      <Ellipsis size={18} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>
              );
            })}

            <Pressable onPress={handleLeave} style={[styles.leaveRow, { borderTopColor: colors.border }]}>
              <LogOut size={15} color={colors.danger} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                Gruptan Ayrıl
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 24, alignItems: 'center' }]}>
            <Text style={{ fontSize: 15, color: colors.textSubtle, textAlign: 'center' }}>
              Henüz bir aile grubunuz yok. Yeni grup oluşturabilir veya @{profile?.username} adınızla davet alabilirsiniz.
            </Text>
          </View>
        )}
      </ScrollView>

      <CreateGroupModal visible={createOpen} onClose={() => setCreateOpen(false)} onCreated={selectGroup} />
      <InviteMemberModal visible={inviteOpen} onClose={() => setInviteOpen(false)} />
      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, paddingBottom: 6 },
  heading: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 100 },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, marginTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  iconCircle: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  groupChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  inviteBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  smallBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  leaveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
