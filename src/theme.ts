import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import { Easing } from 'remotion';

export const jakarta = {fontFamily: '"Plus Jakarta Sans Variable"'};
export const mono = {fontFamily: '"JetBrains Mono Variable"'};

export const THEME = {
  colors: {
    bg: '#090D14',
    bgElevated: '#121824',
    bgCard: 'rgba(19, 25, 38, 0.92)',
    bgCardSoft: 'rgba(255, 255, 255, 0.035)',
    border: 'rgba(255, 255, 255, 0.09)',
    borderStrong: 'rgba(255, 255, 255, 0.16)',
    text: '#F8FAFC',
    textMuted: '#94A3B8',
    textDim: '#64748B',
    profit: '#10B981',
    profitSoft: 'rgba(16, 185, 129, 0.16)',
    loss: '#F43F5E',
    lossSoft: 'rgba(244, 63, 94, 0.16)',
    gold: '#F59E0B',
    goldSoft: 'rgba(245, 158, 11, 0.16)',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
  },
  fonts: {
    display: `${jakarta.fontFamily}, "Noto Sans Devanagari", system-ui, sans-serif`,
    body: `${jakarta.fontFamily}, "Noto Sans Devanagari", system-ui, sans-serif`,
    mono: `${mono.fontFamily}, ui-monospace, monospace`,
  },
  ease: {
    outExpo: Easing.bezier(0.16, 1, 0.3, 1),
    inOutCubic: Easing.bezier(0.65, 0, 0.35, 1),
    snappy: Easing.bezier(0.22, 1, 0.36, 1),
  },
  spring: {
    crisp: { damping: 16, stiffness: 180, mass: 0.7 },
    smooth: { damping: 20, stiffness: 110, mass: 0.9 },
    bouncy: { damping: 12, stiffness: 190, mass: 0.7 },
  },
} as const;
