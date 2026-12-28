import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import { REPORT_REASONS, submitReport } from '../lib/moderation';
import type { ReportReason, ReportTarget } from '../types/models';
import { KeyboardSheet } from './KeyboardSheet';

/** Başka bir Modal'ın içinden açılacaksa o Modal'ın içine yerleştir, yoksa iOS'ta görünmez. */
export function ReportModal({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const { profile, blockedUids, blockPerson, colors } = useApp();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!target) return;
    setReason(null);
    setDetails('');
    setAlsoBlock(false);
    setReported(false);
    setDone(false);
    setError('');
  }, [target]);

  if (!target || !profile) return null;
  const alreadyBlocked = blockedUids.has(target.uid);

  const handleSubmit = async () => {
    if (!reason) {
      setError('Lütfen bir sebep seçin.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      // Engelleme başarısız olup tekrar denenirse aynı bildirim ikinci kez gitmesin.
      if (!reported) {
        await submitReport(profile.uid, target, reason, details);
        setReported(true);
      }
      if (alsoBlock && !alreadyBlocked) await blockPerson({ uid: target.uid, name: target.name });
      setDone(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{done ? 'Bildiriminiz alındı' : 'Bildir'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          {done ? (
            <View style={styles.doneBox}>
              <CircleCheck size={40} color={colors.accent} />
              <Text style={[styles.doneText, { color: colors.textMuted }]}>
                Teşekkürler. Bildiriminizi inceleyip gerekirse içeriği kaldıracağız.
                {alsoBlock ? ` ${target.name} engellendi.` : ''}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={onClose}
                style={[styles.primaryBtn, { backgroundColor: colors.accent, alignSelf: 'stretch' }]}
              >
                <Text style={[styles.primaryText, { color: colors.accentText }]}>Tamam</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={{ fontSize: 13, color: colors.textSubtle }}>{target.name}</Text>
              <Text numberOfLines={3} style={[styles.preview, { backgroundColor: colors.canvas, color: colors.text }]}>
                {target.content}
              </Text>

              {REPORT_REASONS.map(({ value, label }) => {
                const active = reason === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    onPress={() => setReason(value)}
                    style={[
                      styles.reason,
                      {
                        borderColor: active ? colors.accent : colors.border,
                        backgroundColor: active ? colors.accentSoft : colors.surface,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '600', color: active ? colors.accent : colors.text }}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}

              <TextInput
                value={details}
                onChangeText={setDetails}
                maxLength={LIMITS.reportDetailsMax}
                multiline
                placeholder="Eklemek istedikleriniz (isteğe bağlı)"
                placeholderTextColor={colors.textSubtle}
                style={[
                  styles.input,
                  { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text },
                ]}
              />

              {alreadyBlocked ? null : (
                <View style={styles.switchRow}>
                  <Text style={{ flex: 1, fontSize: 14, color: colors.text }}>Bu kişiyi de engelle</Text>
                  <Switch
                    accessibilityLabel="Bu kişiyi de engelle"
                    value={alsoBlock}
                    onValueChange={setAlsoBlock}
                    trackColor={{ true: colors.accent }}
                  />
                </View>
              )}

              {error ? (
                <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>{error}</Text>
              ) : null}

              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={handleSubmit}
                style={[styles.primaryBtn, { backgroundColor: colors.accent, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.accentText} size="small" />
                ) : (
                  <Text style={[styles.primaryText, { color: colors.accentText }]}>Gönder</Text>
                )}
              </Pressable>
            </ScrollView>
          )}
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
    paddingTop: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '700' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  preview: { fontSize: 14, lineHeight: 20, borderRadius: 12, padding: 12, marginTop: 6, marginBottom: 14 },
  reason: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', marginBottom: 8 },
  input: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  error: { fontSize: 13, marginTop: 14, padding: 10, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  primaryText: { fontSize: 15, fontWeight: '600' },
  doneBox: { alignItems: 'center', gap: 12, paddingTop: 12 },
  doneText: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
});
