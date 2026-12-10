import React, { useState } from 'react';
import { X, Zap, ArrowUpCircle, CircleDollarSign, Gem, Crown, Check } from 'lucide-react';

interface OwnerStudioModalProps {
  username: string;
  playstylePoints: number;
  fomoPoints?: number;
  rankUpPoints: number;
  coins: number;
  gems: number;
  onGrantPp: (amount: number) => void;
  onGrantFp?: (amount: number) => void;
  onGrantRankUp?: (amount: number) => void;
  onGrantCoins?: (amount: number) => void;
  onGrantGems?: (amount: number) => void;
  onClose: () => void;
}

export const OwnerStudioModal: React.FC<OwnerStudioModalProps> = ({
  username,
  playstylePoints,
  fomoPoints = 0,
  rankUpPoints,
  coins,
  gems,
  onGrantPp,
  onGrantFp,
  onGrantRankUp,
  onGrantCoins,
  onGrantGems,
  onClose,
}) => {
  const [grantedMsg, setGrantedMsg] = useState<string | null>(null);

  const handleGrant = (label: string, fn: () => void) => {
    fn();
    setGrantedMsg(`Granted ${label}`);
    window.setTimeout(() => setGrantedMsg(null), 2000);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/85 backdrop-blur-md overflow-y-auto [-webkit-overflow-scrolling:touch] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[94vw] max-w-md bg-[#0b1222] border border-amber-400/50 rounded-3xl p-5 shadow-[0_0_50px_rgba(251,191,36,0.22)] flex flex-col gap-4 text-white"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white uppercase tracking-wide">
                Owner Studio
              </h3>
              <p className="text-[11px] text-amber-300 font-semibold">
                Club Owner · {username}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {grantedMsg && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{grantedMsg}</span>
          </div>
        )}

        {/* Current Owner Balances */}
        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          <div className="rounded-xl bg-slate-950/90 border border-orange-500/50 px-3 py-2 flex items-center justify-between col-span-2">
            <span className="text-slate-300 font-sans font-bold flex items-center gap-1.5">
              <span>🔥</span> FOMO Points (FP)
            </span>
            <span className="font-black text-orange-200 tabular-nums">{fomoPoints.toLocaleString()} FP</span>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-yellow-400/40 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400 font-sans font-bold">PlayStyle Pts</span>
            <span className="font-black text-yellow-300 tabular-nums">⚡ {playstylePoints.toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-purple-400/40 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400 font-sans font-bold">Rank-Up Pts</span>
            <span className="font-black text-purple-300 tabular-nums">{rankUpPoints.toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-amber-500/30 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400 font-sans font-bold">Coins</span>
            <span className="font-black text-amber-300 tabular-nums">{coins.toLocaleString()}</span>
          </div>
          <div className="rounded-xl bg-slate-950/90 border border-red-500/30 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-400 font-sans font-bold">Gems</span>
            <span className="font-black text-red-300 tabular-nums">{gems.toLocaleString()}</span>
          </div>
        </div>

        {/* Grant Actions */}
        <div className="flex flex-col gap-2.5">
          {onGrantFp && (
            <button
              type="button"
              onClick={() => handleGrant('+500 FOMO Points (FP)', () => onGrantFp(500))}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-orange-500 via-red-500 to-amber-500 hover:brightness-110 text-white font-black text-xs uppercase tracking-wider shadow-[0_0_22px_rgba(249,115,22,0.45)] flex items-center justify-between transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <span className="text-sm">🔥</span>
                Grant FOMO Points
              </span>
              <span className="font-mono bg-black/25 px-2.5 py-0.5 rounded-lg text-orange-200">+500 FP</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleGrant('+500 PP to Club', () => onGrantPp(500))}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_0_18px_rgba(250,204,21,0.35)] flex items-center justify-between transition-all cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Zap className="w-4 h-4 fill-slate-950" />
              Grant PlayStyle Points
            </span>
            <span className="font-mono bg-black/15 px-2.5 py-0.5 rounded-lg">+500 PP</span>
          </button>

          {onGrantRankUp && (
            <button
              type="button"
              onClick={() => handleGrant('+500 Rank-Up Points', () => onGrantRankUp(500))}
              className="w-full py-2.5 px-4 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 font-black text-xs uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ArrowUpCircle className="w-4 h-4 text-purple-300" />
                Grant Rank-Up Points
              </span>
              <span className="font-mono">+500 Pts</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            {onGrantCoins && (
              <button
                type="button"
                onClick={() => handleGrant('+250,000 Coins', () => onGrantCoins(250000))}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CircleDollarSign className="w-3.5 h-3.5 text-amber-400" />
                +250K Coins
              </button>
            )}
            {onGrantGems && (
              <button
                type="button"
                onClick={() => handleGrant('+1,000 Gems', () => onGrantGems(1000))}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-red-500/40 text-red-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5 text-red-400" />
                +1,000 Gems
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
