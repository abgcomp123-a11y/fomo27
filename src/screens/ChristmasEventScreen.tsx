import React, { useEffect, useState } from 'react';
import {
  ChristmasDailyProgress,
  ChristmasMatchChallenge,
  Player,
} from '../types';
import { PLAYER_PORTRAIT_META } from '../data/players';
import {
  ChristmasGiftReward,
  formatChristmasExpiryBadge,
  formatMidnightResetCountdown,
  getDailyChristmasSchedule,
  toChristmasMatchChallenge,
} from '../utils/christmasEvent';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Gift,
  Lock,
  Play,
  Snowflake,
  Sparkles,
  Trophy,
  Compass,
} from 'lucide-react';

interface ChristmasEventScreenProps {
  progress: ChristmasDailyProgress;
  giftClaimCount: number;
  lastClaimedReward: { reward: ChristmasGiftReward; awardedPlayer?: Player | null } | null;
  onStartChallenge: (challenge: ChristmasMatchChallenge) => void;
  onClaimGrandGift: () => void;
  onDismissRewardModal: () => void;
  onBack: () => void;
}

const SNOWFLAKES = [
  { left: '8%', delay: '0s', duration: '4.6s', size: 'text-xs' },
  { left: '22%', delay: '1.1s', duration: '5.4s', size: 'text-sm' },
  { left: '36%', delay: '0.5s', duration: '4.2s', size: 'text-[10px]' },
  { left: '52%', delay: '1.9s', duration: '5.8s', size: 'text-xs' },
  { left: '68%', delay: '0.8s', duration: '4.9s', size: 'text-sm' },
  { left: '82%', delay: '2.4s', duration: '5.1s', size: 'text-[11px]' },
  { left: '91%', delay: '1.5s', duration: '4.4s', size: 'text-xs' },
];

