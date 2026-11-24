// Colours, fonts and sizes shared by every screen.
// The green palette matches the website's tailwind.config.ts.

export const cactus = {
  50: '#f0f9ee', 100: '#ddf0da', 200: '#bce1b6', 300: '#8dcc84', 400: '#5fb054',
  500: '#3d9133', 600: '#2d7425', 700: '#265c20', 800: '#22491d', 900: '#1d3d1a',
} as const;

export interface ThemeColors {
  background: string; card: string; cardAlt: string; border: string;
  text: string; textMuted: string; textFaint: string;
  primary: string; primaryPressed: string; primarySoft: string; primarySoftText: string; onPrimary: string;
  gold: string; goldSoft: string;
  danger: string; dangerSoft: string;
  warning: string; warningSoft: string;
  info: string; infoSoft: string;
  overlay: string; brandDark: string;
}

export const lightColors: ThemeColors = {
  background: '#fafaf9', card: '#ffffff', cardAlt: '#f5f5f4', border: '#e5e7eb',
  text: '#111827', textMuted: '#6b7280', textFaint: '#9ca3af',
  primary: cactus[600], primaryPressed: cactus[700], primarySoft: cactus[50], primarySoftText: cactus[700], onPrimary: '#ffffff',
  gold: '#b8961e', goldSoft: '#fdf6e3',
  danger: '#dc2626', dangerSoft: '#fee2e2',
  warning: '#b45309', warningSoft: '#fef3c7',
  info: '#1d4ed8', infoSoft: '#dbeafe',
  overlay: 'rgba(0,0,0,0.45)', brandDark: '#1a2e1a',
};

export const darkColors: ThemeColors = {
  background: '#030712', card: '#111827', cardAlt: '#1f2937', border: '#1f2937',
  text: '#f3f4f6', textMuted: '#9ca3af', textFaint: '#6b7280',
  primary: cactus[500], primaryPressed: cactus[600], primarySoft: '#13240f', primarySoftText: cactus[300], onPrimary: '#ffffff',
  gold: '#d4a847', goldSoft: '#2a2310',
  danger: '#f87171', dangerSoft: '#3b0d0d',
  warning: '#fbbf24', warningSoft: '#3a2405',
  info: '#93c5fd', infoSoft: '#172554',
  overlay: 'rgba(0,0,0,0.6)', brandDark: '#1a2e1a',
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
