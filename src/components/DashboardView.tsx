import { useMemo } from 'react';
import { ArrowRight, Check, MessageSquare, Plus, Users } from 'lucide-react';
import {
  formatCurrency,
  formatMonthLabel,
  getCategoryBarColor,
  LIST_TYPES,
} from '../lib/constants';
import type {
  Expense,
  GroupMember,
  ListItem,
  SharedList,
  UserMembership,
  UserPrivate,
} from '../types/models';
import { ListIcon } from './ListIcon';

interface DashboardViewProps {
  profile: UserPrivate;
  activeGroupName: string | null;
  pendingInvites: UserMembership[];
  members: GroupMember[];
  lists: SharedList[];
  items: ListItem[];
  expenses: Expense[];
  activeMonth: string;
  onGoToLists: (listId?: string) => void;
  onGoToExpenses: () => void;
  onGoToFamily: () => void;
  onOpenCreateGroup: () => void;
  onOpenItem: (item: ListItem) => void;
  onToggleItem: (item: ListItem) => void;
}

export function DashboardView({
  profile,
  activeGroupName,
  pendingInvites,
  members,
  lists,
  items,
  expenses,
  activeMonth,
  onGoToLists,
  onGoToExpenses,
  onGoToFamily,
  onOpenCreateGroup,
  onOpenItem,
  onToggleItem,
}: DashboardViewProps) {
  const acceptedCount = members.filter((m) => m.status === 'accepted').length;
  const openItems = useMemo(() => items.filter((i) => !i.isCompleted), [items]);
  const listMap = useMemo(() => new Map(lists.map((l) => [l.id, l])), [lists]);

  const totalSpend = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses],
  );

  const categoryBreakdown = useMemo(() => {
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

  const recentItems = useMemo(() => items.slice(0, 6), [items]);

  if (!activeGroupName) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Merhaba, {profile.fullName.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Ortak listeler ve harcama takibi için bir aile grubu oluşturun veya bekleyen daveti kabul edin.
          </p>
        </div>

        {pendingInvites.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {pendingInvites.length} bekleyen aile davetiniz var
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {pendingInvites.map((i) => i.groupName).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToFamily}
              className="min-h-[42px] px-4 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium flex items-center gap-1.5"
            >
              <span>Davetleri Gör</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="rounded-3xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-8 sm:p-10 text-center max-w-xl">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0D7A6E] dark:text-[#2DD4BF] flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 mt-4">
            İlk aile grubunuzu kurun
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            Alınacaklar, Yapılacaklar, Gidilecek Yerler ve İzlenecekler listeleri sizin için hazır oluşturulur.
          </p>
          <button
            type="button"
            onClick={onOpenCreateGroup}
            className="mt-6 min-h-[46px] px-6 rounded-xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Aile Grubu Oluştur</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {activeGroupName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 capitalize">
            {formatMonthLabel(activeMonth)} özeti
          </p>
        </div>
      </div>

      {pendingInvites.length > 0 && (
        <button
          type="button"
          onClick={onGoToFamily}
          className="w-full rounded-2xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-900 px-4 py-3 flex items-center justify-between gap-3 text-left"
        >
          <span className="text-sm text-teal-900 dark:text-teal-100 font-medium">
            {pendingInvites.length} yeni aile grubu davetiniz bekliyor
          </span>
          <span className="text-xs font-medium text-[#0D7A6E] dark:text-[#2DD4BF] whitespace-nowrap">
            İncele →
          </span>
        </button>
      )}

      {/* 3-Column KPI row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={onGoToExpenses}
          className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 text-left hover:border-[#0D7A6E]/40 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Bu Ay Harcama</p>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {formatCurrency(totalSpend)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {expenses.length} harcama kaydı
          </p>
        </button>

        <button
          type="button"
          onClick={() => onGoToLists()}
          className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 text-left hover:border-[#0D7A6E]/40 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Bekleyen Maddeler</p>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {openItems.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {lists.length} ortak liste
          </p>
        </button>

        <button
          type="button"
          onClick={onGoToFamily}
          className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 text-left hover:border-[#0D7A6E]/40 transition-colors"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Aile Üyeleri</p>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {acceptedCount}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            @{profile.username}
          </p>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Recent shared items */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38]">
          <div className="px-5 py-4 border-b border-[#E4E9F0] dark:border-[#222B38] flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Son Eklenen Maddeler
            </h2>
            <button
              type="button"
              onClick={() => onGoToLists()}
              className="text-xs font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
            >
              Tüm listeler
            </button>
          </div>

          <div className="divide-y divide-[#E4E9F0] dark:divide-[#222B38]">
            {recentItems.map((item) => {
              const parentList = listMap.get(item.listId);
              return (
                <div
                  key={item.id}
                  className="px-4 py-3 flex items-center gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onToggleItem(item)}
                    aria-label="Durumu değiştir"
                    className="min-h-[40px] min-w-[40px] -ml-1 flex items-center justify-center shrink-0"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                        item.isCompleted
                          ? 'bg-[#0D7A6E] border-[#0D7A6E] text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.isCompleted && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p
                      className={`text-sm font-medium truncate ${
                        item.isCompleted
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {parentList?.title || 'Liste'} · {item.createdByName}
                      {item.quantity ? ` · ${item.quantity}` : ''}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="min-h-[34px] px-2 rounded-lg text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 tabular-nums shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{item.noteCount}</span>
                  </button>
                </div>
              );
            })}

            {recentItems.length === 0 && (
              <div className="py-10 px-5 text-center text-sm text-slate-500 dark:text-slate-400">
                Henüz liste maddesi eklenmemiş. Sağ alttaki + düğmesiyle hızlıca başlayın.
              </div>
            )}
          </div>
        </section>

        {/* Right column: Expense breakdown + quick lists */}
        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Harcama Özeti
              </h2>
              <button
                type="button"
                onClick={onGoToExpenses}
                className="text-xs font-medium text-[#0D7A6E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
              >
                Detaylar
              </button>
            </div>

            {categoryBreakdown.length > 0 ? (
              <div className="space-y-3">
                {categoryBreakdown.map((cat) => (
                  <div key={cat.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-slate-600 dark:text-slate-400 truncate">{cat.name}</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {formatCurrency(cat.sum)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F6F8FA] dark:bg-[#0B0F14] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${getCategoryBarColor(cat.name)}`}
                        style={{ width: `${Math.max(cat.percent, 3)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Bu ay için henüz harcama kaydı bulunmuyor.
              </p>
            )}
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Hızlı Geçiş
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {lists.slice(0, 4).map((list) => {
                const meta = LIST_TYPES[list.type] ?? LIST_TYPES.custom;
                const openCount = items.filter(
                  (i) => i.listId === list.id && !i.isCompleted,
                ).length;
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => onGoToLists(list.id)}
                    className="rounded-xl border border-[#E4E9F0] dark:border-[#222B38] hover:border-[#0D7A6E]/40 p-3 text-left flex flex-col gap-2 transition-colors"
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${meta.bgClass} ${meta.accentClass}`}>
                      <ListIcon name={list.icon} className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {list.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {openCount} bekleyen
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
