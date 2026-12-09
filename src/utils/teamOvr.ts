import { InventoryItem, MatchPlayerSpec, Player, Position, Squad } from '../types';
import {
  BENCH_SLOT_COUNT,
  getFormationDefinition,
  getFormationSlots,
  getPositionCategory,
} from '../data/formations';
import { getPlayerPlayStyles } from '../data/playStyles';

export const RANK_UP_COSTS = [100, 200, 400, 800, 1500] as const;
export const MAX_PLAYER_RANK = 5;
export const STAT_BOOST_PER_RANK = 4;

export interface RankTierInfo {
  rank: number;
  label: string;
  gemBg: string;
  gemBorder: string;
  gemGlow: string;
  textColor: string;
  pillBg: string;
}

export function getRankTierInfo(rawRank: number = 0): RankTierInfo {
  const rank = Math.max(0, Math.min(MAX_PLAYER_RANK, Math.floor(rawRank || 0)));
  switch (rank) {
    case 1:
      return {
        rank: 1,
        label: 'Green',
        gemBg: 'bg-gradient-to-br from-emerald-400 to-green-600',
        gemBorder: 'border-emerald-200',
        gemGlow: 'shadow-[0_0_10px_rgba(34,197,94,0.8)]',
        textColor: 'text-emerald-300',
        pillBg: 'bg-emerald-500/20 border-emerald-400/50',
      };
    case 2:
      return {
        rank: 2,
        label: 'Blue',
        gemBg: 'bg-gradient-to-br from-sky-400 to-blue-600',
        gemBorder: 'border-sky-200',
        gemGlow: 'shadow-[0_0_10px_rgba(59,130,246,0.85)]',
        textColor: 'text-sky-300',
        pillBg: 'bg-blue-500/20 border-blue-400/50',
      };
    case 3:
      return {
        rank: 3,
        label: 'Purple',
        gemBg: 'bg-gradient-to-br from-fuchsia-400 to-purple-600',
        gemBorder: 'border-purple-200',
        gemGlow: 'shadow-[0_0_12px_rgba(168,85,247,0.85)]',
        textColor: 'text-purple-300',
        pillBg: 'bg-purple-500/20 border-purple-400/50',
      };
    case 4:
      return {
        rank: 4,
        label: 'Red',
        gemBg: 'bg-gradient-to-br from-rose-400 to-red-600',
        gemBorder: 'border-red-200',
        gemGlow: 'shadow-[0_0_12px_rgba(239,68,68,0.85)]',
        textColor: 'text-red-300',
        pillBg: 'bg-red-500/20 border-red-400/50',
      };
    case 5:
      return {
        rank: 5,
        label: 'Gold',
        gemBg: 'bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600',
        gemBorder: 'border-yellow-100',
        gemGlow: 'shadow-[0_0_14px_rgba(250,204,21,0.95)]',
        textColor: 'text-amber-300',
        pillBg: 'bg-amber-500/20 border-amber-300/60',
      };
    default:
      return {
        rank: 0,
        label: 'Base',
        gemBg: 'bg-slate-700',
        gemBorder: 'border-slate-500',
        gemGlow: '',
        textColor: 'text-slate-400',
        pillBg: 'bg-slate-800/80 border-slate-700',
      };
  }
}

export function getNextRankCost(currentRank: number): number | null {
  const rank = Math.max(0, Math.floor(currentRank || 0));
  if (rank >= MAX_PLAYER_RANK) return null;
  return RANK_UP_COSTS[rank] ?? null;
}

export function getRankedPlayer(
  basePlayer: Player,
  rank: number = 0,
  level: number = 1
): Player {
  const safeRank = Math.max(0, Math.min(MAX_PLAYER_RANK, Math.floor(rank || 0)));
  const trainBonus = Math.max(0, (level || 1) - 1);
  const statBonus = safeRank * STAT_BOOST_PER_RANK;
  return {
    ...basePlayer,
    ovr: basePlayer.ovr + trainBonus + safeRank,
    pace: basePlayer.pace + statBonus,
    shooting: basePlayer.shooting + statBonus,
    passing: basePlayer.passing + statBonus,
    dribbling: basePlayer.dribbling + statBonus,
    defending: basePlayer.defending + statBonus,
    physical: basePlayer.physical + statBonus,
  };
}

