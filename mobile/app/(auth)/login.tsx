import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { AppleSignInButton } from '../../components/AppleSignInButton';
import { BrandLogo } from '../../components/BrandLogo';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';

export default function LoginScreen() {
  const { colors, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('E-posta ve şifre alanlarını doldurun.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    if (!email.trim()) {
      setError('Şifre sıfırlamak için önce e-posta adresinizi yazın.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('Şifre sıfırlama bağlantısı e-postanıza gönderildi.', 'success');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <BrandLogo />
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>Tekrar hoş geldiniz</Text>
            <Text style={[styles.sub, { color: colors.textSubtle }]}>
              Aile listelerinize ve aylık harcama özetinize erişin.
            </Text>

            <AppleSignInButton busy={busy} setBusy={setBusy} setError={setError} />
            <GoogleSignInButton busy={busy} setBusy={setBusy} setError={setError} />

            <Text style={[styles.label, { color: colors.textMuted }]}>E-posta</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="adiniz@ornek.com"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />

            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textMuted, marginBottom: 0 }]}>Şifre</Text>
              <Pressable onPress={handleForgotPassword}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>
                  Şifremi unuttum
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Şifreniz"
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
              onPress={handleLogin}
              style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            >
              {busy ? (
                <ActivityIndicator color={colors.accentText} size="small" />
              ) : (
                <Text style={[styles.primaryText, { color: colors.accentText }]}>Giriş Yap</Text>
              )}
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={{ fontSize: 13, color: colors.textSubtle }}>Hesabınız yok mu? </Text>
              <Link href="/(auth)/register" asChild>
                <Pressable>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>Kayıt olun</Text>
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
  sub: { fontSize: 14, marginTop: 4, marginBottom: 20, lineHeight: 20 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, marginBottom: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  error: { fontSize: 13, marginTop: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontSize: 15, fontWeight: '600' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
});
