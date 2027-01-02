import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { playSfx, unlockSfx } from '../vfx/sfx';
import { getModalOriginStyle } from './modalOrigin';
import {
  DAILY_BOT_FULL_REWARD_CAP,
  DAILY_CHECKIN_REWARDS,
  DAILY_QUESTS,
  formatCurrency,
  getLocalDateKey,
} from './economyRegistry';
import { claimDailyCheckIn, claimQuestReward, useEconomy } from './economyStore';
import type { QuestConfig } from './economyTypes';
import { useProfile } from './profileStore';
import type { MatchRecord } from './profileTypes';
import './events.css';

interface BurstState {
  slotIndex: number;
  gold: number;
  diamonds: number;
  seq: number;
}

const BURST_PARTICLES = [
  { dx: '-58px', dy: '-44px', rot: '25deg', c: '#f4d482', s: '6px' },
  { dx: '-32px', dy: '-62px', rot: '-40deg', c: '#e27c3a', s: '5px' },
  { dx: '0px', dy: '-68px', rot: '45deg', c: '#fff0b8', s: '7px' },
  { dx: '34px', dy: '-60px', rot: '18deg', c: '#f4d482', s: '5px' },
  { dx: '60px', dy: '-40px', rot: '-35deg', c: '#8fd2b4', s: '6px' },
  { dx: '68px', dy: '-4px', rot: '60deg', c: '#f4d482', s: '5px' },
  { dx: '56px', dy: '38px', rot: '-20deg', c: '#e27c3a', s: '6px' },
  { dx: '26px', dy: '56px', rot: '50deg', c: '#9dd0f0', s: '5px' },
  { dx: '-28px', dy: '54px', rot: '-55deg', c: '#f4d482', s: '6px' },
  { dx: '-58px', dy: '34px', rot: '30deg', c: '#fff0b8', s: '5px' },
  { dx: '-68px', dy: '-6px', rot: '-45deg', c: '#9dd0f0', s: '6px' },
  { dx: '-12px', dy: '-48px', rot: '75deg', c: '#e27c3a', s: '5px' },
] as const;

function formatRewardText(gold: number, diamonds: number): string {
  const parts: string[] = [];
  if (gold > 0) parts.push(`${formatCurrency(gold)} Vàng`);
  if (diamonds > 0) parts.push(`${formatCurrency(diamonds)} KC`);
  return parts.join(' + ');
}

function getQuestProgress(quest: QuestConfig, todayMatches: readonly MatchRecord[]): number {
  switch (quest.metric) {
    case 'matches':
      return todayMatches.length;
    case 'wins':
      return todayMatches.filter((m) => m.result === 'WIN').length;
    case 'pvpMatches':
      return todayMatches.filter((m) => m.mode === 'pvp').length;
    case 'pvpWins':
      return todayMatches.filter((m) => m.mode === 'pvp' && m.result === 'WIN').length;
    case 'botWins':
      return todayMatches.filter((m) => m.mode === 'bot' && m.result === 'WIN').length;
    case 'fusionSummons':
      return todayMatches.reduce((sum, m) => sum + m.summons.fusion, 0);
    case 'synchroSummons':
      return todayMatches.reduce((sum, m) => sum + m.summons.synchro, 0);
    case 'xyzSummons':
      return todayMatches.reduce((sum, m) => sum + m.summons.xyz, 0);
    case 'goSecondWins':
      return todayMatches.filter((m) => !m.wentFirst && m.result === 'WIN').length;
  }
}