const SECONDARY_POSITION_MAP: Record<Position, Position[]> = {
  GK: [],
  LB: ['CB', 'LM', 'LWB', 'RB'],
  LWB: ['LB', 'LM', 'CB', 'RB'],
  CB: ['LB', 'RB', 'LWB', 'RWB', 'CDM'],
  RB: ['CB', 'RM', 'RWB', 'LB'],
  RWB: ['RB', 'RM', 'CB', 'LB'],
  CDM: ['CM', 'CB'],
  CM: ['CDM', 'CAM', 'LM', 'RM'],
  CAM: ['CM', 'CF', 'ST', 'LW', 'RW', 'LM', 'RM'],
  LM: ['LW', 'CM', 'CAM', 'LB', 'LWB'],
  RM: ['RW', 'CM', 'CAM', 'RB', 'RWB'],
  LW: ['LM', 'RW', 'CF', 'ST', 'CAM'],
  RW: ['RM', 'LW', 'CF', 'ST', 'CAM'],
  CF: ['ST', 'CAM', 'LW', 'RW'],
  ST: ['CF', 'LW', 'RW', 'CAM'],
};

/**
 * Out-of-position penalty per FC Mobile OVR math:
 * 0 = exact position match
 * 1 = secondary / adjacent role (or same outfield category)
 * 2 = wrong area (e.g. FWD in DEF, GK out of goal, etc.)
 */
export function getOutOfPositionPenalty(
  playerPos: Position,
  slotNaturalPos: Position
): 0 | 1 | 2 {
  if (playerPos === slotNaturalPos) return 0;
  if (playerPos === 'GK' || slotNaturalPos === 'GK') return 2;
  if (SECONDARY_POSITION_MAP[slotNaturalPos]?.includes(playerPos)) return 1;
  if (getPositionCategory(playerPos) === getPositionCategory(slotNaturalPos)) return 1;
  return 2;
}

export interface SquadOvrInputItem {
  baseOvr: number;
  rank: number;
  outOfPositionPenalty?: number;
}

export interface TeamOvrBreakdown {
  totalOvr: number;
  avgBaseOvr: number;
  avgRankBonus: number;
  activeCount: number;
  starterCount: number;
  benchCount: number;
  totalPenalty: number;
}

/**
 * Authentic FC Mobile Team OVR calculation:
 * Combines Starting XI + occupied Bench slots into activeSquad:
 * - avgBaseOvr = Math.ceil(sum(p.baseOvr - outOfPositionPenalty) / activeSquad.length)
 * - avgRankBonus = Math.ceil(sum(p.rank) / activeSquad.length)
 * - totalOvr = avgBaseOvr + avgRankBonus
 */
export function calculateTeamOvr(
  startingXI: SquadOvrInputItem[],
  bench: SquadOvrInputItem[] = []
): TeamOvrBreakdown {
  const activeSquad = [...startingXI, ...bench];
  if (activeSquad.length === 0) {
    return {
      totalOvr: 0,
      avgBaseOvr: 0,
      avgRankBonus: 0,
      activeCount: 0,
      starterCount: 0,
      benchCount: 0,
      totalPenalty: 0,
    };
  }

  let sumBaseAdjusted = 0;
  let sumRank = 0;
  let totalPenalty = 0;

  for (const item of activeSquad) {
    const penalty = Math.max(0, item.outOfPositionPenalty ?? 0);
    totalPenalty += penalty;
    sumBaseAdjusted += item.baseOvr - penalty;
    sumRank += Math.max(0, item.rank ?? 0);
  }

  const avgBaseOvr = Math.ceil(sumBaseAdjusted / activeSquad.length);
  const avgRankBonus = Math.ceil(sumRank / activeSquad.length);

  return {
    totalOvr: avgBaseOvr + avgRankBonus,
    avgBaseOvr,
    avgRankBonus,
    activeCount: activeSquad.length,
    starterCount: startingXI.length,
    benchCount: bench.length,
    totalPenalty,
  };
}

