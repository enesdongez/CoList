export interface AppColors {
  canvas: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  inverseBg: string;
  inverseText: string;
  overlay: string;
}

export const LIGHT_COLORS: AppColors = {
  canvas: '#F6F8FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F6',
  border: '#E4E9F0',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  accent: '#0D7A6E',
  accentSoft: '#E6F4F2',
  accentText: '#FFFFFF',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  warning: '#B45309',
  warningSoft: '#FFFBEB',
  inverseBg: '#0F172A',
  inverseText: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.48)',
};

export const DARK_COLORS: AppColors = {
  canvas: '#0B0F14',
  surface: '#131922',
  surfaceAlt: '#1B2431',
  border: '#222B38',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  textSubtle: '#7A889B',
  accent: '#2DD4BF',
  accentSoft: '#122E2B',
  accentText: '#042F2E',
  danger: '#F87171',
  dangerSoft: '#2E1619',
  warning: '#FBBF24',
  warningSoft: '#2C2310',
  inverseBg: '#F1F5F9',
  inverseText: '#0F172A',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export function getListTypeColors(type: string, isDark: boolean): { bg: string; fg: string } {
  switch (type) {
    case 'shopping':
      return isDark ? { bg: '#112E2B', fg: '#5EEAD4' } : { bg: '#E6F4F2', fg: '#0F766E' };
    case 'todo':
      return isDark ? { bg: '#0F2537', fg: '#7DD3FC' } : { bg: '#E0F2FE', fg: '#0369A1' };
    case 'places':
      return isDark ? { bg: '#2C2310', fg: '#FCD34D' } : { bg: '#FEF3C7', fg: '#B45309' };
    case 'watch':
      return isDark ? { bg: '#1E1D3B', fg: '#A5B4FC' } : { bg: '#E0E7FF', fg: '#4338CA' };
    default:
      return isDark ? { bg: '#1B2431', fg: '#CBD5E1' } : { bg: '#EEF2F6', fg: '#334155' };
  }
}

export function getCategoryBarHex(category: string, isDark: boolean): string {
  switch (category) {
    case 'Market':
      return isDark ? '#2DD4BF' : '#0D7A6E';
    case 'Faturalar':
      return isDark ? '#38BDF8' : '#0284C7';
    case 'Yeme & İçme':
      return isDark ? '#FBBF24' : '#D97706';
    case 'Ulaşım':
      return isDark ? '#818CF8' : '#4F46E5';
    case 'Sağlık':
      return isDark ? '#FB7185' : '#E11D48';
    case 'Giyim':
      return isDark ? '#22D3EE' : '#0891B2';
    case 'Eğlence':
      return isDark ? '#A78BFA' : '#7C3AED';
    case 'Eğitim':
      return isDark ? '#34D399' : '#059669';
    default:
      return isDark ? '#94A3B8' : '#475569';
  }
}
