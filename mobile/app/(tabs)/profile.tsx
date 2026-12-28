import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openBrowserAsync } from 'expo-web-browser';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { KeyRound, LifeBuoy, LogOut, ScrollText, ShieldCheck, Monitor, Moon, Sun, Trash2 } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import { updateUserProfile } from '../../lib/api';
import { getInitials, LIMITS, PRIVACY_URL, RULES_URL, SUPPORT_URL } from '../../lib/constants';
import { deleteAccount } from '../../lib/deleteAccount';
import { auth } from '../../lib/firebase';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';
import { unblockUser } from '../../lib/moderation';
import type { ThemeMode } from '../../types/models';

export default function ProfileScreen() {
  const { profile, memberships, blockedUsers, themeMode, setThemeMode, colors, showToast } = useApp();
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (profile) setFullName(profile.fullName);
  }, [profile]);

  if (!profile) return null;

  const handleSave = async () => {
    setBusy(true);
    try {
      await updateUserProfile(profile, { fullName }, memberships);
      showToast('Profil güncellendi.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTheme = async (mode: ThemeMode) => {
    setThemeMode(mode);
    try {
      await updateUserProfile(profile, { theme: mode }, memberships);
    } catch {
      // Local preference remains applied
    }
  };

  const handleResetPassword = async () => {
    try {
      await sendPasswordResetEmail(auth, profile.email);
      showToast('Şifre sıfırlama bağlantısı gönderildi.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleUnblock = async (blockedUid: string, name: string) => {
    try {
      await unblockUser(profile.uid, blockedUid);
      showToast(`${name} için engel kaldırıldı.`, 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const runDeleteAccount = async () => {
    if (!auth.currentUser) return;
    setDeleting(true);
    try {
      const deleted = await deleteAccount(auth.currentUser, profile);
      if (deleted) showToast('Hesabınız silindi.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      'Hesabınız silinsin mi?',
      'Profiliniz ve giriş hesabınız kalıcı olarak silinir. Tek üyesi olduğunuz gruplar tüm içeriğiyle silinir. ' +
        'Ortak gruplardaki kayıtlarınız kalır, adınızın yerine “Silinmiş kullanıcı” yazar. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Hesabımı Sil', style: 'destructive', onPress: () => void runDeleteAccount() },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Text style={[styles.heading, { color: colors.text }]}>Profil</Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.accent }}>
                {getInitials(profile.fullName)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                {profile.fullName}
              </Text>
              <Text style={{ fontSize: 13, color: colors.textSubtle, marginTop: 2 }}>
                @{profile.username} · {profile.email}
              </Text>
            </View>
          </View>

          <Text style={[styles.label, { color: colors.textMuted, marginTop: 18 }]}>Görünen Ad</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            maxLength={LIMITS.fullNameMax}
            style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
          />

          <Pressable
            disabled={busy}
            onPress={handleSave}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            {busy ? (
              <ActivityIndicator color={colors.accentText} size="small" />
            ) : (
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.accentText }}>
                Değişiklikleri Kaydet
              </Text>
            )}
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Görünüm</Text>
          <View style={[styles.segment, { backgroundColor: colors.canvas }]}>
            {([
              { mode: 'light', label: 'Açık', Icon: Sun },
              { mode: 'dark', label: 'Koyu', Icon: Moon },
              { mode: 'system', label: 'Sistem', Icon: Monitor },
            ] as const).map(({ mode, label, Icon }) => {
              const active = themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => void handleTheme(mode)}
                  style={[styles.segBtn, active && { backgroundColor: colors.surface }]}
                >
                  <Icon size={15} color={active ? colors.text : colors.textSubtle} />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? colors.text : colors.textSubtle,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 6 }]}>Engellenen Kişiler</Text>
          {blockedUsers.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.textSubtle }}>Engellediğiniz kimse yok.</Text>
          ) : (
            blockedUsers.map((b) => (
              <View key={b.uid} style={styles.blockedRow}>
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.text }}>
                  {b.fullName}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${b.fullName} için engeli kaldır`}
                  onPress={() => void handleUnblock(b.uid, b.fullName)}
                  style={styles.unblockBtn}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>Engeli Kaldır</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, gap: 10 }]}>
          <Pressable
            onPress={handleResetPassword}
            style={[styles.actionBtn, { borderColor: colors.border }]}
          >
            <KeyRound size={16} color={colors.text} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
              Şifre Sıfırlama Bağlantısı Gönder
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void openBrowserAsync(PRIVACY_URL)}
            style={[styles.actionBtn, { borderColor: colors.border }]}
          >
            <ShieldCheck size={16} color={colors.text} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Gizlilik Politikası</Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void openBrowserAsync(RULES_URL)}
            style={[styles.actionBtn, { borderColor: colors.border }]}
          >
            <ScrollText size={16} color={colors.text} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Topluluk Kuralları</Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => void openBrowserAsync(SUPPORT_URL)}
            style={[styles.actionBtn, { borderColor: colors.border }]}
          >
            <LifeBuoy size={16} color={colors.text} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Destek ve İletişim</Text>
          </Pressable>
          <Pressable
            onPress={() => void signOut(auth)}
            style={[styles.actionBtn, { borderColor: colors.dangerSoft, backgroundColor: colors.dangerSoft }]}
          >
            <LogOut size={16} color={colors.danger} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.danger }}>
              Çıkış Yap
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={deleting}
            onPress={confirmDeleteAccount}
            style={[styles.actionBtn, { borderColor: colors.border, opacity: deleting ? 0.6 : 1 }]}
          >
            {deleting ? (
              <ActivityIndicator color={colors.danger} size="small" />
            ) : (
              <Trash2 size={16} color={colors.danger} />
            )}
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.danger }}>
              {deleting ? 'Hesap siliniyor…' : 'Hesabımı Sil'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 100 },
  heading: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, marginBottom: 4 },
  card: { borderRadius: 18, borderWidth: 1, padding: 18 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: { minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 42, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  blockedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  unblockBtn: { minHeight: 44, justifyContent: 'center' },
  actionBtn: { minHeight: 46, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
