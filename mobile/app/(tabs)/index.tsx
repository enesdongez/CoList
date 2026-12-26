import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, MessageSquare, Plus, Users } from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import { toggleListItemCompleted } from '../../lib/api';
import { formatCurrency, formatMonthLabel } from '../../lib/constants';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';
import { getCategoryBarHex, getListTypeColors } from '../../lib/theme';
import type { ListItem } from '../../types/models';
import { CompleteExpenseModal } from '../../components/CompleteExpenseModal';
import { CreateGroupModal, GroupPickerModal } from '../../components/GroupModals';
import { CreateListModal } from '../../components/CreateListModal';
import { ItemDetailModal } from '../../components/ItemDetailModal';
import { ListIcon } from '../../components/ListIcon';

export default function DashboardScreen() {
  const {
    profile,
    activeGroupId,
    activeMembership,
    pendingInvites,
    members,
    lists,
    items,
    expenses,
    activeMonth,
    selectGroup,
    isDark,
    colors,
    showToast,
  } = useApp();
  const router = useRouter();
  const [groupPickerOpen, setGroupPickerOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [createListOpen, setCreateListOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ListItem | null>(null);
  const [expensePromptItem, setExpensePromptItem] = useState<ListItem | null>(null);

  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);
  const openItems = useMemo(() => items.filter((i) => !i.isCompleted), [items]);
  const acceptedCount = members.filter((m) => m.status === 'accepted').length;
  const totalSpend = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);

  const categorySummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, sum]) => ({
        name,
        sum,
        percent: totalSpend > 0 ? Math.round((sum / totalSpend) * 100) : 0,
      }));
  }, [expenses, totalSpend]);

  const openList = (listId: string) =>
    router.push({ pathname: '/(tabs)/lists', params: { listId } });

  const handleToggleItem = async (item: ListItem) => {
    if (!activeGroupId) return;
    const parent = listMap.get(item.listId);
    const nextDone = !item.isCompleted;
    if (nextDone && parent?.type === 'shopping') {
      setExpensePromptItem(item);
      return;
    }
    try {
      await toggleListItemCompleted(activeGroupId, item, nextDone);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
        <Text style={[styles.brand, { color: colors.text }]}>CoList</Text>
        <Pressable
          onPress={() => setGroupPickerOpen(true)}
          style={[styles.groupBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Users size={15} color={colors.accent} />
          <Text style={[styles.groupBtnText, { color: colors.text }]} numberOfLines={1}>
            {activeMembership?.groupName || 'Grup seç'}
          </Text>
          <ChevronDown size={15} color={colors.textSubtle} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {!activeGroupId ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              İlk aile grubunuzu oluşturun
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSubtle }]}>
              Merhaba {profile?.fullName?.split(' ')[0]}, ortak listeler ve harcama takibi için bir aile grubu kurun veya bekleyen davetleri kabul edin.
            </Text>
            <Pressable
              onPress={() => setCreateGroupOpen(true)}
              style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
            >
              <Plus size={18} color={colors.accentText} />
              <Text style={[styles.primaryText, { color: colors.accentText }]}>Aile Grubu Oluştur</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View>
              <Text style={[styles.heading, { color: colors.text }]}>
                {activeMembership?.groupName}
              </Text>
              <Text style={[styles.sub, { color: colors.textSubtle }]}>
                {formatMonthLabel(activeMonth)} özeti
              </Text>
            </View>

            {pendingInvites.length > 0 ? (
              <Pressable
                onPress={() => router.push('/(tabs)/family')}
                style={[styles.inviteBanner, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>
                  {pendingInvites.length} yeni aile davetiniz bekliyor · İncele →
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.kpiGrid}>
              <Pressable
                onPress={() => router.push('/(tabs)/expenses')}
                style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={[styles.kpiLabel, { color: colors.textSubtle }]}>Bu Ay Harcama</Text>
                <Text style={[styles.kpiValue, { color: colors.text }]}>
                  {formatCurrency(totalSpend)}
                </Text>
                <Text style={[styles.kpiMeta, { color: colors.textSubtle }]}>
                  {expenses.length} kayıt
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/(tabs)/lists')}
                style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={[styles.kpiLabel, { color: colors.textSubtle }]}>Bekleyen</Text>
                <Text style={[styles.kpiValue, { color: colors.text }]}>{openItems.length}</Text>
                <Text style={[styles.kpiMeta, { color: colors.textSubtle }]}>
                  {acceptedCount} üye · {lists.length} liste
                </Text>
              </Pressable>
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>Son Eklenen Maddeler</Text>
                <Pressable onPress={() => router.push('/(tabs)/lists')}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>Tümü</Text>
                </Pressable>
              </View>

              {items.slice(0, 6).map((item) => {
                const parent = listMap.get(item.listId);
                return (
                  <View
                    key={item.id}
                    style={[styles.itemRow, { borderTopColor: colors.border }]}
                  >
                    <Pressable onPress={() => handleToggleItem(item)} style={styles.checkHit}>
                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor: item.isCompleted ? colors.accent : colors.border,
                            backgroundColor: item.isCompleted ? colors.accent : 'transparent',
                          },
                        ]}
                      >
                        {item.isCompleted ? <Check size={13} color={colors.accentText} /> : null}
                      </View>
                    </Pressable>
                    <Pressable onPress={() => setSelectedItem(item)} style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.itemTitle,
                          {
                            color: item.isCompleted ? colors.textSubtle : colors.text,
                            textDecorationLine: item.isCompleted ? 'line-through' : 'none',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text style={[styles.itemMeta, { color: colors.textSubtle }]} numberOfLines={1}>
                        {parent?.title ?? 'Liste'} · {item.createdByName}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => setSelectedItem(item)} style={styles.noteChip}>
                      <MessageSquare size={14} color={colors.textSubtle} />
                      <Text style={{ fontSize: 12, color: colors.textSubtle }}>{item.noteCount}</Text>
                    </Pressable>
                  </View>
                );
              })}

              {items.length === 0 ? (
                <Text style={[styles.emptyLine, { color: colors.textSubtle }]}>
                  Henüz madde yok. Bir listenin içine girip ekleyin.
                </Text>
              ) : null}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16 }]}>
              <View style={styles.cardHeaderFlat}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>Harcama Dağılımı</Text>
                <Pressable onPress={() => router.push('/(tabs)/expenses')}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>Detaylar</Text>
                </Pressable>
              </View>
              {categorySummary.length === 0 ? (
                <Text style={{ fontSize: 13, color: colors.textSubtle, marginTop: 8 }}>
                  Bu ay henüz harcama kaydı yok.
                </Text>
              ) : (
                <View style={{ gap: 12, marginTop: 12 }}>
                  {categorySummary.map((cat) => (
                    <View key={cat.name} style={{ gap: 5 }}>
                      <View style={styles.barHeader}>
                        <Text style={{ fontSize: 13, color: colors.textMuted }}>{cat.name}</Text>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                          {formatCurrency(cat.sum)}
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: colors.canvas }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(cat.percent, 4)}%`,
                              backgroundColor: getCategoryBarHex(cat.name, isDark),
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <Text style={[styles.cardTitle, { color: colors.text }]}>Listelerim</Text>
            <View style={styles.quickGrid}>
              {lists.map((l) => {
                const tc = getListTypeColors(l.type, isDark);
                const openCount = items.filter((i) => i.listId === l.id && !i.isCompleted).length;
                return (
                  <Pressable
                    key={l.id}
                    onPress={() => openList(l.id)}
                    style={[styles.quickCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <View style={[styles.quickIcon, { backgroundColor: tc.bg }]}>
                      <ListIcon name={l.icon} color={tc.fg} size={18} />
                    </View>
                    <Text style={[styles.quickTitle, { color: colors.text }]} numberOfLines={1}>
                      {l.title}
                    </Text>
                    <Text style={[styles.quickMeta, { color: colors.textSubtle }]}>
                      {openCount} bekleyen
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setCreateListOpen(true)}
                style={[styles.quickCard, { borderColor: colors.border, borderStyle: 'dashed' }]}
              >
                <View style={[styles.quickIcon, { backgroundColor: colors.accentSoft }]}>
                  <Plus size={18} color={colors.accent} />
                </View>
                <Text style={[styles.quickTitle, { color: colors.text }]}>Yeni Liste</Text>
                <Text style={[styles.quickMeta, { color: colors.textSubtle }]}>Ad ve ikon seçin</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <GroupPickerModal
        visible={groupPickerOpen}
        onClose={() => setGroupPickerOpen(false)}
        onCreateNew={() => setCreateGroupOpen(true)}
      />
      <CreateGroupModal
        visible={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreated={selectGroup}
      />
      <CreateListModal
        visible={createListOpen}
        onClose={() => setCreateListOpen(false)}
        onCreated={openList}
      />
      <ItemDetailModal
        item={selectedItem}
        list={selectedItem ? listMap.get(selectedItem.listId) ?? null : null}
        onClose={() => setSelectedItem(null)}
      />
      <CompleteExpenseModal
        item={expensePromptItem}
        onClose={() => setExpensePromptItem(null)}
        onConfirm={async (exp) => {
          if (!activeGroupId || !expensePromptItem) return;
          await toggleListItemCompleted(activeGroupId, expensePromptItem, true, exp);
          showToast(exp ? 'Madde tamamlandı ve harcama kaydedildi.' : 'Madde tamamlandı.', 'success');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  groupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 200,
  },
  groupBtnText: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  scroll: { padding: 18, gap: 16, paddingBottom: 100 },
  heading: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  sub: { fontSize: 14, marginTop: 2 },
  inviteBanner: { padding: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  kpiGrid: { flexDirection: 'row', gap: 12 },
  kpiCard: { flex: 1, borderRadius: 18, borderWidth: 1, padding: 16 },
  kpiLabel: { fontSize: 12, fontWeight: '600' },
  kpiValue: { fontSize: 24, fontWeight: '800', marginTop: 6 },
  kpiMeta: { fontSize: 12, marginTop: 4 },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardHeaderFlat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  checkHit: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  itemMeta: { fontSize: 12, marginTop: 2 },
  noteChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  emptyLine: { fontSize: 13, textAlign: 'center', padding: 20 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  quickCard: { width: '48%', borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  quickIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  quickTitle: { fontSize: 13, fontWeight: '700' },
  quickMeta: { fontSize: 12 },
  emptyCard: { borderRadius: 22, borderWidth: 1, padding: 24, alignItems: 'center', marginTop: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySub: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryText: { fontSize: 14, fontWeight: '600' },
});
