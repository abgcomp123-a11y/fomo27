import React, { useState } from 'react';
import { ShoppingBag, Coins, Gem, Flame, Cpu, Ticket } from 'lucide-react';

interface StoreScreenProps {
  coins: number;
  gems: number;
  onOpenPack: (packName: string, costType: 'coins' | 'gems', costAmount: number, guaranteedOvr: number) => void;
  onBuyVouchers: (costGems: number, count: number) => void;
}

export const StoreScreen: React.FC<StoreScreenProps> = ({ coins, gems, onOpenPack, onBuyVouchers }) => {
  const [notice, setNotice] = useState<string | null>(null);

  const packs = [
    {
      id: 'v1',
      name: 'Draft Voucher Bundle',
      description: 'Purchasable Draft Voucher for entering Division Rivals H2H & VSA tournaments',
      costType: 'gems' as const,
      costAmount: 2000,
      guaranteedOvr: 0,
      bonusShards: 0,
      isVoucherPurchase: true,
      color: 'from-emerald-950/70 via-slate-900 to-slate-900 border-emerald-500/60'
    },
    {
      id: 'p1',
      name: 'Daily Free Pack',
      description: 'Contains 1 random player (118+ OVR)',
      costType: 'coins' as const,
      costAmount: 0,
      guaranteedOvr: 118,
      bonusShards: 10,
      color: 'from-slate-800 to-slate-900 border-slate-600'
    },
    {
      id: 'p2',
      name: 'TOTY Mega Pack',
      description: 'Contains 3 players with high chance of 122+ TOTY & UCL stars',
      costType: 'gems' as const,
      costAmount: 500,
      guaranteedOvr: 120,
      bonusShards: 25,
      color: 'from-cyan-950/60 via-slate-900 to-slate-900 border-cyan-500/50'
    },
    {
      id: 'p3',
      name: 'Icon Prime Pack',
      description: 'Guaranteed 124 OVR Icon Legend (Pelé, Zidane, R9)',
      costType: 'gems' as const,
      costAmount: 1500,
      guaranteedOvr: 124,
      bonusShards: 30,
      color: 'from-amber-950/60 via-slate-900 to-slate-900 border-amber-500/60'
    },
    {
      id: 'p4',
      name: 'Ultimate Coin Pack',
      description: 'Contains 2 elite players guaranteed 122+ OVR',
      costType: 'coins' as const,
      costAmount: 100000,
      guaranteedOvr: 122,
      bonusShards: 20,
      color: 'from-yellow-950/60 via-slate-900 to-slate-900 border-yellow-500/50'
    }
  ];

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 pb-28 flex flex-col gap-4 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-cyan-400" /> STORE
        </h2>
        <div className="flex items-center gap-3">
          {notice && (
            <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/35 px-3 py-1 rounded-lg">
              {notice}
            </span>
          )}
          <span className="text-xs text-slate-400 font-semibold">Packs &amp; Bundles (+Bonus Event Shards)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-auto">
        {packs.map((pack) => {
          const canAfford = pack.costType === 'coins' ? coins >= pack.costAmount : gems >= pack.costAmount;
          return (
            <div
              key={pack.id}
              className={`rounded-2xl bg-gradient-to-r ${pack.color} border px-5 py-3 flex flex-col justify-between shadow-xl`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {pack.isVoucherPurchase ? (
                      <span className="text-[9px] uppercase font-extrabold text-emerald-300 tracking-wider bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/40 flex items-center gap-1">
                        <Ticket className="w-2.5 h-2.5" /> +1 Draft Voucher
                      </span>
                    ) : (
                      <span className="text-[9px] uppercase font-extrabold text-amber-400 tracking-wider bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30">
                        Guaranteed {pack.guaranteedOvr}+ OVR
                      </span>
                    )}
                    {!pack.isVoucherPurchase && pack.bonusShards > 0 && (
                      <span className="text-[9px] uppercase font-extrabold text-blue-300 tracking-wider bg-blue-500/15 px-2 py-0.5 rounded-full border border-blue-400/30 flex items-center gap-1">
                        <Cpu className="w-2.5 h-2.5" /> +{pack.bonusShards} Shards
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-black text-white mt-1.5">{pack.name}</h3>
                  <p className="text-[11px] text-slate-300 mt-0.5">{pack.description}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                  {pack.isVoucherPurchase ? (
                    <Ticket className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Flame className="w-5 h-5 text-amber-400" />
                  )}
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-mono font-bold text-xs">
                  {pack.costType === 'coins' ? (
                    <div className="flex items-center gap-1 text-amber-400">
                      <Coins className="w-3.5 h-3.5" />
                      <span>{pack.costAmount === 0 ? 'FREE' : pack.costAmount.toLocaleString()}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-cyan-400">
                      <Gem className="w-3.5 h-3.5" />
                      <span>{pack.costAmount.toLocaleString()}</span>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (canAfford) {
                      setNotice(null);
                      if (pack.isVoucherPurchase) {
                        onBuyVouchers(pack.costAmount, 1);
                        setNotice('Successfully purchased +1 Draft Voucher for 2,000 Gems!');
                      } else {
                        onOpenPack(pack.name, pack.costType, pack.costAmount, pack.guaranteedOvr);
                      }
                    } else {
                      setNotice(`Not enough ${pack.costType}!`);
                    }
                  }}
                  className={`px-4 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-wider transition-all shadow-md ${
                    canAfford
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 hover:brightness-110 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {pack.isVoucherPurchase ? 'Buy Voucher' : 'Open Pack'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
