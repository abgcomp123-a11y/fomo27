export interface DivisionTierInfo {
  index: number;
  name: string;
  division: 'Amateur' | 'Pro' | 'World Class' | 'Legendary' | 'FC Champion';
  minStars: number;
  maxStars: number;
  tierSpan: number;
  badgeColor: 'slate' | 'emerald' | 'cyan' | 'amber' | 'purple' | 'gold';
  isChampion?: boolean;
}

export const DIVISION_TIERS: DivisionTierInfo[] = [
  { index: 0, name: 'Amateur III', division: 'Amateur', minStars: 0, maxStars: 2, tierSpan: 3, badgeColor: 'slate' },
  { index: 1, name: 'Amateur II', division: 'Amateur', minStars: 3, maxStars: 5, tierSpan: 3, badgeColor: 'slate' },
  { index: 2, name: 'Amateur I', division: 'Amateur', minStars: 6, maxStars: 8, tierSpan: 3, badgeColor: 'slate' },
  { index: 3, name: 'Pro III', division: 'Pro', minStars: 9, maxStars: 12, tierSpan: 4, badgeColor: 'emerald' },
  { index: 4, name: 'Pro II', division: 'Pro', minStars: 13, maxStars: 16, tierSpan: 4, badgeColor: 'emerald' },
  { index: 5, name: 'Pro I', division: 'Pro', minStars: 17, maxStars: 20, tierSpan: 4, badgeColor: 'emerald' },
  { index: 6, name: 'World Class III', division: 'World Class', minStars: 21, maxStars: 25, tierSpan: 5, badgeColor: 'amber' },
  { index: 7, name: 'World Class II', division: 'World Class', minStars: 26, maxStars: 30, tierSpan: 5, badgeColor: 'amber' },
  { index: 8, name: 'World Class I', division: 'World Class', minStars: 31, maxStars: 35, tierSpan: 5, badgeColor: 'amber' },
  { index: 9, name: 'Legendary III', division: 'Legendary', minStars: 36, maxStars: 40, tierSpan: 5, badgeColor: 'purple' },
  { index: 10, name: 'Legendary II', division: 'Legendary', minStars: 41, maxStars: 45, tierSpan: 5, badgeColor: 'purple' },
  { index: 11, name: 'Legendary I', division: 'Legendary', minStars: 46, maxStars: 50, tierSpan: 5, badgeColor: 'purple' },
  { index: 12, name: 'FC Champion', division: 'FC Champion', minStars: 51, maxStars: Number.POSITIVE_INFINITY, tierSpan: 1, badgeColor: 'gold', isChampion: true },
];

export const PROMOTION_PP_REWARD = 50;
export const LEGENDARY_MIN_TIER_INDEX = 9;

export function getDivisionFromStars(rawStars: number): DivisionTierInfo {
  const stars = Math.max(0, Math.floor(rawStars || 0));
  for (let i = DIVISION_TIERS.length - 1; i >= 0; i--) {
    if (stars >= DIVISION_TIERS[i].minStars) {
      return DIVISION_TIERS[i];
    }
  }
  return DIVISION_TIERS[0];
}

export function getStarsInCurrentTier(rawStars: number): { current: number; required: number; nextTierName: string | null } {
  const stars = Math.max(0, Math.floor(rawStars || 0));
  const tier = getDivisionFromStars(stars);
  if (tier.isChampion) {
    return { current: stars, required: stars, nextTierName: null };
  }
  const nextTier = DIVISION_TIERS[tier.index + 1] ?? null;
  return {
    current: stars - tier.minStars,
    required: tier.tierSpan,
    nextTierName: nextTier ? nextTier.name : null,
  };
}

export function formatDivisionWithStars(rawStars: number): string {
  const stars = Math.max(0, Math.floor(rawStars || 0));
  const tier = getDivisionFromStars(stars);
  if (tier.isChampion) {
    return `${tier.name} • ⭐ ${stars}`;
  }
  const progress = getStarsInCurrentTier(stars);
  return `${tier.name} • ⭐ ${progress.current}/${progress.required}`;
}

/**
 * Migrates legacy fan counts cleanly when h2hStars / vsaStars have not yet been stored.
 * Unmodified starter default (450,000 fans) starts at 0 Stars in Amateur III so players earn
 * every +50 PP promotion milestone cleanly. Legacy fan gains above 450,000 convert at 1 Star per 15,000 fans.
 */
export function migrateLegacyFansToStars(
  explicitStars: number | undefined | null,
  legacyFans?: number | null
): number {
  if (typeof explicitStars === 'number' && Number.isFinite(explicitStars)) {
    return Math.max(0, Math.floor(explicitStars));
  }
  if (typeof legacyFans === 'number' && Number.isFinite(legacyFans) && legacyFans > 450000) {
    return Math.max(1, Math.min(60, Math.round((legacyFans - 450000) / 15000)));
  }
  return 0;
}

export interface StarMatchComputation {
  outcome: 'win' | 'draw' | 'loss';
  oldStars: number;
  newStars: number;
  starDelta: number;
  bonusStreakStar: boolean;
  newWinStreak: number;
  tierBefore: DivisionTierInfo;
  tierAfter: DivisionTierInfo;
  promotedTiersCount: number;
  nextHighestTierIndex: number;
  ppEarned: number;
}

export function computeStarMatchResult(params: {
  currentStars: number;
  highestTierIndex: number;
  currentWinStreak: number;
  userScore: number;
  oppScore: number;
}): StarMatchComputation {
  const oldStars = Math.max(0, Math.floor(params.currentStars || 0));
  const tierBefore = getDivisionFromStars(oldStars);
  const outcome: 'win' | 'draw' | 'loss' =
    params.userScore > params.oppScore ? 'win' : params.userScore === params.oppScore ? 'draw' : 'loss';

  let starDelta = 0;
  let bonusStreakStar = false;
  let newWinStreak = 0;

  if (outcome === 'win') {
    newWinStreak = Math.max(0, Math.floor(params.currentWinStreak || 0)) + 1;
    starDelta = 1;
    if (newWinStreak >= 3 && tierBefore.index < LEGENDARY_MIN_TIER_INDEX) {
      starDelta += 1;
      bonusStreakStar = true;
    }
  } else if (outcome === 'loss') {
    starDelta = oldStars > 0 ? -1 : 0;
    newWinStreak = 0;
  } else {
    starDelta = 0;
    newWinStreak = 0;
  }

  const newStars = Math.max(0, oldStars + starDelta);
  const actualDelta = newStars - oldStars;
  const tierAfter = getDivisionFromStars(newStars);
  const prevHighest = Math.max(0, Math.floor(params.highestTierIndex || 0));
  const promotedTiersCount = Math.max(0, tierAfter.index - prevHighest);
  const nextHighestTierIndex = Math.max(prevHighest, tierAfter.index);
  const ppEarned = promotedTiersCount * PROMOTION_PP_REWARD;

  return {
    outcome,
    oldStars,
    newStars,
    starDelta: actualDelta,
    bonusStreakStar,
    newWinStreak,
    tierBefore,
    tierAfter,
    promotedTiersCount,
    nextHighestTierIndex,
    ppEarned,
  };
}