export function computeSquadOvrBreakdown(
  squad: Squad,
  userInventory: InventoryItem[],
  playersDb: Player[]
): TeamOvrBreakdown {
  const invMap = new Map<string, InventoryItem>();
  userInventory.forEach((item) => invMap.set(item.instanceId, item));

  const playerMap = new Map<string, Player>();
  playersDb.forEach((p) => playerMap.set(p.id, p));

  const formationSlots = getFormationSlots(squad.formation);
  const startingXI: SquadOvrInputItem[] = [];
  formationSlots.forEach((slot) => {
    const instId = squad.positions[slot.key];
    if (!instId) return;
    const inv = invMap.get(instId);
    if (!inv) return;
    const p = playerMap.get(inv.playerId);
    if (!p) return;
    const trainBonus = Math.max(0, (inv.level || 1) - 1);
    startingXI.push({
      baseOvr: p.ovr + trainBonus,
      rank: inv.rank ?? 0,
      outOfPositionPenalty: getOutOfPositionPenalty(p.position, slot.naturalPos),
    });
  });

  const bench: SquadOvrInputItem[] = [];
  const benchArr = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null);
  benchArr.forEach((instId) => {
    if (!instId) return;
    const inv = invMap.get(instId);
    if (!inv) return;
    const p = playerMap.get(inv.playerId);
    if (!p) return;
    const trainBonus = Math.max(0, (inv.level || 1) - 1);
    bench.push({
      baseOvr: p.ovr + trainBonus,
      rank: inv.rank ?? 0,
      outOfPositionPenalty: 0,
    });
  });

  return calculateTeamOvr(startingXI, bench);
}

export function resolveSquadLineup(
  squad: Squad,
  userInventory: InventoryItem[],
  playersDb: Player[]
): MatchPlayerSpec[] {
  const formationSlots = getFormationSlots(squad.formation);
  return formationSlots.map((slot) => {
    const instId = squad.positions[slot.key];
    if (instId) {
      const inv = userInventory.find((i) => i.instanceId === instId);
      if (inv) {
        const p = playersDb.find((item) => item.id === inv.playerId);
        if (p) {
          const ranked = getRankedPlayer(p, inv.rank ?? 0, inv.level);
          const customLevels = inv.playstyleLevels ?? squad.lineupPlaystyleLevels?.[instId];
          return {
            role: slot.simRole,
            slotLabel: slot.label,
            name: p.shortName,
            ovr: ranked.ovr,
            pace: ranked.pace,
            shooting: ranked.shooting,
            passing: ranked.passing,
            hx: slot.hx,
            hz: slot.hz,
            playStyles: getPlayerPlayStyles(p, customLevels),
            playstyleLevels: customLevels,
          };
        }
      }
    }
    const fb = playersDb.find((item) => item.id === slot.fallbackPlayerId) || playersDb[0];
    return {
      role: slot.simRole,
      slotLabel: slot.label,
      name: fb.shortName,
      ovr: fb.ovr,
      pace: fb.pace,
      shooting: fb.shooting,
      passing: fb.passing,
      hx: slot.hx,
      hz: slot.hz,
      playStyles: getPlayerPlayStyles(fb),
    };
  });
}

export function normalizePlayerName(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type SquadSlotRef = { kind: 'pitch'; key: string } | { kind: 'bench'; index: number };

export function getActiveSquadNormalizedNames(
  squad: Squad,
  userInventory: InventoryItem[],
  playersDb: Player[],
  excludeSlot?: SquadSlotRef | null
): Map<string, string> {
  const invMap = new Map<string, InventoryItem>();
  userInventory.forEach((item) => invMap.set(item.instanceId, item));

  const playerMap = new Map<string, Player>();
  playersDb.forEach((p) => playerMap.set(p.id, p));

  const activeNames = new Map<string, string>();
  const slots = getFormationSlots(squad.formation);

  slots.forEach((slot) => {
    if (excludeSlot?.kind === 'pitch' && excludeSlot.key === slot.key) return;
    const instId = squad.positions[slot.key];
    if (!instId) return;
    const inv = invMap.get(instId);
    if (!inv) return;
    const p = playerMap.get(inv.playerId);
    if (!p) return;
    const norm = normalizePlayerName(p.name);
    if (norm && !activeNames.has(norm)) {
      activeNames.set(norm, slot.label);
    }
  });

  const benchArr = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null);
  benchArr.forEach((instId, idx) => {
    if (excludeSlot?.kind === 'bench' && excludeSlot.index === idx) return;
    if (!instId) return;
    const inv = invMap.get(instId);
    if (!inv) return;
    const p = playerMap.get(inv.playerId);
    if (!p) return;
    const norm = normalizePlayerName(p.name);
    if (norm && !activeNames.has(norm)) {
      activeNames.set(norm, `SUB ${idx + 1}`);
    }
  });

  return activeNames;
}

