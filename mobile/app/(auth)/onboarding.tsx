import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signOut } from 'firebase/auth';
import { CommunityRulesNote } from '../../components/CommunityRulesNote';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import { checkUsernameAvailability, createUserProfile } from '../../lib/api';
import { LIMITS, normalizeUsername, USERNAME_REGEX } from '../../lib/constants';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';

export default function OnboardingScreen() {
  const { firebaseUser, pendingSignupData, setPendingSignupData, colors, showToast } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (pendingSignupData?.fullName) setFullName(pendingSignupData.fullName);
    else if (firebaseUser?.displayName) setFullName(firebaseUser.displayName);
    if (pendingSignupData?.username) setUsername(pendingSignupData.username);
  }, [pendingSignupData, firebaseUser]);

  const handleSave = async () => {
    if (!firebaseUser || !firebaseUser.email) return;
    setError('');
    const cleanName = fullName.trim();
    const cleanUser = normalizeUsername(username);
    if (cleanName.length < LIMITS.fullNameMin) {
      setError('Görünen ad en az 2 karakter olmalıdır.');
      return;
    }
    if (!USERNAME_REGEX.test(cleanUser)) {
      setError('Kullanıcı adı 3-20 karakter, küçük harf, rakam ve alt çizgi (_) olabilir.');
      return;
    }
    setBusy(true);
    try {
      const available = await checkUsernameAvailability(cleanUser);
      if (!available) {
        setError(`@${cleanUser} kullanıcı adı zaten alınmış.`);
        return;
      }
      await createUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        username: cleanUser,
        fullName: cleanName,
      });
      setPendingSignupData(null);
      showToast('Hoş geldiniz! Profiliniz hazır.', 'success');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.center}
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Profilinizi tamamlayın</Text>
          <Text style={[styles.sub, { color: colors.textSubtle }]}>
            Ailenizin sizi bulabilmesi için benzersiz bir kullanıcı adı belirleyin.
          </Text>

          <Text style={[styles.label, { color: colors.textMuted }]}>Görünen Ad</Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            maxLength={LIMITS.fullNameMax}
            placeholder="Örn: Ahmet Yılmaz"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
          />

          <Text style={[styles.label, { color: colors.textMuted, marginTop: 12 }]}>Kullanıcı Adı</Text>
          <TextInput
            value={username}
            onChangeText={(t) => setUsername(normalizeUsername(t))}
            autoCapitalize="none"
            maxLength={LIMITS.usernameMax}
            placeholder="ahmet_yilmaz"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
          />

          {error ? (
            <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          <Pressable
            disabled={busy}
            onPress={handleSave}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            {busy ? (
              <ActivityIndicator color={colors.accentText} size="small" />
            ) : (
              <Text style={[styles.primaryText, { color: colors.accentText }]}>Başla</Text>
            )}
          </Pressable>

          <CommunityRulesNote />

          <Pressable onPress={() => void signOut(auth)} style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 13, color: colors.textSubtle, textAlign: 'center' }}>Çıkış yap</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 24, borderWidth: 1, padding: 24 },
  title: { fontSize: 22, fontWeight: '700' },
  sub: { fontSize: 14, marginTop: 6, marginBottom: 18, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  error: { fontSize: 13, marginTop: 14, padding: 10, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontSize: 15, fontWeight: '600' },
});
