import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { EXPENSE_CATEGORIES, getTodayDateStr, LIMITS } from '../lib/constants';
import type { GroupMember, ListItem, UserPrivate } from '../types/models';

interface CompleteExpenseModalProps {
  item: ListItem | null;
  profile: UserPrivate;
  members: GroupMember[];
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
}

export function CompleteExpenseModal({
  item,
  profile,
  members,
  onClose,
  onConfirm,
}: CompleteExpenseModalProps) {
  const [amount, setAmount] = useState(item?.price !== undefined ? String(item.price) : '');
  const [category, setCategory] = useState<string>('Market');
  const [payerUid, setPayerUid] = useState(profile.uid);
  const [date, setDate] = useState(getTodayDateStr());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (item) {
      setAmount(item.price !== undefined ? String(item.price) : '');
      setCategory('Market');
      setPayerUid(profile.uid);
      setDate(getTodayDateStr());
      setError('');
    }
  }, [item, profile.uid]);

  if (!item) return null;

  const acceptedMembers = members.filter((m) => m.status === 'accepted');

  const handleSaveExpense = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Lütfen 0’dan büyük bir tutar girin veya harcama girmeden tamamlayın.');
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Ne kadar harcandı?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {item.title} tamamlandı olarak işaretlenecek.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveExpense} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Tutar (TL)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Örn: 185"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Ödeyen Kişi
              </label>
              <select
                value={payerUid}
                onChange={(e) => setPayerUid(e.target.value)}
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
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleSkip}
              className="flex-1 min-h-[44px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Tutar Girmeden Tamamla
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {busy ? 'Kaydediliyor...' : 'Harcama Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
