export type ArenaSkinId = 'classic_matte' | 'royal_brass' | 'obsidian_slate';

export interface ArenaSkinTheme {
  id: ArenaSkinId;
  label: string;
  bg: string;
  line: string;
  slot: string;
  surface: string;
  emz: string;
  centerLine: string;
  accent: string;
}

export const ARENA_SKIN_THEMES: Record<ArenaSkinId, ArenaSkinTheme> = {
  classic_matte: {
    id: 'classic_matte',
    label: 'Cổ Điển Matte',
    bg: '#101624',
    line: 'rgba(174, 185, 208, 0.24)',
    slot: 'rgba(174, 185, 208, 0.28)',
    surface: 'rgba(14, 21, 36, 0.56)',
    emz: 'rgba(194, 160, 97, 0.45)',
    centerLine: 'rgba(174, 185, 208, 0.18)',
    accent: '#c2a061',
  },
  royal_brass: {
    id: 'royal_brass',
    label: 'Hoàng Đồng',
    bg: '#1a150f',
    line: 'rgba(194, 160, 97, 0.52)',
    slot: 'rgba(232, 214, 164, 0.42)',
    surface: 'rgba(26, 20, 13, 0.66)',
    emz: 'rgba(232, 214, 164, 0.72)',
    centerLine: 'rgba(194, 160, 97, 0.36)',
    accent: '#e8d6a4',
  },
  obsidian_slate: {
    id: 'obsidian_slate',
    label: 'Hắc Thạch',
    bg: '#11141c',
    line: 'rgba(125, 143, 168, 0.48)',
    slot: 'rgba(174, 185, 208, 0.36)',
    surface: 'rgba(12, 15, 22, 0.74)',
    emz: 'rgba(155, 179, 214, 0.62)',
    centerLine: 'rgba(125, 143, 168, 0.3)',
    accent: '#aeb9d0',
  },
};

export function resolveArenaSkinTheme(skinId?: string | null): ArenaSkinTheme {
  if (skinId === 'royal_brass' || skinId === 'obsidian_slate') {
    return ARENA_SKIN_THEMES[skinId];
  }
  return ARENA_SKIN_THEMES.classic_matte;
}