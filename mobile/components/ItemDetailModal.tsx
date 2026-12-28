import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ExternalLink, Flag, Pencil, Send, Trash2, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { KeyboardSheet } from './KeyboardSheet';
import { ReportModal } from './ReportModal';
import {
  addItemNote,
  deleteItemNote,
  deleteListItem,
  updateItemNote,
  updateListItem,
} from '../lib/api';
import {
  formatCurrency,
  formatTimestamp,
  getInitials,
  LIMITS,
} from '../lib/constants';
import { db } from '../lib/firebase';
import { getFriendlyErrorMessage, logFirestoreListenerError, OperationType } from '../lib/firestoreError';
import type { ItemNote, ListItem, ReportTarget, SharedList } from '../types/models';

export function ItemDetailModal({
  item,
  list,
  onClose,
}: {
  item: ListItem | null;
  list: SharedList | null;
  onClose: () => void;
}) {
  const { activeGroupId, profile, isAdmin, blockedUids, colors, showToast } = useApp();
  const [allNotes, setNotes] = useState<ItemNote[]>([]);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingItem, setEditingItem] = useState(false);
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [locationUrl, setLocationUrl] = useState('');

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setQuantity(item.quantity ?? '');
    setPrice(item.price !== undefined ? String(item.price) : '');
    setDueDate(item.dueDate ?? '');
    setLocationUrl(item.locationUrl ?? '');
    setEditingItem(false);
    setEditingNoteId(null);
    setReportTarget(null);
  }, [item]);

  const itemId = item?.id;
  useEffect(() => {
    if (!activeGroupId || !itemId) {
      setNotes([]);
      return;
    }
    const notesPath = `groups/${activeGroupId}/items/${itemId}/notes`;
    const unsub = onSnapshot(
      query(collection(db, notesPath), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => {
        setNotes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ItemNote, 'id'>) })));
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, notesPath);
      },
    );
    return unsub;
  }, [activeGroupId, itemId]);

  if (!item || !list || !activeGroupId || !profile) return null;

  const notes = allNotes.filter((note) => !blockedUids.has(note.userId));
  const itemPath = `groups/${activeGroupId}/items/${item.id}`;

  const closeReport = () => {
    setReportTarget(null);
    // Maddeyi ekleyen kişi engellendiyse madde artık gizlidir.
    if (blockedUids.has(item.createdBy)) onClose();
  };

  const handleSaveDetails = async () => {
    setBusy(true);
    try {
      const parsedPrice = price.trim() ? Number(price.replace(',', '.')) : undefined;
      await updateListItem(activeGroupId, item.id, {
        title,
        quantity,
        price: parsedPrice,
        dueDate,
        assignedToUid: item.assignedToUid,
        assignedToName: item.assignedToName,
        locationUrl,
        category: item.category,
        platform: item.platform,
      });
      setEditingItem(false);
      showToast('Madde güncellendi.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteItem = () => {
    Alert.alert('Maddeyi Sil', `"${item.title}" maddesini silmek istediğinize emin misiniz?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteListItem(activeGroupId, item.id);
            showToast('Madde silindi.', 'info');
            onClose();
          } catch (err) {
            showToast(getFriendlyErrorMessage(err), 'error');
          }
        },
      },
    ]);
  };

  const handleAddNote = async () => {
    if (!newNote.trim()) return;
    setBusy(true);
    try {
      await addItemNote(activeGroupId, item.id, profile, newNote);
      setNewNote('');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNoteEdit = async (noteId: string) => {
    if (!editingNoteText.trim()) return;
    setBusy(true);
    try {
      await updateItemNote(activeGroupId, item.id, noteId, editingNoteText);
      setEditingNoteId(null);
      setEditingNoteText('');
      showToast('Not güncellendi.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await deleteItemNote(activeGroupId, item.id, noteId);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  return (
    <Modal visible={Boolean(item)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardSheet>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: colors.textSubtle }]}>
                {list.title} · {item.createdByName}
              </Text>
              <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll} contentContainerStyle={{ paddingBottom: 20 }}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: colors.textSubtle }]}>Detaylar</Text>
              {!editingItem ? (
                <Pressable onPress={() => setEditingItem(true)} style={styles.editLink}>
                  <Pencil size={14} color={colors.accent} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accent }}>Düzenle</Text>
                </Pressable>
              ) : null}
            </View>

            {editingItem ? (
              <View style={[styles.editBox, { backgroundColor: colors.canvas }]}>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  maxLength={LIMITS.itemTitleMax}
                  placeholder="Başlık"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                />
                <View style={styles.row2}>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    placeholder="Miktar"
                    placeholderTextColor={colors.textSubtle}
                    style={[styles.input, { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                  />
                  <TextInput
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="decimal-pad"
                    placeholder="Fiyat (TL)"
                    placeholderTextColor={colors.textSubtle}
                    style={[styles.input, { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                  />
                </View>
                <TextInput
                  value={dueDate}
                  onChangeText={setDueDate}
                  placeholder="Son tarih (YYYY-AA-GG)"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                />
                <TextInput
                  value={locationUrl}
                  onChangeText={setLocationUrl}
                  autoCapitalize="none"
                  placeholder="Konum linki (https://...)"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
                />
                <View style={styles.rowEnd}>
                  <Pressable onPress={() => setEditingItem(false)} style={styles.cancelSmall}>
                    <Text style={{ fontSize: 13, color: colors.textMuted }}>Vazgeç</Text>
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={handleSaveDetails}
                    style={[styles.saveSmall, { backgroundColor: colors.accent }]}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accentText }}>Kaydet</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.detailsWrap}>
                {item.quantity ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Miktar: {item.quantity}</Text>
                ) : null}
                {item.price !== undefined ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Fiyat: {formatCurrency(item.price)}</Text>
                ) : null}
                {item.dueDate ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Son tarih: {item.dueDate}</Text>
                ) : null}
                {item.assignedToName ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Sorumlu: {item.assignedToName}</Text>
                ) : null}
                {item.category ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Kategori: {item.category}</Text>
                ) : null}
                {item.platform ? (
                  <Text style={[styles.detailText, { color: colors.textMuted }]}>Platform: {item.platform}</Text>
                ) : null}
                {item.locationUrl ? (
                  <Pressable
                    onPress={() => void Linking.openURL(item.locationUrl!)}
                    style={styles.linkRow}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.accent }}>Konumu aç</Text>
                    <ExternalLink size={14} color={colors.accent} />
                  </Pressable>
                ) : null}
              </View>
            )}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.sectionLabel, { color: colors.textSubtle, marginBottom: 10 }]}>
              Aile Notları ({notes.length})
            </Text>

            {notes.length === 0 ? (
              <Text style={[styles.emptyNotes, { color: colors.textSubtle }]}>
                Bu maddeye henüz not eklenmemiş.
              </Text>
            ) : (
              notes.map((note) => {
                const canEdit = note.userId === profile.uid;
                const canDelete = canEdit || isAdmin;
                const isEditing = editingNoteId === note.id;

                return (
                  <View key={note.id} style={[styles.noteCard, { backgroundColor: colors.canvas }]}>
                    <View style={styles.noteHeader}>
                      <View style={styles.noteAuthorRow}>
                        <View style={[styles.noteAvatar, { backgroundColor: colors.accentSoft }]}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.accent }}>
                            {getInitials(note.authorName)}
                          </Text>
                        </View>
                        <Text style={[styles.noteMeta, { color: colors.textSubtle }]} numberOfLines={1}>
                          <Text style={{ fontWeight: '600', color: colors.text }}>{note.authorName}</Text>
                          {' · '}
                          {formatTimestamp(note.createdAt)}
                        </Text>
                      </View>
                      {!isEditing ? (
                        <View style={styles.noteActions}>
                          {canEdit ? (
                            <Pressable
                              onPress={() => {
                                setEditingNoteId(note.id);
                                setEditingNoteText(note.content);
                              }}
                              style={styles.smallIconBtn}
                            >
                              <Pencil size={14} color={colors.textSubtle} />
                            </Pressable>
                          ) : null}
                          {canEdit ? null : (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Notu bildir"
                              onPress={() =>
                                setReportTarget({
                                  type: 'note',
                                  uid: note.userId,
                                  name: note.authorName,
                                  groupId: activeGroupId,
                                  path: `${itemPath}/notes/${note.id}`,
                                  content: note.content,
                                })
                              }
                              style={styles.smallIconBtn}
                            >
                              <Flag size={14} color={colors.textSubtle} />
                            </Pressable>
                          )}
                          {canDelete ? (
                            <Pressable onPress={() => handleDeleteNote(note.id)} style={styles.smallIconBtn}>
                              <Trash2 size={14} color={colors.danger} />
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                    </View>

                    {isEditing ? (
                      <View style={{ marginTop: 8, gap: 8 }}>
                        <TextInput
                          value={editingNoteText}
                          onChangeText={setEditingNoteText}
                          multiline
                          style={[
                            styles.input,
                            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text, minHeight: 64 },
                          ]}
                        />
                        <View style={styles.rowEnd}>
                          <Pressable onPress={() => setEditingNoteId(null)} style={styles.cancelSmall}>
                            <Text style={{ fontSize: 12, color: colors.textMuted }}>İptal</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleSaveNoteEdit(note.id)}
                            style={[styles.saveSmall, { backgroundColor: colors.accent }]}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.accentText }}>Kaydet</Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <Text style={[styles.noteBody, { color: colors.text }]}>{note.content}</Text>
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Düzenlerken klavyeyle birlikte form alanına yer kalsın */}
          {editingItem ? null : (
            <View style={[styles.composerWrap, { borderTopColor: colors.border }]}>
              <View style={styles.composerRow}>
                <TextInput
                  value={newNote}
                  onChangeText={setNewNote}
                  maxLength={LIMITS.noteContentMax}
                  placeholder="Not ekleyin..."
                  placeholderTextColor={colors.textSubtle}
                  style={[
                    styles.composerInput,
                    { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text },
                  ]}
                />
                <Pressable
                  disabled={busy || !newNote.trim()}
                  onPress={handleAddNote}
                  style={[
                    styles.sendBtn,
                    { backgroundColor: colors.accent, opacity: busy || !newNote.trim() ? 0.5 : 1 },
                  ]}
                >
                  <Send size={18} color={colors.accentText} />
                </Pressable>
              </View>
              <View style={styles.itemActions}>
                {item.createdBy === profile.uid ? null : (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() =>
                      setReportTarget({
                        type: 'item',
                        uid: item.createdBy,
                        name: item.createdByName,
                        groupId: activeGroupId,
                        path: itemPath,
                        content: item.title,
                      })
                    }
                    style={styles.itemAction}
                  >
                    <Flag size={14} color={colors.textMuted} />
                    <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '500' }}>Maddeyi bildir</Text>
                  </Pressable>
                )}
                <Pressable hitSlop={8} onPress={handleDeleteItem} style={styles.itemAction}>
                  <Trash2 size={14} color={colors.danger} />
                  <Text style={{ fontSize: 12, color: colors.danger, fontWeight: '500' }}>Maddeyi sil</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </KeyboardSheet>
      <ReportModal target={reportTarget} onClose={closeReport} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexShrink: 1,
    height: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 6 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  meta: { fontSize: 12 },
  title: { fontSize: 18, fontWeight: '700', marginTop: 2 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1, paddingHorizontal: 20, paddingTop: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionLabel: { fontSize: 12, fontWeight: '700' },
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editBox: { padding: 12, borderRadius: 14, gap: 10 },
  row2: { flexDirection: 'row', gap: 8 },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14 },
  rowEnd: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, alignItems: 'center' },
  cancelSmall: { paddingHorizontal: 10, paddingVertical: 8 },
  saveSmall: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  detailsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  detailText: { fontSize: 14 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 18 },
  emptyNotes: { fontSize: 13, paddingVertical: 8 },
  noteCard: { borderRadius: 14, padding: 12, marginBottom: 10 },
  noteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  noteAvatar: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  noteMeta: { fontSize: 12, flex: 1 },
  noteActions: { flexDirection: 'row', gap: 4 },
  smallIconBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  noteBody: { fontSize: 14, lineHeight: 20, marginTop: 8 },
  composerWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, borderTopWidth: StyleSheet.hairlineWidth },
  composerRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  composerInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginTop: 8 },
  itemAction: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
