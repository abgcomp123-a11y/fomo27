import React, { useMemo, useState } from 'react';
import { BADGE_STORE_EXPIRES_AT, InventoryItem, Player, PlayStyleId, Squad, WINTER_BADGE_ID } from '../types';
import { PlayerCard, RankGemBadge } from '../components/PlayerCard';
import { PlayerPortrait } from '../components/PlayerPortrait';
import {
  ALL_FORMATIONS,
  BENCH_SLOT_COUNT,
  FORMATION_GROUPS,
  FormationDefenseGroup,
  getFormationDefinition,
  getFormationSlots,
  getPositionCategory,
  PositionCategory,
} from '../data/formations';
import {
  ALL_PLAYSTYLE_IDS,
  getPlayerPlayStyles,
  MAX_ACTIVE_PLAYSTYLES,
  MAX_GOLD_PLAYSTYLES,
  PLAYSTYLE_DEFINITIONS,
  PLAYSTYLE_UNLOCK_LV1_COST,
  PLAYSTYLE_UPGRADE_LV2_COST,
} from '../data/playStyles';
import {
  getActiveSquadNormalizedNames,
  getNextRankCost,
  getPlayerAltPositions,
  getRankTierInfo,
  getRankedPlayer,
  getSlotPositionFit,
  MAX_PLAYER_RANK,
  normalizePlayerName,
  STAT_BOOST_PER_RANK,
  TeamOvrBreakdown,
} from '../utils/teamOvr';
import {
  Users,
  Plus,
  Trash2,
  Zap,
  ArrowRightLeft,
  UserPlus,
  UserMinus,
  X,
  ArrowUpDown,
  Check,
  AlertTriangle,
  ArrowUpCircle,
  Info,
  Star,
  ChevronDown,
  LayoutGrid,
  Lock,
  Unlock,
} from 'lucide-react';

export type SquadSlotTarget =
  | { kind: 'pitch'; key: string }
  | { kind: 'bench'; index: number };

interface MyClubScreenProps {
  squad: Squad;
  teamOvr: number;
  teamOvrBreakdown: TeamOvrBreakdown;
  coins: number;
  rankUpPoints: number;
  playstylePoints: number;
  playersDb: Player[];
  userInventory: InventoryItem[];
  onAssignSlot: (target: SquadSlotTarget, instanceId: string | null) => void;
  onSwapSlots: (slotA: SquadSlotTarget, slotB: SquadSlotTarget) => void;
  onSelectFormation: (formationId: string) => void;
  onTrainPlayer: (instanceId: string) => boolean;
  onRankUpPlayer: (instanceId: string) => {
    success: boolean;
    newRank?: number;
    cost?: number;
    reason?: string;
  };
  onUpgradePlayStyle: (
    instanceId: string,
    playStyleId: PlayStyleId
  ) => {
    success: boolean;
    level?: 1 | 2;
    cost?: number;
    reason?: string;
  };
  ownedBadges?: string[];
  equippedBadgeId?: string | null;
  onEquipBadge?: (badgeId: string | null) => void;
  onSellPlayer: (instanceId: string) => void;
}

const isSameSlot = (a: SquadSlotTarget | null, b: SquadSlotTarget | null) => {
  if (!a || !b || a.kind !== b.kind) return false;
  return a.kind === 'pitch'
    ? a.key === (b as { kind: 'pitch'; key: string }).key
    : a.index === (b as { kind: 'bench'; index: number }).index;
};

