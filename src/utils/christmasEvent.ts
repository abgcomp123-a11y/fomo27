import {
  CHRISTMAS_EVENT_EXPIRES_AT,
  ChristmasDailyProgress,
  ChristmasMatchChallenge,
  ChristmasMatchScenarioId,
  ChristmasSkillGameId,
  MatchPlayerSpec,
} from '../types';
import { getPlayerPlayStyles } from '../data/playStyles';

export interface SkillGameMeta {
  id: ChristmasSkillGameId;
  title: string;
  shortTitle: string;
  description: string;
  targetGoals: number;
  totalAttempts: number;
}

export interface MatchScenarioMeta {
  id: ChristmasMatchScenarioId;
  title: string;
  shortTitle: string;
  description: string;
  startMinute: number;
  initialUserScore: number;
  initialOppScore: number;
}

export const CHRISTMAS_SKILL_GAMES: Record<ChristmasSkillGameId, SkillGameMeta> = {
  shoot_1v1: {
    id: 'shoot_1v1',
    title: '1v1 vs. Keeper',
    shortTitle: 'Shoot 1v1',
    description: 'Striker starts 22m out with only the Goalkeeper to beat. Score 3 of 5 attempts.',
    targetGoals: 3,
    totalAttempts: 5,
  },
  pass_2v1: {
    id: 'pass_2v1',
    title: '2v1 Passing Practice',
    shortTitle: '2v1 Pass & Score',
    description: '2 attackers vs 1 defender + GK. Complete at least 1 pass before scoring (3/5 waves).',
    targetGoals: 3,
    totalAttempts: 5,
  },
  free_kick: {
    id: 'free_kick',
    title: 'Free Kick Practice',
    shortTitle: 'Free Kick',
    description: 'Dead-ball free kicks 19m–24m out over a 3-man wall & GK. Score 3 of 5 kicks.',
    targetGoals: 3,
    totalAttempts: 5,
  },
};

export const CHRISTMAS_MATCH_SCENARIOS: Record<ChristmasMatchScenarioId, MatchScenarioMeta> = {
  up_1_0_30: {
    id: 'up_1_0_30',
    title: "Defend the Lead (1–0 at 30')",
    shortTitle: "1–0 Up at 30'",
    description: "Starts at minute 30:00 leading 1–0 against Winter All-Stars (119 OVR). Win by Full Time!",
    startMinute: 30,
    initialUserScore: 1,
    initialOppScore: 0,
  },
  down_0_1_0: {
    id: 'down_0_1_0',
    title: "Winter Comeback (0–1 at 0')",
    shortTitle: "0–1 Down at 0'",
    description: "Starts at kickoff trailing 0–1 against Winter All-Stars (119 OVR). Turn it around & win!",
    startMinute: 0,
    initialUserScore: 0,
    initialOppScore: 1,
  },
  tied_0_0_60: {
    id: 'tied_0_0_60',
    title: "Final 30' Decider (0–0 at 60')",
    shortTitle: "0–0 at 60'",
    description: "Starts at minute 60:00 tied 0–0 vs Winter All-Stars (119 OVR). Break the deadlock & win!",
    startMinute: 60,
    initialUserScore: 0,
    initialOppScore: 0,
  },
};

