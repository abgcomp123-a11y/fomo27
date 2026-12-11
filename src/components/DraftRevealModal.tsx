import React, { useEffect, useState } from 'react';
import { DraftPullResult } from '../types';
import { PlayerCard } from './PlayerCard';
import { Sparkles, X, Flame, CheckCircle2, ArrowRightLeft, Coins } from 'lucide-react';

interface DraftRevealModalProps {
  results: DraftPullResult[];
  onClose: () => void;
  onDraftAgain: (count: 1 | 10) => void;
  onOpenExchangeWithIds: (instanceIds: string[]) => void;
  canDraftAgain: boolean;
}

const playDraftChime = (highestPool: 'A' | 'B' | 'C') => {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      highestPool === 'A'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5] // Electric Shapeshifter walkout fanfare
        : highestPool === 'B'
        ? [440, 554.37, 659.25]
        : [392, 493.88];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = highestPool === 'A' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.38);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
};

export const DraftRevealModal: React.FC<DraftRevealModalProps> = ({
  results,
  onClose,
  onDraftAgain,
  onOpenExchangeWithIds,
  canDraftAgain,
}) => {
  const [phase, setPhase] = useState<'flare' | 'reveal'>('flare');
  const [revealedCount, setRevealedCount] = useState<number>(results.length === 1 ? 1 : 0);

  const highestPool: 'A' | 'B' | 'C' = results.some((r) => r.pool === 'A')
    ? 'A'
    : results.some((r) => r.pool === 'B')
    ? 'B'
    : 'C';

  const poolACount = results.filter((r) => r.pool === 'A').length;
  const poolBCount = results.filter((r) => r.pool === 'B').length;
  const poolCCount = results.filter((r) => r.pool === 'C').length;
  const isTenPull = results.length > 1;
  const totalCoinsAwarded = results.reduce((sum, item) => sum + (item.coinsAwarded ?? 10000), 0);

  useEffect(() => {
    setPhase('flare');
    setRevealedCount(results.length === 1 ? 1 : 0);
    playDraftChime(highestPool);

    const flareDuration = highestPool === 'A' ? 1050 : highestPool === 'B' ? 750 : 500;
    const timer = setTimeout(() => {
      setPhase('reveal');
    }, flareDuration);

    return () => clearTimeout(timer);
  }, [results, highestPool]);

  useEffect(() => {
    if (phase !== 'reveal' || !isTenPull) return;
    if (revealedCount >= results.length) return;

    const stepTimer = setTimeout(() => {
      setRevealedCount((prev) => Math.min(results.length, prev + 1));
    }, 85);

    return () => clearTimeout(stepTimer);
  }, [phase, isTenPull, revealedCount, results.length]);

  const flareBackdrop =
    highestPool === 'A'
      ? 'from-emerald-500/35 via-fuchsia-600/20 to-black'
      : highestPool === 'B'
      ? 'from-cyan-500/30 via-blue-600/10 to-black'
      : 'from-emerald-500/15 via-slate-900/40 to-black';

  const flareGlow =
    highestPool === 'A'
      ? 'bg-gradient-to-tr from-emerald-400/45 via-teal-300/25 to-fuchsia-500/45'
      : highestPool === 'B'
      ? 'bg-cyan-400/30'
      : 'bg-emerald-400/20';

  const featuredWalkout =
    results.find((r) => r.pool === 'A') || results.find((r) => r.pool === 'B') || results[0];

  const exchangeableIds = results.map((r) => r.instanceId);

  return (
    <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-lg flex flex-col items-center justify-center p-3 sm:px-6 sm:py-4 select-none overflow-y-auto [-webkit-overflow-scrolling:touch]">
      {/* Ambient Tunnel Flare */}
      <div className={`absolute inset-0 bg-gradient-to-b ${flareBackdrop} pointer-events-none`} />
      <div
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-3xl pointer-events-none transition-all duration-500 ${flareGlow}`}
      />

      {phase === 'flare' ? (
        <div
          onClick={() => setPhase('reveal')}
          className="relative z-10 flex flex-col items-center justify-center text-center cursor-pointer animate-in zoom-in duration-300"
        >
          <div
            className={`w-28 h-28 rounded-full border-2 flex items-center justify-center mb-5 shadow-2xl ${
              highestPool === 'A'
                ? 'bg-gradient-to-br from-emerald-500/30 to-fuchsia-500/30 border-emerald-300 shadow-[0_0_60px_rgba(16,185,129,0.7),0_0_90px_rgba(217,70,239,0.55)]'
                : highestPool === 'B'
                ? 'bg-cyan-500/25 border-cyan-300 shadow-[0_0_50px_rgba(6,182,212,0.65)]'
                : 'bg-slate-800/70 border-slate-500 shadow-[0_0_30px_rgba(148,163,184,0.3)]'
            }`}
          >
            {highestPool === 'A' ? (
              <Sparkles className="w-12 h-12 text-emerald-300 animate-spin" />
            ) : (
              <Flame
                className={`w-12 h-12 ${
                  highestPool === 'B' ? 'text-cyan-300' : 'text-emerald-300'
                }`}
              />
            )}
          </div>

          <span
            className={`text-xs font-black uppercase tracking-[0.22em] px-4 py-1 rounded border mb-2 ${
              highestPool === 'A'
                ? 'bg-gradient-to-r from-emerald-500/25 to-fuchsia-500/25 border-emerald-300 text-emerald-200'
                : highestPool === 'B'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-800/80 border-slate-600 text-slate-200'
            }`}
          >
            {highestPool === 'A'
              ? `SHAPESHIFTER WALKOUT · POOL A · ${featuredWalkout.player.ovr} OVR`
              : highestPool === 'B'
              ? `POOL B STAR · 119–121 OVR`
              : 'DRAFT SIGNING · POOL C'}
          </span>

          <h2 className="text-3xl font-black tracking-tight text-white">
            {highestPool === 'A'
              ? `${featuredWalkout.player.nation.toUpperCase()} · ${featuredWalkout.player.position} · ${featuredWalkout.player.shortName.toUpperCase()}`
              : highestPool === 'B'
              ? `${featuredWalkout.player.club.toUpperCase()} · ${featuredWalkout.player.ovr} OVR`
              : 'OPENING DRAFT PACK'}
          </h2>
          <p className="text-xs text-slate-400 mt-3">Tap anywhere to skip</p>
        </div>
      ) : (
        <div className="relative z-10 w-[94vw] max-w-lg md:max-w-5xl max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] bg-[#090e1a]/95 border border-white/10 rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3 my-auto shadow-2xl">
          {/* Reveal Top Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white uppercase">
                {isTenPull ? '10x Shapeshifter Draft Summary' : '1x Shapeshifter Draft Result'}
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
                {poolACount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-gradient-to-r from-emerald-500/25 to-fuchsia-500/25 border border-emerald-400/60 text-emerald-200">
                    Pool A Shapeshifter: {poolACount}
                  </span>
                )}
                {poolBCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300">
                    Pool B: {poolBCount}
                  </span>
                )}
                {poolCCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-slate-300">
                    Pool C: {poolCCount}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-amber-300" />
                  +{totalCoinsAwarded.toLocaleString()} Coins
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-emerald-300 hidden sm:flex items-center gap-1 mr-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Added to Club
              </span>
              {isTenPull && revealedCount < results.length && (
                <button
                  onClick={() => setRevealedCount(results.length)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Reveal All
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Cards Area */}
          {!isTenPull ? (
            <div className="flex flex-col items-center justify-center py-3 animate-in zoom-in duration-300">
              <div className="flex items-center gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded text-[11px] font-black uppercase tracking-wider border ${
                    results[0].pool === 'A'
                      ? 'bg-gradient-to-r from-emerald-500/25 to-fuchsia-500/25 border-emerald-300 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.45)]'
                      : results[0].pool === 'B'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.35)]'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
                  }`}
                >
                  Pool {results[0].pool}
                  {results[0].pool === 'A' ? ' · SHAPESHIFTER' : ''}
                  {results[0].isPity ? ' · PITY GUARANTEE' : ''}
                </span>
              </div>

              <div className="scale-105 my-1">
                <PlayerCard player={results[0].player} size="lg" />
              </div>

              <p className="text-xs text-slate-300 mt-3 text-center">
                {results[0].player.name} ({results[0].player.position} · {results[0].player.ovr} OVR) &amp; +10,000 Coins added to your club!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 py-1">
              {results.map((item, idx) => {
                const isRevealed = idx < revealedCount;
                const poolRing =
                  item.pool === 'A'
                    ? 'ring-2 ring-emerald-400 shadow-[0_0_26px_rgba(16,185,129,0.5),0_0_32px_rgba(217,70,239,0.35)]'
                    : item.pool === 'B'
                    ? 'ring-2 ring-cyan-400 shadow-[0_0_18px_rgba(6,182,212,0.35)]'
                    : '';

                return (
                  <div
                    key={item.instanceId}
                    onClick={() => {
                      if (!isRevealed) setRevealedCount(results.length);
                    }}
                    className={`flex flex-col items-center transition-all duration-300 ${
                      isRevealed ? 'opacity-100 scale-100' : 'opacity-40 scale-95 cursor-pointer'
                    }`}
                  >
                    {isRevealed ? (
                      <div className={`relative rounded-2xl ${poolRing}`}>
                        <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border ${
                              item.pool === 'A'
                                ? 'bg-gradient-to-r from-emerald-400 to-fuchsia-400 text-slate-950 border-emerald-200'
                                : item.pool === 'B'
                                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                : 'bg-slate-800 text-slate-300 border-slate-600'
                            }`}
                          >
                            Pool {item.pool}
                            {item.isPity ? ' · PITY' : ''}
                          </span>
                        </div>
                        <div className="scale-[0.88] origin-center">
                          <PlayerCard player={item.player} size="sm" />
                        </div>
                      </div>
                    ) : (
                      <div className="w-28 h-40 rounded-2xl bg-slate-900 border border-slate-700 flex flex-col items-center justify-center">
                        <Flame className="w-6 h-6 text-slate-500" />
                        <span className="text-[10px] font-bold text-slate-400 mt-1">DRAFT #{idx + 1}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Footer Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10">
            <button
              onClick={() => onOpenExchangeWithIds(exchangeableIds)}
              className="px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
              Exchange Pulled Cards
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {canDraftAgain && (
                <button
                  onClick={() => onDraftAgain(isTenPull ? 10 : 1)}
                  className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-black text-emerald-200 uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isTenPull ? '10x Draft Again' : '1x Draft Again'}
                </button>
              )}
              <button
                onClick={onClose}
                className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-fuchsia-400 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
