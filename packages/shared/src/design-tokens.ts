export const FLOWBOARD_PALETTE = {
  forestPrimary: '#244B3B',
  forestDeep: '#18372C',
  sage: '#A8BDA5',
  softMint: '#DCE9DA',
  warmIvory: '#F7F6F0',
  cream: '#EFEDE3',
  mutedTeal: '#628F85',
  earthyBrown: '#8C735D',
  charcoal: '#29332E',
  white: '#FFFFFF',
} as const;

export const FLOWBOARD_THEMES = {
  light: {
    canvas: FLOWBOARD_PALETTE.warmIvory,
    surface: FLOWBOARD_PALETTE.white,
    surfaceMuted: FLOWBOARD_PALETTE.cream,
    border: '#E2E0D5',
    textPrimary: FLOWBOARD_PALETTE.charcoal,
    textSecondary: '#54615A',
    accentPrimary: FLOWBOARD_PALETTE.forestPrimary,
    accentHover: FLOWBOARD_PALETTE.forestDeep,
    accentSoft: FLOWBOARD_PALETTE.softMint,
    accentTeal: FLOWBOARD_PALETTE.mutedTeal,
    accentEarth: FLOWBOARD_PALETTE.earthyBrown,
  },
  dark: {
    canvas: '#101D18',
    surface: '#162720',
    surfaceMuted: '#18372C',
    border: '#264236',
    textPrimary: '#F2F4EF',
    textSecondary: '#A8BDA5',
    accentPrimary: '#628F85',
    accentHover: '#A8BDA5',
    accentSoft: '#1E3A2F',
    accentTeal: '#7AA89E',
    accentEarth: '#B0957D',
  },
} as const;

export const FLOWBOARD_TYPOGRAPHY = {
  sans: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  heading: "'Manrope', 'Inter', sans-serif",
  editorial: "'Instrument Serif', Georgia, serif",
} as const;

export const FLOWBOARD_RADII = {
  card: '16px',
  button: '12px',
  pill: '9999px',
  dialog: '24px',
} as const;
