import { useEffect, useState, type FormEvent } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ExternalLink, Pencil, Send, Trash2, X } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  addItemNote,
  deleteItemNote,
  deleteListItem,
  updateItemNote,
  updateListItem,
} from '../lib/api';
import {
  formatTimestamp,
  getInitials,
  LIMITS,
  MEDIA_PLATFORMS,
  PLACE_CATEGORIES,
} from '../lib/constants';
import { getFriendlyErrorMessage, handleFirestoreError, OperationType } from '../lib/firestoreError';
import type { GroupMember, ItemNote, ListItem, SharedList, UserPrivate } from '../types/models';

interface ItemDetailSheetProps {
  groupId: string;
  item: ListItem | null;
  list: SharedList | null;
  profile: UserPrivate;
  members: GroupMember[];
  isAdmin: boolean;
  onClose: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function ItemDetailSheet({
  groupId,
  item,
  list,
  profile,
  members,
  isAdmin,
  onClose,
  onToast,
}: ItemDetailSheetProps) {
  const [notes, setNotes] = useState<ItemNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const [editingDetails, setEditingDetails] = useState(false);
  const [title, setTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignedToUid, setAssignedToUid] = useState('');
  const [locationUrl, setLocationUrl] = useState('');
  const [category, setCategory] = useState('');
  const [platform, setPlatform] = useState('');
  const [savingItem, setSavingItem] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const acceptedMembers = members.filter((m) => m.status === 'accepted');

  useEffect(() => {
    if (!item) return;
    setTitle(item.title);
    setQuantity(item.quantity ?? '');
    setPrice(item.price !== undefined ? String(item.price) : '');
    setDueDate(item.dueDate ?? '');
    setAssignedToUid(item.assignedToUid ?? '');
    setLocationUrl(item.locationUrl ?? '');
    setCategory(item.category ?? '');
    setPlatform(item.platform ?? '');
    setEditingDetails(false);
    setConfirmDelete(false);
    setEditingNoteId(null);
  }, [item]);

  const itemId = item?.id;
  useEffect(() => {
    if (!groupId || !itemId) {
      setNotes([]);
      return;
    }
    setNotesLoading(true);
    const notesPath = `groups/${groupId}/items/${itemId}/notes`;
    const notesQuery = query(
      collection(db, notesPath),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      notesQuery,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ItemNote, 'id'>),
        }));
        setNotes(rows);
        setNotesLoading(false);
      },
      (error) => {
        setNotesLoading(false);
        handleFirestoreError(error, OperationType.LIST, notesPath);
      },
    );
    return unsubscribe;
  }, [groupId, itemId]);

  if (!item || !list) return null;

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setSavingItem(true);
    try {
      const assignee = acceptedMembers.find((m) => m.uid === assignedToUid);
      const parsedPrice = price.trim() ? Number(price.replace(',', '.')) : undefined;
      if (parsedPrice !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
        throw new Error('Geçerli bir fiyat girin.');
      }
      await updateListItem(groupId, item.id, {
        title,
        quantity,
        price: parsedPrice,
        dueDate,
        assignedToUid: assignee?.uid,
        assignedToName: assignee?.fullName,
        locationUrl,
        category,
        platform,
      });
      setEditingDetails(false);
      onToast('Madde güncellendi.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async () => {
    setSavingItem(true);
    try {
      await deleteListItem(groupId, item.id);
      onToast('Madde silindi.', 'info');
      onClose();
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setSavingItem(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setNoteBusy(true);
    try {
      await addItemNote(groupId, item.id, profile, newNote);
      setNewNote('');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setNoteBusy(false);
    }
  };

  const handleSaveNoteEdit = async (noteId: string) => {
    if (!editingNoteContent.trim()) return;
    setNoteBusy(true);
    try {
      await updateItemNote(groupId, item.id, noteId, editingNoteContent);
      setEditingNoteId(null);
      setEditingNoteContent('');
      onToast('Not güncellendi.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setNoteBusy(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setNoteBusy(true);
    try {
      await deleteItemNote(groupId, item.id, noteId);
      onToast('Not silindi.', 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setNoteBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-end sm:justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl h-[92vh] sm:h-auto sm:max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] flex flex-col overflow-hidden">
        <div className="px-5 pt-3 pb-4 sm:py-4 border-b border-[#E4E9F0] dark:border-[#222B38]">
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {list.title} · {item.createdByName} tarafından eklendi
              </p>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-words">
                {item.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Detaylar
              </h4>
              {!editingDetails && (
                <button
                  type="button"
                  onClick={() => setEditingDetails(true)}
                  className="text-xs font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Düzenle</span>
                </button>
              )}
            </div>

            {editingDetails ? (
              <form onSubmit={handleSaveDetails} className="space-y-3 rounded-2xl bg-[#F6F8FA] dark:bg-[#0B0F14] p-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Başlık
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.itemTitleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                {(list.type === 'shopping' || list.type === 'custom') && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Miktar
                      </label>
                      <input
                        type="text"
                        maxLength={LIMITS.quantityMax}
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        placeholder="Örn: 2 adet"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Fiyat (TL)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="0"
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                      />
                    </div>
                  </div>
                )}

                {(list.type === 'todo' || list.type === 'custom') && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Son Tarih
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Sorumlu Kişi
                      </label>
                      <select
                        value={assignedToUid}
                        onChange={(e) => setAssignedToUid(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Atanmadı</option>
                        {acceptedMembers.map((m) => (
                          <option key={m.uid} value={m.uid}>
                            {m.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {list.type === 'places' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Kategori
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                      >
                        <option value="">Seçilmedi</option>
                        {PLACE_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Konum / Harita Linki
                      </label>
                      <input
                        type="url"
                        maxLength={LIMITS.urlMax}
                        value={locationUrl}
                        onChange={(e) => setLocationUrl(e.target.value)}
                        placeholder="https://maps.google.com/..."
                        className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {list.type === 'watch' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Platform
                    </label>
                    <select
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Seçilmedi</option>
                      {MEDIA_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingDetails(false)}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={savingItem}
                    className="min-h-[38px] px-4 rounded-xl bg-[#0D7A6E] text-white text-xs font-medium disabled:opacity-60"
                  >
                    {savingItem ? 'Kaydediliyor...' : 'Kaydet'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700 dark:text-slate-300">
                {item.quantity && (
                  <span>
                    <span className="text-slate-500 dark:text-slate-400">Miktar: </span>
                    {item.quantity}
                  </span>
                )}
                {item.price !== undefined && (
                  <span className="tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">Fiyat: </span>
                    {item.price.toLocaleString('tr-TR')} TL
                  </span>
                )}
                {item.dueDate && (
                  <span className="tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">Son tarih: </span>
                    {item.dueDate}
                  </span>
                )}
                {item.assignedToName && (
                  <span>
                    <span className="text-slate-500 dark:text-slate-400">Sorumlu: </span>
                    {item.assignedToName}
                  </span>
                )}
                {item.category && (
                  <span>
                    <span className="text-slate-500 dark:text-slate-400">Kategori: </span>
                    {item.category}
                  </span>
                )}
                {item.platform && (
                  <span>
                    <span className="text-slate-500 dark:text-slate-400">Platform: </span>
                    {item.platform}
                  </span>
                )}
                {item.locationUrl && (
                  <a
                    href={item.locationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Konumu aç</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {!item.quantity &&
                  item.price === undefined &&
                  !item.dueDate &&
                  !item.assignedToName &&
                  !item.category &&
                  !item.platform &&
                  !item.locationUrl && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Ek detay girilmemiş. Düzenle ile miktar, fiyat, sorumlu veya bağlantı ekleyebilirsiniz.
                    </span>
                  )}
              </div>
            )}
          </section>

          <section className="pt-5 border-t border-[#E4E9F0] dark:border-[#222B38] space-y-4">
            <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Aile Notları ({notes.length})
            </h4>

            {notesLoading ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Notlar yükleniyor...</p>
            ) : notes.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
                Bu maddeye henüz not eklenmemiş. Örn: &quot;Tam yağlı olsun&quot; veya &quot;Rezervasyon şart&quot;.
              </p>
            ) : (
              <div className="space-y-3">
                {notes.map((note) => {
                  const canEdit = note.userId === profile.uid;
                  const canDelete = canEdit || isAdmin;
                  const isEditing = editingNoteId === note.id;

                  return (
                    <div
                      key={note.id}
                      className="rounded-2xl bg-[#F6F8FA] dark:bg-[#0B0F14] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-950 text-[#0D7A6E] dark:text-[#2DD4BF] text-[10px] font-semibold flex items-center justify-center shrink-0">
                            {getInitials(note.authorName)}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {note.authorName}
                            </span>{' '}
                            · {formatTimestamp(note.createdAt)}
                          </p>
                        </div>

                        {(canEdit || canDelete) && !isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            {canEdit && (
                              <button
                                type="button"
                                aria-label="Notu düzenle"
                                onClick={() => {
                                  setEditingNoteId(note.id);
                                  setEditingNoteContent(note.content);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                disabled={noteBusy}
                                aria-label="Notu sil"
                                onClick={() => handleDeleteNote(note.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            maxLength={LIMITS.noteContentMax}
                            value={editingNoteContent}
                            onChange={(e) => setEditingNoteContent(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 resize-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="text-xs text-slate-500 px-2 py-1"
                            >
                              İptal
                            </button>
                            <button
                              type="button"
                              disabled={noteBusy}
                              onClick={() => handleSaveNoteEdit(note.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#0D7A6E] text-white text-xs font-medium"
                            >
                              Kaydet
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                          {note.content}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E4E9F0] dark:border-[#222B38] bg-white dark:bg-[#131922] space-y-2.5 pb-safe">
          <form onSubmit={handleAddNote} className="flex items-end gap-2">
            <textarea
              rows={1}
              maxLength={LIMITS.noteContentMax}
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Bu maddeye not ekleyin..."
              className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 resize-none focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
            <button
              type="submit"
              disabled={noteBusy || !newNote.trim()}
              aria-label="Not gönder"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="flex justify-end">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-600 dark:text-rose-400">Madde silinsin mi?</span>
                <button
                  type="button"
                  disabled={savingItem}
                  onClick={handleDeleteItem}
                  className="min-h-[32px] px-3 rounded-lg bg-rose-600 text-white text-xs font-medium"
                >
                  Sil
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-slate-500 px-1.5"
                >
                  Vazgeç
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Maddeyi sil</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
