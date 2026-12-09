import React, { useEffect, useRef, useState } from 'react';
import {
  Gem,
  Ticket,
  Cpu,
  CircleDollarSign,
  ArrowUpCircle,
  Cloud,
  HardDrive,
  ChevronDown,
  LogOut,
  UserPlus,
  LogIn,
  Shield,
  Crown,
  Star,
} from 'lucide-react';
import { formatDivisionWithStars } from '../utils/divisionRivals';

interface TopBarProps {
  shards: number;
  coins: number;
  gems: number;
  vouchers: number;
  rankUpPoints: number;
  playstylePoints: number;
  h2hStars: number;
  vsaStars: number;
  teamOvr: number;
  currentUsername: string | null;
  isGuest: boolean;
  isOwner: boolean;
  onOpenOwnerStudio: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onSignOut: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  shards,
  coins,
  gems,
  vouchers,
  rankUpPoints,
  playstylePoints,
  h2hStars,
  vsaStars,
  teamOvr,
  currentUsername,
  isGuest,
  isOwner,
  onOpenOwnerStudio,
  onOpenAuth,
  onSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(0) + 'K';
    return num.toLocaleString();
  };

  const isLoggedInCloud = Boolean(currentUsername && !isGuest);
  const displayName = isLoggedInCloud ? currentUsername : 'Guest';

  return (
    <header className="fixed top-2 sm:top-3 left-1/2 -translate-x-1/2 z-50 bg-[#070b14]/92 backdrop-blur-md border border-amber-500/30 px-2.5 sm:px-4 py-1.5 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.5)] text-white w-[94vw] sm:w-auto max-w-[96vw]">
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-center gap-1.5 sm:gap-2">
        {/* Shards */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/75 border border-slate-800/80 whitespace-nowrap">
          <div className="w-4 h-4 sm:w-5 sm:h-5 bg-blue-500 rounded-sm shadow-[0_0_10px_rgba(59,130,246,0.6)] flex items-center justify-center shrink-0">
            <Cpu className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" />
          </div>
          <span className="text-xs sm:text-sm font-black font-mono text-blue-300 tabular-nums">{formatNumber(shards)}</span>
        </div>

        {/* Coins */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/75 border border-slate-800/80 whitespace-nowrap">
          <div className="w-4 h-4 sm:w-5 sm:h-5 bg-amber-400 rounded-full shadow-[0_0_10px_rgba(251,191,36,0.6)] flex items-center justify-center shrink-0">
            <CircleDollarSign className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-950 font-black" />
          </div>
          <span className="text-xs sm:text-sm font-black font-mono text-amber-300 tabular-nums">{formatNumber(coins)}</span>
        </div>

        {/* Gems */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/75 border border-slate-800/80 whitespace-nowrap">
          <div className="w-4 h-4 sm:w-5 sm:h-5 bg-red-600 rotate-45 rounded-xs shadow-[0_0_10px_rgba(239,68,68,0.6)] flex items-center justify-center shrink-0">
            <Gem className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white -rotate-45" />
          </div>
          <span className="text-xs sm:text-sm font-black font-mono text-red-300 tabular-nums">{formatNumber(gems)}</span>
        </div>

        {/* Rank-Up Points */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/75 border border-purple-500/30 whitespace-nowrap">
          <div className="w-4 h-4 sm:w-5 sm:h-5 bg-gradient-to-br from-purple-500 to-fuchsia-600 rounded-md shadow-[0_0_10px_rgba(168,85,247,0.6)] flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" />
          </div>
          <span className="text-xs sm:text-sm font-black font-mono text-purple-300 tabular-nums">
            {rankUpPoints.toLocaleString()} <span className="hidden lg:inline">Rank-Up</span>
          </span>
        </div>

        {/* PlayStyle Points (PP) Glowing Badge */}
        <div
          title="PlayStyle Points (PP) — Unlock & upgrade PlayStyles in My Club"
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-gradient-to-r from-yellow-500/20 via-amber-500/15 to-cyan-500/15 border border-yellow-400/60 shadow-[0_0_14px_rgba(250,204,21,0.32)] whitespace-nowrap"
        >
          <span className="text-xs sm:text-sm leading-none" aria-hidden="true">⚡</span>
          <span className="text-xs sm:text-sm font-black font-mono text-yellow-200 tabular-nums drop-shadow-[0_0_6px_rgba(250,204,21,0.65)]">
            {playstylePoints.toLocaleString()} PP
          </span>
        </div>

        {/* Vouchers */}
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/75 border border-emerald-500/30 whitespace-nowrap">
          <div className="w-4 h-4 sm:w-5 sm:h-5 bg-emerald-500/20 rounded-md border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Ticket className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
          </div>
          <span className="text-xs sm:text-sm font-black font-mono text-emerald-300 tabular-nums">{vouchers}</span>
        </div>

        {/* Profile Button + Account Menu Popover */}
        <div ref={menuContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900/90 border border-slate-700 hover:border-amber-400/60 text-xs sm:text-sm font-black transition-colors whitespace-nowrap shrink-0 hover:brightness-110"
            title="Account Menu"
          >
            {isLoggedInCloud ? (
              <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center shrink-0">
                <Cloud className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400" />
              </div>
            ) : (
              <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
                <HardDrive className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400" />
              </div>
            )}
            <span className="max-w-[78px] sm:max-w-[100px] truncate text-white">{displayName}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
                isLoggedInCloud
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              }`}
            >
              {isLoggedInCloud ? 'Cloud' : 'Local'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {menuOpen && (
            <div className="fixed left-1/2 -translate-x-1/2 top-24 sm:translate-x-0 sm:left-auto sm:absolute sm:right-0 sm:top-full sm:mt-2.5 w-[94vw] max-w-lg sm:w-76 max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#0b1222] border border-amber-500/40 rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.85)] p-4 whitespace-normal z-[80] text-left">
              {isLoggedInCloud ? (
                <>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Cloud Account
                      </p>
                      <p className="text-sm font-black text-white truncate">{currentUsername}</p>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-500/40 shrink-0">
                      <Shield className="w-3.5 h-3.5 text-cyan-300" />
                      <span className="text-xs font-black font-mono text-cyan-300 tabular-nums">
                        {teamOvr} OVR
                      </span>
                    </div>
                  </div>

                  <div className="py-2.5 space-y-1.5 text-xs border-b border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" /> H2H Rank
                      </span>
                      <span className="font-bold text-amber-200 font-mono">{formatDivisionWithStars(h2hStars)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" /> VSA Rank
                      </span>
                      <span className="font-bold text-cyan-200 font-mono">{formatDivisionWithStars(vsaStars)}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-400">Cloud Sync</span>
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                        <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                        Synced to Firebase
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 flex flex-col gap-2">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenOwnerStudio();
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-md transition-all"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        Owner Studio (+500 PP)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuth('login');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5 text-cyan-300" />
                      Switch Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/60 text-xs font-black text-red-300 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Guest Session
                      </p>
                      <p className="text-sm font-black text-white">Guest (Local Save)</p>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-cyan-500/40 shrink-0">
                      <Shield className="w-3.5 h-3.5 text-cyan-300" />
                      <span className="text-xs font-black font-mono text-cyan-300 tabular-nums">
                        {teamOvr} OVR
                      </span>
                    </div>
                  </div>

                  <div className="py-2 space-y-1 text-[11px] border-b border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">H2H Rank</span>
                      <span className="font-bold text-amber-200 font-mono">{formatDivisionWithStars(h2hStars)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">VSA Rank</span>
                      <span className="font-bold text-cyan-200 font-mono">{formatDivisionWithStars(vsaStars)}</span>
                    </div>
                  </div>

                  <p className="py-2 text-[11px] text-slate-300 leading-relaxed">
                    Your club is saved locally. Link a cloud account to upload your progress and unlock Online H2H.
                  </p>

                  <div className="pt-1 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuth('register');
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition-all shadow-md"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Create Cloud Account (Keep Progress)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuth('login');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5 text-cyan-300" />
                      Sign In to Existing Account
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