export const ChristmasEventScreen: React.FC<ChristmasEventScreenProps> = ({
  progress,
  giftClaimCount,
  lastClaimedReward,
  onStartChallenge,
  onClaimGrandGift,
  onDismissRewardModal,
  onBack,
}) => {
  const [activeChapter, setActiveChapter] = useState<'main' | 'poles'>('main');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const schedule = getDailyChristmasSchedule(progress.date);
  const midnightCountdown = formatMidnightResetCountdown(nowMs);
  const expiry = formatChristmasExpiryBadge(nowMs);
  const ronaldoPortrait = PLAYER_PORTRAIT_META['Cristiano Ronaldo']?.imageUrl;

  const allNodesDone = progress.node1Done && progress.node2Done && progress.node3Done;
  const node3Unlocked = progress.node1Done && progress.node2Done;
  const completedCount =
    (progress.node1Done ? 1 : 0) +
    (progress.node2Done ? 1 : 0) +
    (progress.node3Done ? 1 : 0);

  const nextGiftDayLabel =
    giftClaimCount === 0
      ? '3,000 Gems + 112 OVR Card'
      : giftClaimCount === 1
        ? '500 Rank-Up + 500 Shards'
        : giftClaimCount === 2
          ? '1M Coins + 500 Gems'
          : giftClaimCount === 3
            ? '500 Gems + 2 Draft Vouchers'
            : 'Mystery Winter Bundle';

  const polarStops = [
    {
      day: 1,
      title: 'North Pole Warmup',
      reward: '3,000 Gems + 112 OVR Card',
      unlocked: giftClaimCount >= 1,
      current: giftClaimCount === 0,
    },
    {
      day: 2,
      title: 'Frostbite Training Camp',
      reward: '500 Rank-Up + 500 Shards',
      unlocked: giftClaimCount >= 2,
      current: giftClaimCount === 1,
    },
    {
      day: 3,
      title: 'Glacier Ridge Derby',
      reward: '1,000,000 Coins + 500 Gems',
      unlocked: giftClaimCount >= 3,
      current: giftClaimCount === 2,
    },
    {
      day: 4,
      title: 'South Pole Finale',
      reward: '500 Gems + 2 Draft Vouchers',
      unlocked: giftClaimCount >= 4,
      current: giftClaimCount === 3,
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-3 md:h-[calc(100dvh-4.25rem)] md:overflow-hidden text-white animate-in fade-in duration-300">
      {/* Top Bar: Back Button + Chapter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/60 text-xs font-black uppercase tracking-wider text-slate-200 hover:text-amber-300 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="flex items-center gap-1.5 bg-slate-950/90 border border-slate-800 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveChapter('main')}
              className={`px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                activeChapter === 'main'
                  ? 'bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-[0_0_16px_rgba(225,29,72,0.45)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Main
            </button>
            <button
              type="button"
              onClick={() => setActiveChapter('poles')}
              className={`px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer ${
                activeChapter === 'poles'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-[0_0_16px_rgba(6,182,212,0.45)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Travel round the poles
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-cyan-950/90 border border-cyan-400/50 text-[11px] font-black text-cyan-200 flex items-center gap-1.5">
            <Snowflake className="w-3.5 h-3.5 text-cyan-300" />
            {expiry.label}
          </span>
        </div>
      </div>

      {activeChapter === 'main' ? (
        /* MAIN CHAPTER 4-COLUMN LAYOUT */
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-stretch">
          {/* COLUMN 1: Left Portrait Showcase — Cristiano Ronaldo + Custom Inline SVG Santa Hat + Falling Snowflakes */}
          <div className="md:col-span-3 min-h-[290px] rounded-3xl bg-gradient-to-b from-rose-950 via-[#11271c] to-sky-950 border-2 border-rose-400/60 shadow-[0_0_32px_rgba(225,29,72,0.28)] relative overflow-hidden flex flex-col justify-between p-4">
            {/* Falling CSS Snowflakes */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
              {SNOWFLAKES.map((sf, idx) => (
                <span
                  key={idx}
                  style={{ left: sf.left, animationDelay: sf.delay, animationDuration: sf.duration }}
                  className={`absolute -top-4 text-cyan-100/90 select-none animate-xmas-snow ${sf.size}`}
                  aria-hidden="true"
                >
                  ❄
                </span>
              ))}
            </div>

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-red-600/80 border border-white/40 text-[9px] font-black uppercase tracking-widest text-white">
                🎄 Santa Edition
              </span>
              <span className="text-xs font-black font-mono text-amber-300">125 OVR</span>
            </div>

            {/* Ronaldo Portrait + SVG Santa Hat Overlay */}
            <div className="relative z-10 flex-1 flex items-center justify-center my-2">
              <div className="relative w-40 h-48 sm:w-44 sm:h-52 flex items-end justify-center">
                {/* Custom Inline Red & White SVG Santa Hat Positioned on Head */}
                <svg
                  viewBox="0 0 120 75"
                  className="w-24 sm:w-28 h-16 absolute -top-4 left-1/2 -translate-x-1/2 z-30 drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)] pointer-events-none"
                  aria-hidden="true"
                >
                  {/* Red tapered cap */}
                  <path
                    d="M20 52 C24 18, 66 6, 98 22 C86 28, 86 42, 92 52 Z"
                    fill="#dc2626"
                    stroke="#991b1b"
                    strokeWidth="2"
                  />
                  {/* Highlight fold */}
                  <path
                    d="M32 45 C37 22, 66 15, 86 24"
                    fill="none"
                    stroke="#f87171"
                    strokeWidth="3"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                  {/* Fluffy White Trim */}
                  <rect
                    x="14"
                    y="47"
                    width="82"
                    height="16"
                    rx="8"
                    fill="#ffffff"
                    stroke="#e2e8f0"
                    strokeWidth="2"
                  />
                  {/* White Pom-Pom */}
                  <circle cx="101" cy="24" r="9.5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="2" />
                </svg>

                {ronaldoPortrait && (
                  <img
                    src={ronaldoPortrait}
                    alt="Cristiano Ronaldo"
                    className="w-36 h-44 sm:w-40 sm:h-48 object-cover object-top rounded-2xl border-2 border-amber-300/80 shadow-[0_12px_30px_rgba(0,0,0,0.75)] relative z-10"
                  />
                )}
              </div>
            </div>

            <div className="relative z-10 text-center bg-black/55 border border-white/15 rounded-2xl px-3 py-2">
              <p className="text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                Cristiano Ronaldo
              </p>
              <p className="text-[10px] font-bold text-amber-300">
                Christmas Event Ambassador
              </p>
            </div>
          </div>

          {/* COLUMN 2: Info Text + Daily Midnight Reset Timer */}
          <div className="md:col-span-2 rounded-3xl bg-gradient-to-b from-slate-900/95 via-[#0d192b] to-slate-950 border border-cyan-500/35 p-4 flex flex-col justify-between gap-3 shadow-xl">
            <div>
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center text-cyan-300 mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="text-sm sm:text-base font-black text-white leading-snug">
                Play daily skill games and matches to earn rewards
              </h2>
              <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                Two randomized Skill Games and one Clutch Match reset every day at midnight UTC.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-2xl bg-slate-950/90 border border-cyan-400/40 p-3 text-center">
                <p className="text-[9px] font-black uppercase tracking-widest text-cyan-300 flex items-center justify-center gap-1">
                  <Clock className="w-3 h-3" /> Daily Reset Timer
                </p>
                <p className="text-lg sm:text-xl font-black font-mono text-white tabular-nums mt-1">
                  {midnightCountdown}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-950/90 border border-emerald-500/35 px-3 py-2 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">Today</span>
                <span className="font-black font-mono text-emerald-300 tabular-nums">
                  {completedCount} / 3 Cleared
                </span>
              </div>
            </div>
          </div>

          {/* COLUMN 3: Center 3-Node Progression Track (Node 1 -> Node 2 -> Node 3) */}
          <div className="md:col-span-4 rounded-3xl bg-gradient-to-b from-[#0b1726] via-slate-900/95 to-[#08101c] border border-amber-500/35 p-4 flex flex-col justify-between gap-2.5 shadow-xl relative">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                Daily Progression Track
              </span>
              <span className="text-[10px] font-mono text-slate-400">{progress.date}</span>
            </div>

            <div className="flex-1 flex flex-col justify-center gap-2">
              {/* NODE 1: Skill Game 1 (Triangle Icon) */}
              <div
                className={`rounded-2xl border-2 p-3 transition-all flex items-center justify-between gap-3 ${
                  progress.node1Done
                    ? 'bg-emerald-950/45 border-emerald-400/70'
                    : 'bg-slate-950/85 border-cyan-400/60 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      progress.node1Done
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    }`}
                  >
                    {/* Triangle Play Icon */}
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase tracking-wider text-cyan-300">
                      Node 1 · Skill Game
                    </span>
                    <p className="text-xs sm:text-sm font-black text-white truncate">
                      {schedule.node1.title}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      Score 3/5 attempts to clear
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChallenge(toChristmasMatchChallenge(1, schedule))}
                  className={`px-3.5 py-2 rounded-xl font-black text-[11px] uppercase tracking-wider shrink-0 cursor-pointer transition-all ${
                    progress.node1Done
                      ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:brightness-110 shadow-md'
                  }`}
                >
                  {progress.node1Done ? 'Cleared ✓' : 'Play'}
                </button>
              </div>

              {/* Track Connector 1 -> 2 */}
              <div className="flex justify-center -my-1">
                <div className={`w-0.5 h-3 ${progress.node1Done ? 'bg-emerald-400' : 'bg-slate-700'}`} />
              </div>

              {/* NODE 2: Skill Game 2 (Triangle Icon) */}
              <div
                className={`rounded-2xl border-2 p-3 transition-all flex items-center justify-between gap-3 ${
                  progress.node2Done
                    ? 'bg-emerald-950/45 border-emerald-400/70'
                    : 'bg-slate-950/85 border-cyan-400/60 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      progress.node2Done
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                      <polygon points="6,4 20,12 6,20" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase tracking-wider text-cyan-300">
                      Node 2 · Skill Game
                    </span>
                    <p className="text-xs sm:text-sm font-black text-white truncate">
                      {schedule.node2.title}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      Score 3/5 attempts to clear
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChallenge(toChristmasMatchChallenge(2, schedule))}
                  className={`px-3.5 py-2 rounded-xl font-black text-[11px] uppercase tracking-wider shrink-0 cursor-pointer transition-all ${
                    progress.node2Done
                      ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 hover:brightness-110 shadow-md'
                  }`}
                >
                  {progress.node2Done ? 'Cleared ✓' : 'Play'}
                </button>
              </div>

              {/* Track Connector 2 -> 3 */}
              <div className="flex justify-center -my-1">
                <div className={`w-0.5 h-3 ${node3Unlocked ? 'bg-amber-400' : 'bg-slate-700'}`} />
              </div>

              {/* NODE 3: Final Match Scenario (Football Icon, Unlocks after Nodes 1 & 2) */}
              <div
                className={`rounded-2xl border-2 p-3 transition-all flex items-center justify-between gap-3 ${
                  progress.node3Done
                    ? 'bg-emerald-950/45 border-emerald-400/70'
                    : node3Unlocked
                      ? 'bg-amber-950/35 border-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
                      : 'bg-slate-950/60 border-slate-800 opacity-75'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border text-xl ${
                      progress.node3Done
                        ? 'bg-emerald-500/20 border-emerald-400'
                        : node3Unlocked
                          ? 'bg-amber-500/25 border-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-500'
                    }`}
                  >
                    {node3Unlocked ? '⚽' : <Lock className="w-4 h-4 text-slate-400" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-black uppercase tracking-wider text-amber-300">
                      Node 3 · Winter All-Stars (119 OVR)
                    </span>
                    <p className="text-xs sm:text-sm font-black text-white truncate">
                      {schedule.node3.title}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {node3Unlocked ? 'Win by FT (ET + Pens if tied)' : 'Clear Nodes 1 & 2 to unlock'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!node3Unlocked}
                  onClick={() => onStartChallenge(toChristmasMatchChallenge(3, schedule))}
                  className={`px-3.5 py-2 rounded-xl font-black text-[11px] uppercase tracking-wider shrink-0 transition-all ${
                    !node3Unlocked
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      : progress.node3Done
                        ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 cursor-pointer'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:brightness-110 shadow-md cursor-pointer'
                  }`}
                >
                  {!node3Unlocked ? 'Locked' : progress.node3Done ? 'Won ✓' : 'Kick Off'}
                </button>
              </div>
            </div>
          </div>

          {/* COLUMN 4: Right Grand Reward Box ("Claim after completing all games") */}
          <div className="md:col-span-3 rounded-3xl bg-gradient-to-b from-amber-950/75 via-rose-950/45 to-slate-950 border-2 border-amber-400/65 p-4 sm:p-5 flex flex-col justify-between items-center text-center gap-3 shadow-[0_0_32px_rgba(251,191,36,0.2)]">
            <div className="w-full">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-[9px] font-black uppercase tracking-widest text-amber-200">
                Daily Grand Reward
              </span>
              <h3 className="text-sm sm:text-base font-black text-white mt-2">
                Claim after completing all games
              </h3>
            </div>

            <div className="flex flex-col items-center gap-2.5 my-auto">
              <div
                className={`w-24 h-24 rounded-3xl border-2 flex items-center justify-center text-5xl shadow-2xl transition-all ${
                  allNodesDone && !progress.giftClaimedToday
                    ? 'bg-gradient-to-br from-amber-400/35 to-rose-500/35 border-amber-300 animate-bounce shadow-[0_0_30px_rgba(251,191,36,0.5)]'
                    : progress.giftClaimedToday
                      ? 'bg-emerald-500/15 border-emerald-400/60'
                      : 'bg-slate-900/80 border-slate-700 opacity-80'
                }`}
              >
                {progress.giftClaimedToday ? '✅' : '🎁'}
              </div>

              <div className="rounded-2xl bg-slate-950/85 border border-amber-500/30 px-3 py-2 w-full">
                <p className="text-[9px] font-black uppercase tracking-wider text-amber-300">
                  Day {giftClaimCount + 1} Bundle
                </p>
                <p className="text-xs font-black text-white mt-0.5">{nextGiftDayLabel}</p>
              </div>
            </div>

            {progress.giftClaimedToday ? (
              <div className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Claimed Today
              </div>
            ) : (
              <button
                type="button"
                disabled={!allNodesDone}
                onClick={onClaimGrandGift}
                className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                  allNodesDone
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.55)] cursor-pointer active:scale-95'
                    : 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Gift className="w-4 h-4" />
                {allNodesDone ? 'Claim Gift Box' : `Complete ${completedCount}/3 First`}
              </button>
            )}
          </div>
        </div>
      ) : (
        /* SECOND CHAPTER: Travel round the poles */
        <div className="flex-1 min-h-0 rounded-3xl bg-gradient-to-br from-sky-950 via-slate-900 to-indigo-950 border-2 border-cyan-400/45 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-cyan-300">
                Chapter 2 · Polar Expedition
              </span>
              <h2 className="text-2xl font-black text-white mt-0.5">
                Travel round the poles
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                Every completed daily Christmas Gift Box advances your polar expedition through Days 1–4 and unlocks Mystery Gift Rolls from Day 5 onward!
              </p>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-slate-950/80 border border-cyan-400/50 text-xs font-black font-mono text-cyan-200 shrink-0">
              Total Gifts Claimed: <span className="text-amber-300">{giftClaimCount}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-auto">
            {polarStops.map((stop) => (
              <div
                key={stop.day}
                className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 ${
                  stop.unlocked
                    ? 'bg-emerald-950/40 border-emerald-400/70'
                    : stop.current
                      ? 'bg-cyan-950/60 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                      : 'bg-slate-950/75 border-slate-800 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                      Stop {stop.day} · Day {stop.day}
                    </span>
                    {stop.unlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : stop.current ? (
                      <Play className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Lock className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                  <h3 className="text-sm font-black text-white mt-2">{stop.title}</h3>
                  <p className="text-xs text-amber-200 font-bold mt-1">{stop.reward}</p>
                </div>

                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg w-fit ${
                    stop.unlocked
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : stop.current
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {stop.unlocked ? 'Claimed ✓' : stop.current ? 'Active Today' : 'Upcoming'}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-950/80 border border-amber-400/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Day 5+ Endless Bonus: Complete all 3 daily games for a 25% equal chance roll of any bundle above every day!</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveChapter('main')}
              className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider shrink-0 cursor-pointer"
            >
              Back to Main Track
            </button>
          </div>
        </div>
      )}

      {/* Celebratory Daily Gift Claim Reveal Modal */}
      {lastClaimedReward && (
        <div className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0b1222] border-2 border-amber-400/80 rounded-3xl p-6 max-w-md w-full text-center shadow-[0_0_50px_rgba(251,191,36,0.35)] animate-in zoom-in duration-300">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/30 to-rose-500/30 border border-amber-300 flex items-center justify-center text-4xl mx-auto mb-3">
              🎁
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              {lastClaimedReward.reward.subline}
            </span>
            <h3 className="text-xl font-black text-white mt-1">
              {lastClaimedReward.reward.headline}
            </h3>
            {lastClaimedReward.awardedPlayer && (
              <div className="mt-4 rounded-2xl bg-slate-950 border border-cyan-400/50 p-3 flex items-center justify-between gap-3">
                <div className="text-left">
                  <span className="text-[10px] font-black uppercase text-cyan-300">Added to My Club</span>
                  <p className="text-sm font-black text-white">
                    {lastClaimedReward.awardedPlayer.name} ({lastClaimedReward.awardedPlayer.position})
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/60 text-base font-black font-mono text-cyan-200">
                  {lastClaimedReward.awardedPlayer.ovr} OVR
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={onDismissRewardModal}
              className="mt-5 w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
            >
              Awesome!
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
