export const FONTS = {
  brandSemiBold: 'Dosis_600SemiBold',
  brandBold: 'Dosis_700Bold',
} as const;

export const COLORS = {
  // Philowins signature charcoal, vibrant yellow wordmark, warm amber, and champagne gold
  charcoalDark: '#333333',
  charcoalMid: '#404040',
  charcoalLight: '#4A4A4A',
  brandYellow: '#FCEE09',
  brandAmber: '#F59E0B',

  // Compatibility aliases preserved cleanly across secondary portals
  navyDark: '#333333',
  navySub: '#404040',
  amberAccent: '#F59E0B',
  amberCta: '#F59E0B',
  amberCtaBorder: '#D97706',
  yellowCart: '#F59E0B',

  navyPill: '#0F294A',

  goldGradientTop: '#EED47C',
  goldGradientMid: '#F5DE93',
  goldGradientBottom: '#DCBA52',
  goldBorder: '#D4B044',

  dealRed: '#E74C3C',
  dealRedBg: '#E74C3C',
  bentoBeigeBg: '#EFE2BA',
  bentoBeigeText: '#4F3E12',

  successGreen: '#16A34A',
  warningAmber: '#B45309',
  dangerRed: '#B91C1C',

  background: '#F4F4F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F8F9FA',
  border: '#E2E4E8',

  textPrimary: '#111827',
  textSecondary: '#6B7280',
  textInverse: '#FFFFFF',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;

export const RADIUS = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;
