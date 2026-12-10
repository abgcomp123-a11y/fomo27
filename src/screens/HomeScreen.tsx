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
import { formatChristmasExpiryBadge } from '../utils/christmasEvent';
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
  const christmasExpiry = formatChristmasExpiryBadge(nowMs);
  const sigClaimedCount = signatureBoxProgress?.claimedSlotIds?.length ?? 0;
  const sigTotalSlots = YASHIN_SIGNATURE_BOX_SLOTS.length;
  const sigNextCost = getNextSignatureDraftCost(sigClaimedCount);

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-2.5 md:h-[calc(100dvh-7.25rem)] md:overflow-hidden relative animate-in fade-in duration-300">
      {/* Subtle Stadium Pitch / Frost Radial Atmosphere */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute top-1/4 left-1/3 w-[420px] h-[420px] rounded-full bg-cyan-500/8 blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-[380px] h-[380px] rounded-full bg-amber-500/8 blur-3xl" />
      </div>

      {/* Live Rejoin Match Banner (if an online H2H match is active) */}
      {rejoinMatch && (
        <div className="relative z-10 w-full rounded-2xl bg-gradient-to-r from-emerald-950/90 via-cyan-950/90 to-slate-900 border border-emerald-400/70 px-4 py-2 shadow-[0_0_24px_rgba(16,185,129,0.25)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Radio className="w-4 h-4 text-emerald-300 animate-pulse shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 shrink-0">
              Live H2H
            </span>
            <span className="text-xs font-black text-white truncate">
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

      {/* Landscape Main Lobby Grid: Left Sidebar Tiles (~23%) + Center Club Focal + Right Showcase & Action Cards (~52%) */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col md:flex-row items-stretch justify-between gap-3 sm:gap-4">
        {/* LEFT COLUMN (~22-24% width, stacked vertically) */}
        <div className="w-full md:w-[24%] lg:w-[23%] flex flex-col gap-2.5 min-h-0 shrink-0">
          {/* 1. FEATURED Tile (top-left compact shortcut tile) */}
          <button
            type="button"
            onClick={() => onNavigate('christmas')}
            className="w-full rounded-2xl bg-gradient-to-br from-rose-950/90 via-red-900/70 to-slate-950 border border-rose-400/50 hover:border-amber-300 px-3.5 py-2.5 text-left shadow-[0_0_20px_rgba(244,63,94,0.2)] transition-all group shrink-0 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/15 border border-amber-400/40 px-2 py-0.5 rounded-md">
                FEATURED
              </span>
              <span className="text-[10px] font-mono font-bold text-cyan-200">
                {christmasExpiry.daysLeft}d left
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-white truncate">
                  🎄 Christmas Event
                </p>
                <p className="text-[10px] text-rose-100/80 truncate">
                  Daily Skill Games &amp; 112 OVR Gift
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </button>

          {/* 2. Daily login claim Tall Card (middle-left vertical card) */}
          <div className="flex-1 min-h-[148px] rounded-2xl bg-gradient-to-b from-purple-950/75 via-slate-900/95 to-slate-950 border border-purple-500/45 p-3.5 flex flex-col justify-between gap-2 shadow-[0_0_24px_rgba(168,85,247,0.18)]">
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-7 h-7 rounded-lg bg-purple-500/20 border border-purple-400/50 flex items-center justify-center shrink-0">
                    <Gift className="w-4 h-4 text-purple-300" />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-200">
                    Daily login claim
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 bg-slate-950/80 border border-amber-500/35 rounded-xl px-2.5 py-1.5">
                <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Daily Streak</p>
                  <p className="text-sm font-black font-mono text-amber-300 leading-tight tabular-nums">
                    Day {Math.max(1, dailyLoginStreak)}
                  </p>
                </div>
              </div>

              <div className="mt-2 space-y-1 text-[10px] text-slate-300 font-semibold">
                <p className="flex items-center gap-1 text-purple-200">
                  <ArrowUpCircle className="w-3 h-3 text-purple-300 shrink-0" />
                  +150 Rank-Up Points
                </p>
                <p className="text-amber-200 pl-4">+25,000 Coins · +50 Gems</p>
              </div>
            </div>

            {dailyRewardClaimed ? (
              <div className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {justClaimed ? 'Claimed Today!' : 'Claimed'}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleDailyClaim}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 hover:brightness-110 text-white font-black text-[11px] uppercase tracking-wider shadow-[0_0_16px_rgba(168,85,247,0.45)] transition-all active:scale-95 cursor-pointer"
              >
                Claim Daily Reward
              </button>
            )}
          </div>

          {/* 3. Iconic moments Tile (bottom-left shortcut tile) */}
          <button
            type="button"
            onClick={() => setShowIconicTheater(true)}
            className="w-full rounded-2xl bg-gradient-to-br from-amber-950/80 via-slate-900 to-slate-950 border border-amber-400/50 hover:border-amber-300 px-3.5 py-2.5 text-left shadow-[0_0_20px_rgba(251,191,36,0.16)] transition-all group shrink-0 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-amber-200 uppercase tracking-wide truncate">
                    Iconic moments
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    Watch 8 Legendary Video Highlights
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </button>
        </div>

        {/* CENTER AMBIENT CLUB EMBLEM (Hidden on mobile portrait, visible in wide landscape) */}
        <div className="hidden lg:flex flex-1 flex-col items-center justify-center px-2 text-center select-none">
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

        {/* RIGHT COLUMN (~48-54% width, aligned right: Large Showcase Box + Split My Club / PLAY Row) */}
        <div className="w-full md:w-[74%] lg:w-[50%] md:ml-auto flex flex-col gap-2.5 sm:gap-3 min-h-0">
          {/* Top Large Showcase Box (Featureds — Signature Boxes, ❄️ Winter Badge, Star Signings) */}
          <div className="flex-1 min-h-[190px] rounded-3xl bg-gradient-to-br from-[#0b1326] via-[#091020] to-black border-2 border-slate-700/80 p-4 sm:p-5 shadow-[0_0_32px_rgba(0,0,0,0.85)] flex flex-col justify-between gap-2.5 relative overflow-hidden">
            <div className="absolute -right-8 -top-8 w-44 h-44 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-widest text-white">
                  Featureds
                </h2>
              </div>
              <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-400/40 px-2.5 py-0.5 rounded-full">
                Signature Boxes · ❄️ Winter Badge · Star Signings
              </span>
            </div>

            {/* 3 Interactive Showcase Sub-Cards inside Featureds */}
            <div className="relative z-10 grid grid-cols-3 gap-2 sm:gap-3 flex-1 items-stretch">
              {/* Signature Boxes (#1: 124 OVR Lev Yashin) */}
              <button
                type="button"
                onClick={() => onNavigate('signature_box')}
                className="rounded-2xl bg-gradient-to-b from-amber-950/65 via-slate-900/95 to-slate-950 border border-amber-400/70 hover:border-amber-300 p-2.5 sm:p-3 flex flex-col items-center justify-between text-center shadow-[0_0_18px_rgba(251,191,36,0.2)] transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">
                  Signature Boxes
                </span>
                <div className="flex flex-col items-center justify-center gap-0.5 my-1">
                  <span className="text-lg leading-none">🕷️</span>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/60 text-xs font-black font-mono text-amber-200">
                    124 Yashin
                  </span>
                </div>
                <span className="text-[9px] font-black text-emerald-300">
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
                className="rounded-2xl bg-gradient-to-b from-cyan-950/75 via-sky-950/70 to-slate-950 border border-cyan-400/70 hover:border-cyan-200 p-2.5 sm:p-3 flex flex-col items-center justify-between text-center shadow-[0_0_18px_rgba(34,211,238,0.2)] transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] font-black uppercase tracking-wider text-cyan-200">
                  Season 1 Badge
                </span>
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-300/70 flex items-center justify-center text-xl shadow-[0_0_14px_rgba(34,211,238,0.45)]">
                  ❄️
                </div>
                <div className="leading-tight">
                  <p className="text-[10px] font-black text-white">Winter Badge</p>
                  <p className="text-[9px] font-mono text-orange-300">
                    {nowMs < BADGE_STORE_EXPIRES_AT ? `200 FP · ${badgeDaysLeft}d` : 'Expired'}
                  </p>
                </div>
              </button>

              {/* Star Signings */}
              <button
                type="button"
                onClick={() => onNavigate('signings')}
                className="rounded-2xl bg-gradient-to-b from-indigo-950/70 via-slate-900/95 to-slate-950 border border-indigo-400/60 hover:border-indigo-300 p-2.5 sm:p-3 flex flex-col items-center justify-between text-center transition-all hover:scale-[1.02] cursor-pointer"
              >
                <span className="text-[9px] font-black uppercase tracking-wider text-indigo-300">
                  Star Signings
                </span>
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/60 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-indigo-300" />
                </div>
                <div className="leading-tight">
                  <p className="text-[10px] font-black text-white">125 OVR Icons</p>
                  <p className="text-[9px] text-indigo-200/80">Exchange Shards</p>
                </div>
              </button>
            </div>
          </div>

          {/* Bottom Split Action Row (Side-by-Side directly below Featured Box) */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 h-28 sm:h-32 shrink-0">
            {/* Left Half: My club Card */}
            <button
              type="button"
              onClick={() => onNavigate('myclub')}
              className="rounded-3xl bg-gradient-to-br from-slate-900 via-[#0a1324] to-black border-2 border-slate-700/90 hover:border-cyan-400 p-3.5 sm:p-4 text-left transition-all flex items-center justify-between gap-2 shadow-[0_0_24px_rgba(0,0,0,0.75)] group cursor-pointer"
            >
              <div className="min-w-0">
                <span className="text-xs sm:text-sm font-black text-white uppercase tracking-wider block">
                  My club
                </span>
                <span className="text-[10px] sm:text-xs font-bold text-cyan-300 block mt-0.5 truncate">
                  {squad.formation}
                </span>
                <span className="text-[9px] sm:text-[10px] text-slate-400 block mt-0.5 truncate">
                  {activeBadge ? `${activeBadge.icon} ${activeBadge.name}` : `Base ${teamOvrBreakdown.avgBaseOvr} + Rank +${teamOvrBreakdown.avgRankBonus}`}
                </span>
              </div>

              <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-gradient-to-b from-cyan-500/25 to-slate-900 border border-cyan-400/70 flex flex-col items-center justify-center shadow-[0_0_16px_rgba(6,182,212,0.28)] group-hover:scale-105 transition-transform">
                <span className="text-[8px] font-black text-cyan-200 uppercase leading-none">OVR</span>
                <span className="text-base sm:text-lg font-black font-mono text-cyan-300 leading-none tabular-nums mt-0.5">
                  {teamOvr}
                </span>
              </div>
            </button>

            {/* Right Half: PLAY Card */}
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className="rounded-3xl bg-gradient-to-br from-amber-500 via-yellow-500 to-orange-500 hover:brightness-110 border-2 border-amber-200/80 p-3.5 sm:p-4 text-left transition-all flex items-center justify-between gap-2 shadow-[0_0_28px_rgba(251,191,36,0.38)] group cursor-pointer active:scale-[0.98]"
            >
              <div className="min-w-0 text-slate-950">
                <span className="text-sm sm:text-lg font-black uppercase tracking-wider block leading-none">
                  PLAY
                </span>
                <span className="text-[10px] sm:text-xs font-extrabold text-slate-900/85 block mt-1 truncate">
                  Live events · Rivals
                </span>
              </div>

              <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-slate-950/90 border-2 border-white/70 flex items-center justify-center text-xl sm:text-2xl shadow-xl group-hover:scale-110 transition-transform">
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