function GoldCoinArt({ tier }: { tier: 'mini' | 'small' | 'medium' | 'large' }) {
  if (tier === 'mini') {
    return (
      <svg className="dci-mini-icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="#d9a544" stroke="#5a3b0b" strokeWidth="1.6" />
        <circle cx="12" cy="12" r="6.5" fill="#f3d27d" stroke="#a67321" strokeWidth="1.2" />
        <path d="M12 8.2l1.6 3.8-1.6 3.8-1.6-3.8z" fill="#8f5d14" />
      </svg>
    );
  }
  if (tier === 'small') {
    return (
      <svg className="dci-art" viewBox="0 0 64 52" aria-hidden="true">
        <ellipse cx="32" cy="44" rx="20" ry="5" fill="rgba(0,0,0,0.42)" />
        <g>
          <path d="M16 32v7c0 3.2 7.2 5.8 16 5.8s16-2.6 16-5.8v-7z" fill="#a16f22" stroke="#472d08" strokeWidth="1.6" />
          <ellipse cx="32" cy="32" rx="16" ry="5.8" fill="#e8be5e" stroke="#472d08" strokeWidth="1.6" />
          <ellipse cx="32" cy="32" rx="11.5" ry="3.6" fill="none" stroke="#a97423" strokeWidth="1.1" />
        </g>
        <g>
          <path d="M18 22v7c0 3.1 6.3 5.5 14 5.5s14-2.4 14-5.5v-7z" fill="#b47f2a" stroke="#472d08" strokeWidth="1.6" />
          <ellipse cx="32" cy="22" rx="14" ry="5.5" fill="#f6d884" stroke="#472d08" strokeWidth="1.6" />
          <ellipse cx="32" cy="22" rx="9.5" ry="3.3" fill="none" stroke="#b57d24" strokeWidth="1.1" />
          <path d="M32 19.3l1.3 2.7-1.3 2.7-1.3-2.7z" fill="#8b5a12" />
        </g>
        <path d="M51 11l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z" fill="#fff0bc" />
      </svg>
    );
  }
  if (tier === 'medium') {
    return (
      <svg className="dci-art" viewBox="0 0 64 52" aria-hidden="true">
        <ellipse cx="32" cy="44" rx="24" ry="5.5" fill="rgba(0,0,0,0.45)" />
        <g>
          <path d="M10 33v6.5c0 2.9 6.3 5.2 14 5.2s14-2.3 14-5.2V33z" fill="#9c6a1f" stroke="#472d08" strokeWidth="1.5" />
          <ellipse cx="24" cy="33" rx="14" ry="5.2" fill="#e5b856" stroke="#472d08" strokeWidth="1.5" />
          <path d="M10 25v6c0 2.8 6.3 5 14 5s14-2.2 14-5v-6z" fill="#b47f2a" stroke="#472d08" strokeWidth="1.5" />
          <ellipse cx="24" cy="25" rx="14" ry="5" fill="#f3d179" stroke="#472d08" strokeWidth="1.5" />
        </g>
        <g>
          <path d="M27 30v7c0 2.9 6 5.2 13.5 5.2S54 39.9 54 37v-7z" fill="#9c6a1f" stroke="#472d08" strokeWidth="1.5" />
          <ellipse cx="40.5" cy="30" rx="13.5" ry="5.2" fill="#e8be5e" stroke="#472d08" strokeWidth="1.5" />
          <path d="M27 22v6c0 2.8 6 5 13.5 5S54 30.8 54 28v-6z" fill="#b8832c" stroke="#472d08" strokeWidth="1.5" />
          <ellipse cx="40.5" cy="22" rx="13.5" ry="5" fill="#f9df94" stroke="#472d08" strokeWidth="1.5" />
          <path d="M40.5 19.4l1.2 2.6-1.2 2.6-1.2-2.6z" fill="#8b5a12" />
        </g>
        <path d="M16 11l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1z" fill="#fff0bc" />
        <path d="M48 8l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#f7da88" />
      </svg>
    );
  }
  return (
    <svg className="dci-art" viewBox="0 0 64 52" aria-hidden="true">
      <ellipse cx="32" cy="45" rx="26" ry="5.5" fill="rgba(0,0,0,0.48)" />
      <g>
        <path d="M7 33v7c0 2.7 5.8 4.8 13 4.8s13-2.1 13-4.8v-7z" fill="#9c6a1f" stroke="#472d08" strokeWidth="1.5" />
        <ellipse cx="20" cy="33" rx="13" ry="4.8" fill="#e5b856" stroke="#472d08" strokeWidth="1.5" />
        <path d="M31 33v7c0 2.7 5.8 4.8 13 4.8s13-2.1 13-4.8v-7z" fill="#9c6a1f" stroke="#472d08" strokeWidth="1.5" />
        <ellipse cx="44" cy="33" rx="13" ry="4.8" fill="#e5b856" stroke="#472d08" strokeWidth="1.5" />
      </g>
      <g>
        <path d="M19 26v6.5c0 2.7 5.8 4.8 13 4.8s13-2.1 13-4.8V26z" fill="#ad7926" stroke="#472d08" strokeWidth="1.5" />
        <ellipse cx="32" cy="26" rx="13" ry="4.8" fill="#f2cf75" stroke="#472d08" strokeWidth="1.5" />
        <path d="M19 19v6c0 2.7 5.8 4.8 13 4.8s13-2.1 13-4.8v-6z" fill="#bf8a30" stroke="#472d08" strokeWidth="1.5" />
        <ellipse cx="32" cy="19" rx="13" ry="4.8" fill="#fae29b" stroke="#472d08" strokeWidth="1.5" />
        <ellipse cx="32" cy="19" rx="8.8" ry="2.9" fill="none" stroke="#b57d24" strokeWidth="1.1" />
        <path d="M32 16.4l1.2 2.6-1.2 2.6-1.2-2.6z" fill="#8b5a12" />
      </g>
      <path d="M12 13l1.3 3.3 3.3 1.3-3.3 1.3-1.3 3.3-1.3-3.3-3.3-1.3 3.3-1.3z" fill="#fff0bc" />
      <path d="M51 11l1.5 3.6 3.6 1.5-3.6 1.5-1.5 3.6-1.5-3.6-3.6-1.5 3.6-1.5z" fill="#fff0bc" />
    </svg>
  );
}

