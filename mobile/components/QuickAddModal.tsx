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
import { createExpense, createListItem } from '../lib/api';
import { EXPENSE_CATEGORIES, getTodayDateStr, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';

export function QuickAddModal({
  visible,
  onClose,
  onCreateList,
  defaultTab = 'item',
}: {
  visible: boolean;
  onClose: () => void;
  onCreateList: () => void;
  defaultTab?: 'item' | 'expense';
}) {
  const { activeGroupId, profile, lists, members, colors, showToast } = useApp();
  const [tab, setTab] = useState<'item' | 'expense'>(defaultTab);
  const [listId, setListId] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Market');
  const [description, setDescription] = useState('');
  const [payerUid, setPayerUid] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const acceptedMembers = members.filter((m) => m.status === 'accepted');

  useEffect(() => {
    if (visible) {
      setTab(defaultTab);
      setListId(lists[0]?.id ?? '');
      setPayerUid(profile?.uid ?? '');
      setError('');
    }
  }, [visible, defaultTab, lists, profile]);

  const handleAddItem = async () => {
    if (!activeGroupId || !profile) return;
    const effectiveListId = listId || lists[0]?.id;
    if (!effectiveListId) {
      setError('Önce bir liste oluşturmalısınız.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const parsedPrice = price.trim() ? Number(price.replace(',', '.')) : undefined;
      await createListItem(activeGroupId, profile, {
        listId: effectiveListId,
        title: itemTitle,
        quantity,
        price: parsedPrice,
      });
      setItemTitle('');
      setQuantity('');
      setPrice('');
      showToast('Listeye eklendi.', 'success');
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAddExpense = async () => {
    if (!activeGroupId || !profile) return;
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Geçerli bir tutar girin.');
      return;
    }
    const payer = acceptedMembers.find((m) => m.uid === payerUid) ?? {
      uid: profile.uid,
      fullName: profile.fullName,
    };
    setBusy(true);
    setError('');
    try {
      await createExpense(activeGroupId, profile.uid, {
        userId: payer.uid,
        payerName: payer.fullName,
        amount: num,
        category,
        description,
        date: getTodayDateStr(),
      });
      setAmount('');
      setDescription('');
      showToast('Harcama kaydedildi.', 'success');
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
            <Text style={[styles.title, { color: colors.text }]}>Hızlı Ekle</Text>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <View style={[styles.segment, { backgroundColor: colors.canvas }]}>
            {(['item', 'expense'] as const).map((t) => {
              const active = tab === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => {
                    setTab(t);
                    setError('');
                  }}
                  style={[styles.segBtn, active && { backgroundColor: colors.surface }]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? colors.text : colors.textSubtle,
                    }}
                  >
                    {t === 'item' ? 'Liste Maddesi' : 'Harcama'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'item' ? (
            <View style={{ gap: 12 }}>
              <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  <Pressable
                    onPress={onCreateList}
                    style={[styles.chip, { borderColor: colors.accent, borderStyle: 'dashed' }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>+ Yeni liste</Text>
                  </Pressable>
                  {lists.map((l) => {
                    const active = (listId || lists[0]?.id) === l.id;
                    return (
                      <Pressable
                        key={l.id}
                        onPress={() => setListId(l.id)}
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
                          {l.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <TextInput
                value={itemTitle}
                onChangeText={setItemTitle}
                maxLength={LIMITS.itemTitleMax}
                placeholder="Örn: Tam yağlı peynir"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
              />
              <View style={styles.row2}>
                <TextInput
                  value={quantity}
                  onChangeText={setQuantity}
                  placeholder="Miktar (ops.)"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, { flex: 1, backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                />
                <TextInput
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                  placeholder="Tahmini TL"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, { flex: 1, backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                />
              </View>
              {error ? (
                <Text style={[styles.error, { backgroundColor: colors.dangerSoft, color: colors.danger }]}>
                  {error}
                </Text>
              ) : null}
              <Pressable
                disabled={busy || !itemTitle.trim()}
                onPress={handleAddItem}
                style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.accentText} size="small" />
                ) : (
                  <Text style={[styles.primaryText, { color: colors.accentText }]}>Listeye Ekle</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="Tutar (TL)"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
              />
              <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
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
              <TextInput
                value={description}
                onChangeText={setDescription}
                maxLength={LIMITS.expenseDescMax}
                placeholder="Açıklama (opsiyonel)"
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
                onPress={handleAddExpense}
                style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
              >
                {busy ? (
                  <ActivityIndicator color={colors.accentText} size="small" />
                ) : (
                  <Text style={[styles.primaryText, { color: colors.accentText }]}>Harcamayı Kaydet</Text>
                )}
              </Pressable>
            </View>
          )}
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', borderRadius: 12, padding: 4, marginBottom: 14 },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  input: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  row2: { flexDirection: 'row', gap: 10 },
  error: { fontSize: 13, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  primaryBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontSize: 15, fontWeight: '600' },
});
