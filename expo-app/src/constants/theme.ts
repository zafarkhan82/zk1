import '@/global.css';

import { Platform } from 'react-native';

/**
 * Go4Pro – „Rasen & Gold“: heller Grund (Creme), Rasengrün als Signalfarbe, Gold für Stufen.
 * Hell und dunkel nutzen bewusst dieselben Werte – die App ist immer hell und freundlich.
 */
const rasen = {
  text: '#10231A',
  background: '#F7F5F0',
  backgroundElement: '#FFFFFF',
  backgroundSelected: '#EDEAE2',
  textSecondary: '#55665C',
  border: '#E2DDD1',
  primary: '#0E7A3D',
  primaryText: '#FFFFFF',
  primarySoft: '#E3F1E8',
  accent: '#0E7A3D',
  accentText: '#0E7A3D',
  danger: '#B42318',
  success: '#0E7A3D',
  bar: '#FFFFFF',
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
