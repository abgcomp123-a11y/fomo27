import React, { useState } from 'react';
import { Player } from '../types';
import { PlayerCard } from './PlayerCard';
import { Sparkles, X, Flame, Cpu } from 'lucide-react';

interface PackOpeningModalProps {
  packName: string;
  players: Player[];
  bonusShards?: number;
  onClose: () => void;
}

export const PackOpeningModal: React.FC<PackOpeningModalProps> = ({
  packName,
  players,
  bonusShards,
  onClose
}) => {
  const [revealed, setRevealed] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentPlayer = players[currentIndex];
  const isWalkout = currentPlayer && currentPlayer.ovr >= 122;

  const handleNext = () => {
    if (currentIndex < players.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setRevealed(false);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex flex-col items-center justify-center p-4">
      {/* Background neon flares */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl opacity-30 ${
          isWalkout ? 'bg-amber-500 animate-pulse' : 'bg-cyan-500'
        }`} />
      </div>

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <span className="text-xs uppercase font-extrabold tracking-widest text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30">
              {packName}
            </span>
            {bonusShards && bonusShards > 0 && (
              <span className="text-xs uppercase font-extrabold tracking-wider text-blue-300 bg-blue-500/15 px-3 py-1 rounded-full border border-blue-400/40 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-blue-400" /> +{bonusShards} Shards
              </span>
            )}
          </div>
          <h2 className="text-2xl font-black text-white mt-2 flex items-center justify-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-400 animate-spin" />
            PACK OPENING
          </h2>
        </div>

        {!revealed ? (
          <div
            onClick={() => setRevealed(true)}
            className="w-64 h-96 rounded-3xl bg-gradient-to-b from-slate-800 via-slate-900 to-black border-2 border-amber-500/60 shadow-[0_0_50px_rgba(251,191,36,0.3)] flex flex-col items-center justify-center cursor-pointer transform hover:scale-105 transition-all group"
          >
            <div className="w-24 h-24 rounded-full bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-4 group-hover:animate-ping">
              <Flame className="w-12 h-12 text-amber-400" />
            </div>
            <p className="text-amber-300 font-black tracking-wider text-sm">TAP TO REVEAL</p>
            <span className="text-[10px] text-slate-400 mt-1">Player Card #{currentIndex + 1} of {players.length}</span>
          </div>
        ) : (
          <div className="flex flex-col items-center animate-in fade-in zoom-in duration-300">
            {isWalkout && (
              <div className="mb-3 bg-amber-500/20 border border-amber-400 text-amber-300 px-4 py-1 rounded-full text-xs font-black tracking-widest animate-bounce flex items-center gap-1.5 shadow-[0_0_20px_rgba(251,191,36,0.5)]">
                <Sparkles className="w-4 h-4" /> LEGENDARY WALKOUT!
              </div>
            )}
            
            <div className="scale-125 my-4">
              <PlayerCard player={currentPlayer} size="lg" />
            </div>

            <button
              onClick={handleNext}
              className="mt-6 w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm rounded-xl shadow-[0_0_20px_rgba(251,191,36,0.4)] hover:brightness-110 transition-all uppercase tracking-wider"
            >
              {currentIndex < players.length - 1 ? 'Next Card' : 'Claim to Inventory'}
            </button>
          </div>
        )}

        <button
          onClick={onClose}
          className="absolute top-0 right-0 p-2 text-slate-400 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
