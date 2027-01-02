import type {
  CurrencyBundle,
  DailyRewardSlot,
  QuestConfig,
  ShopItemConfig,
} from './economyTypes';

export const STARTER_GRANT: CurrencyBundle = {
  gold: 500,
  diamonds: 50,
};

export const DAILY_BOT_FULL_REWARD_CAP = 5;

export const FIRST_PVP_WIN_BONUS: CurrencyBundle = {
  gold: 80,
  diamonds: 10,
};

export const MATCH_REWARD_TABLE = {
  pvp: {
    WIN: { gold: 120, diamonds: 2 },
    LOSS: { gold: 50, diamonds: 0 },
    DRAW: { gold: 70, diamonds: 0 },
  },
  bot: {
    WIN: { gold: 60, diamonds: 0 },
    LOSS: { gold: 25, diamonds: 0 },
    DRAW: { gold: 30, diamonds: 0 },
  },
  botCapped: {
    WIN: { gold: 15, diamonds: 0 },
    LOSS: { gold: 5, diamonds: 0 },
    DRAW: { gold: 8, diamonds: 0 },
  },
  ranked: {
    WIN: { gold: 180, diamonds: 5 },
    LOSS: { gold: 70, diamonds: 1 },
    DRAW: { gold: 90, diamonds: 1 },
  },
  event: {
    WIN: { gold: 160, diamonds: 4 },
    LOSS: { gold: 60, diamonds: 0 },
    DRAW: { gold: 80, diamonds: 1 },
  },
} as const;

export const ACHIEVEMENT_REWARDS: Record<string, CurrencyBundle> = {
  first_match: { gold: 100, diamonds: 10 },
  first_win: { gold: 150, diamonds: 15 },
  pvp_win_1: { gold: 250, diamonds: 30 },
  streak_3: { gold: 300, diamonds: 40 },
  fusion_master: { gold: 200, diamonds: 25 },
  synchro_master: { gold: 200, diamonds: 25 },
  xyz_master: { gold: 200, diamonds: 25 },
  comeback_win: { gold: 250, diamonds: 35 },
  custom_deck_1: { gold: 120, diamonds: 15 },
  fav_10: { gold: 100, diamonds: 10 },
  s1_matches_5: { gold: 250, diamonds: 30 },
  s1_wins_10: { gold: 500, diamonds: 80 },
};

export const DAILY_CHECKIN_REWARDS: readonly DailyRewardSlot[] = [
  { day: 1, reward: { gold: 100, diamonds: 0 }, label: '100 Vàng' },
  { day: 2, reward: { gold: 150, diamonds: 0 }, label: '150 Vàng' },
  { day: 3, reward: { gold: 0, diamonds: 15 }, label: '15 Kim Cương' },
  { day: 4, reward: { gold: 200, diamonds: 0 }, label: '200 Vàng' },
  { day: 5, reward: { gold: 250, diamonds: 0 }, label: '250 Vàng' },
  { day: 6, reward: { gold: 0, diamonds: 25 }, label: '25 Kim Cương' },
  { day: 7, reward: { gold: 400, diamonds: 50 }, label: '400 Vàng · 50 KC' },
];

export const DAILY_QUESTS: readonly QuestConfig[] = [
  {
    id: 'daily_play_1',
    period: 'DAILY',
    title: 'Khởi động ngày mới',
    desc: 'Hoàn thành 1 trận đấu bất kỳ.',
    metric: 'matches',
    target: 1,
    reward: { gold: 80, diamonds: 0 },
  },
  {
    id: 'daily_win_2',
    period: 'DAILY',
    title: 'Đà chiến thắng',
    desc: 'Giành chiến thắng 2 trận trong ngày.',
    metric: 'wins',
    target: 2,
    reward: { gold: 140, diamonds: 10 },
  },
  {
    id: 'daily_extra_1',
    period: 'DAILY',
    title: 'Lối đánh chiến thuật',
    desc: 'Triệu hồi quái Fusion 1 lần trong ngày.',
    metric: 'fusionSummons',
    target: 1,
    reward: { gold: 100, diamonds: 5 },
  },
  {
    id: 'daily_pvp_1',
    period: 'DAILY',
    title: 'Chạm trán thực thụ',
    desc: 'Hoàn thành 1 trận đối kháng PvP.',
    metric: 'pvpMatches',
    target: 1,
    reward: { gold: 160, diamonds: 15 },
  },
];

