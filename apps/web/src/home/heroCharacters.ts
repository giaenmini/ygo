import { useSyncExternalStore } from 'react';

export type HeroId = 'kael' | 'lyra' | 'ren';

export interface HeroCharacter {
  id: HeroId;
  name: string;
  spriteSrc: string;
  avatarSrc: string;
  lines: readonly string[];
}

export const HERO_STORAGE_KEY = 'yugi_h5_selected_hero_v1';
export const DEFAULT_HERO_ID: HeroId = 'kael';

export const HERO_CHARACTERS: readonly HeroCharacter[] = [
  {
    id: 'kael',
    name: 'Kael',
    spriteSrc: '/images/hero-duelist.png',
    avatarSrc: '/images/hero-duelist-avatar.png',
    lines: [
      'Sẵn sàng chưa? Bộ bài đang đợi bạn.',
      'Một lá rút đúng lúc có thể lật cả trận.',
      'Thử bộ bài mới với Bot trước nhé.',
      'Chào mừng trở lại đấu trường.',
    ],
  },
  {
    id: 'lyra',
    name: 'Lyra',
    spriteSrc: '/images/hero-duelist2.png',
    avatarSrc: '/images/hero-duelist2-avatar.png',
    lines: [
      'Chào bạn, hôm nay muốn thử chiến thuật gì nào?',
      'Sẵn sàng tỏa sáng ở đấu trường chưa?',
      'Bình tĩnh đọc bài đối thủ, bạn sẽ thắng thôi.',
      'Rất vui được đồng hành cùng bạn!',
    ],
  },
  {
    id: 'ren',
    name: 'Ren',
    spriteSrc: '/images/hero-duelist3.png',
    avatarSrc: '/images/hero-duelist3-avatar.png',
    lines: [
      'Vào trận thôi! Tay mình nóng hết rồi!',
      'Tin vào lá bài tiếp theo, kiểu gì cũng lật kèo!',
      'Đừng xem thường tân binh nhé, thử một ván đi!',
      'Hôm nay chúng ta sẽ thắng chuỗi dài luôn!',
    ],
  },
];

const VALID_IDS = new Set<string>(HERO_CHARACTERS.map((h) => h.id));
const listeners = new Set<() => void>();

function readStoredHeroId(): HeroId {
  if (typeof window === 'undefined') return DEFAULT_HERO_ID;
  try {
    const raw = window.localStorage.getItem(HERO_STORAGE_KEY);
    if (raw && VALID_IDS.has(raw)) return raw as HeroId;
  } catch {
    return DEFAULT_HERO_ID;
  }
  return DEFAULT_HERO_ID;
}

let currentHeroId: HeroId = readStoredHeroId();

function emitChange() {
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== HERO_STORAGE_KEY) return;
    const next = e.newValue && VALID_IDS.has(e.newValue) ? (e.newValue as HeroId) : DEFAULT_HERO_ID;
    if (next !== currentHeroId) {
      currentHeroId = next;
      emitChange();
    }
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getHeroById(id: HeroId): HeroCharacter {
  return HERO_CHARACTERS.find((h) => h.id === id) ?? HERO_CHARACTERS[0];
}

export function getSelectedHeroId(): HeroId {
  return currentHeroId;
}

export function setSelectedHeroId(id: HeroId): void {
  if (!VALID_IDS.has(id) || id === currentHeroId) return;
  currentHeroId = id;
  try {
    window.localStorage.setItem(HERO_STORAGE_KEY, id);
  } catch {
    // ignore storage quota errors
  }
  emitChange();
}

export function useSelectedHeroId(): HeroId {
  return useSyncExternalStore(subscribe, getSelectedHeroId, () => DEFAULT_HERO_ID);
}

export function useSelectedHero(): HeroCharacter {
  const id = useSelectedHeroId();
  return getHeroById(id);
}