function DiamondGemArt({ tier }: { tier: 'mini' | 'small' | 'large' }) {
  if (tier === 'mini') {
    return (
      <svg className="dci-mini-icon" viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="12,3 20,9.5 12,21 4,9.5" fill="#7fc2eb" stroke="#183f66" strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="12,3 16,9.5 12,11.5 8,9.5" fill="#dff4ff" />
        <polygon points="12,11.5 20,9.5 12,21" fill="#468cc4" />
      </svg>
    );
  }
  if (tier === 'small') {
    return (
      <svg className="dci-art" viewBox="0 0 64 52" aria-hidden="true">
        <ellipse cx="32" cy="44" rx="18" ry="4.5" fill="rgba(0,0,0,0.42)" />
        <g stroke="#16385c" strokeWidth="1.6" strokeLinejoin="round">
          <polygon points="32,7 48,19 32,42 16,19" fill="#6fb9e6" />
          <polygon points="32,7 40,19 32,22 24,19" fill="#e5f7ff" />
          <polygon points="32,7 24,19 16,19" fill="#a8daf7" />
          <polygon points="32,7 48,19 40,19" fill="#8cc9ef" />
          <polygon points="32,22 48,19 32,42" fill="#3a7db5" />
          <polygon points="32,22 16,19 32,42" fill="#5da6da" />
        </g>
        <path d="M51 11l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2z" fill="#e8f8ff" />
      </svg>
    );
  }
  return (
    <svg className="dci-art" viewBox="0 0 64 52" aria-hidden="true">
      <ellipse cx="32" cy="45" rx="24" ry="5" fill="rgba(0,0,0,0.46)" />
      <g stroke="#16385c" strokeWidth="1.5" strokeLinejoin="round">
        <polygon points="15,21 25,28 15,41 6,28" fill="#5ea7da" />
        <polygon points="15,21 19,28 15,30 11,28" fill="#dbf3ff" />
        <polygon points="15,30 25,28 15,41" fill="#326c9e" />
      </g>
      <g stroke="#16385c" strokeWidth="1.5" strokeLinejoin="round">
        <polygon points="49,21 58,28 49,41 39,28" fill="#5ea7da" />
        <polygon points="49,21 53,28 49,30 45,28" fill="#dbf3ff" />
        <polygon points="49,30 58,28 49,41" fill="#326c9e" />
      </g>
      <g stroke="#123254" strokeWidth="1.7" strokeLinejoin="round">
        <polygon points="32,5 48,18 32,42 16,18" fill="#7ec4ed" />
        <polygon points="32,5 39,18 32,21 25,18" fill="#eef9ff" />
        <polygon points="32,5 25,18 16,18" fill="#b4e0f9" />
        <polygon points="32,5 48,18 39,18" fill="#92ccf0" />
        <polygon points="32,21 48,18 32,42" fill="#3678b0" />
        <polygon points="32,21 16,18 32,42" fill="#63adda" />
      </g>
      <path d="M11 10l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#e8f8ff" />
      <path d="M53 8l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#e8f8ff" />
    </svg>
  );
}

