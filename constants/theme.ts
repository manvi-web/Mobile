/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

/**
 * ── Numen design system ───────────────────────────────────────────────────────
 * Mirrors the Numen web app (Golden FE) so the mobile app shares its UI/UX.
 * Sourced from the website's variables.scss + component styles (premium light
 * gradient header, #004264 / #1557c0 brand, status pill palette, etc.).
 */
export const Numen = {
  color: {
    // Brand
    brandBlue: '#1557c0', // "Numen" wordmark / links
    primary: '#004264', // primary buttons / dark brand
    accent: '#18c3f7', // Clovertex accent
    accentDeep: '#045a78',

    // Surfaces
    page: '#eef3fa', // app background
    surface: '#ffffff', // cards
    surfaceAlt: '#f8fbff', // subtle raised
    surfaceMuted: '#f4f9ff',

    // Text
    heading: '#06243f',
    text: '#12263a',
    textMuted: '#4a627a',
    textSubtle: '#656565',
    textFaint: '#7b8794',

    // Lines
    border: '#e8e8e8',
    borderSoft: '#e6f0fa',
    borderHair: 'rgba(0,66,100,0.08)',

    // Feedback
    success: '#22a06b',
    danger: '#b42318',
    white: '#ffffff',
  },

  // Premium light header gradient (matches web `premiumHeaderBackground`).
  headerGradient: ['#f8fbff', '#eef6ff', '#e6f7ff'] as const,
  // Assistant/hero accent gradient.
  accentGradient: ['#18c3f7', '#1557c0'] as const,

  // Instance status pill palette (matches web getStatusStyle()).
  status: {
    running: { bg: '#deedff', fg: '#12263a' },
    idle: { bg: '#e8e8e8', fg: '#091e42' },
    stopped: { bg: '#fadbd8', fg: '#661a1a' },
    terminated: { bg: '#f4e3dc', fg: '#71170e' },
    failed: { bg: '#faeecb', fg: '#723c0d' },
    inProgress: { bg: '#e6f5eb', fg: '#245b37' },
  } as Record<string, { bg: string; fg: string }>,

  radius: { sm: 8, md: 12, lg: 14, xl: 18, pill: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 },

  font: {
    h1: 26,
    h2: 20,
    h3: 17,
    body: 14,
    small: 13,
    tiny: 12,
    weightRegular: '400' as const,
    weightMedium: '600' as const,
    weightBold: '700' as const,
    weightHeavy: '800' as const,
  },

  shadow: {
    card: {
      shadowColor: '#0f172a',
      shadowOpacity: 0.08,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 3,
    },
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
