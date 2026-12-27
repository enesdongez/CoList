import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  MessageSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react-native';
import { useApp } from '../../context/AppContext';
import {
  createListItem,
  deleteSharedList,
  toggleListItemCompleted,
} from '../../lib/api';
import {
  foldTurkish,
  formatCurrency,
  LIMITS,
  LIST_TYPES,
} from '../../lib/constants';
import { getFriendlyErrorMessage } from '../../lib/firestoreError';
import { getListTypeColors } from '../../lib/theme';
import type { ListItem } from '../../types/models';
import { CompleteExpenseModal } from '../../components/CompleteExpenseModal';
import { CreateListModal } from '../../components/CreateListModal';
import { ItemDetailModal } from '../../components/ItemDetailModal';
import { ListIcon } from '../../components/ListIcon';

export default function ListsScreen() {
  const { activeGroupId, profile, lists, items, isDark, colors, showToast } = useApp();
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [selectedItem, setSelectedItem] = useState<ListItem | null>(null);
  const [expensePromptItem, setExpensePromptItem] = useState<ListItem | null>(null);

  const [createOpen, setCreateOpen] = useState(false);

  // Başka ekranlardan belirli bir listeyi açmak için: /(tabs)/lists?listId=...
  const router = useRouter();
  const { listId: requestedListId } = useLocalSearchParams<{ listId?: string }>();
  useEffect(() => {
    if (!requestedListId) return;
    setSelectedListId(requestedListId);
    setSearchText('');
    setFilter('all');
    router.setParams({ listId: undefined });
  }, [requestedListId, router]);

  const activeList = lists.find((l) => l.id === selectedListId) ?? null;

  const filteredItems = useMemo(() => {
    if (!activeList) return [];
    const q = foldTurkish(searchText.trim());
    return items
      .filter((i) => i.listId === activeList.id)
      .filter((i) => {
        if (filter === 'open' && i.isCompleted) return false;
        if (filter === 'done' && !i.isCompleted) return false;
        if (q) return foldTurkish(`${i.title} ${i.quantity ?? ''} ${i.assignedToName ?? ''}`).includes(q);
        return true;
      })
      .sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted));
  }, [activeList, items, searchText, filter]);

  const handleAddItem = async () => {
    if (!activeGroupId || !profile || !activeList || !newItemTitle.trim()) return;
    try {
      await createListItem(activeGroupId, profile, {
        listId: activeList.id,
        title: newItemTitle,
        quantity: newItemQty,
      });
      setNewItemTitle('');
      setNewItemQty('');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleToggleItem = async (item: ListItem) => {
    if (!activeGroupId || !activeList) return;
    const nextDone = !item.isCompleted;
    if (nextDone && activeList.type === 'shopping') {
      setExpensePromptItem(item);
      return;
    }
    try {
      await toggleListItemCompleted(activeGroupId, item, nextDone);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleDeleteList = () => {
    if (!activeGroupId || !activeList) return;
    Alert.alert('Listeyi Sil', `"${activeList.title}" listesi ve maddeleri silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSharedList(activeGroupId, activeList.id);
            setSelectedListId(null);
            showToast('Liste silindi.', 'info');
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
          Ortak listeleri kullanmak için önce bir aile grubu oluşturun.
        </Text>
      </SafeAreaView>
    );
  }

  if (activeList) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
        <View style={[styles.listHeader, { borderBottomColor: colors.border }]}>
          <Pressable
            onPress={() => {
              setSelectedListId(null);
              setSearchText('');
              setFilter('all');
            }}
            style={styles.iconBtn}
          >
            <ArrowLeft size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.listHeaderTitle, { color: colors.text }]} numberOfLines={1}>
              {activeList.title}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSubtle }}>
              {LIST_TYPES[activeList.type]?.shortLabel ?? 'Liste'}
            </Text>
          </View>
          <Pressable onPress={handleDeleteList} style={styles.iconBtn}>
            <Trash2 size={18} color={colors.danger} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={[styles.addBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              value={newItemTitle}
              onChangeText={setNewItemTitle}
              maxLength={LIMITS.itemTitleMax}
              placeholder="Yeni madde ekle..."
              placeholderTextColor={colors.textSubtle}
              onSubmitEditing={handleAddItem}
              style={[styles.addInput, { color: colors.text }]}
            />
            {activeList.type === 'shopping' ? (
              <TextInput
                value={newItemQty}
                onChangeText={setNewItemQty}
                placeholder="Adet"
                placeholderTextColor={colors.textSubtle}
                style={[styles.qtyInput, { color: colors.text, borderLeftColor: colors.border }]}
              />
            ) : null}
            <Pressable onPress={handleAddItem} style={[styles.addBtn, { backgroundColor: colors.accent }]}>
              <Plus size={18} color={colors.accentText} />
            </Pressable>
          </View>

          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Search size={16} color={colors.textSubtle} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Liste içinde ara..."
              placeholderTextColor={colors.textSubtle}
              style={{ flex: 1, fontSize: 14, color: colors.text, paddingVertical: 8 }}
            />
          </View>

          <View style={[styles.segment, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {([
              { id: 'all', label: 'Tümü' },
              { id: 'open', label: 'Bekleyen' },
              { id: 'done', label: 'Tamam' },
            ] as const).map((opt) => {
              const active = filter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setFilter(opt.id)}
                  style={[styles.segBtn, active && { backgroundColor: colors.inverseBg }]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: active ? colors.inverseText : colors.textMuted,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {filteredItems.map((item, idx) => {
              const details: string[] = [];
              if (item.quantity) details.push(item.quantity);
              if (item.price !== undefined) details.push(formatCurrency(item.price));
              if (item.assignedToName) details.push(item.assignedToName);
              if (item.platform) details.push(item.platform);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  ]}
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
                    >
                      {item.title}
                    </Text>
                    {details.length > 0 ? (
                      <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                        {details.join(' · ')}
                      </Text>
                    ) : null}
                  </Pressable>
                  <Pressable onPress={() => setSelectedItem(item)} style={styles.noteChip}>
                    <MessageSquare size={14} color={colors.textSubtle} />
                    <Text style={{ fontSize: 12, color: colors.textSubtle }}>{item.noteCount}</Text>
                  </Pressable>
                </View>
              );
            })}
            {filteredItems.length === 0 ? (
              <Text style={{ fontSize: 13, color: colors.textSubtle, textAlign: 'center', padding: 24 }}>
                Kayıt bulunamadı.
              </Text>
            ) : null}
          </View>
        </ScrollView>

        <ItemDetailModal
          item={selectedItem}
          list={activeList}
          onClose={() => setSelectedItem(null)}
        />
        <CompleteExpenseModal
          item={expensePromptItem}
          onClose={() => setExpensePromptItem(null)}
          onConfirm={async (exp) => {
            if (!expensePromptItem) return;
            await toggleListItemCompleted(activeGroupId, expensePromptItem, true, exp);
            showToast(exp ? 'Madde tamamlandı ve harcama kaydedildi.' : 'Madde tamamlandı.', 'success');
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.heading, { color: colors.text }]}>Listeler</Text>
          <Text style={{ fontSize: 13, color: colors.textSubtle, marginTop: 2 }}>
            Gerçek zamanlı aile listeleri
          </Text>
        </View>
        <Pressable
          onPress={() => setCreateOpen(true)}
          style={[styles.newBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={16} color={colors.accentText} />
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accentText }}>Yeni</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {lists.length === 0 ? (
          <Pressable
            onPress={() => setCreateOpen(true)}
            style={[styles.emptyBox, { borderColor: colors.border }]}
          >
            <Plus size={22} color={colors.accent} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>İlk listenizi oluşturun</Text>
            <Text style={{ fontSize: 13, color: colors.textSubtle, textAlign: 'center' }}>
              Adını ve ikonunu seçin, sonra içine maddeler ekleyin.
            </Text>
          </Pressable>
        ) : null}
        {lists.map((list) => {
          const tc = getListTypeColors(list.type, isDark);
          const listItems = items.filter((i) => i.listId === list.id);
          const done = listItems.filter((i) => i.isCompleted).length;
          return (
            <Pressable
              key={list.id}
              onPress={() => setSelectedListId(list.id)}
              style={[styles.listCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={[styles.listIconBox, { backgroundColor: tc.bg }]}>
                <ListIcon name={list.icon} color={tc.fg} size={22} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.listCardTitle, { color: colors.text }]} numberOfLines={1}>
                  {list.title}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSubtle, marginTop: 2 }}>
                  {listItems.length - done} bekleyen · {done} tamamlandı
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textSubtle} />
            </Pressable>
          );
        })}
      </ScrollView>

      <CreateListModal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={setSelectedListId}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 18, paddingBottom: 6 },
  heading: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  scroll: { padding: 18, gap: 12, paddingBottom: 100 },
  listCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, borderWidth: 1, padding: 16 },
  listIconBox: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  listCardTitle: { fontSize: 16, fontWeight: '700' },
  listHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  listHeaderTitle: { fontSize: 18, fontWeight: '700' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  addBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingLeft: 12, paddingRight: 6, minHeight: 50 },
  addInput: { flex: 1, fontSize: 14, paddingVertical: 8 },
  qtyInput: { width: 64, fontSize: 13, paddingHorizontal: 8, borderLeftWidth: StyleSheet.hairlineWidth },
  addBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, minHeight: 44 },
  segment: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  itemRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 14, paddingVertical: 10 },
  checkHit: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '600' },
  noteChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  emptyBox: { alignItems: 'center', gap: 8, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', padding: 28 },
});
