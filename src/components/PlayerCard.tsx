import React from 'react';
import { Player, Rarity } from '../types';
import { getRankTierInfo, getRankedPlayer } from '../utils/teamOvr';
import { getPlayerPlayStyles, PLAYSTYLE_DEFINITIONS } from '../data/playStyles';
import { PlayerPortrait } from './PlayerPortrait';

interface RankGemBadgeProps {
  rank?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const RankGemBadge: React.FC<RankGemBadgeProps> = ({ rank = 0, size = 'sm' }) => {
  if (!rank || rank <= 0) return null;
  const info = getRankTierInfo(rank);

  const boxSize = {
    xs: 'w-3.5 h-3.5 text-[7px]',
    sm: 'w-4.5 h-4.5 text-[9px]',
    md: 'w-5 h-5 text-[10px]',
    lg: 'w-6 h-6 text-[11px]',
  }[size];

  return (
    <div
      title={`Rank ${info.rank} (${info.label}) · +${info.rank} OVR, +${info.rank * 4} All Stats`}
      className={`inline-flex items-center justify-center rotate-45 rounded-[3px] border ${boxSize} ${info.gemBg} ${info.gemBorder} ${info.gemGlow} shrink-0`}
    >
      <span className="-rotate-45 font-black font-mono leading-none text-slate-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]">
        {info.rank}
      </span>
    </div>
  );
};

interface PlayerCardProps {
  player: Player;
  rank?: number;
  level?: number;
  playstyleLevels?: import('../types').PlayStyleLevelsMap;
  onClick?: () => void;
  isSelected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  actionLabel?: string;
  onAction?: () => void;
  priority?: number;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  rank = 0,
  level = 1,
  playstyleLevels,
  onClick,
  isSelected = false,
  size = 'md',
  actionLabel,
  onAction,
  priority = 1,
}) => {
  const safeRank = Math.max(0, Math.min(5, Math.floor(rank || 0)));
  const effectivePlayer = getRankedPlayer(player, safeRank, level);
  const rankInfo = getRankTierInfo(safeRank);
  const playStyles = getPlayerPlayStyles(player, playstyleLevels);

  const getRarityStyles = (rarity: Rarity) => {
    switch (rarity) {
      case 'Shapeshifter':
        return {
          bg: 'bg-gradient-to-br from-emerald-500/35 via-[#071318] to-fuchsia-600/40',
          border:
            'border-emerald-400/90 shadow-[0_0_24px_rgba(16,185,129,0.45),0_0_18px_rgba(217,70,239,0.45)]',
          badge:
            'bg-gradient-to-r from-emerald-400 via-teal-300 to-fuchsia-500 text-slate-950 shadow-[0_0_10px_rgba(217,70,239,0.5)]',
          text: 'text-emerald-200',
          accent: '#10b981',
        };
      case 'Icon':
        return {
          bg: 'bg-gradient-to-b from-amber-500/30 via-slate-900 to-amber-950/80',
          border: 'border-amber-400/80 shadow-[0_0_20px_rgba(251,191,36,0.3)]',
          badge: 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950',
          text: 'text-amber-200',
          accent: '#fbbf24',
        };
      case 'TOTY':
        return {
          bg: 'bg-gradient-to-b from-cyan-500/30 via-slate-900 to-blue-950/80',
          border: 'border-cyan-400/80 shadow-[0_0_20px_rgba(6,182,212,0.3)]',
          badge: 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950',
          text: 'text-cyan-200',
          accent: '#06b6d4',
        };
      case 'UCL':
        return {
          bg: 'bg-gradient-to-b from-indigo-600/30 via-slate-900 to-purple-950/80',
          border: 'border-indigo-400/80 shadow-[0_0_20px_rgba(99,102,241,0.3)]',
          badge: 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white',
          text: 'text-indigo-200',
          accent: '#6366f1',
        };
      case 'Heroes':
        return {
          bg: 'bg-gradient-to-b from-red-600/30 via-slate-900 to-amber-950/80',
          border: 'border-red-500/80 shadow-[0_0_20px_rgba(239,68,68,0.3)]',
          badge: 'bg-gradient-to-r from-red-500 to-amber-500 text-white',
          text: 'text-red-200',
          accent: '#ef4444',
        };
      default:
        return {
          bg: 'bg-gradient-to-b from-slate-700/30 via-slate-900 to-slate-950/90',
          border: 'border-slate-500/60 shadow-[0_0_15px_rgba(148,163,184,0.15)]',
          badge: 'bg-gradient-to-r from-slate-300 to-slate-400 text-slate-950',
          text: 'text-slate-200',
          accent: '#94a3b8',
        };
    }
  };

  const style = getRarityStyles(player.rarity);

  const sizeClasses = {
    sm: 'w-30 min-h-[200px] p-1.5 text-xs',
    md: 'w-38 min-h-[250px] p-2 text-xs',
    lg: 'w-48 min-h-[315px] p-2.5 text-sm',
  }[size];

  return (
    <div
      onClick={onClick}
      className={`relative rounded-2xl border ${style.bg} ${style.border} ${sizeClasses} flex flex-col justify-between transition-all duration-300 cursor-pointer select-none overflow-hidden ${
        isSelected
          ? 'ring-2 ring-amber-400 scale-105 shadow-[0_0_25px_rgba(251,191,36,0.5)]'
          : 'hover:scale-102 hover:border-opacity-100'
      }`}
    >
      {/* Electric Neon-Emerald & Magenta Shapeshifter Morphing Aura */}
      {player.rarity === 'Shapeshifter' && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 -left-6 w-24 h-24 rounded-full bg-emerald-400/30 blur-xl animate-pulse z-0"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/3 -right-6 w-24 h-24 rounded-full bg-fuchsia-500/30 blur-xl animate-pulse z-0"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-fuchsia-400/50 z-20"
          />
        </>
      )}

      {/* Top Details: OVR, Position, Rarity */}
      <div className="w-full flex items-start justify-between relative z-20 px-1 pt-1">
        <div className="flex flex-col">
          <span
            className={`text-base font-extrabold font-mono tracking-tight leading-none ${
              safeRank > 0 ? rankInfo.textColor : 'text-white'
            }`}
          >
            {effectivePlayer.ovr}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 mt-0.5">
            {player.position}
          </span>
        </div>
        <div
          className={`px-1.5 py-0.5 rounded font-extrabold uppercase ${
            player.rarity === 'Shapeshifter'
              ? 'text-[7px] tracking-tight'
              : 'text-[8px] tracking-wider'
          } ${style.badge}`}
        >
          {player.rarity === 'Shapeshifter' ? 'SHAPESHIFT' : player.rarity}
        </div>
      </div>

      {/* Dedicated Upper Portrait Zone (h-[58%]) */}
      <div className="relative w-full h-[58%] min-h-[96px] overflow-hidden flex items-end justify-center z-10 my-0.5">
        <PlayerPortrait player={player} size={size} priority={priority} className="w-full h-full" />
        <div className="absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-black/90 to-transparent pointer-events-none z-10" />
      </div>

      {/* Dedicated Lower Nameplate & Stats Zone (h-[42%] with Solid Gradient Backdrop) */}
      <div className="relative z-20 w-full mt-auto px-1.5 pt-1.5 pb-1.5 bg-gradient-to-t from-black/95 via-black/85 to-transparent flex flex-col items-center rounded-b-xl">
        <div className="text-center w-full mb-1">
          <h4 className="font-bold uppercase tracking-tight text-white text-xs truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {player.shortName}
          </h4>
          <span className="text-[9px] text-slate-400 truncate block">
            {player.club}
          </span>
        </div>

        {/* Stats Grid */}
        {(() => {
          const isShapeshifterGk = player.rarity === 'Shapeshifter' && player.position === 'GK';
          return (
            <div className="w-full grid grid-cols-3 gap-1 bg-black/50 p-1.5 rounded-lg border border-white/5 text-[9px] font-mono text-slate-300 text-center">
              <div>
                <span className="text-slate-500 font-bold">{isShapeshifterGk ? 'DIV' : 'PAC'}</span>{' '}
                {effectivePlayer.pace}
              </div>
              <div>
                <span className="text-slate-500 font-bold">{isShapeshifterGk ? 'KIC' : 'SHO'}</span>{' '}
                {effectivePlayer.shooting}
              </div>
              <div>
                <span className="text-slate-500 font-bold">{isShapeshifterGk ? 'POS' : 'PAS'}</span>{' '}
                {effectivePlayer.passing}
              </div>
              <div>
                <span className="text-slate-500 font-bold">{isShapeshifterGk ? 'HAN' : 'DRI'}</span>{' '}
                {effectivePlayer.dribbling}
              </div>
              <div>
                <span className="text-slate-500 font-bold">{isShapeshifterGk ? 'REF' : 'DEF'}</span>{' '}
                {effectivePlayer.defending}
              </div>
              <div>
                <span className="text-slate-500 font-bold">PHY</span> {effectivePlayer.physical}
              </div>
            </div>
          );
        })()}

        {/* Silver / Golden Diamond PlayStyle+ Badges */}
        {playStyles.length > 0 && (
          <div className="w-full flex flex-wrap items-center justify-center gap-1 mt-1">
            {playStyles.map((ps) => {
              const def = PLAYSTYLE_DEFINITIONS[ps.id];
              const isGold = ps.tier === 'gold';
              return (
                <div
                  key={ps.id}
                  title={`${isGold ? def.plusName : def.name}: ${isGold ? def.goldSummary : def.silverSummary}`}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[8px] font-black tracking-tight leading-none ${
                    isGold
                      ? 'bg-gradient-to-b from-amber-300/30 via-amber-500/25 to-yellow-600/35 border-amber-300 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                      : 'bg-slate-800/90 border-slate-400/50 text-slate-200'
                  }`}
                >
                  {isGold ? (
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 inline-flex items-center justify-center rotate-45 rounded-[2px] bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-600 border border-yellow-100 shadow-[0_0_6px_rgba(251,191,36,0.85)] shrink-0"
                    >
                      <span className="-rotate-45 text-[6px] text-slate-950 font-black leading-none">+</span>
                    </span>
                  ) : (
                    <span aria-hidden="true">{def.badgeIcon}</span>
                  )}
                  <span>
                    {def.shortLabel}
                    {isGold ? '+' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Optional action button */}
        {actionLabel && onAction && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAction();
            }}
            className="mt-1.5 w-full py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[10px] rounded-md transition-colors shadow-sm"
          >
            {actionLabel}
          </button>
        )}

        {/* FC Mobile Rank Gem Badge */}
        {safeRank > 0 && (
          <div className="mt-1 flex items-center justify-center">
            <RankGemBadge rank={safeRank} size={size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm'} />
          </div>
        )}
      </div>
    </div>
  );
};
