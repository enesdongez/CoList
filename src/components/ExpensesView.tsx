import { useMemo, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import { createExpense, deleteExpense, updateExpense } from '../lib/api';
import {
  EXPENSE_CATEGORIES,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCategoryBarColor,
  getTodayDateStr,
  LIMITS,
  shiftMonthKey,
} from '../lib/constants';
import { getFriendlyErrorMessage } from '../lib/firestoreError';
import type { Expense, GroupMember, UserPrivate } from '../types/models';

interface ExpensesViewProps {
  groupId: string;
  profile: UserPrivate;
  members: GroupMember[];
  expenses: Expense[];
  activeMonth: string;
  isAdmin: boolean;
  onChangeMonth: (monthKey: string) => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export function ExpensesView({
  groupId,
  profile,
  members,
  expenses,
  activeMonth,
  isAdmin,
  onChangeMonth,
  onToast,
}: ExpensesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Market');
  const [description, setDescription] = useState('');
  const [payerUid, setPayerUid] = useState(profile.uid);
  const [date, setDate] = useState(getTodayDateStr());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const acceptedMembers = useMemo(
    () => members.filter((m) => m.status === 'accepted'),
    [members],
  );

  const sortedExpenses = useMemo(
    () => [...expenses].sort((a, b) => b.date.localeCompare(a.date)),
    [expenses],
  );

  const totalAmount = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses],
  );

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
      const current = map.get(e.userId) ?? { name: e.payerName, sum: 0 };
      current.sum += e.amount;
      map.set(e.userId, current);
    }
    return [...map.values()]
      .sort((a, b) => b.sum - a.sum)
      .map((entry) => ({
        ...entry,
        percent: totalAmount > 0 ? Math.round((entry.sum / totalAmount) * 100) : 0,
      }));
  }, [expenses, totalAmount]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setAmount('');
    setCategory('Market');
    setDescription('');
    setPayerUid(profile.uid);
    setDate(getTodayDateStr());
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setDescription(exp.description ?? '');
    setPayerUid(exp.userId);
    setDate(exp.date);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount.replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) {
      setError('Lütfen 0’dan büyük geçerli bir tutar girin.');
      return;
    }
    const payer = acceptedMembers.find((m) => m.uid === payerUid) ?? {
      uid: profile.uid,
      fullName: profile.fullName,
    };

    setBusy(true);
    try {
      if (editingExpense) {
        await updateExpense(groupId, editingExpense, {
          userId: payer.uid,
          payerName: payer.fullName,
          amount: num,
          category,
          description,
          date,
        });
        onToast('Harcama güncellendi.', 'success');
      } else {
        await createExpense(groupId, profile.uid, {
          userId: payer.uid,
          payerName: payer.fullName,
          amount: num,
          category,
          description,
          date,
        });
        onToast('Harcama eklendi.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (expId: string) => {
    try {
      await deleteExpense(groupId, expId);
      setConfirmDeleteId(null);
      onToast('Harcama silindi.', 'info');
    } catch (err) {
      onToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Harcamalar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Aylık aile bütçesi, kategori ve kişi bazlı dağılım.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[42px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Harcama Ekle</span>
        </button>
      </div>

      {/* Month selector + total */}
      <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Toplam Aylık Harcama
          </p>
          <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatCurrency(totalAmount)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {expenses.length} kayıt
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 bg-[#F6F8FA] dark:bg-[#0B0F14] rounded-xl p-1 self-start sm:self-center">
          <button
            type="button"
            aria-label="Önceki ay"
            onClick={() => onChangeMonth(shiftMonthKey(activeMonth, -1))}
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#131922]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-sm font-medium text-slate-900 dark:text-slate-100 capitalize whitespace-nowrap min-w-[130px] text-center">
            {formatMonthLabel(activeMonth)}
          </span>
          <button
            type="button"
            aria-label="Sonraki ay"
            onClick={() => onChangeMonth(shiftMonthKey(activeMonth, 1))}
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-[#131922]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Breakdown bars */}
      {expenses.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Kategori Dağılımı
            </h2>
            <div className="space-y-3">
              {categorySummary.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm gap-2">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{cat.name}</span>
                    <span className="text-slate-900 dark:text-slate-100 font-medium tabular-nums shrink-0">
                      {formatCurrency(cat.sum)} · %{cat.percent}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F6F8FA] dark:bg-[#0B0F14] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${getCategoryBarColor(cat.name)}`}
                      style={{ width: `${Math.max(cat.percent, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Kişi Bazlı Harcama
            </h2>
            <div className="space-y-3">
              {memberSummary.map((m) => (
                <div key={m.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm gap-2">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{m.name}</span>
                    <span className="text-slate-900 dark:text-slate-100 font-medium tabular-nums shrink-0">
                      {formatCurrency(m.sum)} · %{m.percent}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F6F8FA] dark:bg-[#0B0F14] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-slate-800 dark:bg-slate-200"
                      style={{ width: `${Math.max(m.percent, 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Expense history */}
      <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38]">
        <div className="px-5 py-4 border-b border-[#E4E9F0] dark:border-[#222B38]">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Harcama Geçmişi
          </h2>
        </div>

        <div className="divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
          {sortedExpenses.map((exp) => {
            const canModify =
              exp.createdBy === profile.uid || exp.userId === profile.uid || isAdmin;
            return (
              <div
                key={exp.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {exp.description || exp.category}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {exp.category} · {exp.payerName} · {formatShortDate(exp.date)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatCurrency(exp.amount)}
                  </span>

                  {canModify && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label="Harcamayı düzenle"
                        onClick={() => openEditModal(exp)}
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === exp.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(exp.id)}
                          className="min-h-[32px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-medium"
                        >
                          Sil
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label="Harcamayı sil"
                          onClick={() => setConfirmDeleteId(exp.id)}
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {sortedExpenses.length === 0 && (
            <div className="py-12 px-5 text-center text-sm text-slate-500 dark:text-slate-400">
              {formatMonthLabel(activeMonth)} için henüz harcama kaydı yok.
            </div>
          )}
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-6">
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingExpense ? 'Harcamayı Düzenle' : 'Yeni Harcama'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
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

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Açıklama
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.expenseDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Örn: Haftalık pazar alışverişi"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B0F14] border border-[#E4E9F0] dark:border-[#222B38] text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Harcamayı Yapan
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
                    required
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

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E4E9F0] dark:border-[#222B38] text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium disabled:opacity-60"
                >
                  {busy ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
