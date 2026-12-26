import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { createExpense, createListItem } from '../lib/api';
import { EXPENSE_CATEGORIES, getTodayDateStr, LIMITS } from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { GroupMember, SharedList, UserPrivate } from '../types/models';

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  profile: UserPrivate;
  lists: SharedList[];
  members: GroupMember[];
  defaultTab?: 'item' | 'expense';
  defaultListId?: string | null;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function QuickAddModal({
  open,
  onClose,
  groupId,
  profile,
  lists,
  members,
  defaultTab = 'item',
  defaultListId,
  onToast,
}: QuickAddModalProps) {
  const [tab, setTab] = useState<'item' | 'expense'>(defaultTab);
  const [listId, setListId] = useState(defaultListId || lists[0]?.id || '');
  const [itemTitle, setItemTitle] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');

  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState<string>('Market');
  const [expDesc, setExpDesc] = useState('');
  const [expPayerUid, setExpPayerUid] = useState(profile.uid);
  const [expDate, setExpDate] = useState(getTodayDateStr());

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
      setListId(defaultListId || lists[0]?.id || '');
      setExpPayerUid(profile.uid);
      setError('');
    }
  }, [open, defaultTab, defaultListId, lists, profile.uid]);

  if (!open) return null;

  const acceptedMembers = members.filter((m) => m.status === 'accepted');
  const effectiveListId = listId && lists.some((l) => l.id === listId) ? listId : lists[0]?.id || '';

  const handleSubmitItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveListId) {
      setError('Önce bir liste oluşturmalısınız.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const parsedPrice = price.trim() ? Number(price.replace(',', '.')) : undefined;
      await createListItem(groupId, profile, {
        listId: effectiveListId,
        title: itemTitle,
        quantity,
        price: parsedPrice,
      });
      setItemTitle('');
      setQuantity('');
      setPrice('');
      onToast('Listeye eklendi.', 'success');
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitExpense = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(expAmount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Lütfen geçerli bir tutar girin.');
      return;
    }
    const payer = acceptedMembers.find((m) => m.uid === expPayerUid) ?? {
      uid: profile.uid,
      fullName: profile.fullName,
    };
    setBusy(true);
    try {
      await createExpense(groupId, profile.uid, {
        userId: payer.uid,
        payerName: payer.fullName,
        amount: num,
        category: expCategory,
        description: expDesc,
        date: expDate,
      });
      setExpAmount('');
      setExpDesc('');
      onToast('Harcama kaydedildi.', 'success');
      onClose();
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Hızlı Ekle
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] mb-5">
          <button
            type="button"
            onClick={() => {
              setTab('item');
              setError('');
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'item'
                ? 'bg-white dark:bg-[#131922] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Liste Maddesi
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('expense');
              setError('');
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              tab === 'expense'
                ? 'bg-white dark:bg-[#131922] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Harcama
          </button>
        </div>

        {tab === 'item' ? (
          <form onSubmit={handleSubmitItem} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Liste
              </label>
              <select
                value={effectiveListId}
                onChange={(e) => setListId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
              >
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Başlık
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={LIMITS.itemTitleMax}
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="Örn: Tam yağlı peynir, Elektrik faturası..."
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Miktar (ops.)
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.quantityMax}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="1 kg"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Tahmini TL (ops.)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
            </div>
            {error && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium disabled:opacity-60"
            >
              {busy ? 'Ekleniyor...' : 'Listeye Ekle'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitExpense} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Tutar (TL)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  autoFocus
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Kategori
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Açıklama
              </label>
              <input
                type="text"
                maxLength={LIMITS.expenseDescMax}
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Örn: Haftalık market alışverişi"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Ödeyen Kişi
                </label>
                <select
                  value={expPayerUid}
                  onChange={(e) => setExpPayerUid(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                >
                  {acceptedMembers.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Tarih
                </label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            {error && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium disabled:opacity-60"
            >
              {busy ? 'Kaydediliyor...' : 'Harcamayı Kaydet'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
