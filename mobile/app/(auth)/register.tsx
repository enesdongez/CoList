import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openBrowserAsync } from 'expo-web-browser';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { AppleSignInButton } from '../../components/AppleSignInButton';
import { BrandLogo } from '../../components/BrandLogo';
import { CommunityRulesNote } from '../../components/CommunityRulesNote';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import { LIMITS, normalizeUsername, PRIVACY_URL, USERNAME_REGEX } from '../../lib/constants';
import { assertCleanText } from '../../lib/contentFilter';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';

export default function RegisterScreen() {
  const { colors, setPendingSignupData } = useApp();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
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
    if (password.length < 6) {
      setError('Şifre en az 6 karakter olmalıdır.');
      return;
    }

    setBusy(true);
    try {
      assertCleanText(cleanName, cleanUser);
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      setPendingSignupData({ username: cleanUser, fullName: cleanName });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // User can resend from verify-email screen
      }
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
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <BrandLogo />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>Hesap oluşturun</Text>
            <Text style={[styles.sub, { color: colors.textSubtle }]}>
              Aile üyelerinizin sizi @kullanici_adi ile bulabilmesi için bilgilerinizi girin.
            </Text>

            <AppleSignInButton busy={busy} setBusy={setBusy} setError={setError} />
            <GoogleSignInButton busy={busy} setBusy={setBusy} setError={setError} />

            <Text style={[styles.label, { color: colors.textMuted }]}>Görünen Ad</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              maxLength={LIMITS.fullNameMax}
              placeholder="Örn: Zeynep Yılmaz"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 12 }]}>Kullanıcı Adı</Text>
            <TextInput
              value={username}
              onChangeText={(t) => setUsername(normalizeUsername(t))}
              autoCapitalize="none"
              maxLength={LIMITS.usernameMax}
              placeholder="zeynep_yilmaz"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 12 }]}>E-posta</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="adiniz@ornek.com"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.textMuted, marginTop: 12 }]}>Şifre</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="En az 6 karakter"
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
              onPress={handleRegister}
              style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            >
              {busy ? (
                <ActivityIndicator color={colors.accentText} size="small" />
              ) : (
                <Text style={[styles.primaryText, { color: colors.accentText }]}>Kayıt Ol</Text>
              )}
            </Pressable>

            <CommunityRulesNote />
            <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textSubtle, marginTop: 14, textAlign: 'center' }}>
              Bilgilerinizin nasıl kullanıldığını{' '}
              <Text
                accessibilityRole="link"
                onPress={() => void openBrowserAsync(PRIVACY_URL)}
                style={{ fontWeight: '600', color: colors.accent }}
              >
                Gizlilik Politikası
              </Text>
              {'’nda okuyabilirsiniz.'}
            </Text>

            <View style={styles.footerRow}>
              <Text style={{ fontSize: 13, color: colors.textSubtle }}>Zaten hesabınız var mı? </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>Giriş yapın</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 24, borderWidth: 1, padding: 22 },
  title: { fontSize: 22, fontWeight: '700' },
  sub: { fontSize: 14, marginTop: 4, marginBottom: 18, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  error: { fontSize: 13, marginTop: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontSize: 15, fontWeight: '600' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
});
