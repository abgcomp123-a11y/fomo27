import React, { useEffect, useRef, useState } from 'react';
import {
  ChristmasDailyProgress,
  DivisionRank,
  InventoryItem,
  OnlineMatchConfig,
  Squad,
  VsaOnlineConfig,
} from '../types';
import { ALL_PLAYERS_CATALOG } from '../data/players';
import { TeamOvrBreakdown, resolveSquadLineup } from '../utils/teamOvr';
import { formatChristmasExpiryBadge, getDailyChristmasSchedule } from '../utils/christmasEvent';
import {
  cleanupStaleMatches,
  clearActiveMatchFromStorage,
  createFriendMatchRoom,
  createFriendVsaRoom,
  findOrCreateQuickMatch,
  findOrCreateQuickVsaMatch,
  joinFriendMatchRoom,
  joinFriendVsaRoom,
  saveActiveMatchToStorage,
  subscribeMatchRoom,
  subscribeVsaRoom,
  wipeMatchRoom,
  wipeVsaRoom,
} from '../services/firebaseService';
import {
  formatDivisionWithStars,
  getDivisionFromStars,
  getStarsInCurrentTier,
  LEGENDARY_MIN_TIER_INDEX,
  PROMOTION_PP_REWARD,
} from '../utils/divisionRivals';
import {
  Trophy,
  Zap,
  Play,
  ArrowUpCircle,
  Globe,
  Users,
  Bot,
  Loader2,
  Copy,
  Check,
  X,
  UserPlus,
  LogIn,
  Star,
  Flame,
  Snowflake,
  Sparkles,
  ArrowLeft,
  Clock,
  ChevronRight,
  Gift,
} from 'lucide-react';

interface PlayScreenProps {
  divisionRank: DivisionRank;
  h2hStars: number;
  vsaStars: number;
  h2hWinStreak: number;
  vsaWinStreak: number;
  teamOvr: number;
  teamOvrBreakdown: TeamOvrBreakdown;
  squad: Squad;
  userInventory: InventoryItem[];
  currentUsername: string | null;
  isGuest?: boolean;
  fomoPoints?: number;
  claimedFpMilestones?: number[];
  christmasProgress: ChristmasDailyProgress;
  onOpenChristmasEvent: () => void;
  onBackToLobby: () => void;
  onClaimFpMilestone?: (milestone: number) => void;
  onRequireAuth: (mode?: 'login' | 'register') => void;
  onStartMatch: (
    mode: 'vs_attack' | 'h2h',
    onlineConfig?: OnlineMatchConfig,
    onlineVsaConfig?: VsaOnlineConfig
  ) => void;
}