function GrandChestArt({ opened }: { opened: boolean }) {
  return (
    <svg className={`dci-chest-art ${opened ? 'is-opened' : ''}`} viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <linearGradient id="dci-brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fae29c" />
          <stop offset="0.55" stopColor="#cf9c41" />
          <stop offset="1" stopColor="#855a18" />
        </linearGradient>
        <linearGradient id="dci-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c3a56" />
          <stop offset="1" stopColor="#141c2d" />
        </linearGradient>
      </defs>
      <g className="dci-chest-rays" transform="translate(60 52)">
        {Array.from({ length: 12 }).map((_, i) => (
          <polygon
            key={i}
            points="0,0 -6,-48 6,-48"
            fill={opened ? '#69c698' : '#e6be67'}
            opacity={opened ? '0.09' : '0.12'}
            transform={`rotate(${i * 30})`}
          />
        ))}
      </g>
      <ellipse cx="60" cy="84" rx="44" ry="8" fill="rgba(0,0,0,0.52)" />
      <g stroke="#0e1320" strokeWidth="2.2" strokeLinejoin="round">
        <rect x="20" y="48" width="80" height="35" rx="3" fill="url(#dci-wood)" />
        <rect x="20" y="48" width="80" height="7" fill="url(#dci-brass)" />
        <rect x="20" y="77" width="80" height="6" fill="url(#dci-brass)" />
        <rect x="30" y="48" width="8" height="35" fill="url(#dci-brass)" />
        <rect x="82" y="48" width="8" height="35" fill="url(#dci-brass)" />
        {opened ? (
          <g>
            <path d="M22 48L28 24h64l6 24z" fill="#1b2438" />
            <polygon points="30,48 38,34 82,34 90,48" fill="#f3d27d" />
            <path d="M18 32L24 14h72l6 18z" fill="url(#dci-wood)" />
            <rect x="18" y="28" width="84" height="6" fill="url(#dci-brass)" />
            <rect x="29" y="14" width="8" height="20" fill="url(#dci-brass)" />
            <rect x="83" y="14" width="8" height="20" fill="url(#dci-brass)" />
          </g>
        ) : (
          <g>
            <path d="M18 48c0-17 10-24 22-24h40c12 0 22 7 22 24z" fill="url(#dci-wood)" />
            <path d="M20 42h80v6H20z" fill="url(#dci-brass)" />
            <path d="M30 24h8v24h-8z" fill="url(#dci-brass)" />
            <path d="M82 24h8v24h-8z" fill="url(#dci-brass)" />
            <path d="M34 24h52v5H34z" fill="url(#dci-brass)" />
          </g>
        )}
        <polygon points="60,40 72,52 60,66 48,52" fill="url(#dci-brass)" />
        <polygon points="60,45 66,52 60,60 54,52" fill={opened ? '#77d4a5' : '#8fd0f5'} stroke="#16385c" strokeWidth="1.5" />
      </g>
      <circle cx="34" cy="64" r="1.8" fill="#fff0bc" />
      <circle cx="86" cy="64" r="1.8" fill="#fff0bc" />
      <path d="M16 17l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8z" fill="#fff0bc" />
      <path d="M104 20l1.5 3.6 3.6 1.5-3.6 1.5-1.5 3.6-1.5-3.6-3.6-1.5 3.6-1.5z" fill="#9dd0f0" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function CheckMarkIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

function CrownBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 18L2 7l5.5 4.5L12 5l4.5 6.5L22 7l-1 11H3zm1 2h16v2H4v-2z" />
    </svg>
  );
}

export function useCheckInReady(): boolean {
  const economy = useEconomy();
  const today = getLocalDateKey();
  return economy.lastCheckInDate !== today;
}

export function useClaimableEventsCount(): number {
  return 0;
}

