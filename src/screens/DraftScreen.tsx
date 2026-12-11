import React, { useMemo, useState } from 'react';
import { DraftPityState, DraftPullResult, InventoryItem, Player, Squad } from '../types';
import { SHAPESHIFTER_POOL_A_PLAYERS } from '../data/players';
import { PlayerCard } from '../components/PlayerCard';
import { DraftRevealModal } from '../components/DraftRevealModal';
import {
  Ticket,
  Sparkles,
  ArrowLeft,
  Eye,
  ArrowRightLeft,
  X,
  Star,
  Users,
  ShieldCheck,
  Check,
  Coins,
  Gem,
} from 'lucide-react';

interface DraftScreenProps {
  vouchers: number;
  gems: number;
  shards: number;
  pityState: DraftPityState;
  playersDb: Player[];
  userInventory: InventoryItem[];
  squad: Squad;
  onPerformDraft: (count: 1 | 10) => DraftPullResult[] | null;
  onExchangeCards: (
    instanceIds: string[],
    rewardType: 'shards' | 'vouchers'
  ) => { gained: number; exchangedCount: number };
  onGoToMyClub: () => void;
  onOpenSignatureBox?: () => void;
  onBack: () => void;
}

export const DraftScreen: React.FC<DraftScreenProps> = ({
  vouchers,
  gems,
  shards,
  pityState,
  playersDb,
  userInventory,
  squad,
  onPerformDraft,
  onExchangeCards,
  onGoToMyClub,
  onOpenSignatureBox,
  onBack,
}) => {
  const [revealResults, setRevealResults] = useState<DraftPullResult[] | null>(null);
  const [showPoolsModal, setShowPoolsModal] = useState(false);
  const [poolTab, setPoolTab] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [showExchangeModal, setShowExchangeModal] = useState(false);
  const [selectedExchangeIds, setSelectedExchangeIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'warn' | 'success' } | null>(null);

  const poolAPlayers = useMemo(
    () => [...SHAPESHIFTER_POOL_A_PLAYERS].sort((a, b) => b.ovr - a.ovr),
    []
  );
  const poolBPlayers = useMemo(
    () =>
      playersDb
        .filter(
          (p) =>
            !p.starSigningExclusive &&
            !p.isSignatureExclusive &&
            p.rarity !== 'Shapeshifter' &&
            p.ovr >= 119 &&
            p.ovr <= 121
        )
        .sort((a, b) => b.ovr - a.ovr),
    [playersDb]
  );
  const poolCPlayers = useMemo(
    () =>
      playersDb
        .filter(
          (p) =>
            !p.starSigningExclusive &&
            !p.isSignatureExclusive &&
            p.rarity !== 'Shapeshifter' &&
            p.ovr >= 114 &&
            p.ovr <= 118
        )
        .sort((a, b) => b.ovr - a.ovr),
    [playersDb]
  );

  const equippedIds = useMemo(
    () => new Set(Object.values(squad.positions).filter(Boolean) as string[]),
    [squad]
  );

  const unequippedItems = useMemo(() => {
    return userInventory
      .filter((inv) => !equippedIds.has(inv.instanceId))
      .map((inv) => ({
        ...inv,
        player: playersDb.find((p) => p.id === inv.playerId),
      }))
      .filter((item): item is InventoryItem & { player: Player } => Boolean(item.player));
  }, [userInventory, equippedIds, playersDb]);

  // Identify duplicate instanceIds (keeping equipped instances + highest-level instance of each playerId)
  const duplicateInstanceIds = useMemo(() => {
    const seenBest = new Map<string, string>();
    userInventory.forEach((inv) => {
      if (equippedIds.has(inv.instanceId)) {
        seenBest.set(inv.playerId, inv.instanceId);
      }
    });
    const dupes: string[] = [];
    const sortedUnequipped = [...unequippedItems].sort((a, b) => b.level - a.level);
    sortedUnequipped.forEach((item) => {
      if (seenBest.has(item.playerId)) {
        dupes.push(item.instanceId);
      } else {
        seenBest.set(item.playerId, item.instanceId);
      }
    });
    return dupes;
  }, [userInventory, equippedIds, unequippedItems]);

  const exchangePreview = useMemo(() => {
    let totalShards = 0;
    let voucherPoints = 0;
    const selectedSet = new Set(selectedExchangeIds);

    unequippedItems.forEach((item) => {
      if (!selectedSet.has(item.instanceId)) return;
      if (item.player.ovr >= 122) {
        totalShards += 1500;
        voucherPoints += 6;
      } else if (item.player.ovr >= 119) {
        totalShards += 450;
        voucherPoints += 2;
      } else {
        totalShards += 150;
        voucherPoints += 1;
      }
    });

    return {
      totalShards,
      totalVouchers: Math.floor(voucherPoints / 2),
      voucherPoints,
    };
  }, [selectedExchangeIds, unequippedItems]);

  const triggerDraft = (count: 1 | 10) => {
    const gemCost = count * 3000;
    if (vouchers < count && gems < gemCost) {
      setNotice({
        tone: 'warn',
        text: `Need ${count} Draft Voucher${count > 1 ? 's' : ''} (have ${vouchers}) or ${gemCost.toLocaleString()} Gems (have ${gems.toLocaleString()}).`,
      });
      return;
    }
    setNotice(null);
    const pulled = onPerformDraft(count);
    if (pulled) {
      setRevealResults(pulled);
    }
  };

  const openExchangeWithIds = (preselectIds?: string[]) => {
    setRevealResults(null);
    if (preselectIds && preselectIds.length > 0) {
      const validPreselected = preselectIds.filter((id) =>
        unequippedItems.some((item) => item.instanceId === id)
      );
      setSelectedExchangeIds(validPreselected);
    } else {
      setSelectedExchangeIds(duplicateInstanceIds);
    }
    setShowExchangeModal(true);
  };

  const toggleExchangeSelection = (instanceId: string) => {
    setSelectedExchangeIds((prev) =>
      prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]
    );
  };

  const handleConfirmExchange = (rewardType: 'shards' | 'vouchers') => {
    if (selectedExchangeIds.length === 0) return;
    const res = onExchangeCards(selectedExchangeIds, rewardType);
    if (res.exchangedCount > 0) {
      setSelectedExchangeIds([]);
      setShowExchangeModal(false);
      setNotice({
        tone: 'success',
        text:
          rewardType === 'shards'
            ? `Exchanged ${res.exchangedCount} card${res.exchangedCount > 1 ? 's' : ''} for +${res.gained.toLocaleString()} Star Shards.`
            : `Exchanged ${res.exchangedCount} card${res.exchangedCount > 1 ? 's' : ''} for +${res.gained} Draft Voucher${res.gained > 1 ? 's' : ''}.`,
      });
    } else if (rewardType === 'vouchers') {
      setNotice({
        tone: 'warn',
        text: 'Select at least 2 Pool C cards or 1 Pool B/A card to earn 1 Draft Voucher.',
      });
    }
  };

  const poolACounter = Math.max(
    1,
    Math.min(
      70,
      pityState.poolACounter ?? (70 - Math.min(69, Math.max(0, pityState.poolACount ?? 0)))
    )
  );
  const poolBCounter = Math.max(
    1,
    Math.min(
      10,
      pityState.poolBCounter ?? (10 - Math.min(9, Math.max(0, pityState.poolBCount ?? 0)))
    )
  );
  const poolBPct = Math.min(100, ((10 - poolBCounter) / 10) * 100);
  const poolAPct = Math.min(100, ((70 - poolACounter) / 70) * 100);

  const canAfford1xVoucher = vouchers >= 1;
  const canAfford1x = canAfford1xVoucher || gems >= 3000;
  const canAfford10xVoucher = vouchers >= 10;
  const canAfford10x = canAfford10xVoucher || gems >= 30000;

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 pb-28 flex flex-col gap-4 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black tracking-tight uppercase leading-none bg-gradient-to-r from-emerald-300 via-white to-fuchsia-300 bg-clip-text text-transparent">
                SHAPESHIFTER DRAFT NO. 1
              </h2>
              <span className="px-2 py-0.5 rounded bg-gradient-to-r from-emerald-500/20 to-fuchsia-500/20 border border-emerald-400/40 text-[9px] font-black uppercase tracking-wider text-emerald-200">
                Pool A/B/C
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              Total Drafts: {pityState.totalPulls} · +10,000 Coins Guaranteed Per Draft · Squad: {userInventory.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {onOpenSignatureBox && (
            <button
              onClick={onOpenSignatureBox}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-xs font-black text-amber-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>🕷️</span>
              124 Yashin Box
            </button>
          )}
          <button
            onClick={() => setShowPoolsModal(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-xs font-bold text-emerald-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            Pools / Odds
          </button>

          <button
            onClick={() => openExchangeWithIds()}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/35 text-xs font-bold text-amber-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
            Exchange ({unequippedItems.length})
          </button>

          <div className="flex items-center gap-1.5 bg-[#111827] border border-emerald-500/40 px-2.5 py-1.5 rounded-xl tabular-nums shrink-0">
            <Ticket className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-black font-mono text-emerald-300">
              {vouchers} Vouchers
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-[#111827] border border-fuchsia-500/40 px-2.5 py-1.5 rounded-xl tabular-nums shrink-0">
            <Gem className="w-3.5 h-3.5 text-fuchsia-400" />
            <span className="text-xs font-black font-mono text-fuchsia-200">
              {gems.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {notice && (
        <div
          className={`px-4 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            notice.tone === 'warn'
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
              : notice.tone === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
              : 'bg-cyan-500/10 border-cyan-500/40 text-cyan-200'
          }`}
        >
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} className="ml-3 opacity-75 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 my-auto items-stretch">
        {/* Left: Featured Shapeshifter Pool A Spotlight */}
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#071f1b] via-[#0c0d1f] to-[#1f0922] border border-emerald-400/35 p-4 flex flex-col justify-between relative overflow-hidden shadow-[0_0_40px_rgba(16,185,129,0.12)]">
          <div className="absolute -top-16 -left-16 w-48 h-48 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-fuchsia-500/15 blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between relative z-10 gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest bg-gradient-to-r from-emerald-300 to-fuchsia-300 bg-clip-text text-transparent">
                Pool A Exclusive · 122–124 OVR Out-of-Position Legends
              </span>
              <h3 className="text-base font-black text-white mt-0.5">
                Featured Shapeshifters
              </h3>
            </div>
            <button
              onClick={onGoToMyClub}
              className="px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-[11px] font-bold text-emerald-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Equip in My Club
            </button>
          </div>

          {/* 3 Featured Pool A Shapeshifters */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 sm:gap-4 my-2 relative z-10">
            {poolAPlayers.map((star) => (
              <div key={star.id} className="flex flex-col items-center gap-1">
                <div className="scale-[0.86] sm:scale-[0.92] origin-center">
                  <PlayerCard player={star} size="sm" />
                </div>
                <span className="text-[9px] font-bold text-emerald-200/90 bg-black/50 border border-emerald-400/30 px-2 py-0.5 rounded-md whitespace-nowrap">
                  Alt: {(star.altPositions || []).join(' / ')}
                </span>
              </div>
            ))}
          </div>

          {/* Drop Rate Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/10 relative z-10 text-xs tabular-nums">
            <div className="rounded-xl bg-gradient-to-r from-emerald-500/15 to-fuchsia-500/15 border border-emerald-400/45 px-3 py-1.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black text-emerald-300 uppercase">Pool A</div>
                <div className="text-[10px] text-slate-200">3 Shapeshifters</div>
              </div>
              <span className="font-mono font-black text-emerald-300">1.5%</span>
            </div>

            <div className="rounded-xl bg-cyan-500/10 border border-cyan-400/35 px-3 py-1.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black text-cyan-300 uppercase">Pool B</div>
                <div className="text-[10px] text-slate-300">119–121 OVR Stars</div>
              </div>
              <span className="font-mono font-black text-cyan-300">18%</span>
            </div>

            <div className="rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-1.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black text-slate-200 uppercase">Pool C</div>
                <div className="text-[10px] text-slate-400">114–118 OVR Players</div>
              </div>
              <span className="font-mono font-black text-slate-200">80.5%</span>
            </div>
          </div>
        </div>

        {/* Right: Dual Independent Pity Counters & Draw Buttons */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0a101d] border border-slate-800 p-4 flex flex-col justify-between gap-3">
          {/* Pity Gauges */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Dual Pity Guarantees
              </span>
              <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                <Coins className="w-3 h-3" />
                +10,000 / Draft
              </span>
            </div>

            {/* Pool B or Higher Guarantee */}
            <div className="rounded-xl bg-slate-900/90 border border-cyan-500/35 p-3">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5 tabular-nums gap-2">
                <span className="text-cyan-200">
                  Pool B or Higher Guaranteed in: <strong className="text-cyan-300 font-black">{poolBCounter}</strong> Drafts
                </span>
                <span className="text-[10px] font-mono text-cyan-400 shrink-0">
                  {10 - poolBCounter}/10
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all duration-300"
                  style={{ width: `${poolBPct}%` }}
                />
              </div>
            </div>

            {/* Pool A Guarantee */}
            <div className="rounded-xl bg-gradient-to-r from-emerald-950/60 to-fuchsia-950/50 border border-emerald-400/40 p-3">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5 tabular-nums gap-2">
                <span className="text-emerald-200">
                  Pool A Guaranteed in: <strong className="text-fuchsia-300 font-black">{poolACounter}</strong> Drafts
                </span>
                <span className="text-[10px] font-mono text-emerald-300 shrink-0">
                  {70 - poolACounter}/70
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 via-teal-300 to-fuchsia-500 transition-all duration-300"
                  style={{ width: `${poolAPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">
                Hitting Pool A resets both 70 &amp; 10 counters. Hitting Pool B resets only the 10-draft counter.
              </p>
            </div>
          </div>

          {/* Pull Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => triggerDraft(1)}
              className={`w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-between transition-all border whitespace-nowrap cursor-pointer ${
                canAfford1x
                  ? 'bg-slate-900 hover:bg-slate-800 border-emerald-400/60 text-white shadow-[0_0_18px_rgba(16,185,129,0.2)]'
                  : 'bg-slate-900/60 border-slate-800 text-slate-500 hover:border-slate-700'
              }`}
            >
              <span className="flex items-center gap-2">
                {canAfford1xVoucher ? (
                  <Ticket className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Gem className="w-4 h-4 text-fuchsia-400" />
                )}
                1x Draft
              </span>
              <span className="font-mono text-[11px] tabular-nums flex items-center gap-2">
                <span className={canAfford1xVoucher ? 'text-emerald-300' : 'text-fuchsia-300'}>
                  {canAfford1xVoucher ? '1 Draft Voucher' : '3,000 Gems'}
                </span>
              </span>
            </button>

            <button
              onClick={() => triggerDraft(10)}
              className={`w-full py-3.5 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-between transition-all whitespace-nowrap cursor-pointer ${
                canAfford10x
                  ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-fuchsia-500 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.32)] hover:brightness-110'
                  : 'bg-slate-900/60 border border-slate-800 text-slate-500 hover:border-slate-700'
              }`}
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                10x Draft
              </span>
              <span className="font-mono text-[11px] font-black tabular-nums">
                {canAfford10xVoucher ? '10 Draft Vouchers' : '30,000 Gems'}
              </span>
            </button>

            <p className="text-[10px] text-slate-400 text-center">
              Uses Draft Vouchers first, or automatically drafts with Gems (3,000 / 30,000) when short on Vouchers.
            </p>
          </div>
        </div>
      </div>

      {/* Pools / Odds Preview Modal */}
      {showPoolsModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-6">
          <div className="w-[94vw] max-w-lg lg:max-w-5xl max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#0b1220] border border-emerald-500/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl my-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-black text-white uppercase">
                  Shapeshifter Draft No. 1 · Pools &amp; Odds
                </h3>
                <p className="text-xs text-slate-400">
                  Pool A: 1.5% (70 Pity) · Pool B: 18% (10 Pity) · Pool C: 80.5% · +10,000 Coins every pull
                </p>
              </div>
              <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap items-center max-w-full">
                {(['ALL', 'A', 'B', 'C'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setPoolTab(tab)}
                    className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      poolTab === tab
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab === 'ALL'
                      ? 'All Pools'
                      : tab === 'A'
                      ? 'Pool A (1.5%)'
                      : tab === 'B'
                      ? 'Pool B (18%)'
                      : 'Pool C (80.5%)'}
                  </button>
                ))}
                <button
                  onClick={() => setShowPoolsModal(false)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 ml-1 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pr-1 flex flex-col gap-4">
              {(poolTab === 'ALL' || poolTab === 'A') && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase text-emerald-300">
                      Pool A · Featured Shapeshifters (122–124 OVR)
                    </span>
                    <span className="text-xs font-mono font-bold text-fuchsia-300">
                      1.5% · Guaranteed in {poolACounter} Drafts
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {poolAPlayers.map((p) => (
                      <div key={p.id} className="flex justify-center">
                        <PlayerCard player={p} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(poolTab === 'ALL' || poolTab === 'B') && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase text-cyan-300">
                      Pool B · Star Players (119–121 OVR)
                    </span>
                    <span className="text-xs font-mono font-bold text-cyan-400">
                      18% · Guaranteed in {poolBCounter} Drafts
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {poolBPlayers.map((p) => (
                      <div key={p.id} className="flex justify-center">
                        <PlayerCard player={p} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(poolTab === 'ALL' || poolTab === 'C') && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase text-slate-200">
                      Pool C · Players (114–118 OVR)
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-300">80.5% Base Rate</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {poolCPlayers.map((p) => (
                      <div key={p.id} className="flex justify-center">
                        <PlayerCard player={p} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exchange Duplicates / Unwanted Cards Modal */}
      {showExchangeModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-6">
          <div className="w-[94vw] max-w-lg lg:max-w-5xl max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#0b1220] border border-amber-500/40 rounded-2xl p-4 sm:p-5 flex flex-col gap-3 shadow-2xl my-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-black text-white uppercase flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                  Exchange Unwanted &amp; Duplicate Cards
                </h3>
                <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  Equipped Starting XI cards are protected. Star Shards: {shards.toLocaleString()}
                </p>
              </div>

              <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap items-center max-w-full">
                <button
                  onClick={() => setSelectedExchangeIds(duplicateInstanceIds)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-amber-300 whitespace-nowrap shrink-0"
                >
                  Select Duplicates ({duplicateInstanceIds.length})
                </button>
                <button
                  onClick={() =>
                    setSelectedExchangeIds(
                      unequippedItems.filter((i) => i.player.ovr < 119).map((i) => i.instanceId)
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-200 whitespace-nowrap shrink-0"
                >
                  Select Pool C
                </button>
                <button
                  onClick={() => setSelectedExchangeIds([])}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-400 whitespace-nowrap shrink-0"
                >
                  Clear
                </button>
                <button
                  onClick={() => setShowExchangeModal(false)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {unequippedItems.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                No unequipped spare cards available to exchange right now. Draft more players first!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pr-1 py-1">
                {unequippedItems.map((item) => {
                  const isSelected = selectedExchangeIds.includes(item.instanceId);
                  const isDupe = duplicateInstanceIds.includes(item.instanceId);
                  return (
                    <div
                      key={item.instanceId}
                      onClick={() => toggleExchangeSelection(item.instanceId)}
                      className={`relative rounded-2xl p-1.5 border cursor-pointer transition-all flex flex-col items-center ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.25)]'
                          : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between px-1 mb-1">
                        <span className="text-[9px] font-bold uppercase text-slate-400">
                          {isDupe
                            ? 'Duplicate'
                            : item.player.ovr >= 122
                            ? 'Pool A'
                            : item.player.ovr >= 119
                            ? 'Pool B'
                            : 'Pool C'}
                        </span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            isSelected
                              ? 'bg-amber-400 border-amber-300 text-slate-950'
                              : 'border-slate-600'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </span>
                      </div>
                      <div className="scale-90 origin-top">
                        <PlayerCard player={item.player} rank={item.rank ?? 0} level={item.level} size="sm" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/10">
              <span className="text-xs text-slate-300 tabular-nums">
                Selected: <strong className="text-white">{selectedExchangeIds.length}</strong> cards ·
                Rate: 1 Pool C = 150 Shards (2 Pool C = 1 Voucher) · Pool B = 450 Shards / 1 Voucher · Pool A = 1,500 Shards / 3 Vouchers
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  disabled={selectedExchangeIds.length === 0}
                  onClick={() => handleConfirmExchange('shards')}
                  className={`px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                    selectedExchangeIds.length > 0
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Exchange for +{exchangePreview.totalShards.toLocaleString()} Shards
                </button>

                <button
                  disabled={exchangePreview.totalVouchers <= 0}
                  onClick={() => handleConfirmExchange('vouchers')}
                  className={`px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                    exchangePreview.totalVouchers > 0
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Ticket className="w-3.5 h-3.5" />
                  Exchange for +{exchangePreview.totalVouchers} Vouchers
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Animated Pack Opening / Shapeshifter Walkout Modal */}
      {revealResults && (
        <DraftRevealModal
          results={revealResults}
          onClose={() => setRevealResults(null)}
          onDraftAgain={(count) => triggerDraft(count)}
          onOpenExchangeWithIds={openExchangeWithIds}
          canDraftAgain={
            vouchers >= (revealResults.length > 1 ? 10 : 1) ||
            gems >= (revealResults.length > 1 ? 30000 : 3000)
          }
        />
      )}
    </div>
  );
};
