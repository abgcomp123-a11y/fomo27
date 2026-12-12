import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Shield, Play } from 'lucide-react';
import {
  BADGE_STORE_EXPIRES_AT,
  CLUB_BADGES,
  MatchPlayerSpec,
  Player,
  Rarity,
  WINTER_BADGE_ID,
} from '../types';
import { getFormationDefinition } from '../data/formations';
import { PLAYSTYLE_DEFINITIONS } from '../data/playStyles';
import { ALL_PLAYERS_CATALOG } from '../data/players';
import { PlayerPortrait } from './PlayerPortrait';
import { RankGemBadge } from './PlayerCard';

export interface VsaOddsSummary {
  tierLabel: string;
  great: number;
  good: number;
  basic: number;
}

export interface PreMatchShowcaseProps {
  modeLabel: string;
  stadiumName?: string;
  userClubName: string;
  userTeamOvr: number;
  userFormation: string;
  userBadgeId: string | null;
  userLineup: MatchPlayerSpec[];
  oppClubName: string;
  oppTeamOvr: number;
  oppFormation: string;
  oppBadgeId?: string | null;
  oppLineup: MatchPlayerSpec[];
  vsaChanceOdds?: VsaOddsSummary | null;
  onComplete: () => void;
}

const SHOWCASE_DURATION_MS = 4000;
const FADE_OUT_MS = 240;

const RARITY_CARD_STYLES: Record<
  Rarity,
  { bg: string; border: string; ovrText: string; nameplate: string }
