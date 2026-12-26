import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { reload, sendEmailVerification, signOut } from 'firebase/auth';
import { MailCheck } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import { auth } from '../../lib/firebase';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';

export default function VerifyEmailScreen() {
  const { firebaseUser, refreshVerificationState, colors, showToast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCheck = async () => {
    if (!firebaseUser) return;
    setError('');
    setBusy(true);
    try {
      await reload(firebaseUser);
      await firebaseUser.getIdToken(true);
      refreshVerificationState();
      if (!auth.currentUser?.emailVerified) {
        setError('E-posta adresiniz henüz doğrulanmamış.');
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!firebaseUser) return;
    setError('');
    setBusy(true);
    try {
      await sendEmailVerification(firebaseUser);
      showToast('Doğrulama bağlantısı yeniden gönderildi.', 'success');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
          <MailCheck size={28} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>E-postanızı doğrulayın</Text>
        <Text style={[styles.sub, { color: colors.textSubtle }]}>
          {firebaseUser?.email} adresine gönderilen bağlantıya tıkladıktan sonra devam edin.
        </Text>

        {error ? (
          <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
            {error}
          </Text>
        ) : null}

        <Pressable
          disabled={busy}
          onPress={handleCheck}
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
        >
          {busy ? (
            <ActivityIndicator color={colors.accentText} size="small" />
          ) : (
            <Text style={[styles.btnText, { color: colors.accentText }]}>Doğruladım, Devam Et</Text>
          )}
        </Pressable>

        <Pressable
          disabled={busy}
          onPress={handleResend}
          style={[styles.outlineBtn, { borderColor: colors.border }]}
        >
          <Text style={[styles.btnText, { color: colors.text }]}>Bağlantıyı Tekrar Gönder</Text>
        </Pressable>

        <Pressable onPress={() => void signOut(auth)} style={{ marginTop: 14 }}>
          <Text style={{ fontSize: 13, color: colors.textSubtle, textAlign: 'center' }}>
            Farklı hesapla giriş yap
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, justifyContent: 'center', padding: 20 },
  card: { borderRadius: 24, borderWidth: 1, padding: 24 },
  iconBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '700' },
  sub: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  error: { fontSize: 13, marginTop: 14, padding: 10, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  outlineBtn: { minHeight: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  btnText: { fontSize: 14, fontWeight: '600' },
});
