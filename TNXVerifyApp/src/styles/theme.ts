import { Appearance, ColorSchemeName } from 'react-native';
import { useSyncExternalStore } from 'react';

export type ThemeMode = 'light' | 'dark';
export const THEME_MODE_STORAGE_KEY = 'themeMode';

type Palette = {
  primary: string;
  primaryGradient: [string, string];
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  inversePrimary: string;
  primaryFixed: string;
  primaryFixedDim: string;
  onPrimaryFixed: string;
  onPrimaryFixedVariant: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  error: string;
  onError: string;
  background: string;
  surface: string;
  onBackground: string;
  onSurface: string;
  surfaceDim: string;
  surfaceBright: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurfaceVariant: string;
  surfaceVariant: string;
  surfaceTint: string;
  tnxCard: string;
  tnxText: string;
  tnxMuted: string;
  tnxBorder: string;
  outline: string;
  outlineVariant: string;
};

const lightPalette: Palette = {
  primary: '#0b3b8f',
  primaryGradient: ['#0b3b8f', '#1d74d8'],
  onPrimary: '#ffffff',
  primaryContainer: '#d7e9ff',
  onPrimaryContainer: '#06254f',
  inversePrimary: '#7cc4ff',
  primaryFixed: '#e7f2ff',
  primaryFixedDim: '#a7d3ff',
  onPrimaryFixed: '#06254f',
  onPrimaryFixedVariant: '#0b5fc4',
  secondary: '#1273c7',
  onSecondary: '#ffffff',
  secondaryContainer: '#dff1ff',
  onSecondaryContainer: '#063357',
  tertiary: '#0f9bbf',
  onTertiary: '#ffffff',
  error: '#d92d20',
  onError: '#ffffff',
  background: '#eef6ff',
  surface: '#f8fbff',
  onBackground: '#0f172a',
  onSurface: '#0f172a',
  surfaceDim: '#dbeaf9',
  surfaceBright: '#ffffff',
  surfaceContainerLowest: 'rgba(255,255,255,0.98)',
  surfaceContainerLow: 'rgba(255,255,255,0.92)',
  surfaceContainer: 'rgba(255,255,255,0.86)',
  surfaceContainerHigh: 'rgba(255,255,255,0.80)',
  surfaceContainerHighest: 'rgba(255,255,255,0.74)',
  onSurfaceVariant: '#5b708c',
  surfaceVariant: 'rgba(11, 59, 143, 0.08)',
  surfaceTint: '#1d74d8',
  tnxCard: 'rgba(255,255,255,0.80)',
  tnxText: '#0f172a',
  tnxMuted: '#5b708c',
  tnxBorder: 'rgba(11, 59, 143, 0.12)',
  outline: 'rgba(11,59,143,0.14)',
  outlineVariant: '#c8def7',
};

const darkPalette: Palette = {
  primary: '#eaf4ff',
  primaryGradient: ['#030814', '#0b3b8f'],
  onPrimary: '#06101f',
  primaryContainer: '#0e3a77',
  onPrimaryContainer: '#eaf4ff',
  inversePrimary: '#71b7ff',
  primaryFixed: 'rgba(97, 177, 255, 0.14)',
  primaryFixedDim: 'rgba(97, 177, 255, 0.26)',
  onPrimaryFixed: '#eaf4ff',
  onPrimaryFixedVariant: '#9ed0ff',
  secondary: '#71b7ff',
  onSecondary: '#071120',
  secondaryContainer: 'rgba(32, 120, 207, 0.16)',
  onSecondaryContainer: '#e7f2ff',
  tertiary: '#2dd4bf',
  onTertiary: '#04110f',
  error: '#fb7185',
  onError: '#190611',
  background: '#030814',
  surface: '#081320',
  onBackground: '#f3f8ff',
  onSurface: '#f3f8ff',
  surfaceDim: '#050c16',
  surfaceBright: '#122036',
  surfaceContainerLowest: 'rgba(9, 16, 28, 0.98)',
  surfaceContainerLow: 'rgba(11, 19, 33, 0.96)',
  surfaceContainer: 'rgba(14, 24, 40, 0.94)',
  surfaceContainerHigh: 'rgba(17, 30, 50, 0.92)',
  surfaceContainerHighest: 'rgba(22, 37, 60, 0.88)',
  onSurfaceVariant: '#a8bfd9',
  surfaceVariant: 'rgba(113, 183, 255, 0.06)',
  surfaceTint: '#1d74d8',
  tnxCard: 'rgba(10, 18, 32, 0.82)',
  tnxText: '#f3f8ff',
  tnxMuted: '#a8bfd9',
  tnxBorder: 'rgba(113, 183, 255, 0.10)',
  outline: 'rgba(113, 183, 255, 0.12)',
  outlineVariant: 'rgba(113, 183, 255, 0.08)',
};

let themeOverride: ThemeMode | null = null;
const themeListeners = new Set<() => void>();

function resolveModeFromScheme(scheme: ColorSchemeName) {
  return scheme === 'dark' ? 'dark' : 'light';
}

function notifyThemeListeners() {
  themeListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener failures
    }
  });
}

export function setThemePreference(mode: ThemeMode | null) {
  themeOverride = mode;
  try {
    (Appearance as any).setColorScheme?.(mode);
  } catch {
    // ignore unsupported runtime variants
  }
  notifyThemeListeners();
}

export function getThemePreference() {
  return themeOverride;
}

export function getResolvedThemeMode(scheme: ColorSchemeName = Appearance.getColorScheme()) {
  return themeOverride ?? resolveModeFromScheme(scheme);
}

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

export function useThemeMode() {
  return useSyncExternalStore(subscribeTheme, () => getResolvedThemeMode(), () => getResolvedThemeMode());
}

const typography = {
  display: {
    fontFamily: 'Inter_800ExtraBold',
    fontWeight: '800' as const,
    letterSpacing: -0.6,
  },
  heading: {
    fontFamily: 'Inter_800ExtraBold',
    fontWeight: '800' as const,
    letterSpacing: -0.45,
  },
  body: {
    fontFamily: 'Inter_400Regular',
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontFamily: 'Inter_600SemiBold',
    fontWeight: '600' as const,
  },
  bodySemiBold: {
    fontFamily: 'Inter_700Bold',
    fontWeight: '700' as const,
  },
  bodyBold: {
    fontFamily: 'Inter_800ExtraBold',
    fontWeight: '800' as const,
  },
};

export const spacing = {
  base: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  containerMargin: 20,
};

export const borderRadius = {
  sm: 6,
  default: 12,
  md: 18,
  lg: 24,
  xl: 32,
  full: 9999,
};

export function getTheme(mode: ThemeMode = 'light') {
  const palette = mode === 'dark' ? darkPalette : lightPalette;

  return {
    mode,
    colors: palette,
    typography,
    spacing,
    borderRadius,
  };
}

export function resolveTheme(scheme: ColorSchemeName) {
  return getTheme(getResolvedThemeMode(scheme));
}

export const lightTheme = getTheme('light');
export const darkTheme = getTheme('dark');
export const colors = new Proxy({} as Palette, {
  get(_target, prop: string) {
    const palette = getTheme(Appearance.getColorScheme() === 'dark' ? 'dark' : 'light').colors;
    return palette[prop as keyof Palette];
  },
}) as Palette;
export const typographyTokens = typography;
