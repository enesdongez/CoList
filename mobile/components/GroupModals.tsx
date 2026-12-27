import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Plus, Search, UserPlus, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { KeyboardSheet } from './KeyboardSheet';
import { createFamilyGroup, inviteMemberByUsername, searchUsersByUsername } from '../lib/api';
import { getInitials, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { UsernameDirectory } from '../types/models';

export function CreateGroupModal({
  visible,
  onClose,
  onCreated,
}: {
  visible: boolean;
  onClose: () => void;
  onCreated: (groupId: string) => void;
}) {
  const { profile, colors, showToast } = useApp();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!profile) return;
    setError('');
    setBusy(true);
    try {
      const groupId = await createFamilyGroup(profile, name);
      setName('');
      onCreated(groupId);
      showToast('Aile grubu oluşturuldu. Şimdi ilk listenizi ekleyebilirsiniz.', 'success');
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Yeni Aile Grubu</Text>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Grup Adı</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={LIMITS.groupNameMax}
            placeholder="Örn: Yılmaz Ailesi"
            placeholderTextColor={colors.textSubtle}
            style={[
              styles.input,
              { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text },
            ]}
          />
          <Text style={[styles.helper, { color: colors.textSubtle }]}>
            Grubu oluşturduktan sonra listelerinizi kendi adı ve ikonuyla ekleyebilirsiniz.
          </Text>

          {error ? (
            <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          <View style={styles.row}>
            <Pressable
              onPress={onClose}
              style={[styles.btnOutline, { borderColor: colors.border }]}
            >
              <Text style={[styles.btnOutlineText, { color: colors.text }]}>Vazgeç</Text>
            </Pressable>
            <Pressable
              disabled={busy || name.trim().length < 2}
              onPress={handleSubmit}
              style={[
                styles.btnPrimary,
                { backgroundColor: colors.accent, opacity: busy || name.trim().length < 2 ? 0.6 : 1 },
              ]}
            >
              {busy ? (
                <ActivityIndicator color={colors.accentText} size="small" />
              ) : (
                <Text style={[styles.btnPrimaryText, { color: colors.accentText }]}>Oluştur</Text>
              )}
            </Pressable>
          </View>
          </ScrollView>
        </View>
      </KeyboardSheet>
    </Modal>
  );
}

export function InviteMemberModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { profile, activeGroupId, activeMembership, members, colors, showToast } = useApp();
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<UsernameDirectory[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [invitingUid, setInvitingUid] = useState<string | null>(null);
  const [error, setError] = useState('');

  const existingMap = new Map(members.map((m) => [m.uid, m.status]));

  const handleSearch = async () => {
    if (!profile) return;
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
    if (!profile || !activeGroupId || !activeMembership) return;
    setError('');
    setInvitingUid(target.uid);
    try {
      await inviteMemberByUsername({
        groupId: activeGroupId,
        groupName: activeMembership.groupName,
        inviter: profile,
        target,
      });
      showToast(`@${target.username} kullanıcısına davet gönderildi.`, 'success');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setInvitingUid(null);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '82%' },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>Üye Davet Et</Text>
              <Text style={[styles.sub, { color: colors.textSubtle }]}>
                {activeMembership?.groupName ?? ''}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.canvas, borderColor: colors.border },
              ]}
            >
              <Search size={16} color={colors.textSubtle} />
              <TextInput
                value={queryText}
                onChangeText={setQueryText}
                autoCapitalize="none"
                placeholder="@kullanici_adi"
                placeholderTextColor={colors.textSubtle}
                onSubmitEditing={handleSearch}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>
            <Pressable
              disabled={searching}
              onPress={handleSearch}
              style={[styles.searchBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={[styles.btnPrimaryText, { color: colors.accentText }]}>
                {searching ? '...' : 'Ara'}
              </Text>
            </Pressable>
          </View>

          {error ? (
            <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: 12 }}>
            {results.map((u) => {
              const status = existingMap.get(u.uid);
              return (
                <View key={u.uid} style={[styles.memberRow, { borderBottomColor: colors.border }]}>
                  <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
                    <Text style={[styles.avatarText, { color: colors.accent }]}>
                      {getInitials(u.fullName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.memberName, { color: colors.text }]}>{u.fullName}</Text>
                    <Text style={[styles.memberSub, { color: colors.textSubtle }]}>
                      @{u.username}
                    </Text>
                  </View>
                  {status === 'accepted' ? (
                    <Text style={{ fontSize: 12, color: colors.textSubtle }}>Üye</Text>
                  ) : status === 'pending' ? (
                    <Text style={{ fontSize: 12, color: colors.warning }}>Davet edildi</Text>
                  ) : (
                    <Pressable
                      disabled={invitingUid === u.uid}
                      onPress={() => handleInvite(u)}
                      style={[styles.inviteChip, { backgroundColor: colors.inverseBg }]}
                    >
                      <UserPlus size={14} color={colors.inverseText} />
                      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.inverseText }}>
                        {invitingUid === u.uid ? '...' : 'Davet Et'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
            {searched && results.length === 0 ? (
              <Text style={[styles.empty, { color: colors.textSubtle }]}>
                Bu kullanıcı adıyla eşleşen hesap bulunamadı.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardSheet>
    </Modal>
  );
}

export function GroupPickerModal({
  visible,
  onClose,
  onCreateNew,
}: {
  visible: boolean;
  onClose: () => void;
  onCreateNew: () => void;
}) {
  const { acceptedMemberships, activeGroupId, selectGroup, colors } = useApp();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Aile Gruplarım</Text>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView style={{ maxHeight: 280 }}>
            {acceptedMemberships.map((m) => (
              <Pressable
                key={m.groupId}
                onPress={() => {
                  selectGroup(m.groupId);
                  onClose();
                }}
                style={[styles.memberRow, { borderBottomColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.memberName, { color: colors.text }]}>{m.groupName}</Text>
                  <Text style={[styles.memberSub, { color: colors.textSubtle }]}>
                    {m.role === 'admin' ? 'Yönetici' : 'Üye'}
                  </Text>
                </View>
                {m.groupId === activeGroupId ? <Check size={18} color={colors.accent} /> : null}
              </Pressable>
            ))}
          </ScrollView>
          <Pressable
            onPress={() => {
              onClose();
              onCreateNew();
            }}
            style={[styles.createGroupRow, { borderTopColor: colors.border }]}
          >
            <Plus size={18} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.accent }}>
              Yeni grup oluştur
            </Text>
          </Pressable>
        </View>
      </KeyboardSheet>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '700' },
  sub: { fontSize: 12, marginTop: 2 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  helper: { fontSize: 12, marginTop: 8, lineHeight: 17 },
  error: { fontSize: 13, marginTop: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  row: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btnOutline: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutlineText: { fontSize: 14, fontWeight: '600' },
  btnPrimary: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: { fontSize: 14, fontWeight: '600' },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchBox: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 8 },
  searchBtn: { minHeight: 46, paddingHorizontal: 18, borderRadius: 12, justifyContent: 'center' },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 13, fontWeight: '700' },
  memberName: { fontSize: 15, fontWeight: '600' },
  memberSub: { fontSize: 12, marginTop: 2 },
  inviteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  empty: { fontSize: 13, textAlign: 'center', paddingVertical: 24 },
  createGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 14,
    marginTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
