import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  createListItem,
  createSharedList,
  deleteSharedList,
  toggleListItemCompleted,
} from '../lib/api';
import {
  foldTurkish,
  formatCurrency,
  formatShortDate,
  LIMITS,
  LIST_ICON_OPTIONS,
  LIST_TYPES,
  MEDIA_PLATFORMS,
  PLACE_CATEGORIES,
} from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { GroupMember, ListItem, ListType, SharedList, UserPrivate } from '../types/models';
import { ListIcon } from './ListIcon';
import { CompleteExpenseModal } from './CompleteExpenseModal';

type CompletionFilter = 'all' | 'open' | 'done';

interface ListsViewProps {
  groupId: string;
  profile: UserPrivate;
  lists: SharedList[];
  items: ListItem[];
  members: GroupMember[];
  selectedListId: string | null;
  onSelectList: (listId: string | null) => void;
  onOpenItem: (item: ListItem) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function ListsView({
  groupId,
  profile,
  lists,
  items,
  members,
  selectedListId,
  onSelectList,
  onOpenItem,
  onToast,
}: ListsViewProps) {
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<CompletionFilter>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListType, setNewListType] = useState<ListType>('custom');
  const [newListIcon, setNewListIcon] = useState<string>('list');
  const [creatingList, setCreatingList] = useState(false);
  const [confirmDeleteList, setConfirmDeleteList] = useState(false);

  // Inline add item state
  const [itemTitle, setItemTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignedToUid, setAssignedToUid] = useState('');
  const [locationUrl, setLocationUrl] = useState('');
  const [category, setCategory] = useState('');
  const [platform, setPlatform] = useState('');
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [addingItem, setAddingItem] = useState(false);

  const [expensePromptItem, setExpensePromptItem] = useState<ListItem | null>(null);

  const activeList = useMemo(
    () => lists.find((l) => l.id === selectedListId) ?? null,
    [lists, selectedListId],
  );

  const acceptedMembers = useMemo(
    () => members.filter((m) => m.status === 'accepted'),
    [members],
  );

