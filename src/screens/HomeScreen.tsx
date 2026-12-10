import React, { useEffect, useState } from 'react';
import {
  BADGE_STORE_EXPIRES_AT,
  CLUB_BADGES,
  ScreenType,
  SignatureBoxProgress,
  Squad,
  WINTER_BADGE_ID,
} from '../types';
import { TeamOvrBreakdown } from '../utils/teamOvr';
import { getNextSignatureDraftCost, YASHIN_SIGNATURE_BOX_SLOTS } from '../utils/signatureBox';
import { IconicMomentsModal } from '../components/IconicMomentsModal';
import {
  Shield,
  Sparkles,
  Gift,
  CheckCircle2,
  ArrowUpCircle,
  Radio,
  Loader2,
  Flame,
  Crown,
  ChevronRight,
  Snowflake,
  Trophy,
  Ticket,
} from 'lucide-react';

export interface HomeRejoinBannerInfo {
  roomId: string;
  role: 'host' | 'guest';
  opponentName: string;
  score: { home: number; away: number };
  clock: number;
}

interface HomeScreenProps {
  onNavigate: (screen: ScreenType) => void;
  teamOvr: number;
  teamOvrBreakdown: TeamOvrBreakdown;
  squad: Squad;
  equippedBadgeId?: string | null;
  vouchers?: number;
  dailyLoginStreak: number;
  dailyRewardClaimed: boolean;
  onClaimDailyReward: () => boolean;
  signatureBoxProgress?: SignatureBoxProgress;
  rejoinMatch?: HomeRejoinBannerInfo | null;
  rejoinBusy?: boolean;
  onRejoinMatch?: () => void;
  onAbandonRejoinMatch?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigate,
  teamOvr,
  teamOvrBreakdown,
  squad,
  equippedBadgeId = null,
  vouchers = 0,
  dailyLoginStreak,
  dailyRewardClaimed,
  onClaimDailyReward,
  signatureBoxProgress,
  rejoinMatch = null,
  rejoinBusy = false,
  onRejoinMatch,
  onAbandonRejoinMatch,
}) => {
  const [justClaimed, setJustClaimed] = useState(false);
  const [showIconicTheater, setShowIconicTheater] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const handleDailyClaim = () => {
    if (dailyRewardClaimed) return;
    if (onClaimDailyReward()) {
      setJustClaimed(true);
    }
  };

  const hasWinterBadgeEquipped =
    equippedBadgeId === WINTER_BADGE_ID && nowMs < BADGE_STORE_EXPIRES_AT;
  const activeBadge =
    equippedBadgeId && (equippedBadgeId !== WINTER_BADGE_ID || hasWinterBadgeEquipped)
      ? CLUB_BADGES[equippedBadgeId]
      : null;

  const badgeMsLeft = Math.max(0, BADGE_STORE_EXPIRES_AT - nowMs);
  const badgeDaysLeft = Math.floor(badgeMsLeft / (1000 * 60 * 60 * 24));
  const sigClaimedCount = signatureBoxProgress?.claimedSlotIds?.length ?? 0;
  const sigTotalSlots = YASHIN_SIGNATURE_BOX_SLOTS.length;
  const sigNextCost = getNextSignatureDraftCost(sigClaimedCount);

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-5 [@media(max-height:540px)]:px-2.5 py-2.5 [@media(max-height:540px)]:py-1.5 flex flex-col gap-2.5 [@media(max-height:540px)]:gap-1.5 flex-1 min-h-0 md:h-full landscape:h-full relative animate-in fade-in duration-300">
      {/* Subtle Stadium Pitch / Frost Radial Atmosphere */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute top-1/4 left-1/3 w-[420px] h-[420px] rounded-full bg-cyan-500/8 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-[380px] h-[380px] rounded-full bg-amber-500/8 blur-3xl" />
      </div>

      {/* Live Rejoin Match Banner (if an online H2H match is active) */}
      {rejoinMatch && (
        <div className="relative z-10 w-full rounded-2xl bg-gradient-to-r from-emerald-950/90 via-cyan-950/90 to-slate-900 border border-emerald-400/70 px-3 sm:px-4 py-1.5 [@media(max-height:540px)]:py-1 shadow-[0_0_24px_rgba(16,185,129,0.25)] flex flex-row items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-3.5 h-3.5 text-emerald-300 animate-pulse shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 shrink-0">
              Live H2H
            </span>
            <span className="text-xs [@media(max-height:540px)]:text-[11px] font-black text-white truncate">
              vs {rejoinMatch.opponentName} ({rejoinMatch.clock}&apos; · {rejoinMatch.score.home}-{rejoinMatch.score.away})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onAbandonRejoinMatch && (
              <button
                type="button"
                onClick={onAbandonRejoinMatch}
                disabled={rejoinBusy}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-bold text-slate-300"
              >
                Leave
              </button>
            )}
            <button
              type="button"
              onClick={onRejoinMatch}
              disabled={rejoinBusy}
              className="px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center gap-1"
            >
              {rejoinBusy && <Loader2 className="w-3 h-3 animate-spin" />}
              Rejoin Match
            </button>
          </div>
        </div>
      )}

      {/* Landscape Main Lobby Grid: Left Sidebar Tiles + Optional Center Club Focal + Right Showcase & Action Cards */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col landscape:flex-row md:flex-row items-stretch landscape:items-center md:items-center justify-between gap-2.5 sm:gap-3.5 [@media(max-height:540px)]:gap-2">
        {/* LEFT COLUMN */}
        <div className="w-full landscape:w-[29%] md:w-[27%] lg:w-[23%] landscape:max-h-[400px] md:max-h-[420px] landscape:h-full flex flex-col gap-2 [@media(max-height:540px)]:gap-1.5 min-h-0 shrink-0">
          {/* 1. FEATURED Tile (top-left Voucher Drafts shortcut tile) */}
          <button
            type="button"
            onClick={() => onNavigate('draft')}
            className="w-full rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-br from-emerald-950/90 via-teal-900/70 to-slate-950 border border-emerald-400/55 hover:border-amber-300 px-3.5 py-2 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1.5 text-left shadow-[0_0_20px_rgba(16,185,129,0.22)] transition-all group shrink-0 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] [@media(max-height:540px)]:text-[8px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/15 border border-amber-400/40 px-1.5 py-0.5 rounded-md leading-none">
                FEATURED
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] [@media(max-height:540px)]:text-[9px] font-mono font-bold text-emerald-200 leading-none">
                <Ticket className="w-3 h-3 text-emerald-300 shrink-0" />
                {vouchers} {vouchers === 1 ? 'Voucher' : 'Vouchers'}
              </span>
            </div>
            <div className="mt-1 [@media(max-height:540px)]:mt-0.5 flex items-center justify-between gap-1.5">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-black text-white truncate leading-tight">
                  🎟️ Voucher Drafts
                </p>
                <p className="text-[10px] [@media(max-height:540px)]:text-[9px] text-emerald-100/80 truncate leading-tight">
                  125 OVR Icons &amp; Pity Pools
                </p>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-emerald-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </button>

          {/* 2. Daily login claim Tall Card (middle-left vertical card) */}
          <div className="flex-1 min-h-[138px] [@media(max-height:540px)]:min-h-0 rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-b from-purple-950/75 via-slate-900/95 to-slate-950 border border-purple-500/45 p-3 [@media(max-height:540px)]:p-1.5 flex flex-col justify-between gap-1.5 [@media(max-height:540px)]:gap-1 shadow-[0_0_24px_rgba(168,85,247,0.18)]">
            <div className="min-h-0 flex flex-col justify-between gap-1.5 [@media(max-height:540px)]:gap-1">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-6 h-6 [@media(max-height:540px)]:w-5 [@media(max-height:540px)]:h-5 rounded-lg bg-purple-500/20 border border-purple-400/50 flex items-center justify-center shrink-0">
                    <Gift className="w-3.5 h-3.5 [@media(max-height:540px)]:w-3 [@media(max-height:540px)]:h-3 text-purple-300" />
                  </div>
                  <span className="text-[10px] [@media(max-height:540px)]:text-[9px] font-black uppercase tracking-wider text-purple-200 truncate">
                    Daily login claim
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5 bg-slate-950/80 border border-amber-500/35 rounded-xl [@media(max-height:540px)]:rounded-lg px-2.5 [@media(max-height:540px)]:px-2 py-1.5 [@media(max-height:540px)]:py-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span className="text-[10px] [@media(max-height:540px)]:text-[9px] text-slate-400 font-bold uppercase leading-none">
                    Streak
                  </span>
                </div>
                <p className="text-xs sm:text-sm [@media(max-height:540px)]:text-xs font-black font-mono text-amber-300 leading-none tabular-nums">
                  Day {Math.max(1, dailyLoginStreak)}
                </p>
              </div>

              <div className="space-y-0.5 text-[10px] [@media(max-height:540px)]:text-[9px] text-slate-300 font-semibold leading-tight">
                <p className="flex items-center gap-1 text-purple-200 truncate">
                  <ArrowUpCircle className="w-3 h-3 text-purple-300 shrink-0" />
                  +150 Rank-Up Pts
                </p>
                <p className="text-amber-200 pl-4 truncate">+25K Coins · +50 Gems</p>
              </div>
            </div>

            {dailyRewardClaimed ? (
              <div className="w-full py-1.5 [@media(max-height:540px)]:py-1 rounded-xl [@media(max-height:540px)]:rounded-lg bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 font-black text-[10px] uppercase tracking-wider flex items-center justify-center gap-1 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {justClaimed ? 'Claimed Today!' : 'Claimed'}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDailyClaim}
                className="w-full py-1.5 [@media(max-height:540px)]:py-1 rounded-xl [@media(max-height:540px)]:rounded-lg bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 hover:brightness-110 text-white font-black text-[10px] uppercase tracking-wider shadow-[0_0_16px_rgba(168,85,247,0.45)] transition-all active:scale-95 cursor-pointer shrink-0"
              >
                Claim Daily Reward
              </button>
            )}
          </div>

          {/* 3. Iconic moments Tile (bottom-left shortcut tile) */}
          <button
            type="button"
            onClick={() => setShowIconicTheater(true)}
            className="w-full rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-br from-amber-950/80 via-slate-900 to-slate-950 border border-amber-400/50 hover:border-amber-300 px-3.5 py-2 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1.5 text-left shadow-[0_0_20px_rgba(251,191,36,0.16)] transition-all group shrink-0 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 [@media(max-height:540px)]:w-6 [@media(max-height:540px)]:h-6 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs [@media(max-height:540px)]:text-[11px] font-black text-amber-200 uppercase tracking-wide truncate leading-tight">
                    Iconic moments
                  </p>
                  <p className="text-[10px] [@media(max-height:540px)]:text-[9px] text-slate-400 truncate leading-tight">
                    8 Legendary Video Highlights
                  </p>
                </div>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </button>
        </div>

        {/* CENTER AMBIENT CLUB EMBLEM (Visible on wide desktop screens with sufficient height) */}
        <div className="hidden [@media(min-width:1024px)_and_(min-height:541px)]:flex flex-1 flex-col items-center justify-center px-2 text-center select-none">
          <div className="relative w-44 h-44 rounded-full border border-cyan-400/20 bg-gradient-to-b from-slate-900/60 to-slate-950/70 flex flex-col items-center justify-center shadow-[0_0_50px_rgba(6,182,212,0.12)]">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500/20 via-indigo-600/20 to-amber-500/20 border border-cyan-400/45 flex items-center justify-center mb-2">
              {hasWinterBadgeEquipped ? (
                <Snowflake className="w-8 h-8 text-cyan-300 animate-spin" style={{ animationDuration: '14s' }} />
              ) : (
                <Trophy className="w-8 h-8 text-amber-300" />
              )}
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
              Starting XI
            </span>
            <span className="text-4xl font-black font-mono text-white leading-none tabular-nums mt-0.5">
              {teamOvr}
            </span>
            <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[10px] font-black text-cyan-300">
              {squad.formation}
            </span>
          </div>
          {hasWinterBadgeEquipped && (
            <span className="mt-2.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/50 text-[10px] font-black text-cyan-200">
              ❄️ Winter Badge Active (+2 OVR · +4 PAC · +3 DRI)
            </span>
          )}
        </div>

        {/* RIGHT COLUMN (Showcase Box + Split My Club / PLAY Row) */}
        <div className="w-full landscape:w-[56%] md:w-[56%] lg:w-[45%] landscape:ml-auto md:ml-auto flex flex-col justify-center gap-2.5 [@media(max-height:540px)]:gap-1.5 min-h-0">
          {/* Top Showcase Box (Featureds — Signature Boxes, ❄️ Winter Badge, Star Signings) */}
          <div className="rounded-3xl [@media(max-height:540px)]:rounded-2xl bg-gradient-to-br from-[#0b1326] via-[#091020] to-black border-2 border-slate-700/80 p-3 sm:p-3.5 [@media(max-height:540px)]:p-2 shadow-[0_0_28px_rgba(0,0,0,0.8)] flex flex-col justify-between gap-2 [@media(max-height:540px)]:gap-1.5 relative overflow-hidden">
            <div className="absolute -right-8 -top-8 w-44 h-44 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <h2 className="text-xs sm:text-sm [@media(max-height:540px)]:text-xs font-black uppercase tracking-widest text-white">
                  Featureds
                </h2>
              </div>
              <span className="text-[9px] sm:text-[10px] [@media(max-height:540px)]:text-[9px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-400/40 px-2 py-0.5 rounded-full truncate max-w-[68%]">
                Signature Boxes · ❄️ Winter Badge · Star Signings
              </span>
            </div>

            {/* 3 Interactive Showcase Sub-Cards inside Featureds */}
            <div className="relative z-10 grid grid-cols-3 gap-2 [@media(max-height:540px)]:gap-1.5 items-stretch">
              {/* Signature Boxes (#1: 124 OVR Lev Yashin) */}
              <button
                type="button"
                onClick={() => onNavigate('signature_box')}
                className="min-h-[104px] sm:min-h-[118px] [@media(max-height:540px)]:min-h-[80px] rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-b from-amber-950/65 via-slate-900/95 to-slate-950 border border-amber-400/70 hover:border-amber-300 p-2 [@media(max-height:540px)]:p-1.5 flex flex-col items-center justify-between text-center shadow-[0_0_18px_rgba(251,191,36,0.2)] transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] [@media(max-height:540px)]:text-[8px] font-black uppercase tracking-wider text-amber-300 leading-tight">
                  Signature Boxes
                </span>
                <div className="flex flex-col items-center justify-center gap-0.5 my-0.5">
                  <span className="text-base [@media(max-height:540px)]:text-sm leading-none">🕷️</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-[11px] [@media(max-height:540px)]:text-[10px] font-black font-mono text-amber-200 leading-none">
                    124 Yashin
                  </span>
                </div>
                <span className="text-[9px] [@media(max-height:540px)]:text-[8px] font-black text-emerald-300 leading-tight">
                  {sigNextCost === 0
                    ? 'FREE 1st DRAFT'
                    : sigNextCost === null
                      ? `CLAIMED ${sigTotalSlots}/${sigTotalSlots} ✓`
                      : `${sigClaimedCount}/${sigTotalSlots} · ${sigNextCost} FP`}
                </span>
              </button>

              {/* ❄️ Winter Badge (200 FP — 35-Day Exclusive) */}
              <button
                type="button"
                onClick={() => onNavigate('store')}
                className="min-h-[104px] sm:min-h-[118px] [@media(max-height:540px)]:min-h-[80px] rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-b from-cyan-950/75 via-sky-950/70 to-slate-950 border border-cyan-400/70 hover:border-cyan-200 p-2 [@media(max-height:540px)]:p-1.5 flex flex-col items-center justify-between text-center shadow-[0_0_18px_rgba(34,211,238,0.2)] transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] [@media(max-height:540px)]:text-[8px] font-black uppercase tracking-wider text-cyan-200 leading-tight">
                  Season 1 Badge
                </span>
                <div className="w-8 h-8 [@media(max-height:540px)]:w-6 [@media(max-height:540px)]:h-6 rounded-xl [@media(max-height:540px)]:rounded-lg bg-cyan-500/20 border border-cyan-300/70 flex items-center justify-center text-base [@media(max-height:540px)]:text-sm shadow-[0_0_14px_rgba(34,211,238,0.45)] shrink-0">
                  ❄️
                </div>
                <div className="leading-tight">
                  <p className="text-[10px] [@media(max-height:540px)]:text-[9px] font-black text-white">Winter Badge</p>
                  <p className="text-[9px] [@media(max-height:540px)]:text-[8px] font-mono text-orange-300">
                    {nowMs < BADGE_STORE_EXPIRES_AT ? `200 FP · ${badgeDaysLeft}d` : 'Expired'}
                  </p>
                </div>
              </button>

              {/* Star Signings */}
              <button
                type="button"
                onClick={() => onNavigate('signings')}
                className="min-h-[104px] sm:min-h-[118px] [@media(max-height:540px)]:min-h-[80px] rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-b from-indigo-950/70 via-slate-900/95 to-slate-950 border border-indigo-400/60 hover:border-indigo-300 p-2 [@media(max-height:540px)]:p-1.5 flex flex-col items-center justify-between text-center transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] [@media(max-height:540px)]:text-[8px] font-black uppercase tracking-wider text-indigo-300 leading-tight">
                  Star Signings
                </span>
                <div className="w-8 h-8 [@media(max-height:540px)]:w-6 [@media(max-height:540px)]:h-6 rounded-xl [@media(max-height:540px)]:rounded-lg bg-indigo-500/20 border border-indigo-400/60 flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 text-indigo-300" />
                </div>
                <div className="leading-tight">
                  <p className="text-[10px] [@media(max-height:540px)]:text-[9px] font-black text-white">125 OVR Icons</p>
                  <p className="text-[9px] [@media(max-height:540px)]:text-[8px] text-indigo-200/80">Exchange Shards</p>
                </div>
              </button>
            </div>
          </div>

          {/* Bottom Split Action Row (Side-by-Side directly below Featured Box) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 [@media(max-height:540px)]:gap-2 h-24 sm:h-28 [@media(max-height:540px)]:h-[78px] shrink-0">
            {/* Left Half: My club Card */}
            <button
              type="button"
              onClick={() => onNavigate('myclub')}
              className="rounded-3xl [@media(max-height:540px)]:rounded-2xl bg-gradient-to-br from-slate-900 via-[#0a1324] to-black border-2 border-slate-700/90 hover:border-cyan-400 p-3 sm:p-4 [@media(max-height:540px)]:p-2.5 text-left transition-all flex items-center justify-between gap-2 shadow-[0_0_24px_rgba(0,0,0,0.75)] group cursor-pointer"
            >
              <div className="min-w-0">
                <span className="text-xs sm:text-sm [@media(max-height:540px)]:text-xs font-black text-white uppercase tracking-wider block leading-tight">
                  My club
                </span>
                <span className="text-[10px] sm:text-xs [@media(max-height:540px)]:text-[10px] font-bold text-cyan-300 block mt-0.5 truncate leading-tight">
                  {squad.formation}
                </span>
                <span className="text-[9px] sm:text-[10px] [@media(max-height:540px)]:text-[9px] text-slate-400 block mt-0.5 truncate leading-tight">
                  {activeBadge ? `${activeBadge.icon} ${activeBadge.name}` : `Base ${teamOvrBreakdown.avgBaseOvr} + Rank +${teamOvrBreakdown.avgRankBonus}`}
                </span>
              </div>

              <div className="w-11 h-11 sm:w-14 sm:h-14 [@media(max-height:540px)]:w-10 [@media(max-height:540px)]:h-10 shrink-0 rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-b from-cyan-500/25 to-slate-900 border border-cyan-400/70 flex flex-col items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.28)] group-hover:scale-105 transition-transform">
                <span className="text-[8px] font-black text-cyan-200 uppercase leading-none">OVR</span>
                <span className="text-base sm:text-lg [@media(max-height:540px)]:text-sm font-black font-mono text-cyan-300 leading-none tabular-nums mt-0.5">
                  {teamOvr}
                </span>
              </div>
            </button>

            {/* Right Half: PLAY Card */}
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className="rounded-3xl [@media(max-height:540px)]:rounded-2xl bg-gradient-to-br from-amber-500 via-yellow-500 to-orange-500 hover:brightness-110 border-2 border-amber-200/80 p-3 sm:p-4 [@media(max-height:540px)]:p-2.5 text-left transition-all flex items-center justify-between gap-2 shadow-[0_0_28px_rgba(251,191,36,0.38)] group cursor-pointer active:scale-[0.98]"
            >
              <div className="min-w-0 text-slate-950">
                <span className="text-sm sm:text-lg [@media(max-height:540px)]:text-sm font-black uppercase tracking-wider block leading-none">
                  PLAY
                </span>
                <span className="text-[10px] sm:text-xs [@media(max-height:540px)]:text-[10px] font-extrabold text-slate-900/85 block mt-1 [@media(max-height:540px)]:mt-0.5 truncate leading-tight">
                  Live events · Rivals
                </span>
              </div>

              <div className="w-11 h-11 sm:w-14 sm:h-14 [@media(max-height:540px)]:w-10 [@media(max-height:540px)]:h-10 shrink-0 rounded-full bg-slate-950/90 border-2 border-white/70 flex items-center justify-center text-xl sm:text-2xl [@media(max-height:540px)]:text-lg shadow-xl group-hover:scale-110 transition-transform">
                ⚽
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Iconic Moments Video Theater Modal */}
      {showIconicTheater && (
        <IconicMomentsModal onClose={() => setShowIconicTheater(false)} />
      )}
    </div>
  );
};
