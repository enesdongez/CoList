import { useEffect, useState } from 'react';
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
import { X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { KeyboardSheet } from './KeyboardSheet';
import { EXPENSE_CATEGORIES, getTodayDateStr, LIMITS } from '../lib/constants';
import type { ListItem } from '../types/models';

export function CompleteExpenseModal({
  item,
  onClose,
  onConfirm,
}: {
  item: ListItem | null;
  onClose: () => void;
  onConfirm: (expense?: {
    amount: number;
    category: string;
    payerUid: string;
    payerName: string;
    creatorUid: string;
    description: string;
    date: string;
  }) => Promise<void>;
}) {
  const { profile, members, colors } = useApp();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Market');
  const [payerUid, setPayerUid] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (item && profile) {
      setAmount(item.price !== undefined ? String(item.price) : '');
      setCategory('Market');
      setPayerUid(profile.uid);
      setDate(getTodayDateStr());
      setError('');
    }
  }, [item, profile]);

  if (!item || !profile) return null;
  const acceptedMembers = members.filter((m) => m.status === 'accepted');

  const handleSave = async () => {
    setError('');
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Geçerli bir tutar girin veya tutar girmeden tamamlayın.');
      return;
    }
    const payer = acceptedMembers.find((m) => m.uid === payerUid) ?? {
      uid: profile.uid,
      fullName: profile.fullName,
    };
    setBusy(true);
    try {
      await onConfirm({
        amount: Math.min(num, LIMITS.maxAmount),
        category,
        payerUid: payer.uid,
        payerName: payer.fullName,
        creatorUid: profile.uid,
        description: item.quantity ? `${item.title} (${item.quantity})` : item.title,
        date,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = async () => {
    setBusy(true);
    try {
      await onConfirm(undefined);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={Boolean(item)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>Ne kadar harcandı?</Text>
              <Text style={[styles.sub, { color: colors.textSubtle }]} numberOfLines={1}>
                {item.title}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Tutar (TL)</Text>
          <TextInput
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            placeholder="Örn: 185"
            placeholderTextColor={colors.textSubtle}
            style={[
              styles.input,
              { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text },
            ]}
          />

          <Text style={[styles.label, { color: colors.textMuted, marginTop: 12 }]}>Kategori</Text>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
            <View style={styles.chipRow}>
              {EXPENSE_CATEGORIES.map((c) => {
                const active = category === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setCategory(c)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.inverseBg : colors.canvas,
                        borderColor: active ? colors.inverseBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? colors.inverseText : colors.textMuted,
                      }}
                    >
                      {c}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <Text style={[styles.label, { color: colors.textMuted, marginTop: 10 }]}>Ödeyen Kişi</Text>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {acceptedMembers.map((m) => {
                const active = payerUid === m.uid;
                return (
                  <Pressable
                    key={m.uid}
                    onPress={() => setPayerUid(m.uid)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.accentSoft : colors.canvas,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? colors.accent : colors.textMuted,
                      }}
                    >
                      {m.fullName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {error ? (
            <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          <View style={styles.btnRow}>
            <Pressable
              disabled={busy}
              onPress={handleSkip}
              style={[styles.btnOutline, { borderColor: colors.border }]}
            >
              <Text style={[styles.btnText, { color: colors.text }]}>Atla</Text>
            </Pressable>
            <Pressable
              disabled={busy}
              onPress={handleSave}
              style={[styles.btnPrimary, { backgroundColor: colors.accent }]}
            >
              {busy ? (
                <ActivityIndicator color={colors.accentText} size="small" />
              ) : (
                <Text style={[styles.btnText, { color: colors.accentText }]}>Harcama Kaydet</Text>
              )}
            </Pressable>
          </View>
          </ScrollView>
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
  sub: { fontSize: 13, marginTop: 2 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  error: { fontSize: 13, marginTop: 12, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btnOutline: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    flex: 2,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 14, fontWeight: '600' },
});
