import React, { useState } from 'react';
import { ScreenType, Squad } from '../types';
import { TeamOvrBreakdown } from '../utils/teamOvr';
import { Shield, Sparkles, Gift, CheckCircle2, ArrowUpCircle, Radio, Loader2 } from 'lucide-react';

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
  dailyRewardClaimed: boolean;
  onClaimDailyReward: () => boolean;
  rejoinMatch?: HomeRejoinBannerInfo | null;
  rejoinBusy?: boolean;
  onRejoinMatch?: () => void;
  onAbandonRejoinMatch?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigate,
  teamOvr,
  teamOvrBreakdown,
  dailyRewardClaimed,
  onClaimDailyReward,
  rejoinMatch = null,
  rejoinBusy = false,
  onRejoinMatch,
  onAbandonRejoinMatch,
}) => {
  const [justClaimed, setJustClaimed] = useState(false);

  const handleDailyClaim = () => {
    if (dailyRewardClaimed) return;
    if (onClaimDailyReward()) {
      setJustClaimed(true);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 pt-3 pb-28 overflow-y-auto [-webkit-overflow-scrolling:touch] flex flex-col justify-start lg:justify-center gap-5 animate-in fade-in duration-300">
      {rejoinMatch && (
        <div className="w-full rounded-2xl bg-gradient-to-r from-emerald-950/90 via-cyan-950/90 to-slate-900 border-2 border-emerald-400/70 px-4 sm:px-6 py-3.5 shadow-[0_0_28px_rgba(16,185,129,0.28)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0 text-emerald-300">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                  Live H2H Match Open
                </span>
                <span className="text-[10px] font-mono text-cyan-200 bg-black/50 px-2 py-0.5 rounded border border-cyan-500/40">
                  {rejoinMatch.clock}&apos; · {rejoinMatch.score.home} - {rejoinMatch.score.away}
                </span>
              </div>
              <p className="text-sm font-black text-white truncate mt-0.5">
                vs {rejoinMatch.opponentName} <span className="text-xs font-mono text-slate-400">#{rejoinMatch.roomId}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onAbandonRejoinMatch && (
              <button
                type="button"
                onClick={onAbandonRejoinMatch}
                disabled={rejoinBusy}
                className="px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-300 disabled:opacity-50"
              >
                Leave
              </button>
            )}
            <button
              type="button"
              onClick={onRejoinMatch}
              disabled={rejoinBusy}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 disabled:opacity-60"
            >
              {rejoinBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Rejoin Live Match
            </button>
          </div>
        </div>
      )}

      <div className="w-full flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-5 lg:gap-8">
      {/* Left-Side Featured Event Spotlight Banner */}
      <div className="w-full lg:w-[45%] min-h-[300px] lg:h-[380px] rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-[#070b14] border border-indigo-500/40 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_0_30px_rgba(99,102,241,0.2)] relative overflow-hidden group">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-indigo-500/15 rounded-full blur-2xl group-hover:bg-indigo-500/25 transition-all" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 bg-indigo-500/20 px-3 py-1 rounded-full w-fit border border-indigo-500/40 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-indigo-300 animate-spin" />
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-200">GLOBAL EVENT 2026</span>
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight">TEAM OF THE YEAR &amp; ICONS</h2>
          <p className="text-xs text-slate-300 mt-2">Compete in Division Rivals and Draft tournaments to unlock 124 OVR GOD-TIER legends and rank up your Ultimate XI.</p>
        </div>

        {/* Daily Reward Claim Card */}
        <div className="relative z-10 rounded-2xl bg-slate-950/80 border border-purple-500/35 px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4 text-purple-300" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-black uppercase tracking-wider text-purple-300">
                Daily Login Reward
              </span>
              <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1 truncate">
                <ArrowUpCircle className="w-3 h-3 text-purple-300 shrink-0" />
                +150 Rank-Up · +25K Coins · +50 Gems
              </span>
            </div>
          </div>

          {dailyRewardClaimed ? (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-black text-[10px] uppercase flex items-center gap-1 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {justClaimed ? 'Claimed!' : 'Claimed'}
            </span>
          ) : (
            <button
              onClick={handleDailyClaim}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-fuchsia-500 hover:brightness-110 text-white font-black text-[10px] uppercase tracking-wider shadow-[0_0_15px_rgba(168,85,247,0.4)] shrink-0"
            >
              Claim
            </button>
          )}
        </div>

        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-indigo-500/20">
          <span className="text-xs font-bold text-indigo-300 font-mono">Status: LIVE</span>
          <button
            onClick={() => onNavigate('play')}
            className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-blue-500 hover:brightness-110 text-white font-black text-xs rounded-xl shadow-lg uppercase tracking-wider transition-all"
          >
            Enter Rivals
          </button>
        </div>
      </div>

      {/* Main Right-Center Action Grid */}
      <div className="w-full lg:w-[52%] lg:h-[380px] flex flex-col gap-4 justify-between">
        {/* Large Top Box ('DRAFT') */}
        <div
          onClick={() => onNavigate('draft')}
          className="relative w-full min-h-[195px] lg:h-[58%] rounded-3xl bg-black border-2 border-slate-700/80 p-5 shadow-[0_0_35px_rgba(0,0,0,0.8)] cursor-pointer group hover:border-amber-400 transition-all flex flex-col justify-between gap-3 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-transparent to-transparent pointer-events-none" />
          <div className="flex items-center justify-between relative z-10">
            <h3 className="text-base font-black text-white tracking-wider uppercase">DRAFT</h3>
            <span className="text-[10px] font-bold text-amber-400 font-mono bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">VOUCHER DRAW</span>
          </div>

          {/* Three prominent player card silhouettes inside labeled 124, 123, and 122 */}
          <div className="flex items-center justify-center gap-2 sm:gap-6 relative z-10 my-auto">
            {/* Card 124 */}
            <div className="w-20 sm:w-24 h-28 sm:h-32 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-amber-400/80 shadow-[0_0_15px_rgba(251,191,36,0.3)] flex flex-col items-center justify-between p-2 group-hover:scale-105 transition-transform">
              <span className="text-sm font-black font-mono text-amber-300">124</span>
              <div className="w-9 h-12 sm:w-10 sm:h-14 bg-slate-700/60 rounded-lg flex items-center justify-center shadow-inner">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400/80" />
              </div>
              <span className="text-[8px] font-bold text-slate-400 uppercase">ICON</span>
            </div>

            {/* Card 123 */}
            <div className="w-20 sm:w-24 h-28 sm:h-32 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-cyan-400/80 shadow-[0_0_15px_rgba(6,182,212,0.3)] flex flex-col items-center justify-between p-2 group-hover:scale-105 transition-transform">
              <span className="text-sm font-black font-mono text-cyan-300">123</span>
              <div className="w-9 h-12 sm:w-10 sm:h-14 bg-slate-700/60 rounded-lg flex items-center justify-center shadow-inner">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-cyan-400/80" />
              </div>
              <span className="text-[8px] font-bold text-slate-400 uppercase">TOTY</span>
            </div>

            {/* Card 122 */}
            <div className="w-20 sm:w-24 h-28 sm:h-32 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-indigo-400/80 shadow-[0_0_15px_rgba(99,102,241,0.3)] flex flex-col items-center justify-between p-2 group-hover:scale-105 transition-transform">
              <span className="text-sm font-black font-mono text-indigo-300">122</span>
              <div className="w-9 h-12 sm:w-10 sm:h-14 bg-slate-700/60 rounded-lg flex items-center justify-center shadow-inner">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-400/80" />
              </div>
              <span className="text-[8px] font-bold text-slate-400 uppercase">UCL</span>
            </div>
          </div>
        </div>

        {/* Two Side-by-Side Bottom Boxes */}
        <div className="w-full h-auto lg:h-[38%] grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* MY CLUB BOX */}
          <div
            onClick={() => onNavigate('myclub')}
            className="relative rounded-3xl bg-black border-2 border-slate-700/80 p-4 cursor-pointer group hover:border-cyan-400 transition-all flex items-center justify-between gap-3 overflow-hidden shadow-[0_0_20px_rgba(0,0,0,0.8)]"
          >
            <div className="min-w-0">
              <h3 className="text-xs font-black text-white tracking-wider uppercase">MY CLUB</h3>
              <p className="text-[10px] font-mono text-slate-400 mt-1">
                Base {teamOvrBreakdown.avgBaseOvr} + Rank +{teamOvrBreakdown.avgRankBonus}
              </p>
            </div>
            {/* Shield badge displaying Team OVR */}
            <div className="w-14 h-14 shrink-0 bg-gradient-to-b from-cyan-500/20 to-slate-900 border border-cyan-400/60 flex flex-col items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.3)] group-hover:scale-110 transition-transform rounded-xl">
              <span className="text-[8px] font-extrabold text-cyan-300 tracking-tighter">OVR</span>
              <span className="text-sm font-black font-mono text-cyan-400 leading-none">{teamOvr}</span>
            </div>
          </div>

          {/* PLAY BOX */}
          <div
            onClick={() => onNavigate('play')}
            className="relative rounded-3xl bg-black border-2 border-slate-700/80 p-4 cursor-pointer group hover:border-amber-400 transition-all flex items-center justify-between gap-3 overflow-hidden shadow-[0_0_20px_rgba(0,0,0,0.8)]"
          >
            <div>
              <h3 className="text-xs font-black text-white tracking-wider uppercase">PLAY</h3>
              <p className="text-[10px] text-slate-400 mt-1">VSA · H2H · Friend</p>
            </div>
            {/* Soccer ball icon */}
            <div className="w-12 h-12 shrink-0 bg-white/10 rounded-full border border-white/20 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
              <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-slate-950 font-black text-xs shadow-md">
                ⚽
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
