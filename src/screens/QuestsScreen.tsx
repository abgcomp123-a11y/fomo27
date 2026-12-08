import React from 'react';
import { Quest } from '../types';
import { Trophy, CheckCircle2, Coins, Gem, Ticket, Cpu, ArrowUpCircle } from 'lucide-react';

interface QuestsScreenProps {
  quests: Quest[];
  onClaimQuest: (questId: string) => void;
}

export const QuestsScreen: React.FC<QuestsScreenProps> = ({ quests, onClaimQuest }) => {
  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 pb-28 flex flex-col gap-4 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" /> QUESTS
        </h2>
        <span className="text-xs text-slate-400 font-semibold">Daily &amp; Weekly Objectives</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-auto">
        {quests.map((quest) => {
          const isComplete = quest.progress >= quest.target;
          const shardBonus = quest.shardReward ?? 50;
          const rankUpBonus = quest.rankUpReward ?? 100;
          return (
            <div
              key={quest.id}
              className={`rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border px-5 py-3 flex flex-col justify-between shadow-xl ${
                quest.claimed ? 'border-slate-800 opacity-60' : isComplete ? 'border-amber-500/60 shadow-[0_0_20px_rgba(251,191,36,0.15)]' : 'border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full ${
                    quest.type === 'daily' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  }`}>
                    {quest.type}
                  </span>
                  <h3 className="text-sm font-black text-white mt-1.5">{quest.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">{quest.description}</p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <div className="flex items-center gap-1 text-xs font-mono font-bold text-amber-400">
                    {quest.rewardType === 'coins' && <Coins className="w-3.5 h-3.5" />}
                    {quest.rewardType === 'gems' && <Gem className="w-3.5 h-3.5 text-cyan-400" />}
                    {quest.rewardType === 'vouchers' && <Ticket className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>+{quest.rewardAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-blue-300 bg-blue-500/15 border border-blue-400/30 px-2 py-0.5 rounded">
                      <Cpu className="w-3 h-3 text-blue-400" />
                      <span>+{shardBonus}</span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-purple-300 bg-purple-500/15 border border-purple-400/30 px-2 py-0.5 rounded">
                      <ArrowUpCircle className="w-3 h-3 text-purple-400" />
                      <span>+{rankUpBonus} Rank-Up</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-mono text-slate-400">
                  Progress: {quest.progress} / {quest.target}
                </span>

                {quest.claimed ? (
                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Claimed
                  </span>
                ) : (
                  <button
                    onClick={() => onClaimQuest(quest.id)}
                    disabled={!isComplete}
                    className={`px-4 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all shadow-md ${
                      isComplete
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Claim
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
