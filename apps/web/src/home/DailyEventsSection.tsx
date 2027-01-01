import { useMemo } from 'react';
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

export function useClaimableEventsCount(): number {
  const economy = useEconomy();
  const profile = useProfile();

  return useMemo(() => {
    const today = getLocalDateKey();
    const todayMatches = profile.matches.filter((m) => getLocalDateKey(m.playedAt) === today);
    const checkInReady = economy.lastCheckInDate === today ? 0 : 1;
    const claimedSet = new Set(economy.claimedQuestKeys);
    const questsReady = DAILY_QUESTS.filter(
      (quest) =>
        getQuestProgress(quest, todayMatches) >= quest.target &&
        !claimedSet.has(`${today}:${quest.id}`),
    ).length;
    return checkInReady + questsReady;
  }, [economy.claimedQuestKeys, economy.lastCheckInDate, profile.matches]);
}

export function DailyEventsSection() {
  const economy = useEconomy();
  const profile = useProfile();
  const today = getLocalDateKey();

  const todayMatches = useMemo(
    () => profile.matches.filter((m) => getLocalDateKey(m.playedAt) === today),
    [profile.matches, today],
  );

  const cycleLen = DAILY_CHECKIN_REWARDS.length;
  const checkedInToday = economy.lastCheckInDate === today;
  const completedDays = checkedInToday
    ? economy.checkInCycleDay === 0
      ? cycleLen
      : economy.checkInCycleDay
    : economy.checkInCycleDay;
  const todaySlotIndex = economy.checkInCycleDay % cycleLen;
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
            <h3>Điểm Danh 7 Ngày</h3>
            <span>Tiến độ chu kỳ: {completedDays}/{cycleLen} ngày</span>
          </div>
          <div className="ev-head-right">
            <button
              type="button"
              className={`ev-btn ${checkedInToday ? '' : 'ev-btn--primary'}`}
              disabled={checkedInToday}
              onClick={() => claimDailyCheckIn()}
            >
              {checkedInToday ? 'Đã điểm danh hôm nay' : 'Điểm danh ngay'}
            </button>
          </div>
        </div>

        <div className="ev-days">
          {DAILY_CHECKIN_REWARDS.map((slot, idx) => {
            const isClaimed = idx < completedDays;
            const isToday = !checkedInToday && idx === todaySlotIndex;
            const isMilestone = slot.day === 3 || slot.day === 6 || slot.day === 7;
            const cls = [
              'ev-day',
              isClaimed ? 'is-claimed' : '',
              isToday ? 'is-today' : '',
              !isClaimed && !isToday && isMilestone ? 'is-milestone' : '',
            ].filter(Boolean).join(' ');

            return (
              <div key={slot.day} className={cls}>
                <span className="ev-day-num">Ngày {slot.day}</span>
                <div className="ev-day-reward">
                  {slot.reward.gold > 0 && (
                    <span className="ev-gold">{formatCurrency(slot.reward.gold)} Vàng</span>
                  )}
                  {slot.reward.diamonds > 0 && (
                    <span className="ev-diamond">{formatCurrency(slot.reward.diamonds)} KC</span>
                  )}
                </div>
                <span className="ev-day-state">
                  {isClaimed ? 'Đã nhận' : isToday ? 'Hôm nay' : 'Sắp tới'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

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