export const SHOP_ITEMS: readonly ShopItemConfig[] = [
  {
    id: 'frame_gilded_emerald',
    category: 'FRAME',
    name: 'Khung Lục Bảo Cổ',
    description: 'Viền vát cạnh xanh lục bảo matte trang bị cho Avatar Hồ Sơ & Sảnh.',
    currency: 'GOLD',
    price: 600,
    unlockFrameId: 'gilded_emerald',
    badge: 'Hiếm',
    enabled: true,
  },
  {
    id: 'title_merchant',
    category: 'TITLE',
    name: 'Phú Hộ Đấu Trường',
    description: 'Danh hiệu tông đồng cổ hiển thị dưới tên trong Hồ Sơ Duelist.',
    currency: 'GOLD',
    price: 500,
    unlockTitleId: 'merchant',
    badge: 'Danh hiệu',
    enabled: true,
  },
  {
    id: 'frame_celestial_steel',
    category: 'FRAME',
    name: 'Khung Tinh Thiết Hoàng Kim',
    description: 'Khung kim loại thép xanh giới hạn dành cho người chơi ưa tối giản.',
    currency: 'DIAMOND',
    price: 120,
    unlockFrameId: 'celestial_steel',
    badge: 'Giới hạn',
    enabled: true,
  },
  {
    id: 'title_grandmaster',
    category: 'TITLE',
    name: 'Kỳ Sư Tinh Anh',
    description: 'Danh hiệu thép lam dành cho những lối đánh kỷ luật và chuẩn xác.',
    currency: 'DIAMOND',
    price: 90,
    unlockTitleId: 'grandmaster',
    badge: 'Tinh anh',
    enabled: true,
  },
  {
    id: 'title_sovereign',
    category: 'TITLE',
    name: 'Quân Vương Sân Đấu',
    description: 'Danh hiệu hổ phách nổi bật dành riêng cho người sưu tầm đầy đủ.',
    currency: 'DIAMOND',
    price: 160,
    unlockTitleId: 'sovereign',
    badge: 'Sử thi',
    enabled: true,
  },
  {
    id: 'skin_royal_brass',
    category: 'SKIN',
    name: 'Bàn Đấu Hoàng Đồng',
    description: 'Mở khóa mặt sân tối matte kết hợp đường viền đồng cổ, áp dụng trực tiếp khi vào trận.',
    currency: 'DIAMOND',
    price: 180,
    unlockSkinId: 'royal_brass',
    badge: 'Bàn đấu',
    enabled: true,
  },
  {
    id: 'skin_obsidian_slate',
    category: 'SKIN',
    name: 'Bàn Đấu Hắc Thạch',
    description: 'Mở khóa mặt sân đá xám lạnh tương phản cao, áp dụng trực tiếp khi vào trận.',
    currency: 'DIAMOND',
    price: 220,
    unlockSkinId: 'obsidian_slate',
    badge: 'Bàn đấu',
    enabled: true,
  },
  {
    id: 'slot_deck_plus_1',
    category: 'UTILITY',
    name: '+1 Ô Bộ Bài Tùy Chỉnh',
    description: 'Mở rộng ngay thêm 1 slot lưu Custom Deck trong Quản Lý Bộ Bài.',
    currency: 'GOLD',
    price: 400,
    repeatable: true,
    maxPurchases: 6,
    deckSlotBonus: 1,
    badge: 'Tiện ích',
    enabled: true,
  },
  {
    id: 'pack_core_series',
    category: 'PACK',
    name: 'Gói Sưu Tập Mùa 1',
    description: 'Hiện mở sẵn 504 lá cho PvP công bằng. Giữ chỗ cho chế độ mở gói về sau.',
    currency: 'GOLD',
    price: 300,
    repeatable: true,
    badge: 'Tùy chọn',
    enabled: false,
  },
];

export function getLocalDateKey(now = Date.now()): string {
  const d = new Date(now);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  return safe.toLocaleString('en-US');
}