export const PlayScreen: React.FC<PlayScreenProps> = ({
  h2hStars,
  vsaStars,
  h2hWinStreak,
  vsaWinStreak,
  teamOvr,
  teamOvrBreakdown,
  squad,
  userInventory,
  currentUsername,
  isGuest = false,
  fomoPoints = 0,
  claimedFpMilestones = [],
  christmasProgress,
  onOpenChristmasEvent,
  onBackToLobby,
  onClaimFpMilestone,
  onRequireAuth,
  onStartMatch,
}) => {
  const [activePlayTab, setActivePlayTab] = useState<'live_events' | 'division_rivals'>('live_events');
  const [h2hPanel, setH2hPanel] = useState<'none' | 'quick' | 'friend'>('none');
  const [guestPromptOpen, setGuestPromptOpen] = useState<'none' | 'h2h' | 'vsa'>('none');
  const [waitingRoomId, setWaitingRoomId] = useState<string | null>(null);
  const [waitingLabel, setWaitingLabel] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Separate Online VSA lobby state (vsa_matches/{roomId})
  const [vsaPanel, setVsaPanel] = useState<'none' | 'quick' | 'friend'>('none');
  const [vsaWaitingRoomId, setVsaWaitingRoomId] = useState<string | null>(null);
  const [vsaWaitingLabel, setVsaWaitingLabel] = useState('');
  const [vsaJoinCode, setVsaJoinCode] = useState('');
  const [vsaStatusError, setVsaStatusError] = useState<string | null>(null);
  const [vsaBusy, setVsaBusy] = useState(false);
  const [vsaCopiedCode, setVsaCopiedCode] = useState(false);

  const launchedRef = useRef(false);
  const waitingRoomRef = useRef<string | null>(null);
  waitingRoomRef.current = waitingRoomId;

  const vsaLaunchedRef = useRef(false);
  const vsaWaitingRoomRef = useRef<string | null>(null);
  vsaWaitingRoomRef.current = vsaWaitingRoomId;

  // Purge stale H2H & VSA rooms immediately on entering Division Rivals, and clean up waiting rooms on unmount
  useEffect(() => {
    void cleanupStaleMatches();
    return () => {
      if (waitingRoomRef.current && !launchedRef.current) {
        clearActiveMatchFromStorage();
        void wipeMatchRoom(waitingRoomRef.current);
      }
      if (vsaWaitingRoomRef.current && !vsaLaunchedRef.current) {
        void wipeVsaRoom(vsaWaitingRoomRef.current);
      }
    };
  }, []);

  // Listen to waiting room until Guest joins and sets status === 'playing' (or 'active')
  useEffect(() => {
    if (!waitingRoomId || !currentUsername) return;
    const unsub = subscribeMatchRoom(
      waitingRoomId,
      (room) => {
        if (!room) return;
        const guestName = room.guest || room.awayUsername;
        const isReadyStatus = room.status === 'playing' || room.status === 'active';
        if (isReadyStatus && guestName && !launchedRef.current) {
          const fallbackOppLineup = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
          const oppLineup =
            Array.isArray(room.awayLineup) && room.awayLineup.length > 0
              ? room.awayLineup
              : fallbackOppLineup;
          const resolvedRoomId = room.roomId || waitingRoomId;
          saveActiveMatchToStorage({
            roomId: resolvedRoomId,
            role: 'host',
            opponentName: guestName,
          });
          launchedRef.current = true;
          unsub();
          setWaitingRoomId(null);
          setH2hPanel('none');
          onStartMatch('h2h', {
            roomId: resolvedRoomId,
            role: 'host',
            localUsername: currentUsername,
            opponentUsername: guestName,
            opponentOvr: room.guestOvr || room.awayOvr || 120,
            opponentLineup: oppLineup,
          });
        }
      },
      (err) => {
        setStatusError(err.message || 'Firebase connection interrupted while waiting for opponent.');
      }
    );
    return () => unsub();
  }, [waitingRoomId, currentUsername, squad, userInventory, onStartMatch]);

  // Listen to VSA waiting room until Guest joins and sets status === 'playing'
  useEffect(() => {
    if (!vsaWaitingRoomId || !currentUsername) return;
    const unsub = subscribeVsaRoom(
      vsaWaitingRoomId,
      (room) => {
        if (!room) return;
        const guestName = room.guest || room.awayUsername;
        if (room.status === 'playing' && guestName && !vsaLaunchedRef.current) {
          vsaLaunchedRef.current = true;
          unsub();
          const resolvedRoomId = room.roomId || vsaWaitingRoomId;
          setVsaWaitingRoomId(null);
          setVsaPanel('none');
          onStartMatch('vs_attack', undefined, {
            roomId: resolvedRoomId,
            role: 'host',
            localUsername: currentUsername,
            opponentUsername: guestName,
            opponentOvr: room.guestOvr || room.awayOvr || 120,
          });
        }
      },
      (err) => {
        setVsaStatusError(err.message || 'Firebase connection interrupted while waiting for VSA opponent.');
      }
    );
    return () => unsub();
  }, [vsaWaitingRoomId, currentUsername, onStartMatch]);

  const cancelWaiting = async () => {
    const rid = waitingRoomRef.current;
    setWaitingRoomId(null);
    setH2hPanel('none');
    setStatusError(null);
    setBusy(false);
    if (rid && !launchedRef.current) {
      clearActiveMatchFromStorage();
      await wipeMatchRoom(rid);
    }
  };

  const cancelVsaWaiting = async () => {
    const rid = vsaWaitingRoomRef.current;
    setVsaWaitingRoomId(null);
    setVsaPanel('none');
    setVsaStatusError(null);
    setVsaBusy(false);
    if (rid && !vsaLaunchedRef.current) {
      await wipeVsaRoom(rid);
    }
  };

  const handleVsaQuickMatch = async () => {
    if (isGuest || !currentUsername) {
      setGuestPromptOpen('vsa');
      return;
    }
    setVsaStatusError(null);
    setVsaBusy(true);
    setVsaPanel('quick');
    vsaLaunchedRef.current = false;

    const res = await findOrCreateQuickVsaMatch(currentUsername, teamOvr);
    setVsaBusy(false);

    if (!res.ok) {
      setVsaStatusError(res.error);
      return;
    }

    if (res.role === 'guest') {
      vsaLaunchedRef.current = true;
      setVsaPanel('none');
      onStartMatch('vs_attack', undefined, {
        roomId: res.room.roomId,
        role: 'guest',
        localUsername: currentUsername,
        opponentUsername: res.room.homeUsername || res.room.host,
        opponentOvr: res.room.homeOvr || res.room.hostOvr || 120,
      });
    } else {
      setVsaWaitingLabel('Searching for Online VSA Opponent...');
      setVsaWaitingRoomId(res.roomId);
    }
  };

  const handleCreateFriendVsaRoom = async () => {
    if (isGuest || !currentUsername) {
      setVsaPanel('none');
      setGuestPromptOpen('vsa');
      return;
    }
    setVsaStatusError(null);
    setVsaBusy(true);
    vsaLaunchedRef.current = false;

    const res = await createFriendVsaRoom(currentUsername, teamOvr);
    setVsaBusy(false);

    if (!res.ok) {
      setVsaStatusError(res.error);
      return;
    }
    setVsaWaitingLabel('Share this 4-digit VSA Code with your friend');
    setVsaWaitingRoomId(res.roomId);
  };

  const handleJoinFriendVsaRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !currentUsername) {
      setVsaPanel('none');
      setGuestPromptOpen('vsa');
      return;
    }
    const cleanCode = vsaJoinCode.trim();
    setVsaStatusError(null);
    setVsaBusy(true);
    vsaLaunchedRef.current = false;

    const res = await joinFriendVsaRoom(cleanCode, currentUsername, teamOvr);
    setVsaBusy(false);

    if (!res.ok) {
      setVsaStatusError(res.error);
      return;
    }

    const hostName = res.room.host || res.room.homeUsername;
    const hostOvr = res.room.hostOvr || res.room.homeOvr || 120;
    vsaLaunchedRef.current = true;
    setVsaPanel('none');
    onStartMatch('vs_attack', undefined, {
      roomId: res.room.roomId,
      role: 'guest',
      localUsername: currentUsername,
      opponentUsername: hostName,
      opponentOvr: hostOvr,
    });
  };

  const copyVsaRoomCode = () => {
    if (!vsaWaitingRoomId) return;
    navigator.clipboard?.writeText(vsaWaitingRoomId).catch(() => undefined);
    setVsaCopiedCode(true);
    window.setTimeout(() => setVsaCopiedCode(false), 1600);
  };

  const handleQuickMatch = async () => {
    if (isGuest || !currentUsername) {
      setGuestPromptOpen('h2h');
      return;
    }
    setStatusError(null);
    setBusy(true);
    setH2hPanel('quick');
    launchedRef.current = false;

    const myLineup = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
    const res = await findOrCreateQuickMatch(currentUsername, teamOvr, myLineup);
    setBusy(false);

    if (!res.ok) {
      setStatusError(res.error);
      return;
    }

    if (res.role === 'guest') {
      saveActiveMatchToStorage({
        roomId: res.room.roomId,
        role: 'guest',
        opponentName: res.room.homeUsername,
      });
      launchedRef.current = true;
      setH2hPanel('none');
      onStartMatch('h2h', {
        roomId: res.room.roomId,
        role: 'guest',
        localUsername: currentUsername,
        opponentUsername: res.room.homeUsername,
        opponentOvr: res.room.homeOvr || 120,
        opponentLineup: res.room.homeLineup,
      });
    } else {
      saveActiveMatchToStorage({
        roomId: res.roomId,
        role: 'host',
        opponentName: 'Opponent',
      });
      setWaitingLabel('Searching for Online Opponent (Quick Match)...');
      setWaitingRoomId(res.roomId);
    }
  };

  const handleCreateFriendRoom = async () => {
    if (isGuest || !currentUsername) {
      setH2hPanel('none');
      setGuestPromptOpen('h2h');
      return;
    }
    setStatusError(null);
    setBusy(true);
    launchedRef.current = false;

    const myLineup = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
    const res = await createFriendMatchRoom(currentUsername, teamOvr, myLineup);
    setBusy(false);

    if (!res.ok) {
      setStatusError(res.error);
      return;
    }
    saveActiveMatchToStorage({
      roomId: res.roomId,
      role: 'host',
      opponentName: 'Friend',
    });
    setWaitingLabel('Share this 4-digit Room Code with your friend');
    setWaitingRoomId(res.roomId);
  };

  const handleJoinFriendRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !currentUsername) {
      setH2hPanel('none');
      setGuestPromptOpen('h2h');
      return;
    }
    const cleanCode = joinCode.trim();
    setStatusError(null);
    setBusy(true);
    launchedRef.current = false;

    const myLineup = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
    const res = await joinFriendMatchRoom(cleanCode, currentUsername, teamOvr, myLineup);
    setBusy(false);

    if (!res.ok) {
      setStatusError(res.error);
      return;
    }

    const hostName = res.room.host || res.room.homeUsername;
    const hostOvr = res.room.hostOvr || res.room.homeOvr || 120;
    const hostLineup =
      Array.isArray(res.room.homeLineup) && res.room.homeLineup.length > 0
        ? res.room.homeLineup
        : myLineup;

    saveActiveMatchToStorage({
      roomId: res.room.roomId,
      role: 'guest',
      opponentName: hostName,
    });
    launchedRef.current = true;
    setH2hPanel('none');
    onStartMatch('h2h', {
      roomId: res.room.roomId,
      role: 'guest',
      localUsername: currentUsername,
      opponentUsername: hostName,
      opponentOvr: hostOvr,
      opponentLineup: hostLineup,
    });
  };

  const copyRoomCode = () => {
    if (!waitingRoomId) return;
    navigator.clipboard?.writeText(waitingRoomId).catch(() => undefined);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const h2hTier = getDivisionFromStars(h2hStars);
  const vsaTier = getDivisionFromStars(vsaStars);
  const h2hProgress = getStarsInCurrentTier(h2hStars);
  const vsaProgress = getStarsInCurrentTier(vsaStars);
  const bestTier = h2hStars >= vsaStars ? h2hTier : vsaTier;
  const bestStars = Math.max(h2hStars, vsaStars);

  const totalStars = (h2hStars || 0) + (vsaStars || 0);
  const nextMilestone = Math.floor(totalStars / 6) * 6 + 6;
  const starsInCycle = totalStars % 6;

  const unclaimedMilestones: number[] = [];
  for (let m = 6; m <= totalStars; m += 6) {
    if (!claimedFpMilestones.includes(m)) {
      unclaimedMilestones.push(m);
    }
  }
  const hasClaimable = unclaimedMilestones.length > 0;

  const christmasExpiry = formatChristmasExpiryBadge();
  const dailySchedule = getDailyChristmasSchedule();
  const christmasDoneCount =
    (christmasProgress.node1Done ? 1 : 0) +
    (christmasProgress.node2Done ? 1 : 0) +
    (christmasProgress.node3Done ? 1 : 0);

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-3 [@media(max-height:540px)]:pt-1.5 pb-20 [@media(max-height:540px)]:pb-12 flex flex-col gap-4 [@media(max-height:540px)]:gap-2 md:min-h-[calc(100dvh-7.25rem)] [@media(max-height:540px)]:min-h-[calc(100dvh-2.75rem)] text-white animate-in fade-in duration-300">
      {activePlayTab === 'live_events' ? (
        <div className="flex-1 flex flex-col justify-center gap-4 [@media(max-height:540px)]:gap-1.5 py-1 [@media(max-height:540px)]:py-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-cyan-300">
                PLAY Hub · Live Events
              </span>
              <h2 className="text-xl sm:text-2xl [@media(max-height:540px)]:text-lg font-black text-white tracking-tight">
                Featured Seasonal Events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActivePlayTab('division_rivals')}
              className="px-3.5 py-2 [@media(max-height:540px)]:py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/40 text-xs font-black text-amber-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              Go to Division Rivals
            </button>
          </div>

          <div className="grid grid-cols-1 landscape:grid-cols-12 lg:grid-cols-12 gap-5 [@media(max-height:540px)]:gap-3 items-stretch">
            {/* Prominent 🎄 Christmas Event Showcase Card (Left-Center) */}
            <div className="landscape:col-span-7 lg:col-span-7 flex flex-col gap-2">
              <div
                onClick={onOpenChristmasEvent}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenChristmasEvent();
                  }
                }}
                className="relative flex-1 min-h-[260px] [@media(max-height:540px)]:min-h-0 rounded-3xl [@media(max-height:540px)]:rounded-2xl bg-gradient-to-br from-rose-950 via-[#10261b] to-sky-950 border-2 border-rose-400/65 hover:border-amber-300 p-5 sm:p-6 [@media(max-height:540px)]:p-3.5 shadow-[0_0_38px_rgba(244,63,94,0.28)] cursor-pointer group transition-all flex flex-col justify-between gap-4 [@media(max-height:540px)]:gap-2 overflow-hidden"
              >
                {/* Decorative Winter Glows */}
                <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-cyan-400/15 blur-2xl pointer-events-none" />
                <div className="absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-rose-500/20 blur-2xl pointer-events-none" />

                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 [@media(max-height:540px)]:py-0.5 rounded-full bg-rose-500/25 border border-rose-300/60 text-[10px] [@media(max-height:540px)]:text-[9px] font-black uppercase tracking-widest text-rose-100">
                      <Snowflake className="w-3.5 h-3.5 text-cyan-200 animate-spin" style={{ animationDuration: '12s' }} />
                      Seasonal Live Event
                    </div>
                    <h3 className="text-2xl sm:text-3xl [@media(max-height:540px)]:text-lg font-black text-white mt-2 [@media(max-height:540px)]:mt-1 tracking-tight">
                      🎄 Christmas Event
                    </h3>
                    <p className="text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] [@media(max-height:540px)]:line-clamp-2 text-slate-200/90 mt-1 [@media(max-height:540px)]:mt-0.5 max-w-md">
                      Complete today&apos;s 2 randomized Skill Games + Clutch Final Match vs Winter All-Stars (118+ OVR) to unlock your daily Gift Box!
                    </p>
                  </div>
                  <div className="w-14 h-14 [@media(max-height:540px)]:w-10 [@media(max-height:540px)]:h-10 rounded-2xl [@media(max-height:540px)]:rounded-xl bg-gradient-to-br from-rose-500/30 via-amber-400/25 to-cyan-500/30 border border-amber-300/70 flex items-center justify-center text-3xl [@media(max-height:540px)]:text-xl shadow-xl shrink-0 group-hover:scale-110 transition-transform">
                    🎁
                  </div>
                </div>

                {/* Today's Challenge Snapshot */}
                <div className="relative z-10 grid grid-cols-3 gap-2 [@media(max-height:540px)]:gap-1.5">
                  <div
                    className={`rounded-xl border px-2.5 py-2 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1.5 ${
                      christmasProgress.node1Done
                        ? 'bg-emerald-500/20 border-emerald-400/60'
                        : 'bg-slate-950/75 border-white/15'
                    }`}
                  >
                    <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Node 1</p>
                    <p className="text-[11px] [@media(max-height:540px)]:text-[10px] font-black text-white truncate mt-0.5">{dailySchedule.node1.shortTitle}</p>
                    <p className="text-[9px] font-bold text-emerald-300 mt-0.5 leading-none">
                      {christmasProgress.node1Done ? 'Cleared ✓' : '3/5 Goals'}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl border px-2.5 py-2 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1.5 ${
                      christmasProgress.node2Done
                        ? 'bg-emerald-500/20 border-emerald-400/60'
                        : 'bg-slate-950/75 border-white/15'
                    }`}
                  >
                    <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Node 2</p>
                    <p className="text-[11px] [@media(max-height:540px)]:text-[10px] font-black text-white truncate mt-0.5">{dailySchedule.node2.shortTitle}</p>
                    <p className="text-[9px] font-bold text-emerald-300 mt-0.5 leading-none">
                      {christmasProgress.node2Done ? 'Cleared ✓' : '3/5 Goals'}
                    </p>
                  </div>
                  <div
                    className={`rounded-xl border px-2.5 py-2 [@media(max-height:540px)]:px-2 [@media(max-height:540px)]:py-1.5 ${
                      christmasProgress.node3Done
                        ? 'bg-emerald-500/20 border-emerald-400/60'
                        : 'bg-slate-950/75 border-white/15'
                    }`}
                  >
                    <p className="text-[9px] font-black uppercase text-slate-400 leading-none">Final Match</p>
                    <p className="text-[11px] [@media(max-height:540px)]:text-[10px] font-black text-amber-200 truncate mt-0.5">{dailySchedule.node3.shortTitle}</p>
                    <p className="text-[9px] font-bold text-cyan-300 mt-0.5 leading-none">
                      {christmasProgress.node3Done ? 'Won ✓' : '118+ AI'}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-3 pt-2 [@media(max-height:540px)]:pt-1.5 border-t border-white/15">
                  <div className="flex items-center gap-2 text-xs [@media(max-height:540px)]:text-[11px] font-bold text-cyan-200">
                    <Gift className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>
                      Daily Progress: <strong className="font-mono text-white">{christmasDoneCount}/3</strong>
                      {christmasProgress.giftClaimedToday ? ' · Gift Claimed ✓' : ''}
                    </span>
                  </div>
                  <span className="px-4 py-2 [@media(max-height:540px)]:px-3 [@media(max-height:540px)]:py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 text-slate-950 font-black text-xs [@media(max-height:540px)]:text-[11px] uppercase tracking-wider shadow-lg flex items-center gap-1 group-hover:brightness-110">
                    Enter Event
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>

              {/* Live Countdown Badge Underneath */}
              <div className="w-fit inline-flex items-center gap-2 px-3.5 py-1.5 [@media(max-height:540px)]:py-1 rounded-full bg-cyan-950/85 border border-cyan-400/60 text-xs [@media(max-height:540px)]:text-[11px] font-black text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.22)]">
                <Clock className="w-3.5 h-3.5 text-cyan-300" />
                <span>{christmasExpiry.label}</span>
              </div>
            </div>

            {/* Right Panel: Quick Division Rivals & FP Summary */}
            <div className="landscape:col-span-5 lg:col-span-5 flex flex-col gap-3 [@media(max-height:540px)]:gap-2 justify-between rounded-3xl [@media(max-height:540px)]:rounded-2xl bg-gradient-to-br from-slate-900 via-[#0b1326] to-slate-950 border border-slate-700/80 p-5 [@media(max-height:540px)]:p-3.5 shadow-xl">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                    Competitive &amp; Badges
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/50 text-[10px] font-black text-orange-200 font-mono">
                    🔥 {fomoPoints} FP
                  </span>
                </div>
                <h3 className="text-lg [@media(max-height:540px)]:text-sm font-black text-white mt-1.5 [@media(max-height:540px)]:mt-1">
                  Division Rivals &amp; FOMO Milestones
                </h3>
                <p className="text-xs [@media(max-height:540px)]:text-[11px] text-slate-300 mt-1 [@media(max-height:540px)]:mt-0.5 leading-relaxed [@media(max-height:540px)]:leading-snug [@media(max-height:540px)]:line-clamp-2">
                  Climb VSA and Head-to-Head Star ranks, claim +100 🔥 FP every 6 Stars, and unlock the Season 1 ❄️ Winter Badge (+2 OVR).
                </p>

                <div className="mt-4 [@media(max-height:540px)]:mt-2 space-y-2 [@media(max-height:540px)]:space-y-1.5">
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1.5 flex items-center justify-between">
                    <span className="text-xs [@media(max-height:540px)]:text-[11px] font-bold text-amber-200">VS Attack Rank</span>
                    <span className="text-xs [@media(max-height:540px)]:text-[11px] font-black font-mono text-white">{formatDivisionWithStars(vsaStars)}</span>
                  </div>
                  <div className="rounded-xl bg-slate-950/80 border border-slate-800 px-3.5 py-2.5 [@media(max-height:540px)]:px-2.5 [@media(max-height:540px)]:py-1.5 flex items-center justify-between">
                    <span className="text-xs [@media(max-height:540px)]:text-[11px] font-bold text-cyan-200">Head-to-Head Rank</span>
                    <span className="text-xs [@media(max-height:540px)]:text-[11px] font-black font-mono text-white">{formatDivisionWithStars(h2hStars)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActivePlayTab('division_rivals')}
                className="w-full py-3 [@media(max-height:540px)]:py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white font-black text-xs [@media(max-height:540px)]:text-[11px] uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                Open Division Rivals (H2H &amp; VSA)
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Star-Based Division Rivals Header */}
          <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-amber-500/40 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0 shadow-[0_0_16px_rgba(251,191,36,0.3)]">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[9px] uppercase font-extrabold text-amber-400 tracking-wider">Division Rivals</span>
            <h3 className="text-sm font-black text-white flex items-center gap-1.5">
              <span>{formatDivisionWithStars(bestStars)}</span>
            </h3>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1 bg-yellow-500/15 border border-yellow-400/50 px-2.5 py-1 rounded-lg text-[11px] font-black text-yellow-200 shadow-[0_0_12px_rgba(250,204,21,0.2)]">
            <span>⚡ +{PROMOTION_PP_REWARD} PP / Promotion</span>
          </div>
          <div className="flex items-center gap-1.5 bg-purple-500/15 border border-purple-400/40 px-2.5 py-1 rounded-lg text-[11px] font-bold text-purple-200">
            <ArrowUpCircle className="w-3.5 h-3.5 text-purple-300" />
            <span>Win: +100 Rank-Up</span>
          </div>
          <div className="bg-slate-950/80 border border-cyan-500/40 px-3 py-1 rounded-xl text-xs font-mono">
            <span className="text-cyan-300 font-black">OVR {teamOvr}</span>
            <span className="text-slate-400 ml-1.5 text-[10px]">
              ({teamOvrBreakdown.avgBaseOvr} +{teamOvrBreakdown.avgRankBonus})
            </span>
          </div>
          <div className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 flex items-center gap-1 text-amber-200 font-black text-xs font-mono shadow-[0_0_12px_rgba(251,191,36,0.25)]">
            <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            <span>{bestTier.isChampion ? bestStars : `${bestStars}★`}</span>
          </div>
        </div>
      </div>

      {/* FOMO Points 6-Star Milestone Banner (Every 6 Stars = +100 FP) */}
      <div className="rounded-2xl bg-gradient-to-r from-orange-950/80 via-slate-900 to-amber-950/80 border border-orange-500/50 p-4 shadow-[0_0_24px_rgba(249,115,22,0.25)] flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 via-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center font-black text-2xl shrink-0 shadow-[0_0_18px_rgba(249,115,22,0.6)]">
            🔥
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-orange-300">
                FOMO Points Milestone
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-orange-500/20 text-orange-200 border border-orange-400/40">
                Every 6 Stars = +100 FP
              </span>
            </div>
            <p className="text-sm font-black text-white mt-0.5">
              🔥 FOMO Points Milestone:{' '}
              <span className="text-amber-300 font-mono">{starsInCycle} / 6 ⭐</span>
              <span className="text-slate-400 font-normal text-xs ml-2">
                (Total Stars: <strong className="text-white font-mono">{totalStars}★</strong>)
              </span>
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Next Milestone: <strong className="text-amber-200">{nextMilestone}★</strong> →{' '}
              <span className="text-orange-300 font-bold">+100 FP</span> · Spend FP in the Store for Season Badges!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end shrink-0">
          {hasClaimable ? (
            <button
              type="button"
              onClick={() => {
                if (onClaimFpMilestone) {
                  unclaimedMilestones.forEach((m) => onClaimFpMilestone(m));
                }
              }}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_0_24px_rgba(249,115,22,0.7)] animate-pulse flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <span>CLAIM +{unclaimedMilestones.length * 100} FP 🔥</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start bg-slate-950/70 border border-orange-500/20 px-3 py-1.5 rounded-xl">
              <div className="w-28 sm:w-36 h-2 rounded-full bg-slate-800 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${(starsInCycle / 6) * 100}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-orange-200">{starsInCycle}/6 ⭐</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Mode Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 my-auto">
        {/* VS Attack (VSA) Card */}
        <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/50 p-5 shadow-[0_0_24px_rgba(251,191,36,0.16)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-lg font-black text-white tracking-wide">VS Attack (VSA)</h4>
                <p className="text-[11px] text-slate-400">
                  1:30 Attacking Chances · OVR ({teamOvr}) Chance Quality
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-300/60 text-amber-200 text-xs font-black font-mono shadow-[0_0_10px_rgba(251,191,36,0.25)]">
                <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{vsaTier.isChampion ? `FC Champ • ${vsaStars}` : `${vsaTier.name}`}</span>
              </div>
              {vsaWinStreak > 0 && vsaTier.index < LEGENDARY_MIN_TIER_INDEX && (
                <p className="text-[10px] font-black text-orange-300 mt-1 flex items-center justify-end gap-1">
                  <Flame className="w-3 h-3 text-orange-400" />
                  {vsaWinStreak}W Streak {vsaWinStreak >= 2 ? '(Next Win: +2★!)' : ''}
                </p>
              )}
            </div>
          </div>

          {/* VSA Star Tier Progress Bar */}
          <div className="rounded-xl bg-slate-950/75 border border-amber-500/25 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-black text-amber-200">
                {formatDivisionWithStars(vsaStars)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {vsaProgress.nextTierName
                  ? `Next: ${vsaProgress.nextTierName} (+50 ⚡ PP)`
                  : `Total ⭐ ${vsaStars}`}
              </span>
            </div>
            {!vsaTier.isChampion && (
              <div className="flex items-center gap-1.5">
                {Array.from({ length: vsaProgress.required }, (_, idx) => {
                  const filled = idx < vsaProgress.current;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 h-2 rounded-full transition-all ${
                        filled
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
                          : 'bg-slate-800'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Chance Quality Odds Summary */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-950/75 border border-amber-500/25 rounded-xl px-2.5 py-2 text-[10px]">
            <div className="text-center">
              <p className="font-black text-emerald-300">+3 OVR</p>
              <p className="text-slate-400 font-mono">40G · 50Gd · 10B</p>
            </div>
            <div className="text-center border-x border-slate-800">
              <p className="font-black text-amber-300">-2 to +2</p>
              <p className="text-slate-400 font-mono">25G · 55Gd · 20B</p>
            </div>
            <div className="text-center">
              <p className="font-black text-rose-300">-3 OVR</p>
              <p className="text-slate-400 font-mono">15G · 55Gd · 30B</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-0.5">
            {/* Play vs AI */}
            <button
              type="button"
              onClick={() => onStartMatch('vs_attack')}
              className="rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-700 hover:border-amber-400/70 p-3 text-left transition-all flex flex-col justify-between gap-2 group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center text-slate-200 group-hover:text-amber-300">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-white">Play vs AI</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Offline 1:30 VSA</p>
              </div>
            </button>

            {/* Find Online Opponent (Quick Match) */}
            <button
              type="button"
              onClick={handleVsaQuickMatch}
              disabled={vsaBusy}
              className="rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-600/15 hover:from-amber-500/30 hover:to-yellow-600/25 border border-amber-400/60 p-3 text-left transition-all flex flex-col justify-between gap-2 group disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/25 border border-amber-300/60 flex items-center justify-center text-amber-300">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-amber-200">Quick Match</p>
                <p className="text-[10px] text-amber-300/80 mt-0.5">Find Online Opponent</p>
              </div>
            </button>

            {/* Play Friend (4-Digit Room Code) */}
            <button
              type="button"
              onClick={() => {
                if (isGuest || !currentUsername) {
                  setGuestPromptOpen('vsa');
                  return;
                }
                setVsaStatusError(null);
                setVsaPanel('friend');
              }}
              disabled={vsaBusy}
              className="rounded-xl bg-gradient-to-br from-orange-500/20 to-rose-600/15 hover:from-orange-500/30 hover:to-rose-600/25 border border-orange-400/60 p-3 text-left transition-all flex flex-col justify-between gap-2 group disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-orange-500/25 border border-orange-300/60 flex items-center justify-center text-orange-300">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-orange-200">Play Friend</p>
                <p className="text-[10px] text-orange-300/80 mt-0.5">4-Digit Room Code</p>
              </div>
            </button>
          </div>
        </div>

        {/* Head-to-Head (H2H) Modes Panel */}
        <div className="lg:col-span-6 rounded-2xl bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 border border-cyan-500/50 p-5 shadow-[0_0_24px_rgba(6,182,212,0.16)] flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-400 shrink-0">
                <Play className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-lg font-black text-white tracking-wide">Head-to-Head (H2H)</h4>
                <p className="text-[11px] text-slate-400">
                  Full 3D Stadium Broadcast · Ranked XI Stats · Online 15s Reconnect Guard
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-300/60 text-cyan-200 text-xs font-black font-mono shadow-[0_0_10px_rgba(6,182,212,0.25)]">
                <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                <span>{h2hTier.isChampion ? `FC Champ • ${h2hStars}` : `${h2hTier.name}`}</span>
              </div>
              {h2hWinStreak > 0 && h2hTier.index < LEGENDARY_MIN_TIER_INDEX && (
                <p className="text-[10px] font-black text-orange-300 mt-1 flex items-center justify-end gap-1">
                  <Flame className="w-3 h-3 text-orange-400" />
                  {h2hWinStreak}W Streak {h2hWinStreak >= 2 ? '(Next Win: +2★!)' : ''}
                </p>
              )}
            </div>
          </div>

          {/* H2H Star Tier Progress Bar */}
          <div className="rounded-xl bg-slate-950/75 border border-cyan-500/25 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-black text-cyan-200">
                {formatDivisionWithStars(h2hStars)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {h2hProgress.nextTierName
                  ? `Next: ${h2hProgress.nextTierName} (+50 ⚡ PP)`
                  : `Total ⭐ ${h2hStars}`}
              </span>
            </div>
            {!h2hTier.isChampion && (
              <div className="flex items-center gap-1.5">
                {Array.from({ length: h2hProgress.required }, (_, idx) => {
                  const filled = idx < h2hProgress.current;
                  return (
                    <div
                      key={idx}
                      className={`flex-1 h-2 rounded-full transition-all ${
                        filled
                          ? 'bg-gradient-to-r from-cyan-400 to-amber-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]'
                          : 'bg-slate-800'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-1">
            {/* Play vs AI */}
            <button
              type="button"
              onClick={() => onStartMatch('h2h')}
              className="rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-700 hover:border-cyan-400/70 p-3 text-left transition-all flex flex-col justify-between gap-2 group"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-600 flex items-center justify-center text-slate-200 group-hover:text-cyan-300">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-white">Play vs AI</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Offline H2H Match</p>
              </div>
            </button>

            {/* Find Online Opponent (Quick Match) */}
            <button
              type="button"
              onClick={handleQuickMatch}
              disabled={busy}
              className="rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 hover:from-cyan-500/30 hover:to-blue-600/30 border border-cyan-400/60 p-3 text-left transition-all flex flex-col justify-between gap-2 group disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-cyan-500/25 border border-cyan-300/60 flex items-center justify-center text-cyan-300">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-cyan-200">Quick Match</p>
                <p className="text-[10px] text-cyan-300/80 mt-0.5">Find Online Opponent</p>
              </div>
            </button>

            {/* Play Friend (4-Digit Code) */}
            <button
              type="button"
              onClick={() => {
                if (isGuest || !currentUsername) {
                  setGuestPromptOpen('h2h');
                  return;
                }
                setStatusError(null);
                setH2hPanel('friend');
              }}
              disabled={busy}
              className="rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-600/15 hover:from-amber-500/30 hover:to-orange-600/25 border border-amber-400/60 p-3 text-left transition-all flex flex-col justify-between gap-2 group disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/25 border border-amber-300/60 flex items-center justify-center text-amber-300">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-black text-amber-200">Play Friend</p>
                <p className="text-[10px] text-amber-300/80 mt-0.5">4-Digit Room Code</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Online Matchmaking / Friend Code Modal */}
      {h2hPanel !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#0b1120] border border-cyan-500/50 rounded-3xl p-5 sm:p-6 w-[94vw] max-w-lg max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] shadow-2xl text-white relative my-auto">
            <button
              type="button"
              onClick={cancelWaiting}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>

            {waitingRoomId ? (
              <div className="text-center py-2">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center mx-auto mb-3 text-cyan-300">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
                <h3 className="text-lg font-black uppercase tracking-wider text-white">
                  {h2hPanel === 'friend' ? 'Friend Lobby Open' : 'Matchmaking'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">{waitingLabel}</p>

                {h2hPanel === 'friend' && (
                  <div className="my-4 bg-slate-950 border border-amber-400/50 rounded-2xl px-4 py-4 flex items-center justify-center gap-3 sm:gap-4">
                    <span className="text-3xl sm:text-4xl font-black font-mono tracking-[0.25em] text-amber-300">
                      {waitingRoomId}
                    </span>
                    <button
                      type="button"
                      onClick={copyRoomCode}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold flex items-center gap-1.5 text-cyan-300 shrink-0"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCode ? 'Copied' : 'Copy Code'}
                    </button>
                  </div>
                )}

                {statusError && (
                  <p className="mt-3 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-400/40 rounded-xl px-3 py-2">
                    {statusError}
                  </p>
                )}

                <p className="text-[11px] text-cyan-300/80 mt-2">
                  Waiting for opponent to join...
                </p>

                <button
                  type="button"
                  onClick={cancelWaiting}
                  className="mt-5 w-full py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-300 text-xs font-black uppercase tracking-wider"
                >
                  Cancel Search
                </button>
              </div>
            ) : h2hPanel === 'quick' ? (
              <div className="text-center py-3">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400 mx-auto mb-3" />
                <h3 className="text-base font-black uppercase">Connecting to Quick Match...</h3>
                {statusError && (
                  <p className="mt-3 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-400/40 rounded-xl px-3 py-2">
                    {statusError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={cancelWaiting}
                  className="mt-4 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider"
                >
                  Close
                </button>
              </div>
            ) : (
              <div>
                <h3 className="text-lg font-black uppercase tracking-wider text-amber-300 mb-1">
                  Play With a Friend
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Host a private 4-digit room or enter a friend&apos;s code to kick off live H2H.
                </p>

                <button
                  type="button"
                  onClick={handleCreateFriendRoom}
                  disabled={busy}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {busy ? 'Creating Room...' : 'Create 4-Digit Room Code'}
                </button>

                <div className="my-4 flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-800" />
                  <span className="text-[10px] font-black uppercase text-slate-500">OR JOIN FRIEND</span>
                  <div className="flex-1 h-px bg-slate-800" />
                </div>

                <form onSubmit={handleJoinFriendRoom} className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) => {
                      setStatusError(null);
                      setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                    }}
                    placeholder="4-digit code"
                    className="flex-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-xl px-4 py-2.5 text-center font-mono text-lg font-black tracking-[0.25em] text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || joinCode.trim().length !== 4}
                    className="px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Join
                  </button>
                </form>

                {statusError && (
                  <div
                    role="alert"
                    className="mt-3 text-xs font-bold text-red-200 bg-red-500/20 border border-red-400/50 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-lg"
                  >
                    <span>{statusError}</span>
                    <button
                      type="button"
                      onClick={() => setStatusError(null)}
                      className="text-red-300 hover:text-white shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online VSA Matchmaking / Friend Code Modal */}
      {vsaPanel !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#0b1120] border border-amber-500/50 rounded-3xl p-5 sm:p-6 w-[94vw] max-w-lg max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] shadow-2xl text-white relative my-auto">
            <button
              type="button"
              onClick={cancelVsaWaiting}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>

            {vsaWaitingRoomId ? (
              <div className="text-center py-2">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mx-auto mb-3 text-amber-300">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
                <h3 className="text-lg font-black uppercase tracking-wider text-white">
                  {vsaPanel === 'friend' ? 'VSA Friend Lobby Open' : 'VSA Matchmaking'}
                </h3>
                <p className="text-xs text-slate-300 mt-1">{vsaWaitingLabel}</p>

                {vsaPanel === 'friend' && (
                  <div className="my-4 bg-slate-950 border border-amber-400/50 rounded-2xl px-4 py-4 flex items-center justify-center gap-3 sm:gap-4">
                    <span className="text-3xl sm:text-4xl font-black font-mono tracking-[0.25em] text-amber-300">
                      {vsaWaitingRoomId}
                    </span>
                    <button
                      type="button"
                      onClick={copyVsaRoomCode}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold flex items-center gap-1.5 text-amber-300 shrink-0"
                    >
                      {vsaCopiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {vsaCopiedCode ? 'Copied' : 'Copy Code'}
                    </button>
                  </div>
                )}

                {vsaStatusError && (
                  <p className="mt-3 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-400/40 rounded-xl px-3 py-2">
                    {vsaStatusError}
                  </p>
                )}

                <p className="text-[11px] text-amber-300/80 mt-2">
                  Waiting for VSA opponent to join...
                </p>

                <button
                  type="button"
                  onClick={cancelVsaWaiting}
                  className="mt-5 w-full py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/40 text-red-300 text-xs font-black uppercase tracking-wider"
                >
                  Cancel Search
                </button>
              </div>
            ) : vsaPanel === 'quick' ? (
              <div className="text-center py-3">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400 mx-auto mb-3" />
                <h3 className="text-base font-black uppercase">Finding Online VSA Opponent...</h3>
                {vsaStatusError && (
                  <p className="mt-3 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-400/40 rounded-xl px-3 py-2">
                    {vsaStatusError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={cancelVsaWaiting}
                  className="mt-4 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black uppercase tracking-wider"
                >
                  Close
                </button>
              </div>
            ) : (
              <div>
                <h3 className="text-lg font-black uppercase tracking-wider text-amber-300 mb-1">
                  VS Attack · Play Friend
                </h3>
                <p className="text-xs text-slate-400 mb-4">
                  Host a private 4-digit VSA room or enter a friend&apos;s code for a 1:30 goal rush.
                </p>

                <button
                  type="button"
                  onClick={handleCreateFriendVsaRoom}
                  disabled={vsaBusy}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {vsaBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {vsaBusy ? 'Creating VSA Room...' : 'Create 4-Digit VSA Code'}
                </button>

                <div className="my-4 flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-800" />
                  <span className="text-[10px] font-black uppercase text-slate-500">OR JOIN FRIEND</span>
                  <div className="flex-1 h-px bg-slate-800" />
                </div>

                <form onSubmit={handleJoinFriendVsaRoom} className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={vsaJoinCode}
                    onChange={(e) => {
                      setVsaStatusError(null);
                      setVsaJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4));
                    }}
                    placeholder="4-digit code"
                    className="flex-1 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-2.5 text-center font-mono text-lg font-black tracking-[0.25em] text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={vsaBusy || vsaJoinCode.trim().length !== 4}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {vsaBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Join
                  </button>
                </form>

                {vsaStatusError && (
                  <div
                    role="alert"
                    className="mt-3 text-xs font-bold text-red-200 bg-red-500/20 border border-red-400/50 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-lg"
                  >
                    <span>{vsaStatusError}</span>
                    <button
                      type="button"
                      onClick={() => setVsaStatusError(null)}
                      className="text-red-300 hover:text-white shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Guest Online Matchmaking Prompt */}
      {guestPromptOpen !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#0b1120] border border-amber-500/50 rounded-3xl p-5 sm:p-6 w-[94vw] max-w-lg max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] shadow-2xl text-white relative my-auto">
            <button
              type="button"
              onClick={() => setGuestPromptOpen('none')}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3 text-amber-300">
              <Globe className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-black uppercase tracking-wider text-white">
              Cloud Account Required for {guestPromptOpen === 'vsa' ? 'Online VSA' : 'Online H2H'}
            </h3>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              You&apos;re currently playing as a Guest. Link a Cloud Account to keep your OVR, players, and Rank-Up Points and challenge opponents online—or jump straight into {guestPromptOpen === 'vsa' ? 'Offline VSA vs AI' : 'Offline H2H vs AI'}.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setGuestPromptOpen('none');
                  onRequireAuth('register');
                }}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition-all flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Create Cloud Account (Keep Progress)
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestPromptOpen('none');
                  onRequireAuth('login');
                }}
                className="w-full py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Sign In to Existing Account
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetMode = guestPromptOpen === 'vsa' ? 'vs_attack' : 'h2h';
                  setGuestPromptOpen('none');
                  onStartMatch(targetMode);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
              >
                <Bot className="w-4 h-4 text-slate-300" />
                {guestPromptOpen === 'vsa' ? 'Play Offline VSA vs AI' : 'Play Offline H2H vs AI'}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* Persistent PLAY Hub Bottom Bar (Live events + Division rivals + Back to Lobby) */}
      <div className="fixed bottom-0 left-0 right-0 z-50 h-14 sm:h-[58px] [@media(max-height:540px)]:h-11 bg-[#070b14]/95 backdrop-blur-md border-t border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToLobby}
          className="flex items-center gap-1.5 px-3 sm:px-4 py-2 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/60 text-xs [@media(max-height:540px)]:text-[11px] font-black uppercase tracking-wider text-slate-200 hover:text-amber-300 transition-all shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5" />
          <span className="hidden sm:inline">Back to Lobby</span>
          <span className="sm:hidden">Lobby</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setActivePlayTab('live_events')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-3 rounded-xl text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              activePlayTab === 'live_events'
                ? 'bg-gradient-to-r from-rose-500/30 to-cyan-500/25 border border-cyan-300/70 text-white shadow-[0_0_18px_rgba(34,211,238,0.28)]'
                : 'bg-slate-900/70 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className={`w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 ${activePlayTab === 'live_events' ? 'text-cyan-300' : 'text-slate-400'}`} />
            <span>Live events</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePlayTab('division_rivals')}
            className={`flex items-center gap-2 px-4 sm:px-6 py-2 [@media(max-height:540px)]:py-1 [@media(max-height:540px)]:px-3 rounded-xl text-xs sm:text-sm [@media(max-height:540px)]:text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              activePlayTab === 'division_rivals'
                ? 'bg-amber-500/25 border border-amber-400/70 text-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.28)]'
                : 'bg-slate-900/70 border border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className={`w-4 h-4 [@media(max-height:540px)]:w-3.5 [@media(max-height:540px)]:h-3.5 ${activePlayTab === 'division_rivals' ? 'text-amber-300' : 'text-slate-400'}`} />
            <span>Division rivals</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-cyan-300 bg-slate-900/80 border border-cyan-500/30 px-3 py-1.5 [@media(max-height:540px)]:py-1 rounded-xl shrink-0">
          <span>OVR</span>
          <strong className="text-white">{teamOvr}</strong>
        </div>
      </div>
    </div>
  );
};

