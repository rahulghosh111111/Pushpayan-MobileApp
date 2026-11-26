// Colours, fonts and sizes shared by every screen.
// Pushpayan Nursery brand colours, the same as the website's tailwind.config.ts:
//   forest[600]      #1E4D3B  Deep Forest Green — top bars, headings, primary buttons
//   terracotta[500]  #C86D51  Warm Terracotta   — Buy now / Pay buttons, badges, prices
//   #D1FAE5  Mint (page background)    #E8EFEA  Sage Tint (product cards)    #F8F9F6  behind the logo

export const forest = {
  50: '#E8EFEA', 100: '#D3E3D8', 200: '#A8C9B5', 300: '#79AB90', 400: '#4E8C6F',
  500: '#2F6C53', 600: '#1E4D3B', 700: '#193F31', 800: '#143327', 900: '#0F271E', 950: '#0A1B15',
} as const;

export const terracotta = {
  50: '#FBF2EF', 100: '#F6E2DA', 200: '#ECC3B4', 300: '#E0A089', 400: '#D4846A',
  500: '#C86D51', 600: '#B0583D', 700: '#8F4632', 800: '#6E3728', 900: '#4F281E', 950: '#2E1711',
} as const;

export interface ThemeColors {
  background: string; card: string; cardAlt: string; border: string;
  text: string; textMuted: string; textFaint: string; heading: string;
  // primary = filled green (buttons, chips); primaryText = green used for text, borders and spinners
  primary: string; primaryPressed: string; primaryText: string; primarySoft: string; primarySoftText: string; onPrimary: string;
  accent: string; accentPressed: string; accentSoft: string; accentSoftText: string; accentText: string; onAccent: string;
  productCard: string; productBorder: string; imageBg: string;
  gold: string; goldSoft: string;
  danger: string; dangerSoft: string;
  warning: string; warningSoft: string;
  info: string; infoSoft: string;
  overlay: string; brandDark: string; onBrand: string; onBrandMuted: string;
}

export const lightColors: ThemeColors = {
  background: '#D1FAE5', card: '#ffffff', cardAlt: '#F1F4F1', border: '#E1E7E2',
  text: '#111827', textMuted: '#6b7280', textFaint: '#9ca3af', heading: forest[600],
  primary: forest[600], primaryPressed: forest[700], primaryText: forest[600], primarySoft: forest[50], primarySoftText: forest[700], onPrimary: '#ffffff',
  accent: terracotta[500], accentPressed: terracotta[600], accentSoft: terracotta[100], accentSoftText: terracotta[800], accentText: terracotta[600], onAccent: '#ffffff',
  productCard: forest[50], productBorder: forest[100], imageBg: forest[100],
  gold: '#b8961e', goldSoft: '#fdf6e3',
  danger: '#dc2626', dangerSoft: '#fee2e2',
  warning: '#b45309', warningSoft: '#fef3c7',
  info: '#1d4ed8', infoSoft: '#dbeafe',
  overlay: 'rgba(0,0,0,0.45)', brandDark: forest[600], onBrand: '#ffffff', onBrandMuted: 'rgba(211,227,216,0.7)',
};

export const darkColors: ThemeColors = {
  background: '#030712', card: '#111827', cardAlt: '#1f2937', border: '#1f2937',
  text: '#f3f4f6', textMuted: '#9ca3af', textFaint: '#6b7280', heading: '#f3f4f6',
  primary: forest[600], primaryPressed: forest[700], primaryText: forest[400], primarySoft: forest[900], primarySoftText: forest[200], onPrimary: '#ffffff',
  accent: terracotta[500], accentPressed: terracotta[600], accentSoft: terracotta[900], accentSoftText: terracotta[100], accentText: terracotta[400], onAccent: '#ffffff',
  productCard: '#111827', productBorder: '#374151', imageBg: forest[950],
  gold: '#d4a847', goldSoft: '#2a2310',
  danger: '#f87171', dangerSoft: '#3b0d0d',
  warning: '#fbbf24', warningSoft: '#3a2405',
  info: '#93c5fd', infoSoft: '#172554',
  overlay: 'rgba(0,0,0,0.6)', brandDark: forest[950], onBrand: '#ffffff', onBrandMuted: 'rgba(211,227,216,0.7)',
};

// Names exported by @expo-google-fonts (loaded in src/app/_layout.tsx)
export const fonts = {
  regular:  'DMSans_400Regular',
  medium:   'DMSans_500Medium',
  semibold: 'DMSans_600SemiBold',
  bold:     'DMSans_700Bold',
  display:  'DMSerifDisplay_400Regular',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const space  = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
