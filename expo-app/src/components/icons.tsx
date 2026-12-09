import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { size?: number; color: string; strokeWidth?: number };

/** Einheitliche Linien-Icons (statt Emojis) */
export const Icon = {
  Home: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 11l8-7 8 7v9H4z" />
      <Path d="M10 20v-5h4v5" />
    </Svg>
  ),
  Ball: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7l4 3-1.5 4.5h-5L8 10z" />
    </Svg>
  ),
  Plus: ({ size = 24, color, strokeWidth = 3 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  Shield: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round">
      <Path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    </Svg>
  ),
  Bell: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
      <Path d="M10 21h4" />
    </Svg>
  ),
  User: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </Svg>
  ),
  Diary: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 4h11l3 3v13H5z" />
      <Path d="M9 10h6M9 14h6" />
    </Svg>
  ),
  Pitch: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Rect x={3} y={5} width={18} height={14} rx={2} />
      <Path d="M12 5v14M3 12h3M18 12h3" />
    </Svg>
  ),
  Trophy: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <Path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" />
    </Svg>
  ),
  Flame: ({ size = 18, color }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 2 1 3 3 3 3 0-3 0-5 0-7z" fill={color} />
    </Svg>
  ),
  Chevron: ({ size = 20, color, strokeWidth = 2.2 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M9 5l7 7-7 7" />
    </Svg>
  ),
  Whistle: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={9} cy={14} r={5} />
      <Path d="M13 11l8-4M12 9h9" />
    </Svg>
  ),
  Star: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </Svg>
  ),
  Timer: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={13.5} r={7.5} />
      <Path d="M12 13.5V10M10 2.5h4M12 2.5V6" />
    </Svg>
  ),
  Card: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={5} y={3} width={14} height={18} rx={2.5} />
      <Path d="M9 8h6M9 12h6M9 16h3" />
    </Svg>
  ),
  People: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" />
      <Path d="M15.5 4.8a3.5 3.5 0 010 6.4M18 14.8c1.7.8 2.9 2.5 3.5 5.2" />
    </Svg>
  ),
  Check: ({ size = 24, color, strokeWidth = 2.6 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  ),
  Play: ({ size = 24, color }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M8 5.5v13l10.5-6.5z" />
    </Svg>
  ),
  Qr: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round">
      <Rect x={3.5} y={3.5} width={6.5} height={6.5} rx={1} />
      <Rect x={14} y={3.5} width={6.5} height={6.5} rx={1} />
      <Rect x={3.5} y={14} width={6.5} height={6.5} rx={1} />
      <Path d="M14 14h2.5v2.5H14zM18 18h2.5v2.5H18zM18 14h2.5M14 18v2.5" />
    </Svg>
  ),
  Lock: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={5} y={10.5} width={14} height={10} rx={2} />
      <Path d="M8 10.5V8a4 4 0 018 0v2.5" />
    </Svg>
  ),
  ArrowUpRight: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M7 17L17 7M9 7h8v8" />
    </Svg>
  ),
  Calendar: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={4} y={5} width={16} height={15} rx={3} />
      <Path d="M4 10h16M9 3v4M15 3v4" />
    </Svg>
  ),
  Chat: ({ size = 24, color, strokeWidth = 2.5 }: P) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 5h12v9H9l-4 3v-3H4z" />
      <Path d="M16 9h4v9h-1v3l-4-3h-5v-4" />
    </Svg>
  ),
};
