import type { ListType } from '../types/models';

export const SUPPORT_URL = 'https://colist-enesdongez.web.app';
export const PRIVACY_URL = `${SUPPORT_URL}/gizlilik`;
export const RULES_URL = `${SUPPORT_URL}/kurallar`;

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
  reportDetailsMax: 500,
  maxAmount: 100000000,
} as const;

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
export const URL_REGEX = /^https?:\/\/.*/;

export const LIST_TYPES: Record<
  ListType,
  { type: ListType; label: string; shortLabel: string; defaultIcon: string }
> = {
  shopping: { type: 'shopping', label: 'Alınacaklar', shortLabel: 'Alışveriş', defaultIcon: 'shopping-cart' },
  todo: { type: 'todo', label: 'Yapılacaklar', shortLabel: 'Görev', defaultIcon: 'check-square' },
  places: { type: 'places', label: 'Gidilecek Yerler', shortLabel: 'Mekan', defaultIcon: 'map-pin' },
  watch: { type: 'watch', label: 'İzlenecekler & Okunacaklar', shortLabel: 'Medya', defaultIcon: 'tv' },
  custom: { type: 'custom', label: 'Özel Liste', shortLabel: 'Özel', defaultIcon: 'list' },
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

const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export function formatCurrency(amount: number): string {
  const fixed = amount % 1 === 0 ? Math.round(amount).toString() : amount.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const withDots = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart ? `₺${withDots},${decPart}` : `₺${withDots}`;
}

export function getTodayDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
  return `${TR_MONTHS[(m - 1 + 12) % 12]} ${y}`;
}

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  return `${parts[2]} ${TR_MONTHS[(parts[1] - 1 + 12) % 12]?.slice(0, 3) ?? ''}`;
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Az önce';
  const d = ts.toDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]?.slice(0, 3) ?? ''} ${hh}:${mm}`;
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
