import React, { useEffect, useRef, useState } from 'react';
import {
  Gem,
  Ticket,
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
  Maximize,
  Users,
  Mail,
} from 'lucide-react';
import { BADGE_STORE_EXPIRES_AT, WINTER_BADGE_ID } from '../types';
import { formatDivisionWithStars } from '../utils/divisionRivals';

interface TopBarProps {
  shards: number;
  coins: number;
  gems: number;
  vouchers: number;
  rankUpPoints: number;
  playstylePoints: number;
  fomoPoints?: number;
  equippedBadgeId?: string | null;
  h2hStars: number;
  vsaStars: number;
  teamOvr: number;
  currentUsername: string | null;
  isGuest: boolean;
  isOwner: boolean;
  pendingFriendRequestsCount?: number;
  unreadInboxCount?: number;
  onOpenFriends: () => void;
  onOpenInbox: () => void;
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
  fomoPoints = 0,
  equippedBadgeId = null,
  h2hStars,
  vsaStars,
  teamOvr,
  currentUsername,
  isGuest,
  isOwner,
  pendingFriendRequestsCount = 0,
  unreadInboxCount = 0,
  onOpenFriends,
  onOpenInbox,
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
  const hasActiveWinterBadge =
    equippedBadgeId === WINTER_BADGE_ID && Date.now() < BADGE_STORE_EXPIRES_AT;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-14 sm:h-[58px] [@media(max-height:540px)]:h-11 bg-[#070b14]/95 backdrop-blur-md border-b border-amber-500/30 px-2.5 sm:px-5 shadow-[0_6px_24px_rgba(0,0,0,0.6)] text-white flex items-center justify-between gap-2">
      {/* Left: Club Profile Badge & Team OVR */}
      <div ref={menuContainerRef} className="relative flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="flex items-center gap-2 px-2.5 py-1.5 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-2 rounded-xl bg-slate-900/95 border border-slate-700/90 hover:border-amber-400/70 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          title="Club & Account Menu"
        >
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500/25 via-slate-900 to-indigo-600/30 border border-cyan-400/60 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(6,182,212,0.25)]">
            {hasActiveWinterBadge ? (
              <span className="text-sm leading-none" aria-hidden="true">❄️</span>
            ) : (
              <Shield className="w-4 h-4 text-cyan-300" />
            )}
          </div>