export const MyClubScreen: React.FC<MyClubScreenProps> = ({
  squad,
  teamOvr,
  teamOvrBreakdown,
  coins,
  rankUpPoints,
  playstylePoints,
  playersDb,
  userInventory,
  ownedBadges = [],
  equippedBadgeId = null,
  onEquipBadge,
  onAssignSlot,
  onSwapSlots,
  onSelectFormation,
  onTrainPlayer,
  onRankUpPlayer,
  onUpgradePlayStyle,
  onSellPlayer,
}) => {
  const [activeTab, setActiveTab] = useState<'lineup' | 'inventory'>('lineup');
  const [selectedSlot, setSelectedSlot] = useState<SquadSlotTarget | null>(null);
  const [drawerTargetSlot, setDrawerTargetSlot] = useState<SquadSlotTarget | null>(null);
  const [dragSourceSlot, setDragSourceSlot] = useState<SquadSlotTarget | null>(null);
  const [detailsInstanceId, setDetailsInstanceId] = useState<string | null>(null);
  const [showFormationModal, setShowFormationModal] = useState<boolean>(false);
  const [formationGroupFilter, setFormationGroupFilter] = useState<'ALL' | FormationDefenseGroup>('ALL');
  const [modalFeedback, setModalFeedback] = useState<{
    tone: 'success' | 'warn';
    text: string;
  } | null>(null);
  const [showOvrTooltip, setShowOvrTooltip] = useState(false);

  const [posFilter, setPosFilter] = useState<'ALL' | PositionCategory>('ALL');
  const [ovrSortDesc, setOvrSortDesc] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);

  const activeFormationDef = useMemo(
    () => getFormationDefinition(squad.formation),
    [squad.formation]
  );
  const formationSlots = activeFormationDef.slots;

  const benchSlots = useMemo(
    () => Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
    [squad.bench]
  );

  const resolvedInventory = useMemo(() => {
    return userInventory
      .map((inv) => {
        const base = playersDb.find((p) => p.id === inv.playerId);
        if (!base) return null;
        const rank = Math.max(0, Math.min(MAX_PLAYER_RANK, inv.rank ?? 0));
        const rankedPlayer = getRankedPlayer(base, rank, inv.level);
        return {
          ...inv,
          rank,
          player: base,
          rankedPlayer,
          basePlusLevelOvr: base.ovr + Math.max(0, inv.level - 1),
          effectiveOvr: rankedPlayer.ovr,
          category: getPositionCategory(base.position),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [userInventory, playersDb]);

  const inventoryByInstance = useMemo(() => {
    const map = new Map<string, (typeof resolvedInventory)[number]>();
    resolvedInventory.forEach((item) => map.set(item.instanceId, item));
    return map;
  }, [resolvedInventory]);

  // Track where each instanceId is currently slotted
  const slotLocationByInstance = useMemo(() => {
    const map = new Map<string, string>();
    formationSlots.forEach((slot) => {
      const id = squad.positions[slot.key];
      if (id) map.set(id, slot.label);
    });
    benchSlots.forEach((id, idx) => {
      if (id) map.set(id, `SUB ${idx + 1}`);
    });
    return map;
  }, [squad.positions, benchSlots, formationSlots]);

  const filledStartersCount = useMemo(
    () =>
      formationSlots.filter((slot) => {
        const id = squad.positions[slot.key];
        return Boolean(id && inventoryByInstance.has(id));
      }).length,
    [squad.positions, inventoryByInstance, formationSlots]
  );

  const getSlotInstanceId = (slot: SquadSlotTarget | null): string | null => {
    if (!slot) return null;
    return slot.kind === 'pitch' ? squad.positions[slot.key] ?? null : benchSlots[slot.index] ?? null;
  };

  const getSlotLabel = (slot: SquadSlotTarget): string => {
    if (slot.kind === 'bench') return `SUB ${slot.index + 1}`;
    const found = formationSlots.find((s) => s.key === slot.key);
    return found ? found.label : slot.key;
  };

  const handleSlotClick = (slot: SquadSlotTarget) => {
    const clickedInstanceId = getSlotInstanceId(slot);

    if (selectedSlot) {
      if (isSameSlot(selectedSlot, slot)) {
        setSelectedSlot(null);
        return;
      }
      onSwapSlots(selectedSlot, slot);
      setSelectedSlot(null);
      return;
    }

    if (clickedInstanceId) {
      setSelectedSlot(slot);
    } else {
      setDrawerTargetSlot(slot);
    }
  };

  const handleOpenDrawerForSlot = (slot: SquadSlotTarget) => {
    setSelectedSlot(null);
    setDrawerTargetSlot(slot);
  };

  const handleRemoveSlotToReserves = (slot: SquadSlotTarget) => {
    onAssignSlot(slot, null);
    setSelectedSlot(null);
  };

  const handleTrainWithFeedback = (instanceId: string) => {
    const ok = onTrainPlayer(instanceId);
    if (!ok) {
      setNotice('Need 10,000 Coins to train a player (+1 OVR).');
    } else {
      setNotice(null);
    }
  };

  const openPlayerDetailsModal = (instanceId: string) => {
    setModalFeedback(null);
    setDetailsInstanceId(instanceId);
  };

  const handleRankUpClick = (instanceId: string) => {
    const res = onRankUpPlayer(instanceId);
    if (res.success && res.newRank !== undefined) {
      const info = getRankTierInfo(res.newRank);
      setModalFeedback({
        tone: 'success',
        text: `Ranked up to Rank ${res.newRank} (${info.label})! +1 OVR & +${STAT_BOOST_PER_RANK} to all face stats.`,
      });
    } else {
      setModalFeedback({
        tone: 'warn',
        text: res.reason || 'Unable to rank up this player.',
      });
    }
  };

  const filteredSortedInventory = useMemo(() => {
    return resolvedInventory
      .filter((item) => (posFilter === 'ALL' ? true : item.category === posFilter))
      .sort((a, b) =>
        ovrSortDesc
          ? b.effectiveOvr - a.effectiveOvr || a.player.shortName.localeCompare(b.player.shortName)
          : a.effectiveOvr - b.effectiveOvr || a.player.shortName.localeCompare(b.player.shortName)
      );
  }, [resolvedInventory, posFilter, ovrSortDesc]);

  const selectedInstanceId = getSlotInstanceId(selectedSlot);
  const selectedEntry = selectedInstanceId ? inventoryByInstance.get(selectedInstanceId) ?? null : null;
  const selectedSlotSpec =
    selectedSlot && selectedSlot.kind === 'pitch'
      ? formationSlots.find((s) => s.key === selectedSlot.key) ?? null
      : null;
  const selectedFit =
    selectedSlotSpec && selectedEntry
      ? getSlotPositionFit(selectedEntry.player, selectedSlotSpec.naturalPos, selectedEntry.rank)
      : null;
  const selectedPenalty = selectedFit ? selectedFit.penalty : 0;

  const activeNamesExcludingDrawer = useMemo(
    () =>
      drawerTargetSlot
        ? getActiveSquadNormalizedNames(squad, userInventory, playersDb, drawerTargetSlot)
        : new Map<string, string>(),
    [squad, userInventory, playersDb, drawerTargetSlot]
  );

  const drawerTargetSpec = useMemo(
    () =>
      drawerTargetSlot && drawerTargetSlot.kind === 'pitch'
        ? formationSlots.find((s) => s.key === drawerTargetSlot.key) ?? null
        : null,
    [drawerTargetSlot, formationSlots]
  );

  const modalEntry = detailsInstanceId ? inventoryByInstance.get(detailsInstanceId) ?? null : null;

  const getRarityBorder = (rarity: Player['rarity']) => {
    switch (rarity) {
      case 'Shapeshifter':
        return 'border-emerald-400 bg-gradient-to-b from-emerald-500/35 via-slate-900 to-fuchsia-950/90 shadow-[0_0_16px_rgba(217,70,239,0.38)]';
      case 'Icon':
        return 'border-amber-400 bg-gradient-to-b from-amber-500/35 via-slate-900 to-amber-950/90';
      case 'TOTY':
        return 'border-cyan-400 bg-gradient-to-b from-cyan-500/35 via-slate-900 to-blue-950/90';
      case 'UCL':
        return 'border-indigo-400 bg-gradient-to-b from-indigo-500/35 via-slate-900 to-purple-950/90';
      case 'Heroes':
        return 'border-red-400 bg-gradient-to-b from-red-500/35 via-slate-900 to-amber-950/90';
      default:
        return 'border-slate-400 bg-gradient-to-b from-slate-700/40 via-slate-900 to-slate-950';
    }
  };

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 pb-28 flex flex-col gap-3 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 relative max-w-full">
          <h2 className="text-lg font-black tracking-tight flex items-center gap-2 uppercase">
            <Users className="w-4 h-4 text-cyan-400" />
            MY CLUB
          </h2>

          {/* Formation Picker Trigger Button */}
          <button
            type="button"
            onClick={() => setShowFormationModal(true)}
            className="flex items-center gap-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 hover:border-cyan-300 px-2.5 sm:px-3 py-1 rounded-xl text-xs font-black text-cyan-200 transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-cyan-400" />
            <span>{activeFormationDef.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-cyan-300" />
          </button>

          {/* Squad Badge + Authentic FC Mobile Team OVR Breakdown Tooltip */}
          <div
            onMouseEnter={() => setShowOvrTooltip(true)}
            onMouseLeave={() => setShowOvrTooltip(false)}
            onClick={() => setShowOvrTooltip((prev) => !prev)}
            className="relative flex items-center gap-1.5 sm:gap-2 text-xs font-bold tabular-nums bg-slate-900/90 border border-slate-700 hover:border-amber-400/60 px-2.5 sm:px-3 py-1 rounded-xl cursor-pointer transition-colors"
          >
            <span className="text-slate-200">XI {filledStartersCount}/11</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-400 font-mono font-black flex items-center gap-1">
              OVR {teamOvr}
              <Info className="w-3.5 h-3.5 text-amber-300/80" />
            </span>

            {showOvrTooltip && (
              <div className="absolute top-full left-0 mt-2 z-50 w-[86vw] max-w-xs sm:w-80 rounded-2xl bg-[#090f1d] border border-amber-400/50 p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.85)] text-left cursor-default">
                <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    FC Mobile Team OVR Formula
                  </span>
                  <span className="text-xs font-black font-mono text-white">
                    {teamOvr} OVR
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono bg-slate-950/90 border border-slate-800 rounded-xl px-3 py-2 mb-2">
                  <span className="text-slate-200">
                    Base OVR: <strong className="text-cyan-300">{teamOvrBreakdown.avgBaseOvr}</strong>
                  </span>
                  <span className="text-slate-500">+</span>
                  <span className="text-slate-200">
                    Rank Bonus: <strong className="text-purple-300">+{teamOvrBreakdown.avgRankBonus}</strong>
                  </span>
                  {equippedBadgeId === WINTER_BADGE_ID && Date.now() < BADGE_STORE_EXPIRES_AT && (
                    <>
                      <span className="text-slate-500">+</span>
                      <span className="text-cyan-300">
                        Badge: <strong className="font-black text-cyan-200">+2</strong>
                      </span>
                    </>
                  )}
                  <span className="text-slate-500">=</span>
                  <span className="text-amber-400 font-black">{teamOvr}</span>
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed">
                  Calculated across{' '}
                  <strong className="text-white">
                    {teamOvrBreakdown.activeCount} active players
                  </strong>{' '}
                  ({teamOvrBreakdown.starterCount} XI + {teamOvrBreakdown.benchCount} Bench) using
                  ceil averages.
                  {teamOvrBreakdown.totalPenalty > 0 && (
                    <span className="block text-amber-300 mt-1">
                      Out-of-position penalty total: -{teamOvrBreakdown.totalPenalty} OVR across
                      starters.
                    </span>
                  )}
                  {equippedBadgeId === WINTER_BADGE_ID && Date.now() < BADGE_STORE_EXPIRES_AT && (
                    <span className="block text-cyan-300 font-bold mt-1">
                      ❄️ Winter Badge active: +2 Team OVR & +4 PACE & +3 DRIBBLING in live matches!
                    </span>
                  )}
                </p>
                <p className="text-[10px] text-slate-400 mt-1.5">
                  Tip: Rank up cards or remove lower-OVR bench substitutes to boost Team OVR.
                </p>
              </div>
            )}
          </div>

          {/* ❄️ Club Badge Slot / Equip Button */}
          {Date.now() < BADGE_STORE_EXPIRES_AT && equippedBadgeId === WINTER_BADGE_ID ? (
            <button
              type="button"
              onClick={() => {
                if (onEquipBadge) onEquipBadge(null);
                setNotice('Unequipped Winter Badge.');
              }}
              title="Equipped: ❄️ Winter Badge (+2 Team OVR, +4 PAC, +3 DRI). Tap to unequip."
              className="flex items-center gap-1.5 bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-blue-500/25 border-2 border-cyan-400/80 px-2.5 sm:px-3 py-1 rounded-xl text-xs font-black text-cyan-200 shadow-[0_0_18px_rgba(6,182,212,0.45)] hover:brightness-110 cursor-pointer transition-all animate-pulse"
            >
              <span className="text-sm">❄️</span>
              <span className="hidden sm:inline">Winter Badge</span>
              <span className="text-cyan-300 font-mono">+2 OVR</span>
              <span className="text-[9px] bg-cyan-400 text-slate-950 px-1 py-0.2 rounded font-black leading-tight">ON</span>
            </button>
          ) : Date.now() < BADGE_STORE_EXPIRES_AT && ownedBadges.includes(WINTER_BADGE_ID) ? (
            <button
              type="button"
              onClick={() => {
                if (onEquipBadge) onEquipBadge(WINTER_BADGE_ID);
                setNotice('❄️ Equipped Winter Badge! +2 Team OVR and +4 PAC & +3 DRI applied.');
              }}
              title="Tap to equip Winter Badge (+2 Team OVR, +4 PAC, +3 DRI)"
              className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-cyan-500/15 border border-cyan-400/50 hover:border-cyan-300 px-2.5 sm:px-3 py-1 rounded-xl text-xs font-black text-cyan-300 cursor-pointer transition-all"
            >
              <span className="text-sm">❄️</span>
              <span>Equip Winter Badge</span>
            </button>
          ) : (
            <div
              title={
                Date.now() >= BADGE_STORE_EXPIRES_AT
                  ? 'Season 1 Winter Badge has expired and left clubs.'
                  : 'Unlock the exclusive Winter Badge in the Store for 200 FP (+2 Team OVR, +4 PAC, +3 DRI)'
              }
              className="hidden lg:flex items-center gap-1.5 bg-slate-900/60 border border-slate-800 px-2.5 py-1 rounded-xl text-[11px] font-bold text-slate-400"
            >
              <span>❄️</span>
              <span>{Date.now() >= BADGE_STORE_EXPIRES_AT ? 'No Badge (Season 1 Ended)' : 'No Badge (Store: 200 FP)'}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-purple-500/15 border border-purple-400/40 px-2.5 py-1 rounded-xl text-[11px] font-mono font-black text-purple-200 tabular-nums">
            <ArrowUpCircle className="w-3.5 h-3.5 text-purple-300" />
            <span>{rankUpPoints.toLocaleString()} Rank-Up</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {notice && (
            <div className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-semibold flex items-center gap-2">
              <span>{notice}</span>
              <button onClick={() => setNotice(null)} className="hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap bg-slate-900 border border-slate-800 p-1 rounded-xl max-w-full">
            <button
              onClick={() => setActiveTab('lineup')}
              className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'lineup'
                  ? 'bg-cyan-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Starting XI & Bench
            </button>
            <button
              onClick={() => {
                setSelectedSlot(null);
                setActiveTab('inventory');
              }}
              className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'inventory'
                  ? 'bg-cyan-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Inventory ({userInventory.length})
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'lineup' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 my-auto items-stretch">
          {/* Left: 2D Landscape Pitch with 11 Interactive Slots */}
          <div className="lg:col-span-8 relative rounded-2xl bg-gradient-to-r from-emerald-950 via-emerald-900/95 to-emerald-950 border-2 border-emerald-500/40 shadow-[0_0_30px_rgba(16,185,129,0.18)] overflow-hidden h-[320px] sm:h-[360px]">
            {/* Pitch Markings */}
            <div className="absolute inset-3 border border-white/20 rounded-xl pointer-events-none" />
            <div className="absolute inset-y-3 left-1/2 w-px bg-white/20 pointer-events-none" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/20 pointer-events-none" />
            <div className="absolute top-1/2 left-3 -translate-y-1/2 w-12 h-32 border border-l-0 border-white/20 pointer-events-none" />
            <div className="absolute top-1/2 right-3 -translate-y-1/2 w-12 h-32 border border-r-0 border-white/20 pointer-events-none" />

            {/* Helper instruction ribbon */}
            <div className="absolute top-2 left-4 z-10 text-[10px] font-bold text-emerald-100/80 bg-black/45 px-2.5 py-0.5 rounded border border-white/10 pointer-events-none">
              {selectedSlot
                ? `Selected ${getSlotLabel(selectedSlot)} — Tap or drop on any Pitch or Bench slot to swap`
                : 'Tap or drag to swap · Double-tap or click Rank Up for player details'}
            </div>

            {formationSlots.map((slot) => {
              const target: SquadSlotTarget = { kind: 'pitch', key: slot.key };
              const instanceId = squad.positions[slot.key];
              const entry = instanceId ? inventoryByInstance.get(instanceId) ?? null : null;
              const isSelected = isSameSlot(selectedSlot, target);
              const fit = entry
                ? getSlotPositionFit(entry.player, slot.naturalPos, entry.rank)
                : null;
              const penalty = fit ? fit.penalty : 0;
              const effectiveSlotOvr = entry ? Math.max(1, entry.effectiveOvr - penalty) : 0;

              return (
                <div
                  key={slot.key}
                  style={{ top: slot.top, left: slot.left }}
                  draggable={Boolean(entry)}
                  onDragStart={() => setDragSourceSlot(target)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragSourceSlot) {
                      onSwapSlots(dragSourceSlot, target);
                      setDragSourceSlot(null);
                      setSelectedSlot(null);
                    }
                  }}
                  onClick={() => handleSlotClick(target)}
                  onDoubleClick={() => {
                    if (entry) openPlayerDetailsModal(entry.instanceId);
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-all duration-200 ${
                    isSelected ? 'z-30 scale-110' : 'z-20 hover:scale-105'
                  }`}
                >
                  {entry && fit ? (
                    <div
                      className={`w-[50px] sm:w-[66px] rounded-xl border px-1 sm:px-1.5 py-0.5 sm:py-1 flex flex-col items-center shadow-lg relative ${getRarityBorder(
                        entry.player.rarity
                      )} ${
                        isSelected
                          ? 'ring-2 ring-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.6)]'
                          : ''
                      }`}
                    >
                      {/* Top row: Effective Slot OVR + Position Fit indicator */}
                      <div className="w-full flex items-center justify-between leading-none relative z-20">
                        <span
                          className={`text-[10px] sm:text-[11px] font-black font-mono tabular-nums ${
                            fit.kind === 'unnatural'
                              ? 'text-rose-300'
                              : fit.kind === 'alt_locked'
                                ? 'text-amber-300'
                                : fit.kind === 'alt_unlocked'
                                  ? 'text-emerald-300'
                                  : 'text-white'
                          }`}
                        >
                          {effectiveSlotOvr}
                        </span>
                        <span
                          title={
                            fit.kind === 'primary'
                              ? `Primary ${slot.label} (100% OVR · 0 penalty)`
                              : fit.kind === 'alt_unlocked'
                                ? `ALT POS UNLOCKED (${entry.player.position} at ${slot.label} · Rank ${entry.rank} · 100% OVR)`
                                : fit.kind === 'alt_locked'
                                  ? `Alt Pos (${entry.player.position} at ${slot.label}): -${penalty} OVR • Rank 3 Unlocks 100%`
                                  : `Unnatural Pos (${entry.player.position} at ${slot.label}): -12 OVR`
                          }
                          className={`px-0.5 sm:px-1 py-0.5 rounded text-[7px] sm:text-[8px] font-black uppercase leading-none ${
                            fit.kind === 'primary'
                              ? 'bg-emerald-500 text-slate-950'
                              : fit.kind === 'alt_unlocked'
                                ? 'bg-emerald-400 text-slate-950 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                                : fit.kind === 'alt_locked'
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-rose-500 text-white'
                          }`}
                        >
                          {fit.kind === 'alt_unlocked'
                            ? 'ALT ✓'
                            : fit.kind === 'primary'
                              ? entry.player.position
                              : `${entry.player.position}-${penalty}`}
                        </span>
                      </div>

                      <div className="relative z-10 flex items-end justify-center -my-0.5">
                        <PlayerPortrait
                          player={entry.player}
                          size="xs"
                          showCredit={false}
                          priority={0}
                          className="!w-7 !h-6 sm:!w-9 sm:!h-8"
                        />
                      </div>

                      <span className="relative z-20 text-[8px] sm:text-[9px] font-extrabold text-white truncate max-w-[44px] sm:max-w-[58px] leading-tight">
                        {entry.player.shortName}
                      </span>

                      <div className="relative z-20 flex items-center justify-center gap-0.5 sm:gap-1 mt-0.5">
                        <span className="text-[7px] sm:text-[8px] font-bold text-slate-300/90 uppercase tracking-wider leading-none">
                          {slot.label}
                        </span>
                        {entry.rank > 0 && <RankGemBadge rank={entry.rank} size="xs" />}
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`w-[46px] h-[44px] sm:w-[58px] sm:h-[54px] rounded-xl bg-black/60 border border-dashed flex flex-col items-center justify-center transition-colors ${
                        selectedSlot
                          ? 'border-cyan-400 text-cyan-300 bg-cyan-500/15'
                          : 'border-emerald-400/70 text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span className="text-[8px] sm:text-[9px] font-black mt-0.5">{slot.label}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: Slot Inspector & 7-Player Substitutes Bench */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-2.5">
            {/* Slot Inspector Card */}
            <div className="rounded-2xl bg-[#0a101d] border border-slate-800 p-3 flex flex-col justify-between min-h-[156px]">
              {selectedSlot && selectedEntry ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <PlayerPortrait
                        player={selectedEntry.player}
                        size="xs"
                        showCredit={true}
                        priority={0}
                        className="!w-10 !h-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-base font-black font-mono text-amber-400 tabular-nums">
                            {Math.max(1, selectedEntry.effectiveOvr - selectedPenalty)}
                          </span>
                          {selectedEntry.rank > 0 && (
                            <RankGemBadge rank={selectedEntry.rank} size="sm" />
                          )}
                          <span className="text-xs font-black text-white truncate max-w-[110px]">
                            {selectedEntry.player.name}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                          {selectedEntry.player.club} · Rank {selectedEntry.rank} ({getRankTierInfo(selectedEntry.rank).label})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {selectedSlot.kind === 'pitch' && selectedFit && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase flex items-center gap-1 ${
                            selectedFit.kind === 'primary'
                              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                              : selectedFit.kind === 'alt_unlocked'
                                ? 'bg-emerald-400/25 border border-emerald-300 text-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.45)]'
                                : selectedFit.kind === 'alt_locked'
                                  ? 'bg-amber-500/20 border border-amber-400/60 text-amber-300'
                                  : 'bg-rose-500/20 border border-rose-400/60 text-rose-300'
                          }`}
                        >
                          {selectedFit.isUnlocked ? (
                            <Check className="w-2.5 h-2.5" />
                          ) : (
                            <AlertTriangle className="w-2.5 h-2.5" />
                          )}
                          {selectedFit.kind === 'primary'
                            ? 'In Pos'
                            : selectedFit.badgeText}
                        </span>
                      )}
                      <button
                        onClick={() => setSelectedSlot(null)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[10px] text-cyan-300/90 my-1.5 flex items-center gap-1">
                    <ArrowRightLeft className="w-3 h-3 shrink-0" />
                    Tap any other Pitch or Bench slot to swap.
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      onClick={() => openPlayerDetailsModal(selectedEntry.instanceId)}
                      className="py-1.5 px-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:brightness-110 text-white font-black text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <ArrowUpCircle className="w-3 h-3" />
                      Rank Up
                    </button>
                    <button
                      onClick={() => handleOpenDrawerForSlot(selectedSlot)}
                      className="py-1.5 px-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <UserPlus className="w-3 h-3" />
                      Replace
                    </button>
                    <button
                      onClick={() => handleTrainWithFeedback(selectedEntry.instanceId)}
                      className="py-1.5 px-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Zap className="w-3 h-3" />
                      Train
                    </button>
                    <button
                      onClick={() => handleRemoveSlotToReserves(selectedSlot)}
                      className="py-1.5 px-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 font-bold text-[10px] flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <UserMinus className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col justify-between h-full">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400">
                      Squad Controls
                    </span>
                    <h3 className="text-xs font-black text-white mt-0.5">
                      Tap a Slot to Manage, Rank Up, or Swap
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                      Select any player to Rank Up (+1 OVR &amp; +4 all stats), replace from Inventory, or swap Pitch &amp; Bench slots.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-[10px] pt-2 border-t border-white/10">
                    <span className="flex items-center gap-1 text-emerald-300 font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      Primary / R3 Alt (0)
                    </span>
                    <span className="flex items-center gap-1 text-amber-300 font-bold">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      Alt &lt;R3 (-4/-2)
                    </span>
                    <span className="flex items-center gap-1 text-rose-300 font-bold">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      Unnatural (-12)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Bench Panel (7 Substitutes) */}
            <div className="rounded-2xl bg-[#0a101d] border border-slate-800 p-2.5 flex-1 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-200">
                  Substitutes Bench ({benchSlots.filter(Boolean).length}/{BENCH_SLOT_COUNT})
                </span>
                <button
                  onClick={() => {
                    const activeNames = new Set(
                      Array.from(
                        getActiveSquadNormalizedNames(squad, userInventory, playersDb).keys()
                      )
                    );
                    const unused = resolvedInventory
                      .filter((item) => {
                        if (slotLocationByInstance.has(item.instanceId)) return false;
                        const norm = normalizePlayerName(item.player.name);
                        return !norm || !activeNames.has(norm);
                      })
                      .sort((a, b) => b.effectiveOvr - a.effectiveOvr);

                    const picked: typeof unused = [];
                    const pickedNames = new Set(activeNames);
                    for (const item of unused) {
                      const norm = normalizePlayerName(item.player.name);
                      if (norm && pickedNames.has(norm)) continue;
                      if (norm) pickedNames.add(norm);
                      picked.push(item);
                    }

                    let ptr = 0;
                    benchSlots.forEach((existingId, idx) => {
                      if (!existingId && ptr < picked.length) {
                        onAssignSlot({ kind: 'bench', index: idx }, picked[ptr].instanceId);
                        ptr++;
                      }
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-[9px] font-black uppercase text-cyan-300"
                >
                  Auto-Fill
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 my-auto">
                {benchSlots.map((instId, idx) => {
                  const target: SquadSlotTarget = { kind: 'bench', index: idx };
                  const entry = instId ? inventoryByInstance.get(instId) ?? null : null;
                  const isSelected = isSameSlot(selectedSlot, target);

                  return (
                    <div
                      key={idx}
                      draggable={Boolean(entry)}
                      onDragStart={() => setDragSourceSlot(target)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragSourceSlot) {
                          onSwapSlots(dragSourceSlot, target);
                          setDragSourceSlot(null);
                          setSelectedSlot(null);
                        }
                      }}
                      onClick={() => handleSlotClick(target)}
                      onDoubleClick={() => {
                        if (entry) openPlayerDetailsModal(entry.instanceId);
                      }}
                      className={`h-[66px] rounded-xl border p-1 flex flex-col items-center justify-between cursor-pointer transition-all ${
                        entry
                          ? `${getRarityBorder(entry.player.rarity)} ${
                              isSelected ? 'ring-2 ring-cyan-300 scale-105' : 'hover:scale-105'
                            }`
                          : selectedSlot
                          ? 'bg-cyan-500/10 border-dashed border-cyan-400/70 text-cyan-300 justify-center'
                          : 'bg-slate-900/70 border-dashed border-slate-700 text-slate-400 hover:border-slate-500 justify-center'
                      }`}
                    >
                      {entry ? (
                        <>
                          <div className="w-full flex items-center justify-between leading-none px-0.5">
                            <span className="text-[10px] font-black font-mono text-white tabular-nums">
                              {entry.effectiveOvr}
                            </span>
                            <span className="text-[8px] font-black text-cyan-200 uppercase">
                              {entry.player.position}
                            </span>
                          </div>
                          <span className="text-[9px] font-extrabold text-white truncate max-w-full">
                            {entry.player.shortName}
                          </span>
                          <div className="flex items-center justify-center gap-1 leading-none">
                            <span className="text-[7px] font-bold text-slate-300 uppercase leading-none">
                              SUB {idx + 1}
                            </span>
                            {entry.rank > 0 && <RankGemBadge rank={entry.rank} size="xs" />}
                          </div>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span className="text-[8px] font-bold mt-0.5">SUB {idx + 1}</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Club Inventory Tab */
        <div className="flex flex-col gap-2.5 flex-1 pt-2">
          {/* Filter & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap items-center max-w-full">
              {(['ALL', 'FWD', 'MID', 'DEF', 'GK'] as const).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setPosFilter(cat)}
                  className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                    posFilter === cat
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <span className="text-[11px] text-slate-400 ml-1 sm:ml-2 hidden md:inline">
                Click any player card to open Details &amp; Rank Up
              </span>
            </div>

            <button
              onClick={() => setOvrSortDesc((prev) => !prev)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
              OVR {ovrSortDesc ? 'High → Low' : 'Low → High'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 pr-1 pb-6 flex-1">
            {filteredSortedInventory.map((item) => {
              const assignedLoc = slotLocationByInstance.get(item.instanceId);
              return (
                <div
                  key={item.instanceId}
                  className="flex flex-col items-center bg-slate-900/90 border border-slate-800 hover:border-purple-400/60 p-2 rounded-2xl relative transition-colors"
                >
                  <div className="w-full flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                        assignedLoc
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {assignedLoc || 'Reserves'}
                    </span>
                    <span className="text-[9px] font-mono text-slate-400">
                      {item.rank > 0 ? `R${item.rank}` : `Lvl ${item.level}`}
                    </span>
                  </div>

                  <div className="scale-[0.88] origin-top -mb-3">
                    <PlayerCard
                      player={item.player}
                      rank={item.rank}
                      level={item.level}
                      playstyleLevels={item.playstyleLevels}
                      size="sm"
                      onClick={() => openPlayerDetailsModal(item.instanceId)}
                    />
                  </div>

                  <div className="w-full grid grid-cols-2 gap-1 mt-2">
                    <button
                      onClick={() => openPlayerDetailsModal(item.instanceId)}
                      className="py-1 bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:brightness-110 text-white font-black text-[9px] rounded-lg flex items-center justify-center gap-1"
                    >
                      <ArrowUpCircle className="w-3 h-3" /> Rank Up
                    </button>
                    <button
                      onClick={() => onSellPlayer(item.instanceId)}
                      className="py-1 bg-red-500/20 hover:bg-red-500/30 text-red-300 font-bold text-[9px] rounded-lg border border-red-500/40 flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Sell
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Player Details & Rank Up Modal */}
      {modalEntry && (() => {
        const currentRank = modalEntry.rank;
        const currentTier = getRankTierInfo(currentRank);
        const nextRank = currentRank < MAX_PLAYER_RANK ? currentRank + 1 : null;
        const nextTier = nextRank !== null ? getRankTierInfo(nextRank) : null;
        const nextCost = getNextRankCost(currentRank);
        const canAfford = nextCost !== null && rankUpPoints >= nextCost;
        const assignedLoc = slotLocationByInstance.get(modalEntry.instanceId);

        const isShapeshifterGk =
          modalEntry.player.rarity === 'Shapeshifter' && modalEntry.player.position === 'GK';
        const statRows = [
          { label: isShapeshifterGk ? 'DIV' : 'PAC', val: modalEntry.rankedPlayer.pace },
          { label: isShapeshifterGk ? 'KIC' : 'SHO', val: modalEntry.rankedPlayer.shooting },
          { label: isShapeshifterGk ? 'POS' : 'PAS', val: modalEntry.rankedPlayer.passing },
          { label: isShapeshifterGk ? 'HAN' : 'DRI', val: modalEntry.rankedPlayer.dribbling },
          { label: isShapeshifterGk ? 'REF' : 'DEF', val: modalEntry.rankedPlayer.defending },
          { label: 'PHY', val: modalEntry.rankedPlayer.physical },
        ];

        return (
          <div
            onClick={() => setDetailsInstanceId(null)}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-[94vw] max-w-lg md:max-w-3xl max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] my-auto bg-[#0b1220] border border-purple-500/40 rounded-3xl p-4 sm:p-5 shadow-[0_0_50px_rgba(168,85,247,0.28)] flex flex-col gap-4"
            >
              {/* Modal Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center">
                    <ArrowUpCircle className="w-5 h-5 text-purple-300" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white uppercase tracking-wide">
                      Player Details &amp; Rank Up
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {assignedLoc ? `Equipped: ${assignedLoc}` : 'Club Reserves'} · +1 OVR &amp; +4 to all face stats per rank
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-yellow-500/15 border border-yellow-400/50 px-2.5 py-1.5 rounded-xl text-xs font-mono font-black text-yellow-200 tabular-nums">
                    <span aria-hidden="true">⚡</span>
                    <span>{playstylePoints.toLocaleString()} PP</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-purple-500/15 border border-purple-400/40 px-2.5 py-1.5 rounded-xl text-xs font-mono font-black text-purple-200 tabular-nums">
                    <ArrowUpCircle className="w-3.5 h-3.5 text-purple-300" />
                    <span>{rankUpPoints.toLocaleString()} Rank-Up</span>
                  </div>
                  <button
                    onClick={() => setDetailsInstanceId(null)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {modalFeedback && (
                <div
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-between ${
                    modalFeedback.tone === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                      : 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                  }`}
                >
                  <span>{modalFeedback.text}</span>
                  <button onClick={() => setModalFeedback(null)} className="hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Left: PlayerCard + Rank Tier Progression */}
                <div className="md:col-span-5 flex flex-col items-center gap-3 bg-slate-950/60 border border-slate-800 rounded-2xl p-4">
                  <PlayerCard
                    player={modalEntry.player}
                    rank={currentRank}
                    level={modalEntry.level}
                    playstyleLevels={modalEntry.playstyleLevels}
                    size="lg"
                  />

                  {/* Rank Tiers 0..5 */}
                  <div className="w-full flex items-center justify-between gap-1 pt-2 border-t border-white/10">
                    {[0, 1, 2, 3, 4, 5].map((tier) => {
                      const tInfo = getRankTierInfo(tier);
                      const isCurrent = tier === currentRank;
                      const isReached = tier <= currentRank;
                      return (
                        <div
                          key={tier}
                          className={`flex-1 py-1.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all ${
                            isCurrent
                              ? `${tInfo.pillBg} ring-1 ring-white/50`
                              : isReached
                              ? 'bg-slate-800/80 border-slate-600'
                              : 'bg-slate-900/50 border-slate-800 opacity-50'
                          }`}
                        >
                          {tier === 0 ? (
                            <span className="text-[10px] font-black text-slate-300">0</span>
                          ) : (
                            <RankGemBadge rank={tier} size="xs" />
                          )}
                          <span className="text-[8px] font-bold uppercase text-slate-300">
                            {tInfo.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Bio, Alternate Positions, Stat Boosts (+4 per Rank), & Rank-Up Button */}
                <div className="md:col-span-7 flex flex-col gap-3">
                  {(() => {
                    const altPositions = getPlayerAltPositions(modalEntry.player);
                    const altUnlocked = currentRank >= 3;
                    const activeSlotEntry = formationSlots.find(
                      (s) => squad.positions[s.key] === modalEntry.instanceId
                    );
                    const activeSlotFit = activeSlotEntry
                      ? getSlotPositionFit(modalEntry.player, activeSlotEntry.naturalPos, currentRank)
                      : null;
                    const displayModalOvr = activeSlotFit
                      ? Math.max(1, modalEntry.effectiveOvr - activeSlotFit.penalty)
                      : modalEntry.effectiveOvr;

                    return (
                      <>
                        <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="text-lg font-black text-white leading-tight">
                              {modalEntry.player.name}
                            </h4>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {modalEntry.player.position} · {modalEntry.player.club} · {modalEntry.player.nation}
                            </p>
                            <div className="flex items-center gap-3 mt-1.5 text-[11px] text-amber-300 font-bold">
                              <span className="flex items-center gap-1">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {modalEntry.player.skillMoves}★ Skills
                              </span>
                              <span className="text-slate-500">·</span>
                              <span>{modalEntry.player.weakFoot}★ Weak Foot</span>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                              {activeSlotEntry ? `${activeSlotEntry.label} Slot OVR` : 'Effective OVR'}
                            </span>
                            <span className="text-3xl font-black font-mono text-amber-400 leading-none">
                              {displayModalOvr}
                            </span>
                            <span className="block text-[10px] font-mono text-slate-400 mt-1">
                              Base {modalEntry.basePlusLevelOvr} + Rank {currentRank}
                              {activeSlotFit && activeSlotFit.penalty > 0 ? ` - ${activeSlotFit.penalty} Pos` : ''}
                            </span>
                            {activeSlotFit && activeSlotFit.kind !== 'primary' && (
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                  activeSlotFit.kind === 'alt_unlocked'
                                    ? 'bg-emerald-400/25 border border-emerald-300 text-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.45)]'
                                    : activeSlotFit.kind === 'alt_locked'
                                      ? 'bg-amber-500/20 border border-amber-400/60 text-amber-300'
                                      : 'bg-rose-500/20 border border-rose-400/60 text-rose-300'
                                }`}
                              >
                                {activeSlotFit.badgeText}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Alternate Positions & Rank 3 Unlock Section */}
                        <div
                          className={`rounded-2xl border p-3.5 flex flex-col gap-2 ${
                            altPositions.length === 0
                              ? 'bg-slate-950/60 border-slate-800'
                              : altUnlocked
                                ? 'bg-gradient-to-r from-emerald-950/50 via-slate-950/90 to-cyan-950/40 border-emerald-400/60 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
                                : 'bg-slate-950/75 border-amber-500/35'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                              {altPositions.length === 0 ? (
                                <>
                                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                                  Alternate Positions
                                </>
                              ) : altUnlocked ? (
                                <>
                                  <Unlock className="w-3.5 h-3.5 text-emerald-300" />
                                  <span className="text-emerald-300">Alternate Positions</span>
                                </>
                              ) : (
                                <>
                                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                                  <span className="text-amber-300">Alternate Positions</span>
                                </>
                              )}
                            </span>

                            {altPositions.length > 0 && (
                              altUnlocked ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-300 text-emerald-200 text-[10px] font-black uppercase tracking-wider shadow-[0_0_12px_rgba(52,211,153,0.45)] flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  Unlocked · 100% OVR (Rank {currentRank})
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                                  <Lock className="w-3 h-3" />
                                  {currentRank === 2 ? '-2 OVR' : '-4 OVR'} · Rank 3 Unlocks 100%
                                </span>
                              )
                            )}
                          </div>

                          {altPositions.length === 0 ? (
                            <p className="text-[11px] text-slate-400">
                              Goalkeepers play strictly in <strong className="text-white">GK</strong> (100% OVR). Placing a GK outfield incurs -12 OVR.
                            </p>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-[11px] font-black">
                                {modalEntry.player.position} · Primary (100%)
                              </span>
                              {altPositions.map((pos) => (
                                <span
                                  key={pos}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-black flex items-center gap-1 ${
                                    altUnlocked
                                      ? 'bg-emerald-400/20 border-emerald-300/80 text-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.3)]'
                                      : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                  }`}
                                >
                                  {altUnlocked ? (
                                    <Unlock className="w-3 h-3 text-emerald-300" />
                                  ) : (
                                    <Lock className="w-3 h-3 text-amber-300" />
                                  )}
                                  {pos} {altUnlocked ? '(100%)' : currentRank === 2 ? '(-2)' : '(-4)'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  {/* Face Stats with +4 Boost Preview */}
                  <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-cyan-300">
                        Attributes ({currentTier.label} Rank · +{currentRank * STAT_BOOST_PER_RANK} All Stats)
                      </span>
                      {nextRank !== null && (
                        <span className="text-[10px] font-bold text-emerald-300">
                          Next Rank: +{STAT_BOOST_PER_RANK} Each
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {statRows.map((row) => (
                        <div
                          key={row.label}
                          className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 flex items-center justify-between font-mono"
                        >
                          <span className="text-[11px] font-bold text-slate-400">{row.label}</span>
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-black text-white">{row.val}</span>
                            {nextRank !== null && (
                              <span className="text-[10px] font-bold text-emerald-400">
                                → {row.val + STAT_BOOST_PER_RANK}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive 7-PlayStyle Upgrade Section (Spend PP) */}
                  {(() => {
                    const activeStyles = getPlayerPlayStyles(
                      modalEntry.player,
                      modalEntry.playstyleLevels
                    );
                    const tierByStyle = new Map(activeStyles.map((ps) => [ps.id, ps.tier]));
                    const activeCount = activeStyles.length;
                    const goldCount = activeStyles.filter((ps) => ps.tier === 'gold').length;

                    const handlePlayStyleUpgradeClick = (styleId: PlayStyleId) => {
                      const res = onUpgradePlayStyle(modalEntry.instanceId, styleId);
                      const def = PLAYSTYLE_DEFINITIONS[styleId];
                      if (res.success) {
                        setModalFeedback({
                          tone: 'success',
                          text:
                            res.level === 2
                              ? `Upgraded ${def.plusName} (Golden Lv.2+) for ${res.cost} PP!`
                              : `Unlocked ${def.name} (Silver Lv.1) for ${res.cost} PP!`,
                        });
                      } else {
                        setModalFeedback({
                          tone: 'warn',
                          text: res.reason || 'Unable to upgrade PlayStyle.',
                        });
                      }
                    };

                    return (
                      <div className="rounded-2xl bg-slate-950/75 border border-yellow-500/30 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div>
                            <div className="text-[11px] font-black uppercase tracking-wider text-yellow-300 flex items-center gap-1.5">
                              <span>⚡ PlayStyles (Spend PP)</span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              Active {activeCount}/{MAX_ACTIVE_PLAYSTYLES} · Golden+ {goldCount}/{MAX_GOLD_PLAYSTYLES}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-yellow-200">
                            50 PP Lv.1 · 100 PP Golden+
                          </span>
                        </div>

                        <div className="flex flex-col gap-2 max-h-[250px] overflow-y-auto pr-1">
                          {ALL_PLAYSTYLE_IDS.map((styleId) => {
                            const def = PLAYSTYLE_DEFINITIONS[styleId];
                            const tier = tierByStyle.get(styleId);
                            const isGold = tier === 'gold';
                            const isSilver = tier === 'silver';
                            const isLocked = !tier;

                            const canUnlockLv1 =
                              isLocked &&
                              activeCount < MAX_ACTIVE_PLAYSTYLES &&
                              playstylePoints >= PLAYSTYLE_UNLOCK_LV1_COST;
                            const canUpgradeLv2 =
                              isSilver &&
                              goldCount < MAX_GOLD_PLAYSTYLES &&
                              playstylePoints >= PLAYSTYLE_UPGRADE_LV2_COST;

                            return (
                              <div
                                key={styleId}
                                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2.5 ${
                                  isGold
                                    ? 'bg-gradient-to-r from-amber-500/20 via-slate-900 to-yellow-950/40 border-amber-300/70 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                                    : isSilver
                                      ? 'bg-slate-900/95 border-slate-400/50'
                                      : 'bg-slate-950/70 border-slate-800/80'
                                }`}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  {isGold ? (
                                    <span
                                      className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300 flex items-center justify-center shrink-0 mt-0.5"
                                      title="Golden Diamond Lv.2+"
                                    >
                                      <span className="w-3.5 h-3.5 rotate-45 rounded-[2px] bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600 border border-yellow-100 shadow-[0_0_8px_rgba(251,191,36,0.9)] inline-block" />
                                    </span>
                                  ) : (
                                    <span
                                      className={`w-7 h-7 rounded-lg border flex items-center justify-center text-sm shrink-0 mt-0.5 ${
                                        isSilver
                                          ? 'bg-slate-800 border-slate-400 text-slate-100'
                                          : 'bg-slate-900 border-slate-700 text-slate-500'
                                      }`}
                                    >
                                      {isLocked ? <Lock className="w-3.5 h-3.5" /> : def.badgeIcon}
                                    </span>
                                  )}

                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span
                                        className={`text-xs font-black ${
                                          isGold
                                            ? 'text-amber-300'
                                            : isSilver
                                              ? 'text-white'
                                              : 'text-slate-300'
                                        }`}
                                      >
                                        {isGold ? def.plusName : def.name}
                                      </span>
                                      <span
                                        className={`text-[9px] font-extrabold uppercase tracking-wider ${
                                          isGold
                                            ? 'text-amber-300'
                                            : isSilver
                                              ? 'text-cyan-300'
                                              : 'text-slate-500'
                                        }`}
                                      >
                                        {isGold ? 'Golden Lv.2+' : isSilver ? 'Silver Lv.1' : 'Locked'}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-300 leading-snug mt-0.5">
                                      {isGold ? def.goldSummary : def.silverSummary}
                                    </p>
                                  </div>
                                </div>

                                <div className="shrink-0">
                                  {isGold ? (
                                    <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black uppercase tracking-wider whitespace-nowrap">
                                      Max Gold+
                                    </span>
                                  ) : isSilver ? (
                                    <button
                                      type="button"
                                      onClick={() => handlePlayStyleUpgradeClick(styleId)}
                                      disabled={!canUpgradeLv2}
                                      title={
                                        goldCount >= MAX_GOLD_PLAYSTYLES
                                          ? `Max ${MAX_GOLD_PLAYSTYLES} Golden Lv.2+ PlayStyles reached`
                                          : playstylePoints < PLAYSTYLE_UPGRADE_LV2_COST
                                            ? `Need ${PLAYSTYLE_UPGRADE_LV2_COST} PP`
                                            : `Upgrade ${def.name} to Golden Lv.2+`
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                        canUpgradeLv2
                                          ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:brightness-110 shadow-[0_0_12px_rgba(251,191,36,0.4)] cursor-pointer'
                                          : 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed'
                                      }`}
                                    >
                                      {goldCount >= MAX_GOLD_PLAYSTYLES
                                        ? 'Gold+ Full (2/2)'
                                        : `Upgrade Golden Lv.2+ (${PLAYSTYLE_UPGRADE_LV2_COST} PP)`}
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handlePlayStyleUpgradeClick(styleId)}
                                      disabled={!canUnlockLv1}
                                      title={
                                        activeCount >= MAX_ACTIVE_PLAYSTYLES
                                          ? `Max ${MAX_ACTIVE_PLAYSTYLES} active PlayStyles reached`
                                          : playstylePoints < PLAYSTYLE_UNLOCK_LV1_COST
                                            ? `Need ${PLAYSTYLE_UNLOCK_LV1_COST} PP`
                                            : `Unlock ${def.name} Lv.1`
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                                        canUnlockLv1
                                          ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-sm cursor-pointer'
                                          : 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed'
                                      }`}
                                    >
                                      {activeCount >= MAX_ACTIVE_PLAYSTYLES
                                        ? 'Slots Full (3/3)'
                                        : `Unlock Lv.1 (${PLAYSTYLE_UNLOCK_LV1_COST} PP)`}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Rank-Up & Train Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    {nextRank !== null && nextTier !== null && nextCost !== null ? (
                      <button
                        onClick={() => handleRankUpClick(modalEntry.instanceId)}
                        className={`flex-1 py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-between transition-all ${
                          canAfford
                            ? 'bg-gradient-to-r from-purple-500 via-fuchsia-500 to-amber-400 text-white shadow-[0_0_24px_rgba(168,85,247,0.45)] hover:brightness-110'
                            : 'bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <ArrowUpCircle className="w-4 h-4" />
                          Rank Up → Rank {nextRank} ({nextTier.label})
                        </span>
                        <span className="font-mono bg-black/35 px-2.5 py-0.5 rounded-lg">
                          {nextCost.toLocaleString()} Pts
                        </span>
                      </button>
                    ) : (
                      <div className="flex-1 py-3 px-4 rounded-xl bg-amber-500/20 border border-amber-400/60 text-amber-300 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2">
                        <RankGemBadge rank={5} size="sm" />
                        MAX RANK 5 (GOLD) ACHIEVED
                      </div>
                    )}

                    <button
                      onClick={() => handleTrainWithFeedback(modalEntry.instanceId)}
                      title="Train (+1 Base OVR for 10,000 Coins)"
                      className="py-3 px-4 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Zap className="w-4 h-4" />
                      Train (10K)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Club Inventory Drawer Modal (for Adding or Replacing a Pitch/Bench Slot) */}
      {drawerTargetSlot && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-6">
          <div className="w-[94vw] max-w-lg lg:max-w-5xl max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] my-auto bg-[#0b1220] border border-cyan-500/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-3 gap-3">
              <div>
                <h3 className="text-base font-black text-white uppercase">
                  Assign Player to {getSlotLabel(drawerTargetSlot)}
                </h3>
                <p className="text-xs text-slate-400">
                  Select any player from your Club Inventory. Swapping an already-slotted player moves them here cleanly.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {getSlotInstanceId(drawerTargetSlot) && (
                  <button
                    onClick={() => {
                      onAssignSlot(drawerTargetSlot, null);
                      setDrawerTargetSlot(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-xs font-bold text-red-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    Send Current to Reserves
                  </button>
                )}
                <button
                  onClick={() => setDrawerTargetSlot(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filters + Sort */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap max-w-full">
                {(['ALL', 'FWD', 'MID', 'DEF', 'GK'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setPosFilter(cat)}
                    className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                      posFilter === cat
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setOvrSortDesc((prev) => !prev)}
                className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-cyan-400 text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
                OVR {ovrSortDesc ? 'High → Low' : 'Low → High'}
              </button>
            </div>

            {/* Inventory Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pr-1 py-1">
              {filteredSortedInventory.map((item) => {
                const currentLoc = slotLocationByInstance.get(item.instanceId);
                const normName = normalizePlayerName(item.player.name);
                const conflictSlot = normName ? activeNamesExcludingDrawer.get(normName) : undefined;
                const isDuplicateBlocked = Boolean(conflictSlot);
                const slotFit = drawerTargetSpec
                  ? getSlotPositionFit(item.player, drawerTargetSpec.naturalPos, item.rank)
                  : null;

                return (
                  <div
                    key={item.instanceId}
                    onClick={() => {
                      if (isDuplicateBlocked) return;
                      onAssignSlot(drawerTargetSlot, item.instanceId);
                      setDrawerTargetSlot(null);
                    }}
                    className={`rounded-2xl border p-2 flex flex-col items-center transition-all relative ${
                      isDuplicateBlocked
                        ? 'bg-slate-950/70 border-slate-800/80 opacity-45 grayscale cursor-not-allowed'
                        : 'bg-slate-900/90 border-slate-800 hover:border-cyan-400 cursor-pointer'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1 mb-1 px-1">
                      {isDuplicateBlocked ? (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 truncate">
                          Already in Squad
                        </span>
                      ) : (
                        <span
                          className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded truncate ${
                            drawerTargetSlot.kind === 'bench'
                              ? 'bg-slate-800 text-slate-300'
                              : !slotFit || slotFit.kind === 'primary'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : slotFit.kind === 'alt_unlocked'
                                  ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.4)]'
                                  : slotFit.kind === 'alt_locked'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          }`}
                        >
                          {drawerTargetSlot.kind === 'bench'
                            ? item.player.position
                            : !slotFit || slotFit.kind === 'primary'
                              ? 'Natural Fit'
                              : slotFit.kind === 'alt_unlocked'
                                ? 'ALT POS UNLOCKED'
                                : slotFit.kind === 'alt_locked'
                                  ? `-${slotFit.penalty} OVR • R3 100%`
                                  : '-12 OVR'}
                        </span>
                      )}
                      <span className="text-[9px] font-bold text-cyan-300 shrink-0">
                        {currentLoc || (conflictSlot ? `In ${conflictSlot}` : 'Reserves')}
                      </span>
                    </div>

                    <div className="scale-[0.88] origin-top -mb-2">
                      <PlayerCard
                        player={item.player}
                        rank={item.rank}
                        level={item.level}
                        playstyleLevels={item.playstyleLevels}
                        size="sm"
                        actionLabel={
                          isDuplicateBlocked
                            ? 'Already in Squad'
                            : `Assign to ${getSlotLabel(drawerTargetSlot)}`
                        }
                        onAction={() => {
                          if (isDuplicateBlocked) return;
                          onAssignSlot(drawerTargetSlot, item.instanceId);
                          setDrawerTargetSlot(null);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Formation Selector Modal (All 22 Formations) */}
      {showFormationModal && (
        <div
          onClick={() => setShowFormationModal(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[95vw] max-w-4xl max-h-[86dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] my-auto bg-[#0b1220] border border-cyan-500/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center">
                  <LayoutGrid className="w-5 h-5 text-cyan-300" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white uppercase tracking-wide">
                    Select Team Formation
                  </h3>
                  <p className="text-xs text-slate-400">
                    Current: <strong className="text-cyan-300">{activeFormationDef.name}</strong> · Updates My Club &amp; 3D Match shape
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFormationModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Defense Group Filter Tabs */}
            <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap max-w-full">
              {(['ALL', ...FORMATION_GROUPS] as const).map((grp) => (
                <button
                  key={grp}
                  onClick={() => setFormationGroupFilter(grp)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    formationGroupFilter === grp
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {grp === 'ALL' ? `All Formations (${ALL_FORMATIONS.length})` : grp}
                </button>
              ))}
            </div>

            {/* Formation Cards Grid */}
            <div className="flex flex-col gap-4">
              {FORMATION_GROUPS.filter(
                (grp) => formationGroupFilter === 'ALL' || formationGroupFilter === grp
              ).map((grp) => {
                const items = ALL_FORMATIONS.filter((f) => f.group === grp);
                return (
                  <div key={grp} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-black uppercase tracking-wider text-cyan-300">
                        {grp} Formations ({items.length})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {items.map((formDef) => {
                        const isCurrent = formDef.id === activeFormationDef.id;
                        return (
                          <button
                            key={formDef.id}
                            type="button"
                            onClick={() => {
                              onSelectFormation(formDef.id);
                              setSelectedSlot(null);
                              setShowFormationModal(false);
                            }}
                            className={`text-left rounded-xl border p-3 flex items-center gap-3 transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-cyan-500/15 border-cyan-400 ring-1 ring-cyan-300/60 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                                : 'bg-slate-900/90 border-slate-800 hover:border-cyan-400/60 hover:bg-slate-900'
                            }`}
                          >
                            {/* Mini Pitch Tactical Preview */}
                            <div className="w-20 h-14 shrink-0 rounded-lg bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 border border-emerald-500/40 relative overflow-hidden">
                              <div className="absolute inset-y-1 left-1/2 w-px bg-white/15" />
                              {formDef.slots.map((s) => (
                                <span
                                  key={s.key}
                                  style={{ top: s.top, left: s.left }}
                                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full ${
                                    s.simRole === 'GK'
                                      ? 'bg-amber-300'
                                      : s.simRole === 'DEF'
                                        ? 'bg-sky-300'
                                        : s.simRole === 'MID'
                                          ? 'bg-emerald-300'
                                          : 'bg-rose-400'
                                  }`}
                                />
                              ))}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-xs font-black text-white truncate">
                                  {formDef.name}
                                </span>
                                {isCurrent && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 text-[9px] font-black uppercase shrink-0">
                                    Active
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                                {formDef.subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