  const itemsByList = useMemo(() => {
    const map = new Map<string, ListItem[]>();
    for (const item of items) {
      const bucket = map.get(item.listId) ?? [];
      bucket.push(item);
      map.set(item.listId, bucket);
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    if (!activeList) return [];
    const listItems = itemsByList.get(activeList.id) ?? [];
    const q = foldTurkish(searchText.trim());
    return listItems
      .filter((item) => {
        if (filter === 'open' && item.isCompleted) return false;
        if (filter === 'done' && !item.isCompleted) return false;
        if (q) {
          const hay = foldTurkish(`${item.title} ${item.quantity ?? ''} ${item.assignedToName ?? ''} ${item.category ?? ''} ${item.platform ?? ''}`);
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted));
  }, [activeList, itemsByList, searchText, filter]);

  const handleCreateList = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingList(true);
    try {
      const listId = await createSharedList(groupId, profile.uid, {
        title: newListTitle,
        type: newListType,
        icon: newListIcon,
      });
      setNewListTitle('');
      setNewListType('custom');
      setNewListIcon('list');
      setCreateOpen(false);
      onSelectList(listId);
      onToast('Yeni liste oluşturuldu.', 'success');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setCreatingList(false);
    }
  };

  const handleDeleteActiveList = async () => {
    if (!activeList) return;
    try {
      await deleteSharedList(groupId, activeList.id);
      setConfirmDeleteList(false);
      onSelectList(null);
      onToast('Liste silindi.', 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeList || !itemTitle.trim()) return;
    setAddingItem(true);
    try {
      const assignee = acceptedMembers.find((m) => m.uid === assignedToUid);
      const parsedPrice = price.trim() ? Number(price.replace(',', '.')) : undefined;
      if (parsedPrice !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
        throw new Error('Geçerli bir fiyat girin.');
      }
      await createListItem(groupId, profile, {
        listId: activeList.id,
        title: itemTitle,
        quantity,
        price: parsedPrice,
        dueDate,
        assignedToUid: assignee?.uid,
        assignedToName: assignee?.fullName,
        locationUrl,
        category,
        platform,
      });
      setItemTitle('');
      setQuantity('');
      setPrice('');
      setDueDate('');
      setAssignedToUid('');
      setLocationUrl('');
      setCategory('');
      setPlatform('');
      setShowExtraFields(false);
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    } finally {
      setAddingItem(false);
    }
  };

  const handleToggleItem = async (item: ListItem) => {
    if (!activeList) return;
    const nextDone = !item.isCompleted;
    if (nextDone && activeList.type === 'shopping') {
      setExpensePromptItem(item);
      return;
    }
    try {
      await toggleListItemCompleted(groupId, item, nextDone);
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  // List detail screen
  if (activeList) {
    const meta = LIST_TYPES[activeList.type] ?? LIST_TYPES.custom;
    const allListItems = itemsByList.get(activeList.id) ?? [];
    const doneCount = allListItems.filter((i) => i.isCompleted).length;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                onSelectList(null);
                setSearchText('');
                setFilter('all');
                setConfirmDeleteList(false);
              }}
              aria-label="Listelere dön"
              className="min-h-[42px] min-w-[42px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] bg-white dark:bg-[#131922] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                {activeList.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {meta.shortLabel} · {allListItems.length - doneCount} bekleyen · {doneCount} tamamlandı
              </p>
            </div>
          </div>

          {confirmDeleteList ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeleteActiveList}
                className="min-h-[38px] px-3 rounded-xl bg-rose-600 text-white text-xs font-medium"
              >
                Listeyi Sil
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteList(false)}
                className="min-h-[38px] px-2.5 text-xs text-slate-500"
              >
                Vazgeç
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDeleteList(true)}
              aria-label="Listeyi sil"
              className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Inline add form */}
        <form
          onSubmit={handleAddItem}
          className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-4 space-y-3"
        >
          <div className="flex gap-2">
            <input
              type="text"
              required
              maxLength={LIMITS.itemTitleMax}
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder={
                activeList.type === 'shopping'
                  ? 'Alınacak ürün ekle...'
                  : activeList.type === 'todo'
                    ? 'Yeni görev ekle...'
                    : activeList.type === 'places'
                      ? 'Mekan veya gezi noktası ekle...'
                      : activeList.type === 'watch'
                        ? 'Film, dizi veya kitap adı...'
                        : 'Yeni madde ekle...'
              }
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0D7A6E] dark:focus:border-[#2DD4BF]"
            />
            <button
              type="submit"
              disabled={addingItem || !itemTitle.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center gap-1.5 shrink-0 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Ekle</span>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowExtraFields((v) => !v)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#0D7A6E] dark:hover:text-[#2DD4BF]"
            >
              {showExtraFields ? 'Ek alanları gizle' : 'Detay ekle (miktar, tarih, sorumlu...)'}
            </button>
          </div>

          {showExtraFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {(activeList.type === 'shopping' || activeList.type === 'custom') && (
                <>
                  <input
                    type="text"
                    maxLength={LIMITS.quantityMax}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Miktar (örn: 2 paket)"
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Tahmini fiyat (TL)"
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </>
              )}

              {(activeList.type === 'todo' || activeList.type === 'custom') && (
                <>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={assignedToUid}
                    onChange={(e) => setAssignedToUid(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Kişi ata (opsiyonel)</option>
                    {acceptedMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {activeList.type === 'places' && (
                <>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Kategori seç</option>
                    {PLACE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    maxLength={LIMITS.urlMax}
                    value={locationUrl}
                    onChange={(e) => setLocationUrl(e.target.value)}
                    placeholder="Konum / harita linki (https://...)"
                    className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                  />
                </>
              )}

              {activeList.type === 'watch' && (
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 sm:col-span-2"
                >
                  <option value="">Platform seç</option>
                  {MEDIA_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </form>

        {/* Search & filter controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Liste içinde ara..."
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] shrink-0">
            {(
              [
                { id: 'all', label: 'Tümü' },
                { id: 'open', label: 'Bekleyen' },
                { id: 'done', label: 'Tamam' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === opt.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Items list */}
        <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
          {filteredItems.map((item) => {
            const details: string[] = [];
            if (item.quantity) details.push(item.quantity);
            if (item.price !== undefined) details.push(formatCurrency(item.price));
            if (item.dueDate) details.push(formatShortDate(item.dueDate));
            if (item.assignedToName) details.push(item.assignedToName);
            if (item.category) details.push(item.category);
            if (item.platform) details.push(item.platform);

            return (
              <div
                key={item.id}
                className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleToggleItem(item)}
                  aria-label={item.isCompleted ? 'Tamamlanmadı olarak işaretle' : 'Tamamlandı olarak işaretle'}
                  className={`min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center shrink-0`}
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      item.isCompleted
                        ? 'bg-[#0D7A6E] border-[#0D7A6E] text-white'
                        : 'border-slate-300 dark:border-slate-600 hover:border-[#0D7A6E]'
                    }`}
                  >
                    {item.isCompleted && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenItem(item)}
                  className="flex-1 min-w-0 text-left py-1"
                >
                  <p
                    className={`text-sm font-medium break-words ${
                      item.isCompleted
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.title}
                  </p>
                  {details.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
                      {details.join(' · ')}
                    </p>
                  )}
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {item.locationUrl && (
                    <a
                      href={item.locationUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Konumu aç"
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-[#0D7A6E] dark:hover:text-[#2DD4BF]"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="min-h-[36px] px-2 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1 tabular-nums"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{item.noteCount}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {filteredItems.length === 0 && (
            <div className="py-12 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
              {allListItems.length === 0
                ? 'Bu listede henüz madde yok. Yukarıdan ilk maddeyi ekleyin.'
                : 'Arama veya filtreye uygun madde bulunamadı.'}
            </div>
          )}
        </div>

        <CompleteExpenseModal
          item={expensePromptItem}
          profile={profile}
          members={members}
          onClose={() => setExpensePromptItem(null)}
          onConfirm={async (expenseInput) => {
            if (!expensePromptItem) return;
            await toggleListItemCompleted(groupId, expensePromptItem, true, expenseInput);
            onToast(
              expenseInput
                ? 'Madde tamamlandı ve harcama kaydedildi.'
                : 'Madde tamamlandı.',
              'success',
            );
          }}
        />
      </div>
    );
  }

  // Lists grid overview
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Listeler
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Aile grubunuzla anlık senkronize ortak listeler.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[42px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Liste</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {lists.map((list) => {
          const meta = LIST_TYPES[list.type] ?? LIST_TYPES.custom;
          const listItems = itemsByList.get(list.id) ?? [];
          const doneCount = listItems.filter((i) => i.isCompleted).length;
          const openCount = listItems.length - doneCount;

          return (
            <button
              key={list.id}
              type="button"
              onClick={() => onSelectList(list.id)}
              className="group rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] hover:border-[#0D7A6E]/40 dark:hover:border-[#2DD4BF]/40 p-5 text-left flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${meta.bgClass} ${meta.accentClass}`}>
                  <ListIcon name={list.icon} className="w-5 h-5" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors" />
              </div>

              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {list.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {meta.shortLabel} · {openCount} bekleyen · {doneCount} tamamlandı
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {lists.length === 0 && (
        <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Henüz liste oluşturulmamış. Sağ üstten ilk ortak listenizi ekleyebilirsiniz.
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Yeni Liste Oluştur
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateList} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Liste Adı
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={LIMITS.listTitleMax}
                  value={newListTitle}
                  onChange={(e) => setNewListTitle(e.target.value)}
                  placeholder="Örn: Tatil Hazırlığı"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Liste Türü
                </label>
                <select
                  value={newListType}
                  onChange={(e) => {
                    const nextType = e.target.value as ListType;
                    setNewListType(nextType);
                    setNewListIcon(LIST_TYPES[nextType].defaultIcon);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                >
                  {Object.values(LIST_TYPES).map((lt) => (
                    <option key={lt.type} value={lt.type}>
                      {lt.label} — {lt.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  İkon
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {LIST_ICON_OPTIONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setNewListIcon(iconName)}
                      className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-colors ${
                        newListIcon === iconName
                          ? 'bg-teal-50 dark:bg-teal-950/70 border-[#0D7A6E] dark:border-[#2DD4BF] text-[#0D7A6E] dark:text-[#2DD4BF]'
                          : 'bg-[#F6F8FA] dark:bg-[#0B0F14] border-[#E4E9F0] dark:border-[#222B38] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <ListIcon name={iconName} className="w-5 h-5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={creatingList || !newListTitle.trim()}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium disabled:opacity-60"
                >
                  {creatingList ? 'Oluşturuluyor...' : 'Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
