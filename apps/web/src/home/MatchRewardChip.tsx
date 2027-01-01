import { useSyncExternalStore } from 'react';
import { formatCurrency } from './economyRegistry';
import { getLastMatchReward, subscribeLastMatchReward } from './matchTracker';
import './match-reward.css';

export function MatchRewardChip({ maxAgeMs = 10 * 60 * 1000 }: { maxAgeMs?: number }) {
  const reward = useSyncExternalStore(
    subscribeLastMatchReward,
    getLastMatchReward,
    () => null,
  );

  if (!reward) return null;
  if (Date.now() - reward.at > maxAgeMs) return null;
  if (reward.goldDelta <= 0 && reward.diamondDelta <= 0) return null;

  return (
    <div className="mr-chip" role="status" aria-live="polite">
      <span className="mr-label">{reward.label}</span>
      <div className="mr-values">
        {reward.goldDelta > 0 && (
          <span className="mr-pill is-gold">+{formatCurrency(reward.goldDelta)} Vàng</span>
        )}
        {reward.diamondDelta > 0 && (
          <span className="mr-pill is-diamond">+{formatCurrency(reward.diamondDelta)} KC</span>
        )}
      </div>
    </div>
  );
}