> = {
  Shapeshifter: {
    bg: 'bg-gradient-to-b from-emerald-500/40 via-[#08151b]/95 to-fuchsia-700/45',
    border: 'border-emerald-400/85 shadow-[0_0_14px_rgba(16,185,129,0.4)]',
    ovrText: 'text-emerald-200',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
  Icon: {
    bg: 'bg-gradient-to-b from-amber-500/35 via-slate-900/95 to-amber-950/90',
    border: 'border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.32)]',
    ovrText: 'text-amber-200',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
  TOTY: {
    bg: 'bg-gradient-to-b from-cyan-500/35 via-slate-900/95 to-blue-950/90',
    border: 'border-cyan-400/80 shadow-[0_0_12px_rgba(6,182,212,0.3)]',
    ovrText: 'text-cyan-200',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
  UCL: {
    bg: 'bg-gradient-to-b from-indigo-500/35 via-slate-900/95 to-purple-950/90',
    border: 'border-indigo-400/80 shadow-[0_0_12px_rgba(99,102,241,0.3)]',
    ovrText: 'text-indigo-200',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
  Heroes: {
    bg: 'bg-gradient-to-b from-red-500/35 via-slate-900/95 to-amber-950/90',
    border: 'border-red-400/80 shadow-[0_0_12px_rgba(239,68,68,0.3)]',
    ovrText: 'text-red-200',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
  Base: {
    bg: 'bg-gradient-to-b from-slate-600/35 via-slate-900/95 to-slate-950/95',
    border: 'border-slate-400/60 shadow-[0_0_10px_rgba(148,163,184,0.2)]',
    ovrText: 'text-slate-100',
    nameplate: 'bg-gradient-to-t from-black/95 via-black/80 to-transparent',
  },
};

function cleanLookupName(raw: string): string {
  return raw
    .replace(/\((frost|winter|santa xi)\)/gi, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CATALOG_BY_ID = new Map<string, Player>(ALL_PLAYERS_CATALOG.map((p) => [p.id, p]));
const CATALOG_BY_NAME = new Map<string, Player>();
ALL_PLAYERS_CATALOG.forEach((p) => {
  const shortKey = cleanLookupName(p.shortName);
  const fullKey = cleanLookupName(p.name);
  if (shortKey && !CATALOG_BY_NAME.has(shortKey)) CATALOG_BY_NAME.set(shortKey, p);
  if (fullKey && !CATALOG_BY_NAME.has(fullKey)) CATALOG_BY_NAME.set(fullKey, p);
});

function resolveCatalogMatch(spec: MatchPlayerSpec): Player | undefined {
  if (spec.playerId) {
    const byId = CATALOG_BY_ID.get(spec.playerId);
    if (byId) return byId;
  }
  const key = cleanLookupName(spec.name);
  if (key) {
    const exact = CATALOG_BY_NAME.get(key);
    if (exact) return exact;
    for (const [k, player] of CATALOG_BY_NAME.entries()) {
      if (k.includes(key) || key.includes(k)) return player;
    }
  }
  return undefined;
}

const getTopPlayStyle = (player: MatchPlayerSpec) => {
  const list = player.playStyles ?? [];
  if (list.length === 0) return null;
  const gold = list.find((ps) => ps.tier === 'gold');
  return gold ?? list[0];
};

const formatBadgeChip = (badgeId?: string | null) => {
  if (!badgeId) return null;
  if (badgeId === WINTER_BADGE_ID && Date.now() >= BADGE_STORE_EXPIRES_AT) return null;
  return CLUB_BADGES[badgeId] ?? null;
};

interface MiniPlayerCardProps {
  spec: MatchPlayerSpec;
  isHome: boolean;
}

const MiniPitchPlayerCard: React.FC<MiniPlayerCardProps> = ({ spec, isHome }) => {
  const catalogMatch = useMemo(() => resolveCatalogMatch(spec), [spec.playerId, spec.name]);
  const rarity: Rarity =
    spec.rarity || catalogMatch?.rarity || (spec.ovr >= 123 ? 'Icon' : spec.ovr >= 118 ? 'TOTY' : 'Base');
  const style = RARITY_CARD_STYLES[rarity] || RARITY_CARD_STYLES.Base;
  const topPs = getTopPlayStyle(spec);
  const psDef = topPs ? PLAYSTYLE_DEFINITIONS[topPs.id] : null;

  const portraitTarget = useMemo(
    () => ({
      id: spec.playerId || catalogMatch?.id || `spec_${spec.name}`,
      name: catalogMatch?.name || spec.name.replace(/\((frost|winter|santa xi)\)/gi, '').trim(),
      shortName: spec.name,
      rarity,
      imageUrl: spec.imageUrl || catalogMatch?.imageUrl,
      imageCredit: catalogMatch?.imageCredit,
    }),
    [spec.playerId, spec.name, spec.imageUrl, catalogMatch, rarity]
  );

  return (
    <div
      className={`relative w-[62px] sm:w-[70px] lg:w-[78px] h-[80px] sm:h-[90px] lg:h-[98px] [@media(max-height:540px)]:w-[56px] [@media(max-height:540px)]:h-[70px] rounded-xl border ${style.bg} ${style.border} overflow-hidden flex flex-col justify-between shrink-0 select-none`}
    >
      {/* Top Row: OVR + Position | PlayStyle+ */}
      <div className="relative z-20 flex items-start justify-between px-1 pt-0.5 leading-none">
        <div className="flex flex-col items-start">
          <span
            className={`text-[11px] sm:text-xs font-black font-mono tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${style.ovrText}`}
          >
            {spec.ovr}
          </span>
          <span className="text-[7.5px] sm:text-[8px] font-black uppercase tracking-tight text-slate-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {spec.slotLabel}
          </span>
        </div>

        <div className="flex flex-col items-end gap-0.5">
          {psDef && topPs && (
            <span
              title={topPs.tier === 'gold' ? psDef.plusName : psDef.name}
              className={`w-4 h-4 rounded flex items-center justify-center text-[9px] border ${
                topPs.tier === 'gold'
                  ? 'bg-amber-400/30 border-amber-300 text-amber-100 shadow-[0_0_6px_rgba(251,191,36,0.65)]'
                  : 'bg-slate-900/80 border-slate-400/50 text-slate-200'
              }`}
            >
              {psDef.badgeIcon}
            </span>
          )}
          {typeof spec.rank === 'number' && spec.rank > 0 && (
            <div className="scale-75 origin-top-right">
              <RankGemBadge rank={spec.rank} size="xs" />
            </div>
          )}
        </div>
      </div>

      {/* Center Portrait */}
      <div className="absolute inset-x-1 top-3 bottom-3.5 z-10 pointer-events-none flex items-end justify-center overflow-hidden">
        <PlayerPortrait
          player={portraitTarget}
          size="xs"
          showCredit={false}
          className="w-full h-full"
        />
      </div>

      {/* Bottom Nameplate */}
      <div
        className={`relative z-20 w-full mt-auto px-1 pt-2 pb-1 text-center ${style.nameplate}`}
      >
        <p className="text-[8.5px] sm:text-[9.5px] font-black uppercase tracking-tight text-white truncate leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
          {spec.name}
        </p>
        <div
          className={`mx-auto mt-0.5 h-[2px] w-6 rounded-full ${
            isHome ? 'bg-cyan-400/75' : 'bg-rose-400/75'
          }`}
        />
      </div>
    </div>
  );
};

export const PreMatchShowcase: React.FC<PreMatchShowcaseProps> = ({
  modeLabel,
  stadiumName = 'FOMO Arena',
  userClubName,
  userTeamOvr,
  userFormation,
  userBadgeId,
  userLineup,
  oppClubName,
  oppTeamOvr,
  oppFormation,
  oppBadgeId = null,
  oppLineup,
  vsaChanceOdds = null,
  onComplete,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.ceil(SHOWCASE_DURATION_MS / 1000));
  const [isClosing, setIsClosing] = useState<boolean>(false);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finishedRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);

  const triggerComplete = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setIsClosing(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current();
    }, FADE_OUT_MS);
  };

  useEffect(() => {
    const startTime = performance.now();
    let rafId = 0;
    let lastWholeSec = Math.ceil(SHOWCASE_DURATION_MS / 1000);

    const step = (now: number) => {
      if (finishedRef.current) return;
      const elapsed = now - startTime;
      const remaining = Math.max(0, SHOWCASE_DURATION_MS - elapsed);
      const progress = Math.min(1, elapsed / SHOWCASE_DURATION_MS);

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }

      const wholeSec = Math.max(1, Math.ceil(remaining / 1000));
      if (wholeSec !== lastWholeSec && remaining > 0) {
        lastWholeSec = wholeSec;
        setSecondsLeft(wholeSec);
      }

      if (elapsed >= SHOWCASE_DURATION_MS) {
        triggerComplete();
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  const userBadge = formatBadgeChip(userBadgeId);
  const oppBadge = formatBadgeChip(oppBadgeId);

  const userFormLabel = getFormationDefinition(userFormation).name;
  const oppFormLabel = oppFormation.includes('-')
    ? getFormationDefinition(oppFormation).name
    : oppFormation;

  const groupByLine = (lineup: MatchPlayerSpec[]) => ({
    fwd: lineup.filter((p) => p.role === 'FWD'),
    mid: lineup.filter((p) => p.role === 'MID'),
    def: lineup.filter((p) => p.role === 'DEF'),
    gk: lineup.filter((p) => p.role === 'GK'),
  });

  const userLines = useMemo(() => groupByLine(userLineup), [userLineup]);
  const oppLines = useMemo(() => groupByLine(oppLineup), [oppLineup]);

  const renderTeamSheet = (
    lines: ReturnType<typeof groupByLine>,
    isHome: boolean
  ) => (
    <div className="flex flex-col gap-1.5 [@media(max-height:540px)]:gap-1 items-center justify-center py-1">
      {lines.fwd.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {lines.fwd.map((p, idx) => (
            <MiniPitchPlayerCard key={`${isHome ? 'h' : 'a'}_fwd_${p.slotLabel}_${idx}`} spec={p} isHome={isHome} />
          ))}
        </div>
      )}
      {lines.mid.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {lines.mid.map((p, idx) => (
            <MiniPitchPlayerCard key={`${isHome ? 'h' : 'a'}_mid_${p.slotLabel}_${idx}`} spec={p} isHome={isHome} />
          ))}
        </div>
      )}
      {(lines.def.length > 0 || lines.gk.length > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {lines.def.map((p, idx) => (
            <MiniPitchPlayerCard key={`${isHome ? 'h' : 'a'}_def_${p.slotLabel}_${idx}`} spec={p} isHome={isHome} />
          ))}
          {lines.gk.map((p, idx) => (
            <MiniPitchPlayerCard key={`${isHome ? 'h' : 'a'}_gk_${p.slotLabel}_${idx}`} spec={p} isHome={isHome} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`absolute inset-0 z-[70] text-white flex flex-col overflow-hidden select-none transition-opacity duration-250 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Translucent Broadcast Vignette Letting Live 3D Football Pitch Shine Through */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#040812]/80 via-[#040812]/35 to-[#040812]/85"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_52%,rgba(6,182,212,0.16),transparent_42%),radial-gradient(circle_at_82%_52%,rgba(244,63,94,0.16),transparent_42%)]"
      />

      {/* Top Match Broadcast Banner */}
      <div className="relative z-10 px-4 sm:px-6 py-2.5 [@media(max-height:540px)]:py-1.5 bg-[#070b14]/80 backdrop-blur-sm border-b border-amber-400/35 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
          <span className="truncate">{modeLabel}</span>
          <span className="hidden sm:inline text-slate-500" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-slate-200 font-bold text-xs tracking-normal truncate">
            {stadiumName}
          </span>
        </div>

        <button
          type="button"
          onClick={triggerComplete}
          className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg transition-transform active:scale-95"
        >
          <span>Skip to Kickoff</span>
          <Play className="w-3 h-3 fill-slate-950" />
        </button>
      </div>

      {/* Pitch Overlay Team Cards Grid */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-2 sm:py-3 flex items-center justify-center">
        <div className="w-full max-w-7xl grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2.5 sm:gap-4 items-center">
          {/* Left Side: Home / Your Club */}
          <div className="rounded-2xl bg-[#070d1a]/72 backdrop-blur-sm border border-cyan-400/45 p-2.5 sm:p-3.5 [@media(max-height:540px)]:p-2 flex flex-col gap-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 [@media(max-height:540px)]:w-8 [@media(max-height:540px)]:h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center shrink-0">
                  {userBadge ? (
                    <span className="text-lg leading-none">{userBadge.icon}</span>
                  ) : (
                    <Shield className="w-4 h-4 text-cyan-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    <span>Home</span>
                    <span aria-hidden="true">·</span>
                    <span>{userFormLabel}</span>
                  </div>
                  <p className="text-sm sm:text-base font-black text-white truncate">
                    {userClubName}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-base sm:text-lg font-black font-mono text-cyan-300 tabular-nums">
                  {userTeamOvr} OVR
                </span>
                {userBadge && (
                  <p className="text-[10px] font-bold text-cyan-200 whitespace-nowrap">
                    {userBadge.icon} +{userBadge.ovrBonus} OVR
                  </p>
                )}
              </div>
            </div>

            {renderTeamSheet(userLines, true)}
          </div>

          {/* Center Broadcast Crest & Smooth GPU Countdown */}
          <div className="flex flex-col items-center justify-center gap-2.5 px-2 py-1 shrink-0">
            <div className="w-14 h-14 sm:w-18 sm:h-18 [@media(max-height:540px)]:w-12 [@media(max-height:540px)]:h-12 rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-400 to-orange-500 text-slate-950 font-black text-xl sm:text-3xl flex items-center justify-center shadow-[0_0_32px_rgba(251,191,36,0.55)] border-2 border-amber-200">
              VS
            </div>

            <div className="bg-[#070b14]/82 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-2 text-center min-w-[148px]">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                Starting XI
              </p>
              <p className="text-xs sm:text-sm font-mono font-black text-white tabular-nums mt-0.5">
                Kickoff in {secondsLeft}s
              </p>
              <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1.5">
                <div
                  ref={progressBarRef}
                  style={{ transform: 'scaleX(0)' }}
                  className="h-full w-full origin-left bg-gradient-to-r from-cyan-400 via-amber-400 to-emerald-400 will-change-transform"
                />
              </div>
            </div>

            {vsaChanceOdds && (
              <div className="bg-[#070b14]/85 backdrop-blur-sm border border-amber-400/35 rounded-xl px-3 py-2 text-center w-full max-w-[196px]">
                <p className="text-[9px] font-black uppercase tracking-wider text-amber-300 mb-1">
                  Chance Odds · {vsaChanceOdds.tierLabel}
                </p>
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono font-black tabular-nums">
                  <div className="rounded bg-emerald-500/20 py-1 text-emerald-300">
                    {vsaChanceOdds.great}%<span className="block text-[8px] font-sans">Great</span>
                  </div>
                  <div className="rounded bg-amber-500/20 py-1 text-amber-300">
                    {vsaChanceOdds.good}%<span className="block text-[8px] font-sans">Good</span>
                  </div>
                  <div className="rounded bg-slate-700/60 py-1 text-slate-200">
                    {vsaChanceOdds.basic}%<span className="block text-[8px] font-sans">Basic</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Side: Away / Opponent */}
          <div className="rounded-2xl bg-[#070d1a]/72 backdrop-blur-sm border border-rose-400/45 p-2.5 sm:p-3.5 [@media(max-height:540px)]:p-2 flex flex-col gap-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 [@media(max-height:540px)]:w-8 [@media(max-height:540px)]:h-8 rounded-xl bg-rose-500/20 border border-rose-400/60 flex items-center justify-center shrink-0">
                  {oppBadge ? (
                    <span className="text-lg leading-none">{oppBadge.icon}</span>
                  ) : (
                    <Shield className="w-4 h-4 text-rose-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                    <span>Away</span>
                    <span aria-hidden="true">·</span>
                    <span>{oppFormLabel}</span>
                  </div>
                  <p className="text-sm sm:text-base font-black text-white truncate">
                    {oppClubName}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-base sm:text-lg font-black font-mono text-rose-300 tabular-nums">
                  {oppTeamOvr} OVR
                </span>
                {oppBadge && (
                  <p className="text-[10px] font-bold text-rose-200 whitespace-nowrap">
                    {oppBadge.icon} +{oppBadge.ovrBonus} OVR
                  </p>
                )}
              </div>
            </div>

            {renderTeamSheet(oppLines, false)}
          </div>
        </div>
      </div>
    </div>
  );
};