export function getTodayUtcDateStr(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function createEmptyChristmasProgress(dateStr: string = getTodayUtcDateStr()): ChristmasDailyProgress {
  return {
    date: dateStr,
    node1Done: false,
    node2Done: false,
    node3Done: false,
    giftClaimedToday: false,
  };
}

export function normalizeChristmasProgress(
  raw: Partial<ChristmasDailyProgress> | null | undefined,
  todayStr: string = getTodayUtcDateStr()
): ChristmasDailyProgress {
  if (!raw || raw.date !== todayStr) {
    return createEmptyChristmasProgress(todayStr);
  }
  return {
    date: todayStr,
    node1Done: Boolean(raw.node1Done),
    node2Done: Boolean(raw.node2Done),
    node3Done: Boolean(raw.node3Done),
    giftClaimedToday: Boolean(raw.giftClaimedToday),
  };
}

function hashDateSeed(dateStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DailyChristmasSchedule {
  date: string;
  node1: SkillGameMeta;
  node2: SkillGameMeta;
  node3: MatchScenarioMeta;
}

export function getDailyChristmasSchedule(dateStr: string = getTodayUtcDateStr()): DailyChristmasSchedule {
  const skillPool: ChristmasSkillGameId[] = ['shoot_1v1', 'pass_2v1', 'free_kick'];
  const scenarioPool: ChristmasMatchScenarioId[] = ['up_1_0_30', 'down_0_1_0', 'tied_0_0_60'];

  const seed = hashDateSeed(dateStr);
  const firstIdx = seed % skillPool.length;
  const remaining = skillPool.filter((_, idx) => idx !== firstIdx);
  const secondIdx = ((seed >>> 4) + firstIdx) % remaining.length;
  const thirdIdx = ((seed >>> 8) + Math.floor(seed / 7)) % scenarioPool.length;

  return {
    date: dateStr,
    node1: CHRISTMAS_SKILL_GAMES[skillPool[firstIdx]],
    node2: CHRISTMAS_SKILL_GAMES[remaining[secondIdx]],
    node3: CHRISTMAS_MATCH_SCENARIOS[scenarioPool[thirdIdx]],
  };
}

export function toChristmasMatchChallenge(
  nodeIndex: 1 | 2 | 3,
  schedule: DailyChristmasSchedule
): ChristmasMatchChallenge {
  if (nodeIndex === 1) {
    return {
      nodeIndex: 1,
      kind: 'skill',
      skillGameId: schedule.node1.id,
      title: `Node 1 · ${schedule.node1.title}`,
      subtitle: schedule.node1.description,
      targetGoals: schedule.node1.targetGoals,
      totalAttempts: schedule.node1.totalAttempts,
    };
  }
  if (nodeIndex === 2) {
    return {
      nodeIndex: 2,
      kind: 'skill',
      skillGameId: schedule.node2.id,
      title: `Node 2 · ${schedule.node2.title}`,
      subtitle: schedule.node2.description,
      targetGoals: schedule.node2.targetGoals,
      totalAttempts: schedule.node2.totalAttempts,
    };
  }
  return {
    nodeIndex: 3,
    kind: 'match',
    scenarioId: schedule.node3.id,
    title: `Node 3 · ${schedule.node3.title}`,
    subtitle: schedule.node3.description,
  };
}

export function formatMidnightResetCountdown(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const nextMidnightUtc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnightUtc - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}`;
}

export function formatChristmasExpiryBadge(nowMs: number = Date.now()): {
  expired: boolean;
  label: string;
  daysLeft: number;
} {
  const diff = CHRISTMAS_EVENT_EXPIRES_AT - nowMs;
  if (diff <= 0) {
    return { expired: true, label: 'Event Ended', daysLeft: 0 };
  }
  const daysLeft = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  const displayDays = Math.min(35, daysLeft);
  return {
    expired: false,
    label: displayDays === 1 ? 'Expires in 1 day' : `Expires in ${displayDays} days`,
    daysLeft: displayDays,
  };
}

export type ChristmasGiftBundleId = 'day1_gems_112' | 'day2_rankup_shards' | 'day3_coins_gems' | 'day4_gems_vouchers';

export interface ChristmasGiftReward {
  bundleId: ChristmasGiftBundleId;
  dayNumber: number;
  headline: string;
  subline: string;
  gems: number;
  coins: number;
  rankUpPoints: number;
  shards: number;
  vouchers: number;
  guaranteedOvrCard: number | null;
}

export function getChristmasGiftRewardForClaimCount(claimCount: number): ChristmasGiftReward {
  const dayNumber = claimCount + 1;
  const pickByIndex = (idx: number): ChristmasGiftReward => {
    if (idx === 0) {
      return {
        bundleId: 'day1_gems_112',
        dayNumber,
        headline: '3,000 Gems + 112 OVR Player Card',
        subline: 'Day 1 Grand Winter Gift',
        gems: 3000,
        coins: 0,
        rankUpPoints: 0,
        shards: 0,
        vouchers: 0,
        guaranteedOvrCard: 112,
      };
    }
    if (idx === 1) {
      return {
        bundleId: 'day2_rankup_shards',
        dayNumber,
        headline: '500 Rank-Up Points + 500 Event Shards',
        subline: 'Day 2 Frost Boost Bundle',
        gems: 0,
        coins: 0,
        rankUpPoints: 500,
        shards: 500,
        vouchers: 0,
        guaranteedOvrCard: null,
      };
    }
    if (idx === 2) {
      return {
        bundleId: 'day3_coins_gems',
        dayNumber,
        headline: '1,000,000 Coins + 500 Gems',
        subline: 'Day 3 North Pole Treasury',
        gems: 500,
        coins: 1000000,
        rankUpPoints: 0,
        shards: 0,
        vouchers: 0,
        guaranteedOvrCard: null,
      };
    }
    return {
      bundleId: 'day4_gems_vouchers',
      dayNumber,
      headline: '500 Gems + 2 Draft Vouchers',
      subline: 'Day 4 Festive Scout Pack',
      gems: 500,
      coins: 0,
      rankUpPoints: 0,
      shards: 0,
      vouchers: 2,
      guaranteedOvrCard: null,
    };
  };

  if (claimCount < 4) {
    return pickByIndex(claimCount);
  }
  const randomIdx = Math.floor(Math.random() * 4);
  const rolled = pickByIndex(randomIdx);
  return {
    ...rolled,
    subline: `Day ${dayNumber} Mystery Gift Roll`,
  };
}

export function buildWinterAllStarsLineup(): MatchPlayerSpec[] {
  // 118+ OVR Winter All-Stars XI mirrored to defend right goal (+X) and attack left goal (-X)
  const stars: Array<{
    role: MatchPlayerSpec['role'];
    slotLabel: string;
    name: string;
    ovr: number;
    pace: number;
    shooting: number;
    passing: number;
    hx: number;
    hz: number;
  }> = [
    { role: 'GK', slotLabel: 'GK', name: 'Buffon (Frost)', ovr: 120, pace: 86, shooting: 45, passing: 90, hx: 50.2, hz: 0 },
    { role: 'DEF', slotLabel: 'LB', name: 'Maldini (Winter)', ovr: 120, pace: 96, shooting: 72, passing: 90, hx: 34, hz: 22 },
    { role: 'DEF', slotLabel: 'CB', name: 'Van Dijk (Frost)', ovr: 119, pace: 92, shooting: 70, passing: 88, hx: 36, hz: 8 },
    { role: 'DEF', slotLabel: 'CB', name: 'Rüdiger (Frost)', ovr: 119, pace: 94, shooting: 68, passing: 86, hx: 36, hz: -8 },
    { role: 'DEF', slotLabel: 'RB', name: 'Hakimi (Frost)', ovr: 119, pace: 102, shooting: 82, passing: 91, hx: 34, hz: -22 },
    { role: 'MID', slotLabel: 'CM', name: 'Gullit (Frost)', ovr: 121, pace: 97, shooting: 96, passing: 98, hx: 20, hz: 14 },
    { role: 'MID', slotLabel: 'CM', name: 'Bellingham (Frost)', ovr: 120, pace: 94, shooting: 94, passing: 96, hx: 22, hz: 0 },
    { role: 'MID', slotLabel: 'CM', name: 'Zidane (Frost)', ovr: 121, pace: 92, shooting: 95, passing: 101, hx: 20, hz: -14 },
    { role: 'FWD', slotLabel: 'LW', name: 'Neymar (Winter)', ovr: 120, pace: 102, shooting: 96, passing: 97, hx: 7, hz: 20 },
    { role: 'FWD', slotLabel: 'ST', name: 'Ronaldo (Santa XI)', ovr: 122, pace: 101, shooting: 103, passing: 94, hx: 4.5, hz: 0 },
    { role: 'FWD', slotLabel: 'RW', name: 'Messi (Frost)', ovr: 122, pace: 98, shooting: 102, passing: 102, hx: 7, hz: -20 },
  ];

  return stars.map((p) => ({
    role: p.role,
    slotLabel: p.slotLabel,
    name: p.name,
    ovr: p.ovr,
    pace: p.pace,
    shooting: p.shooting,
    passing: p.passing,
    hx: p.hx,
    hz: p.hz,
    playStyles: getPlayerPlayStyles({
      shortName: p.name,
      position: p.slotLabel,
      role: p.role,
      ovr: p.ovr,
      pace: p.pace,
      shooting: p.shooting,
      passing: p.passing,
    }),
  }));
}