export function sanitizeSquadNoDuplicates(
  squad: Squad,
  userInventory: InventoryItem[],
  playersDb: Player[]
): Squad {
  const def = getFormationDefinition(squad.formation);
  const invMap = new Map<string, InventoryItem>();
  userInventory.forEach((item) => invMap.set(item.instanceId, item));

  const playerMap = new Map<string, Player>();
  playersDb.forEach((p) => playerMap.set(p.id, p));

  const usedInstanceIds = new Set<string>();
  const usedNormNames = new Set<string>();
  const cleanPositions: Record<string, string | null> = {};

  def.slots.forEach((slot) => {
    const instId = squad.positions?.[slot.key] ?? null;
    if (!instId) {
      cleanPositions[slot.key] = null;
      return;
    }
    const inv = invMap.get(instId);
    const p = inv ? playerMap.get(inv.playerId) : undefined;
    if (!inv || !p) {
      cleanPositions[slot.key] = null;
      return;
    }
    const norm = normalizePlayerName(p.name);
    if (usedInstanceIds.has(instId) || (norm && usedNormNames.has(norm))) {
      cleanPositions[slot.key] = null;
      return;
    }
    usedInstanceIds.add(instId);
    if (norm) usedNormNames.add(norm);
    cleanPositions[slot.key] = instId;
  });

  const cleanBench = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => {
    const instId = squad.bench?.[idx] ?? null;
    if (!instId) return null;
    const inv = invMap.get(instId);
    const p = inv ? playerMap.get(inv.playerId) : undefined;
    if (!inv || !p) return null;
    const norm = normalizePlayerName(p.name);
    if (usedInstanceIds.has(instId) || (norm && usedNormNames.has(norm))) {
      return null;
    }
    usedInstanceIds.add(instId);
    if (norm) usedNormNames.add(norm);
    return instId;
  });

  return {
    formation: def.id,
    positions: cleanPositions,
    bench: cleanBench,
  };
}

export function remapSquadToFormation(
  prevSquad: Squad,
  newFormationId: string,
  userInventory: InventoryItem[],
  playersDb: Player[]
): Squad {
  const targetDef = getFormationDefinition(newFormationId);
  const invMap = new Map<string, InventoryItem>();
  userInventory.forEach((item) => invMap.set(item.instanceId, item));

  const playerMap = new Map<string, Player>();
  playersDb.forEach((p) => playerMap.set(p.id, p));

  const newPositions: Record<string, string | null> = {};
  targetDef.slots.forEach((s) => {
    newPositions[s.key] = null;
  });

  const prevEntries = Object.entries(prevSquad.positions || {}).filter(
    (entry): entry is [string, string] => Boolean(entry[1] && invMap.has(entry[1]))
  );
  const assignedInstances = new Set<string>();

  // Pass 1: Keep exact slot key matches (e.g. GK, CB1, CB2, LB, RB, ST)
  targetDef.slots.forEach((slot) => {
    const match = prevSquad.positions?.[slot.key];
    if (match && invMap.has(match) && !assignedInstances.has(match)) {
      newPositions[slot.key] = match;
      assignedInstances.add(match);
    }
  });

  const remainingStarters = prevEntries
    .map(([, instId]) => instId)
    .filter((id) => !assignedInstances.has(id));

  const getPlayerPos = (instId: string): Position | null => {
    const inv = invMap.get(instId);
    if (!inv) return null;
    return playerMap.get(inv.playerId)?.position ?? null;
  };

  // Pass 2: Match remaining starters to slots with exact natural position fit
  targetDef.slots.forEach((slot) => {
    if (newPositions[slot.key]) return;
    const idx = remainingStarters.findIndex((id) => getPlayerPos(id) === slot.naturalPos);
    if (idx >= 0) {
      const [chosen] = remainingStarters.splice(idx, 1);
      newPositions[slot.key] = chosen;
      assignedInstances.add(chosen);
    }
  });

  // Pass 3: Match remaining starters to slots in the same category (GK/DEF/MID/FWD)
  targetDef.slots.forEach((slot) => {
    if (newPositions[slot.key]) return;
    const idx = remainingStarters.findIndex((id) => {
      const pos = getPlayerPos(id);
      return pos ? getPositionCategory(pos) === slot.category : false;
    });
    if (idx >= 0) {
      const [chosen] = remainingStarters.splice(idx, 1);
      newPositions[slot.key] = chosen;
      assignedInstances.add(chosen);
    }
  });

  // Pass 4: Fill any remaining empty starter slots with leftover starters
  targetDef.slots.forEach((slot) => {
    if (newPositions[slot.key]) return;
    const next = remainingStarters.shift();
    if (next) {
      newPositions[slot.key] = next;
      assignedInstances.add(next);
    }
  });

  return sanitizeSquadNoDuplicates(
    {
      formation: targetDef.id,
      positions: newPositions,
      bench: prevSquad.bench,
    },
    userInventory,
    playersDb
  );
}

