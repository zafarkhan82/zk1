import '@/global.css';

import { Platform } from 'react-native';

/**
 * Go4Pro – „Royal & Navy“: ruhiger hellgrauer Grund, weiße Karten ohne Rahmen,
 * Dunkelblau (navy) für große Flächen (Spiel-Karte, Menüleiste, Kopfbereiche),
 * Royalblau für Knöpfe, Akzente und Fortschritt.
 * Hell und dunkel nutzen bewusst dieselben Werte.
 */
const rasen = {
  text: '#121A2E',
  background: '#F1F3F7',
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#E6E9F0',
  textSecondary: '#5B6478',
  border: '#E1E5EC',
  primary: '#2350D8',
  primaryText: '#FFFFFF',
  primarySoft: '#E7EDFD',
  /** Royalblau hell – Balken, Plus-Knopf, Hervorhebungen (für Text accentText nehmen) */
  accent: '#3B6CF5',
  accentText: '#1E47C2',
  danger: '#B42318',
  success: '#1E47C2',
  bar: '#FFFFFF',
  /** Dunkelblau für große Flächen */
  navy: '#0D1B3E',
  /** Royalblau für Flächen auf Dunkelblau (Keil der Spiel-Karte) */
  royal: '#2350D8',
  /** helle Schrift auf Dunkelblau für Etiketten */
  onNavySoft: '#A9BEFF',
  /** schwebende Menüleiste unten */
  navBar: '#0D1B3E',
  bronze: '#E9C9A9',
  silber: '#E3E6EA',
  gold: '#D9A92E',
  onBronze: '#4A2A10',
  onSilber: '#2B333C',
  onGold: '#2A1F00',
  bronzeText: '#8F4F1E',
  silberText: '#56616C',
  goldText: '#8A6410',
} as const;

export const Colors = { light: rasen, dark: rasen } as const;

export type ThemeColor = keyof typeof rasen;

/** Schriften: Barlow Condensed (aufrecht, sehr fett) für Titel und Zahlen, Inter für Text. */
// Im Web hängt an jeder Schrift die einfarbige Emoji-Schrift (public/index.html), damit Emojis
// flach, fett und in Textfarbe erscheinen statt bunt wie im Messenger.
const E = Platform.OS === 'web' ? 'Go4ProEmoji, ' : '';
export const Font = {
  display: `${E}BarlowCondensed_900Black`,
  displayBold: `${E}BarlowCondensed_800ExtraBold`,
  number: `${E}BarlowCondensed_800ExtraBold`,
  label: `${E}BarlowCondensed_700Bold`,
  body: `${E}Inter_400Regular`,
  medium: `${E}Inter_500Medium`,
  semibold: `${E}Inter_600SemiBold`,
  bold: `${E}Inter_700Bold`,
  black: `${E}Inter_800ExtraBold`,
  /** nur für reine Emoji-Texte */
  emoji: Platform.OS === 'web' ? 'Go4ProEmoji' : undefined,
} as const;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 640;
