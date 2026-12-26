import type { ListType } from '../types/models';

export const LIMITS = {
  usernameMin: 3,
  usernameMax: 20,
  fullNameMin: 2,
  fullNameMax: 60,
  groupNameMin: 2,
  groupNameMax: 60,
  listTitleMax: 80,
  itemTitleMax: 160,
  quantityMax: 40,
  categoryMax: 40,
  platformMax: 40,
  urlMax: 500,
  noteContentMax: 2000,
  expenseDescMax: 200,
  maxAmount: 100000000,
} as const;

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
export const URL_REGEX = /^https?:\/\/.*/;

export interface ListTypeMeta {
  type: ListType;
  label: string;
  shortLabel: string;
  defaultIcon: string;
  description: string;
  accentClass: string;
  bgClass: string;
}

export const LIST_TYPES: Record<ListType, ListTypeMeta> = {
  shopping: {
    type: 'shopping',
    label: 'Alınacaklar',
    shortLabel: 'Alışveriş',
    defaultIcon: 'shopping-cart',
    description: 'Ürün, miktar ve tahmini/gerçek fiyat takibi',
    accentClass: 'text-teal-700 dark:text-teal-300',
    bgClass: 'bg-teal-50 dark:bg-teal-950/60',
  },
  todo: {
    type: 'todo',
    label: 'Yapılacaklar',
    shortLabel: 'Görev',
    defaultIcon: 'check-square',
    description: 'Son tarih ve sorumlu kişi atamalı görevler',
    accentClass: 'text-sky-700 dark:text-sky-300',
    bgClass: 'bg-sky-50 dark:bg-sky-950/60',
  },
  places: {
    type: 'places',
    label: 'Gidilecek Yerler',
    shortLabel: 'Mekan',
    defaultIcon: 'map-pin',
    description: 'Restoran, tatil ve gezi önerileri',
    accentClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/60',
  },
  watch: {
    type: 'watch',
    label: 'İzlenecekler & Okunacaklar',
    shortLabel: 'Medya',
    defaultIcon: 'tv',
    description: 'Film, dizi, kitap ve platform bilgileri',
    accentClass: 'text-indigo-700 dark:text-indigo-300',
    bgClass: 'bg-indigo-50 dark:bg-indigo-950/60',
  },
  custom: {
    type: 'custom',
    label: 'Özel Liste',
    shortLabel: 'Özel',
    defaultIcon: 'list',
    description: 'İstediğiniz ad ve ikonla kendi listeniz',
    accentClass: 'text-slate-700 dark:text-slate-300',
    bgClass: 'bg-slate-100 dark:bg-slate-800/70',
  },
};

export const LIST_ICON_OPTIONS = [
  'shopping-cart',
  'check-square',
  'map-pin',
  'tv',
  'book-open',
  'home',
  'utensils',
  'plane',
  'gift',
  'heart',
  'briefcase',
  'list',
] as const;

export const DEFAULT_LIST_SEEDS: Array<{ title: string; type: ListType; icon: string }> = [
  { title: 'Alınacaklar', type: 'shopping', icon: 'shopping-cart' },
  { title: 'Yapılacaklar', type: 'todo', icon: 'check-square' },
  { title: 'Gidilecek Yerler', type: 'places', icon: 'map-pin' },
  { title: 'İzlenecekler & Okunacaklar', type: 'watch', icon: 'tv' },
];

export const EXPENSE_CATEGORIES = [
  'Market',
  'Faturalar',
  'Yeme & İçme',
  'Ulaşım',
  'Ev & Bakım',
  'Sağlık',
  'Giyim',
  'Eğlence',
  'Eğitim',
  'Diğer',
] as const;

export const PLACE_CATEGORIES = ['Restoran', 'Kafe', 'Tatil', 'Müze / Kültür', 'Doğa', 'Diğer'] as const;

export const MEDIA_PLATFORMS = ['Netflix', 'YouTube', 'Prime Video', 'Disney+', 'Kitap', 'Sinema', 'Diğer'] as const;

export function getCategoryBarColor(category: string): string {
  switch (category) {
    case 'Market':
      return 'bg-teal-600 dark:bg-teal-400';
    case 'Faturalar':
      return 'bg-sky-600 dark:bg-sky-400';
    case 'Yeme & İçme':
      return 'bg-amber-500 dark:bg-amber-400';
    case 'Ulaşım':
      return 'bg-indigo-600 dark:bg-indigo-400';
    case 'Ev & Bakım':
      return 'bg-slate-600 dark:bg-slate-400';
    case 'Sağlık':
      return 'bg-rose-500 dark:bg-rose-400';
    case 'Giyim':
      return 'bg-cyan-600 dark:bg-cyan-400';
    case 'Eğlence':
      return 'bg-violet-600 dark:bg-violet-400';
    case 'Eğitim':
      return 'bg-emerald-600 dark:bg-emerald-400';
    default:
      return 'bg-slate-500 dark:bg-slate-400';
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getTodayDateStr(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(date);
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }).format(date);
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Az önce';
  const date = ts.toDate();
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const TR_TO_ASCII: Record<string, string> = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', I: 'i', İ: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u',
};

/** Küçük harfe çevirir ve Türkçe harfleri sadeleştirir: "SÜT", "süt" ve "sut" aynı sonucu verir. */
export function foldTurkish(input: string): string {
  return input
    .normalize('NFC')
    .replace(/[çÇğĞıIİöÖşŞüÜ]/g, (ch) => TR_TO_ASCII[ch])
    .toLowerCase();
}

function toUpperTurkish(input: string): string {
  return input.replace(/i/g, 'İ').toUpperCase();
}

export function normalizeUsername(input: string): string {
  return foldTurkish(input.trim()).replace(/^@+/, '');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Y';
  if (parts.length === 1) return toUpperTurkish(parts[0].slice(0, 2));
  return toUpperTurkish(`${parts[0][0]}${parts[parts.length - 1][0]}`);
}