export function DailyCheckInModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const economy = useEconomy();
  const today = getLocalDateKey();
  const [burst, setBurst] = useState<BurstState | null>(null);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [originStyle, setOriginStyle] = useState<CSSProperties>({});
  const pendingClaimRef = useRef<{ slotIndex: number; gold: number; diamonds: number } | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);

  const cycleLen = DAILY_CHECKIN_REWARDS.length;
  const checkedInToday = economy.lastCheckInDate === today;
  const completedDays = checkedInToday
    ? economy.checkInCycleDay === 0
      ? cycleLen
      : economy.checkInCycleDay
    : economy.checkInCycleDay;
  const todaySlotIndex = economy.checkInCycleDay % cycleLen;
  const todaySlot = DAILY_CHECKIN_REWARDS[todaySlotIndex] ?? DAILY_CHECKIN_REWARDS[0];
  const tomorrowSlotIndex = checkedInToday
    ? todaySlotIndex
    : (todaySlotIndex + 1) % cycleLen;
  const tomorrowSlot = DAILY_CHECKIN_REWARDS[tomorrowSlotIndex];

  const totalCycleGold = useMemo(
    () => DAILY_CHECKIN_REWARDS.reduce((sum, s) => sum + s.reward.gold, 0),
    [],
  );
  const totalCycleDiamonds = useMemo(
    () => DAILY_CHECKIN_REWARDS.reduce((sum, s) => sum + s.reward.diamonds, 0),
    [],
  );

  const nextMilestone = useMemo(
    () => DAILY_CHECKIN_REWARDS.find((s, i) => i >= completedDays && s.reward.diamonds > 0) ?? null,
    [completedDays],
  );

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (open) {
      wasOpenRef.current = true;
      setOriginStyle(getModalOriginStyle(240, 170));
      setClosing(false);
      setRendered(true);
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    pendingClaimRef.current = null;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setBurst(null);
      setClosing(false);
      setRendered(false);
      return;
    }
    setClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setBurst(null);
      setClosing(false);
      setRendered(false);
    }, 210);
  }, [open]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!checkedInToday) {
      pendingClaimRef.current = null;
      return;
    }
    const pending = pendingClaimRef.current;
    if (!pending) return;
    pendingClaimRef.current = null;
    setBurst({ ...pending, seq: Date.now() });
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => {
      setBurst(null);
      burstTimerRef.current = null;
    }, 1500);
  }, [checkedInToday]);

  useEffect(() => () => {
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
  }, []);

  if (!rendered || typeof document === 'undefined') return null;

  const regularSlots = DAILY_CHECKIN_REWARDS.slice(0, -1);
  const grandSlot = DAILY_CHECKIN_REWARDS[cycleLen - 1];
  const grandIdx = cycleLen - 1;

  const trackPercent =
    cycleLen > 1 && completedDays > 0
      ? Math.min(100, ((completedDays - 1) / (cycleLen - 1)) * 100)
      : 0;

  const handleClaim = () => {
    if (checkedInToday || !todaySlot) return;
    unlockSfx();
    playSfx('uiClick');
    pendingClaimRef.current = {
      slotIndex: todaySlotIndex,
      gold: todaySlot.reward.gold,
      diamonds: todaySlot.reward.diamonds,
    };
    claimDailyCheckIn();
  };

  const renderBurst = (slotIndex: number) => {
    if (!burst || burst.slotIndex !== slotIndex) return null;
    return (
      <div key={burst.seq} className="dci-fx-layer" aria-hidden="true">
        <div className="dci-burst">
          {BURST_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="dci-spark"
              style={
                {
                  '--dx': p.dx,
                  '--dy': p.dy,
                  '--rot': p.rot,
                  '--sc': p.c,
                  '--ss': p.s,
                } as CSSProperties
              }
            />
          ))}
        </div>
        <div className="dci-float-reward">
          +{formatRewardText(burst.gold, burst.diamonds)}
        </div>
      </div>
    );
  };

  const milestoneText = (() => {
    if (completedDays >= cycleLen) return 'Đã hoàn tất trọn chu kỳ 7 ngày!';
    if (!nextMilestone) return `Đã nhận ${completedDays}/${cycleLen} ngày`;
    const left = nextMilestone.day - completedDays;
    if (!checkedInToday && left === 1) {
      return `Nhận ngay hôm nay để mở mốc ${formatCurrency(nextMilestone.reward.diamonds)} KC`;
    }
    return `Còn ${left} lượt tới mốc ${formatCurrency(nextMilestone.reward.diamonds)} KC (Ngày ${nextMilestone.day})`;
  })();

  const footerContent = (() => {
    if (!checkedInToday && todaySlot) {
      return (
        <>
          <span className="dci-foot-tag">Hôm nay</span>
          <strong className="dci-foot-highlight">
            {formatRewardText(todaySlot.reward.gold, todaySlot.reward.diamonds)}
          </strong>
          {tomorrowSlot && (
            <span className="dci-foot-next">
              · Ngày mai: {formatRewardText(tomorrowSlot.reward.gold, tomorrowSlot.reward.diamonds)}
            </span>
          )}
        </>
      );
    }
    if (completedDays >= cycleLen && tomorrowSlot) {
      return (
        <>
          <span className="dci-foot-tag is-done">Hoàn tất</span>
          <span>
            Trọn chu kỳ 7 ngày! Ngày mai khởi động vòng mới ({formatRewardText(tomorrowSlot.reward.gold, tomorrowSlot.reward.diamonds)}).
          </span>
        </>
      );
    }
    return (
      <>
        <span className="dci-foot-tag is-done">Đã nhận</span>
        <span>
          Quay lại vào ngày mai để nhận{' '}
          <strong className="dci-foot-highlight">
            {tomorrowSlot ? formatRewardText(tomorrowSlot.reward.gold, tomorrowSlot.reward.diamonds) : ''}
          </strong>
        </span>
      </>
    );
  })();

  const grandClaimed = grandIdx < completedDays;
  const grandToday = !checkedInToday && grandIdx === todaySlotIndex;
  const grandJustClaimed = burst?.slotIndex === grandIdx;
  const grandDaysLeft = Math.max(0, cycleLen - completedDays);
  const grandClass = [
    'dci-card',
    'dci-card--grand',
    grandClaimed ? 'is-claimed' : '',
    grandToday ? 'is-today' : '',
    grandJustClaimed ? 'is-just-claimed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return createPortal(
    <div
      className={`dci-backdrop mm-portal${closing ? ' is-closing' : ''}`}
      style={originStyle}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="dci-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dci-title"
      >
        <span className="mm-seam" aria-hidden="true" />
        <span className="mm-fx-clip" aria-hidden="true">
          <span className="mm-glint" />
        </span>
        <span className="dci-corner is-tl" aria-hidden="true" />
        <span className="dci-corner is-tr" aria-hidden="true" />
        <span className="dci-corner is-bl" aria-hidden="true" />
        <span className="dci-corner is-br" aria-hidden="true" />

        <div className="dci-head">
          <div className="dci-head-main">
            <div className="dci-crest" aria-hidden="true">
              <CrownBadgeIcon />
            </div>
            <div className="dci-head-text">
              <div className="dci-title-row">
                <h3 id="dci-title" className="dci-title">Điểm Danh 7 Ngày</h3>
                <span className="dci-cycle-pill">
                  Chu kỳ {completedDays}/{cycleLen}
                </span>
              </div>
              <div className="dci-meta-row">
                <span className="dci-total-chip">
                  <GoldCoinArt tier="mini" />
                  <strong>{formatCurrency(totalCycleGold)}</strong> Vàng
                </span>
                <span className="dci-total-chip is-diamond">
                  <DiamondGemArt tier="mini" />
                  <strong>{formatCurrency(totalCycleDiamonds)}</strong> KC
                </span>
                <span className="dci-milestone-note">{milestoneText}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="dci-close"
            aria-label="Đóng điểm danh"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="dci-track-bar" aria-hidden="true">
          <div className="dci-track-line">
            <div className="dci-track-fill" style={{ width: `${trackPercent}%` }} />
          </div>
          <div className="dci-track-nodes">
            {DAILY_CHECKIN_REWARDS.map((slot, idx) => {
              const done = idx < completedDays;
              const current = !checkedInToday && idx === todaySlotIndex;
              const milestone = slot.reward.diamonds > 0;
              return (
                <div
                  key={slot.day}
                  className={[
                    'dci-node',
                    done ? 'is-done' : '',
                    current ? 'is-today' : '',
                    milestone ? 'is-milestone' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="dci-node-dot">{done ? '✓' : slot.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dci-body">
          <div className="dci-bento">
            <div className="dci-grid-6">
              {regularSlots.map((slot, idx) => {
                const isClaimed = idx < completedDays;
                const isToday = !checkedInToday && idx === todaySlotIndex;
                const isTomorrow = !isClaimed && !isToday && idx === tomorrowSlotIndex && !checkedInToday;
                const isTomorrowAfterClaim = checkedInToday && idx === todaySlotIndex;
                const hasDiamonds = slot.reward.diamonds > 0;
                const isJustClaimed = burst?.slotIndex === idx;

                const cardClass = [
                  'dci-card',
                  isClaimed ? 'is-claimed' : '',
                  isToday ? 'is-today' : '',
                  hasDiamonds ? 'is-milestone' : '',
                  isJustClaimed ? 'is-just-claimed' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                const art = hasDiamonds ? (
                  <DiamondGemArt tier={slot.reward.diamonds >= 25 ? 'large' : 'small'} />
                ) : (
                  <GoldCoinArt
                    tier={
                      slot.reward.gold >= 250
                        ? 'large'
                        : slot.reward.gold >= 200
                        ? 'medium'
                        : 'small'
                    }
                  />
                );

                const badgeText = isToday
                  ? 'Hôm nay'
                  : isClaimed
                  ? ''
                  : isTomorrow || isTomorrowAfterClaim
                  ? 'Ngày mai'
                  : hasDiamonds
                  ? 'Mốc KC'
                  : '';

                const inner = (
                  <>
                    {isToday && <span className="dci-sheen" aria-hidden="true" />}
                    <div className="dci-card-top">
                      <span className="dci-card-day">Ngày {slot.day}</span>
                      {badgeText && (
                        <span
                          className={[
                            'dci-card-badge',
                            isToday ? 'is-today' : '',
                            hasDiamonds && !isToday ? 'is-diamond' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          {badgeText}
                        </span>
                      )}
                    </div>

                    <div className="dci-card-stage">{art}</div>

                    <div className="dci-card-reward">
                      {slot.reward.gold > 0 && (
                        <span className="dci-val is-gold">
                          {formatCurrency(slot.reward.gold)} <small>Vàng</small>
                        </span>
                      )}
                      {slot.reward.diamonds > 0 && (
                        <span className="dci-val is-diamond">
                          {formatCurrency(slot.reward.diamonds)} <small>KC</small>
                        </span>
                      )}
                    </div>

                    <div className="dci-card-state">
                      {isToday ? 'Bấm để nhận' : isClaimed ? 'Đã nhận' : 'Sắp mở'}
                    </div>

                    {isClaimed && (
                      <div className={`dci-stamp ${isJustClaimed ? 'is-slam' : ''}`} aria-hidden="true">
                        <CheckMarkIcon />
                        <span>ĐÃ NHẬN</span>
                      </div>
                    )}
                    {renderBurst(idx)}
                  </>
                );

                if (isToday) {
                  return (
                    <button
                      key={slot.day}
                      type="button"
                      className={cardClass}
                      style={{ '--mm-i': idx } as CSSProperties}
                      onClick={handleClaim}
                    >
                      {inner}
                    </button>
                  );
                }

                return (
                  <div key={slot.day} className={cardClass} style={{ '--mm-i': idx } as CSSProperties}>
                    {inner}
                  </div>
                );
              })}
            </div>

            {grandSlot && (() => {
              const grandInner = (
                <>
                  {grandToday && <span className="dci-sheen" aria-hidden="true" />}
                  <div className="dci-grand-head">
                    <span className="dci-grand-ribbon">
                      <CrownBadgeIcon />
                      ĐẠI THƯỞNG · NGÀY {grandSlot.day}
                    </span>
                  </div>

                  <div className="dci-grand-stage">
                    <GrandChestArt opened={grandClaimed} />
                  </div>

                  <div className="dci-grand-rewards">
                    {grandSlot.reward.gold > 0 && (
                      <span className="dci-grand-chip is-gold">
                        <GoldCoinArt tier="mini" />
                        {formatCurrency(grandSlot.reward.gold)} Vàng
                      </span>
                    )}
                    {grandSlot.reward.diamonds > 0 && (
                      <span className="dci-grand-chip is-diamond">
                        <DiamondGemArt tier="mini" />
                        {formatCurrency(grandSlot.reward.diamonds)} KC
                      </span>
                    )}
                  </div>

                  <div className="dci-grand-foot">
                    {grandClaimed
                      ? 'Đã mở rương chu kỳ này'
                      : grandToday
                      ? 'Sẵn sàng mở rương!'
                      : `Còn ${grandDaysLeft} ngày để mở rương`}
                  </div>

                  {grandClaimed && (
                    <div className={`dci-stamp is-grand ${grandJustClaimed ? 'is-slam' : ''}`} aria-hidden="true">
                      <CheckMarkIcon />
                      <span>ĐÃ NHẬN</span>
                    </div>
                  )}
                  {renderBurst(grandIdx)}
                </>
              );

              return grandToday ? (
                <button type="button" className={grandClass} onClick={handleClaim}>
                  {grandInner}
                </button>
              ) : (
                <div className={grandClass}>{grandInner}</div>
              );
            })()}
          </div>
        </div>

        <div className="dci-foot">
          <div className="dci-foot-info">{footerContent}</div>
          <button
            type="button"
            className={`dci-cta ${checkedInToday ? 'is-done' : 'is-ready'}`}
            disabled={checkedInToday}
            onClick={handleClaim}
          >
            {!checkedInToday && <span className="dci-sheen" aria-hidden="true" />}
            {checkedInToday ? (
              <>
                <CheckMarkIcon />
                <span>Đã điểm danh hôm nay</span>
              </>
            ) : (
              <span>Điểm danh ngay</span>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function DailyEventsSection() {
  const economy = useEconomy();
  const profile = useProfile();
  const today = getLocalDateKey();

  const todayMatches = useMemo(
    () => profile.matches.filter((m) => getLocalDateKey(m.playedAt) === today),
    [profile.matches, today],
  );

  const botUsed = economy.dailyDate === today ? economy.botRewardMatchesToday : 0;

  const questRows = useMemo(() => {
    const claimedSet = new Set(economy.claimedQuestKeys);
    return DAILY_QUESTS.map((quest) => {
      const raw = getQuestProgress(quest, todayMatches);
      const progress = Math.min(quest.target, raw);
      const completed = raw >= quest.target;
      const claimed = claimedSet.has(`${today}:${quest.id}`);
      const claimable = completed && !claimed;
      const percent = Math.min(100, Math.round((progress / Math.max(1, quest.target)) * 100));
      return { quest, progress, completed, claimed, claimable, percent };
    });
  }, [economy.claimedQuestKeys, today, todayMatches]);

  const claimableQuests = questRows.filter((row) => row.claimable);
  const doneQuestCount = questRows.filter((row) => row.completed).length;

  const handleClaimAllQuests = () => {
    for (const row of claimableQuests) {
      claimQuestReward(row.quest, today);
    }
  };

  return (
    <div className="ev-wrap">
      <section className="ev-panel">
        <div className="ev-head">
          <div className="ev-head-left">
            <h3>Nhiệm Vụ Hôm Nay</h3>
            <span>Hoàn thành: {doneQuestCount}/{questRows.length} · Tự làm mới sang ngày mới</span>
          </div>
          <div className="ev-head-right">
            <span className="ev-cap-chip">
              Thưởng Bot hôm nay <strong>{botUsed}/{DAILY_BOT_FULL_REWARD_CAP}</strong>
            </span>
            {claimableQuests.length > 0 && (
              <button
                type="button"
                className="ev-btn ev-btn--primary"
                onClick={handleClaimAllQuests}
              >
                Nhận tất cả ({claimableQuests.length})
              </button>
            )}
          </div>
        </div>

        <div className="ev-quests">
          {questRows.map(({ quest, progress, claimed, claimable, percent }) => {
            const cls = [
              'ev-quest',
              claimable ? 'is-claimable' : '',
              claimed ? 'is-claimed' : '',
            ].filter(Boolean).join(' ');

            return (
              <div key={quest.id} className={cls}>
                <div className="ev-quest-top">
                  <div>
                    <strong>{quest.title}</strong>
                    <p>{quest.desc}</p>
                  </div>
                  <div className="ev-quest-pills">
                    {quest.reward.gold > 0 && (
                      <span className="ev-pill is-gold">+{formatCurrency(quest.reward.gold)} Vàng</span>
                    )}
                    {quest.reward.diamonds > 0 && (
                      <span className="ev-pill is-diamond">+{formatCurrency(quest.reward.diamonds)} KC</span>
                    )}
                  </div>
                </div>

                <div className="ev-quest-foot">
                  <div className="ev-track">
                    <div className="ev-fill" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="ev-prog-label">{progress}/{quest.target}</span>
                  <button
                    type="button"
                    className={`ev-btn ${claimable ? 'ev-btn--primary' : ''}`}
                    disabled={!claimable}
                    onClick={() => claimQuestReward(quest, today)}
                  >
                    {claimed ? 'Đã nhận' : claimable ? 'Nhận thưởng' : 'Chưa đạt'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