          <div className="flex items-center gap-1.5 text-left">
            <span className="text-xs sm:text-sm font-black text-white max-w-[76px] sm:max-w-[115px] truncate">
              {displayName}
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/50 text-[10px] sm:text-xs font-black font-mono text-cyan-300 tabular-nums">
              {teamOvr} OVR
            </span>
            <span
              className={`hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
                isLoggedInCloud
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
              }`}
            >
              {isLoggedInCloud ? <Cloud className="w-2.5 h-2.5" /> : <HardDrive className="w-2.5 h-2.5" />}
              {isLoggedInCloud ? 'Cloud' : 'Local'}
            </span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        {menuOpen && (
          <div className="fixed left-2.5 sm:left-5 top-16 [@media(max-height:540px)]:top-12 w-[92vw] max-w-sm max-h-[82dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#0b1222] border border-amber-500/40 rounded-2xl shadow-[0_14px_40px_rgba(0,0,0,0.88)] p-4 whitespace-normal z-[80] text-left">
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
                      Owner Studio (+500 PP / FP)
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
                    Create Cloud Account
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
                    Sign In
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Friends Button */}
        <button
          type="button"
          onClick={onOpenFriends}
          title="Friends & Squads"
          className="relative flex items-center gap-1.5 px-2.5 py-1.5 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-2 rounded-xl bg-slate-900/95 border border-cyan-500/40 hover:border-cyan-400 text-cyan-200 hover:text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">
            Friends
          </span>
          {pendingFriendRequestsCount > 0 && (
            <span
              title={`${pendingFriendRequestsCount} pending friend request${pendingFriendRequestsCount > 1 ? 's' : ''}`}
              className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-slate-950 shrink-0"
            />
          )}
        </button>

        {/* Inbox Button */}
        <button
          type="button"
          onClick={onOpenInbox}
          title="Club Inbox"
          className="relative flex items-center gap-1.5 px-2.5 py-1.5 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-2 rounded-xl bg-slate-900/95 border border-amber-500/40 hover:border-amber-400 text-amber-200 hover:text-white transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Mail className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="hidden sm:inline text-xs font-black uppercase tracking-wider">
            Inbox
          </span>
          {unreadInboxCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] leading-none font-black font-mono tabular-nums shrink-0">
              {unreadInboxCount > 99 ? '99+' : unreadInboxCount}
            </span>
          )}
        </button>
      </div>

      {/* Right: Horizontal Currency Pill Row */}
      <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 justify-end">
        {/* Coins */}
        <div
          title="Coins"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/85 border border-amber-400/35 whitespace-nowrap shrink-0"
        >
          <div className="w-4 h-4 bg-amber-400 rounded-full shadow-[0_0_8px_rgba(251,191,36,0.5)] flex items-center justify-center shrink-0">
            <CircleDollarSign className="w-3 h-3 text-slate-950" />
          </div>
          <span className="text-[11px] sm:text-xs font-black font-mono text-amber-300 tabular-nums">
            {formatNumber(coins)}
          </span>
        </div>

        {/* Gems */}
        <div
          title="Gems"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/85 border border-rose-500/40 whitespace-nowrap shrink-0"
        >
          <div className="w-4 h-4 bg-rose-600 rotate-45 rounded-[2px] shadow-[0_0_8px_rgba(244,63,94,0.5)] flex items-center justify-center shrink-0">
            <Gem className="w-2.5 h-2.5 text-white -rotate-45" />
          </div>
          <span className="text-[11px] sm:text-xs font-black font-mono text-rose-300 tabular-nums">
            {formatNumber(gems)}
          </span>
        </div>

        {/* Rank-Up Points */}
        <div
          title="Rank-Up Points"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/85 border border-purple-500/40 whitespace-nowrap shrink-0"
        >
          <div className="w-4 h-4 bg-gradient-to-br from-purple-500 to-fuchsia-600 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.5)] flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-3 h-3 text-white" />
          </div>
          <span className="text-[11px] sm:text-xs font-black font-mono text-purple-300 tabular-nums">
            {formatNumber(rankUpPoints)}
          </span>
        </div>

        {/* PlayStyle Points (PP) */}
        <div
          title="PlayStyle Points (PP) — Unlock & upgrade PlayStyles in My Club"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-yellow-500/20 to-amber-500/15 border border-yellow-400/60 shadow-[0_0_10px_rgba(250,204,21,0.28)] whitespace-nowrap shrink-0"
        >
          <span className="text-[11px] leading-none" aria-hidden="true">⚡</span>
          <span className="text-[11px] sm:text-xs font-black font-mono text-yellow-200 tabular-nums">
            {playstylePoints.toLocaleString()} PP
          </span>
        </div>

        {/* FOMO Points (FP) */}
        <div
          title="FOMO Points (FP) — Earn +100 FP every 6 Division Rivals Stars & unlock exclusive Club Badges in Store"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-orange-500/25 to-red-500/20 border border-orange-400/70 shadow-[0_0_12px_rgba(249,115,22,0.35)] whitespace-nowrap shrink-0"
        >
          <span className="text-[11px] leading-none" aria-hidden="true">🔥</span>
          <span className="text-[11px] sm:text-xs font-black font-mono text-orange-200 tabular-nums">
            {fomoPoints.toLocaleString()} FP
          </span>
        </div>

        {/* Winter / Event Shards */}
        <div
          title="Event Shards (❄️)"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-600/20 border border-cyan-400/55 shadow-[0_0_10px_rgba(34,211,238,0.25)] whitespace-nowrap shrink-0"
        >
          <span className="text-[11px] leading-none" aria-hidden="true">❄️</span>
          <span className="text-[11px] sm:text-xs font-black font-mono text-cyan-200 tabular-nums">
            {formatNumber(shards)}
          </span>
        </div>

        {/* Draft Vouchers */}
        <div
          title="Draft Vouchers"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/85 border border-emerald-500/40 whitespace-nowrap shrink-0"
        >
          <Ticket className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-[11px] sm:text-xs font-black font-mono text-emerald-300 tabular-nums">
            {vouchers}
          </span>
        </div>

        {/* Toggle Fullscreen Button */}
        <button
          type="button"
          onClick={() => {
            if (!document.fullscreenElement) {
              document.documentElement.requestFullscreen().catch(() => {});
            } else {
              if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
              }
            }
          }}
          title="Toggle Fullscreen"
          className="flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-amber-500/40 text-amber-300 shadow-md shrink-0 cursor-pointer transition-all active:scale-95"
        >
          <Maximize className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
