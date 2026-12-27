import { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import { KeyboardSheet } from '../../components/KeyboardSheet';
import { createExpense, deleteExpense, updateExpense } from '../../lib/api';
import {
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getTodayDateStr,
  LIMITS,
  shiftMonthKey,
} from '../../lib/constants';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';
import { getCategoryBarHex } from '../../lib/theme';
import type { Expense } from '../../types/models';

export default function ExpensesScreen() {
  const {
    activeGroupId,
    profile,
    members,
    expenses,
    activeMonth,
    setActiveMonth,
    isAdmin,
    isDark,
    colors,
    showToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Market');
  const [description, setDescription] = useState('');
  const [payerUid, setPayerUid] = useState('');
  const [busy, setBusy] = useState(false);

  const acceptedMembers = members.filter((m) => m.status === 'accepted');
  const totalAmount = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const sortedExpenses = useMemo(() => [...expenses].sort((a, b) => b.date.localeCompare(a.date)), [expenses]);

  const categorySummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, sum]) => ({
        name,
        sum,
        percent: totalAmount > 0 ? Math.round((sum / totalAmount) * 100) : 0,
      }));
  }, [expenses, totalAmount]);

  const memberSummary = useMemo(() => {
    const map = new Map<string, { name: string; sum: number }>();
    for (const e of expenses) {
      const curr = map.get(e.userId) ?? { name: e.payerName, sum: 0 };
      curr.sum += e.amount;
      map.set(e.userId, curr);
    }
    return [...map.values()]
      .sort((a, b) => b.sum - a.sum)
      .map((entry) => ({
        ...entry,
        percent: totalAmount > 0 ? Math.round((entry.sum / totalAmount) * 100) : 0,
      }));
  }, [expenses, totalAmount]);

  const openCreate = () => {
    setEditing(null);
    setAmount('');
    setCategory('Market');
    setDescription('');
    setPayerUid(profile?.uid ?? '');
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setDescription(exp.description ?? '');
    setPayerUid(exp.userId);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!activeGroupId || !profile) return;
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Geçerli bir tutar girin.', 'error');
      return;
    }
    const payer = acceptedMembers.find((m) => m.uid === payerUid) ?? {
      uid: profile.uid,
      fullName: profile.fullName,
    };
    setBusy(true);
    try {
      if (editing) {
        await updateExpense(activeGroupId, editing, {
          userId: payer.uid,
          payerName: payer.fullName,
          amount: num,
          category,
          description,
          date: editing.date,
        });
        showToast('Harcama güncellendi.', 'success');
      } else {
        await createExpense(activeGroupId, profile.uid, {
          userId: payer.uid,
          payerName: payer.fullName,
          amount: num,
          category,
          description,
          date: getTodayDateStr(),
        });
        showToast('Harcama eklendi.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (exp: Expense) => {
    if (!activeGroupId) return;
    Alert.alert('Harcamayı Sil', `${formatCurrency(exp.amount)} tutarındaki kayıt silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteExpense(activeGroupId, exp.id);
            showToast('Harcama silindi.', 'info');
          } catch (err) {
            showToast(getFriendlyErrorMessage(err), 'error');
          }
        },
      },
    ]);
  };

  if (!activeGroupId) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas, justifyContent: 'center', padding: 20 }]}>
        <Text style={{ fontSize: 15, color: colors.textSubtle, textAlign: 'center' }}>
          Harcama takibi için önce bir aile grubu oluşturun.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.heading, { color: colors.text }]}>Harcamalar</Text>
          <Text style={{ fontSize: 13, color: colors.textSubtle, marginTop: 2 }}>
            Aylık bütçe ve dağılım
          </Text>
        </View>
        <Pressable onPress={openCreate} style={[styles.newBtn, { backgroundColor: colors.accent }]}>
          <Plus size={16} color={colors.accentText} />
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accentText }}>Ekle</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSubtle }}>
            Toplam Aylık Harcama
          </Text>
          <Text style={[styles.total, { color: colors.text }]}>{formatCurrency(totalAmount)}</Text>

          <View style={[styles.monthRow, { backgroundColor: colors.canvas }]}>
            <Pressable
              onPress={() => setActiveMonth(shiftMonthKey(activeMonth, -1))}
              style={styles.monthBtn}
            >
              <ChevronLeft size={18} color={colors.text} />
            </Pressable>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
              {formatMonthLabel(activeMonth)}
            </Text>
            <Pressable
              onPress={() => setActiveMonth(shiftMonthKey(activeMonth, 1))}
              style={styles.monthBtn}
            >
              <ChevronRight size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {categorySummary.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16 }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Kategori Dağılımı</Text>
            <View style={{ gap: 12, marginTop: 12 }}>
              {categorySummary.map((cat) => (
                <View key={cat.name} style={{ gap: 5 }}>
                  <View style={styles.barHeader}>
                    <Text style={{ fontSize: 13, color: colors.textMuted }}>{cat.name}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                      {formatCurrency(cat.sum)} · %{cat.percent}
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: colors.canvas }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.max(cat.percent, 3)}%`, backgroundColor: getCategoryBarHex(cat.name, isDark) },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {memberSummary.length > 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16 }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Kişi Bazlı Harcama</Text>
            <View style={{ gap: 12, marginTop: 12 }}>
              {memberSummary.map((m) => (
                <View key={m.name} style={{ gap: 5 }}>
                  <View style={styles.barHeader}>
                    <Text style={{ fontSize: 13, color: colors.textMuted }}>{m.name}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                      {formatCurrency(m.sum)} · %{m.percent}
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: colors.canvas }]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.max(m.percent, 3)}%`, backgroundColor: colors.inverseBg },
                      ]}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text, padding: 16, paddingBottom: 10 }]}>
            Harcama Geçmişi
          </Text>
          {sortedExpenses.map((exp) => {
            const canModify =
              exp.createdBy === profile?.uid || exp.userId === profile?.uid || isAdmin;
            return (
              <View
                key={exp.id}
                style={[styles.expRow, { borderTopColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                    {exp.description || exp.category}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                    {exp.category} · {exp.payerName} · {formatShortDate(exp.date)}
                  </Text>
                </View>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginRight: 6 }}>
                  {formatCurrency(exp.amount)}
                </Text>
                {canModify ? (
                  <View style={{ flexDirection: 'row' }}>
                    <Pressable onPress={() => openEdit(exp)} style={styles.smallBtn}>
                      <Pencil size={15} color={colors.textSubtle} />
                    </Pressable>
                    <Pressable onPress={() => handleDelete(exp)} style={styles.smallBtn}>
                      <Trash2 size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })}
          {sortedExpenses.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.textSubtle, textAlign: 'center', padding: 24 }}>
              Bu ay için henüz harcama kaydı yok.
            </Text>
          ) : null}
        </View>
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <KeyboardSheet>
          <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                {editing ? 'Harcamayı Düzenle' : 'Yeni Harcama'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} style={styles.smallBtn}>
                <X size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="Tutar (TL)"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />
            <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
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
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.inverseText : colors.textMuted }}>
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
              style={[styles.input, { marginTop: 12, backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
            />
            <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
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
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.accent : colors.textMuted }}>
                        {m.fullName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <Pressable
              disabled={busy}
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.accentText }}>
                {busy ? 'Kaydediliyor...' : 'Kaydet'}
              </Text>
            </Pressable>
            </ScrollView>
          </View>
        </KeyboardSheet>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, paddingBottom: 6 },
  heading: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  scroll: { padding: 18, gap: 14, paddingBottom: 100 },
  summaryCard: { borderRadius: 20, borderWidth: 1, padding: 18 },
  total: { fontSize: 32, fontWeight: '800', marginTop: 4 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, marginTop: 14, padding: 4 },
  monthBtn: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  expRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  smallBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  sheet: { flexShrink: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, padding: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  saveBtn: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
});
