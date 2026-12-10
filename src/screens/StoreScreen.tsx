import React, { useEffect, useState } from 'react';
import { ShoppingBag, Coins, Gem, Flame, Cpu, Ticket, Snowflake, Clock, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { BADGE_STORE_EXPIRES_AT, CLUB_BADGES, SignatureBoxProgress, WINTER_BADGE_ID } from '../types';
import { getNextSignatureDraftCost, YASHIN_SIGNATURE_BOX_SLOTS } from '../utils/signatureBox';

interface StoreScreenProps {
  coins: number;
  gems: number;
  fomoPoints?: number;
  ownedBadges?: string[];
  equippedBadgeId?: string | null;
  signatureBoxProgress?: SignatureBoxProgress;
  onOpenSignatureBox?: () => void;
  onOpenPack: (packName: string, costType: 'coins' | 'gems', costAmount: number, guaranteedOvr: number) => void;
  onBuyVouchers: (costGems: number, count: number) => void;
  onBuyBadge?: (badgeId: string, costFp: number) => void;
  onEquipBadge?: (badgeId: string | null) => void;
}

function formatBadgeCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return '0d 0h';
  const totalSeconds = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h ${mins}m`;
}

export const StoreScreen: React.FC<StoreScreenProps> = ({
  coins,
  gems,
  fomoPoints = 0,
  ownedBadges = [],
  equippedBadgeId = null,
  signatureBoxProgress,
  onOpenSignatureBox,
  onOpenPack,
  onBuyVouchers,
  onBuyBadge,
  onEquipBadge,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const winterBadge = CLUB_BADGES[WINTER_BADGE_ID];
  const msRemaining = Math.max(0, BADGE_STORE_EXPIRES_AT - nowTs);
  const isBadgeExpired = nowTs >= BADGE_STORE_EXPIRES_AT;
  const ownsWinterBadge = ownedBadges.includes(WINTER_BADGE_ID);
  const isWinterEquipped = equippedBadgeId === WINTER_BADGE_ID;
  const canAffordWinterBadge = fomoPoints >= winterBadge.costFp;
  const sigClaimedCount = signatureBoxProgress?.claimedSlotIds?.length ?? 0;
  const sigTotalSlots = YASHIN_SIGNATURE_BOX_SLOTS.length;
  const sigNextCost = getNextSignatureDraftCost(sigClaimedCount);

  const packs = [
    {
      id: 'v1',
      name: 'Draft Voucher Bundle',
      description: 'Purchasable Draft Voucher for entering Division Rivals H2H & VSA tournaments',
      costType: 'gems' as const,
      costAmount: 500,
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
      costAmount: 1000000,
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
        <div className="flex items-center gap-3 flex-wrap">
          {notice && (
            <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/35 px-3 py-1 rounded-lg">
              {notice}
            </span>
          )}
          <span className="text-xs text-slate-400 font-semibold">Packs, Bundles &amp; Season 1 Club Badge</span>
        </div>
      </div>

      {/* ❄️ Exclusive Season 1 Club Badge (200 FP — Limited 35-Day Store Showcase) */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#071a2d] via-[#0b2642] to-[#081326] border-2 border-cyan-400/70 p-4 sm:p-5 shadow-[0_0_38px_rgba(34,211,238,0.28)]">
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-cyan-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            {/* Custom Frosty Cyan/Ice-Blue Shield with Glowing Snowflake */}
            <div className="relative shrink-0 flex items-center justify-center w-24 h-28">
              <div className="absolute inset-0 bg-cyan-400/30 blur-xl rounded-full animate-pulse" />
              <svg viewBox="0 0 100 115" className="relative w-24 h-28 drop-shadow-[0_0_16px_rgba(34,211,238,0.75)]">
                <defs>
                  <linearGradient id="winterShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#67e8f9" />
                    <stop offset="50%" stopColor="#0ea5e9" />
                    <stop offset="100%" stopColor="#1e3a8a" />
                  </linearGradient>
                  <linearGradient id="winterBorderGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ecfeff" />
                    <stop offset="100%" stopColor="#22d3ee" />
                  </linearGradient>
                </defs>
                <path
                  d="M50 4 L92 18 V54 C92 82 72 101 50 111 C28 101 8 82 8 54 V18 Z"
                  fill="url(#winterShieldGrad)"
                  stroke="url(#winterBorderGrad)"
                  strokeWidth="4"
                />
                <path
                  d="M50 13 L83 24 V53 C83 76 67 92 50 100 C33 92 17 76 17 53 V24 Z"
                  fill="rgba(8, 25, 48, 0.45)"
                  stroke="rgba(165, 243, 252, 0.55)"
                  strokeWidth="1.5"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center pb-1">
                <Snowflake className="w-10 h-10 text-cyan-100 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]" />
              </div>
              <span className="absolute -bottom-1 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black text-[9px] uppercase tracking-widest shadow-md">
                Season 1
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/60 text-cyan-200 text-[10px] font-black uppercase tracking-wider">
                  <Sparkles className="w-3 h-3 text-cyan-300" />
                  ❄️ Exclusive Season 1 Club Badge ({winterBadge.costFp} FP)
                </span>
                {isBadgeExpired ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[10px] font-black uppercase tracking-wider">
                    <Lock className="w-3 h-3" /> LEFT STORE — SEASON 1 EXCLUSIVE
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-black tracking-wide">
                    <Clock className="w-3 h-3 text-amber-300" />
                    ⏳ Leaving Store in {formatBadgeCountdown(msRemaining)}!
                  </span>
                )}
              </div>

              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center justify-center sm:justify-start gap-2">
                <span>❄️ {winterBadge.name}</span>
              </h3>
              <p className="text-xs sm:text-sm text-cyan-100/90 max-w-xl">
                Season 1 Limited-Time Club Badge. Active in your Club for 35 days before leaving both the Store and Clubs when Season 1 ends!
              </p>

              {/* Perk Pills */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
                <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[11px] font-black">
                  +{winterBadge.ovrBonus} Team OVR
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[11px] font-black">
                  +{winterBadge.paceBonus} PACE (Starting XI)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 text-[11px] font-black">
                  +{winterBadge.dribblingBonus} DRIBBLING (Starting XI)
                </span>
              </div>
            </div>
          </div>

          {/* Right Action Column */}
          <div className="flex flex-col items-center md:items-end gap-2 shrink-0 w-full md:w-auto">
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-orange-200 bg-slate-950/80 border border-orange-500/40 px-3 py-1 rounded-xl">
              <span>🔥 Your Balance:</span>
              <span className="text-orange-300 font-black">{fomoPoints.toLocaleString()} FP</span>
            </div>

            {isBadgeExpired ? (
              <div className="px-4 py-2.5 rounded-xl bg-slate-900/90 border border-rose-500/40 text-rose-300 text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                LEFT STORE &amp; CLUB — SEASON 1 ENDED
              </div>
            ) : ownsWinterBadge ? (
              <div className="flex flex-col items-center md:items-end gap-1.5 w-full md:w-auto">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" /> Owned in Club (Season 1 Active)
                </span>
                {onEquipBadge && (
                  <button
                    type="button"
                    onClick={() => {
                      onEquipBadge(isWinterEquipped ? null : WINTER_BADGE_ID);
                      setNotice(
                        isWinterEquipped
                          ? 'Unequipped Winter Badge.'
                          : '❄️ Equipped Winter Badge! +2 Team OVR, +4 PACE & +3 DRIBBLING active!'
                      );
                    }}
                    className={`w-full md:w-auto px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer ${
                      isWinterEquipped
                        ? 'bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-400/60'
                        : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 text-slate-950 hover:brightness-110 shadow-[0_0_20px_rgba(34,211,238,0.5)]'
                    }`}
                  >
                    {isWinterEquipped ? 'Equipped ✓ (Tap to Unequip)' : 'Equip Winter Badge ❄️'}
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                disabled={!canAffordWinterBadge}
                onClick={() => {
                  if (!canAffordWinterBadge) {
                    setNotice('Not enough FOMO Points! Earn +100 FP every 6 Stars in Division Rivals.');
                    return;
                  }
                  if (onBuyBadge) {
                    onBuyBadge(WINTER_BADGE_ID, winterBadge.costFp);
                    setNotice('❄️ Unlocked & Equipped Winter Badge! +2 Team OVR & +4 PAC / +3 DRI active!');
                  }
                }}
                className={`w-full md:w-auto px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                  canAffordWinterBadge
                    ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 hover:brightness-110 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.55)] cursor-pointer active:scale-95'
                    : 'bg-slate-800/90 text-slate-400 border border-slate-700 cursor-not-allowed'
                }`}
              >
                <span>🔥 Unlock for {winterBadge.costFp} FP</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 🕷️ Signature Box #1: 124 OVR Lev Yashin ("The Black Spider") */}
      {onOpenSignatureBox && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#191105] via-[#0e1526] to-[#080d18] border-2 border-amber-400/70 p-4 sm:p-5 shadow-[0_0_32px_rgba(251,191,36,0.2)]">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-amber-400/12 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 text-center sm:text-left flex-col sm:flex-row">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/25 via-slate-900 to-black border border-amber-400/70 flex flex-col items-center justify-center shrink-0 shadow-[0_0_18px_rgba(251,191,36,0.3)]">
                <span className="text-2xl leading-none">🕷️</span>
                <span className="text-[10px] font-black font-mono text-amber-300 mt-0.5">124 GK</span>
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-black uppercase tracking-wider">
                    Signature Box #1 · Exclusive
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-[10px] font-black font-mono">
                    {sigClaimedCount}/{sigTotalSlots} Claimed
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-white mt-1">
                  124 OVR Lev Yashin — &quot;The Black Spider&quot;
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  One-time-only 10-reward FOMO Points Box (0 → 90 FP step-up). Guaranteed Lev Yashin within 10 drafts — never available in Packs, Market, or Star Signings!
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center md:items-end gap-1.5 shrink-0 w-full md:w-auto">
              <span className="text-[11px] font-mono font-black text-amber-300">
                {sigNextCost === 0
                  ? 'Draw #1: FREE (0 FP)!'
                  : sigNextCost === null
                    ? 'ALL 10 REWARDS CLAIMED ✓'
                    : `Next Draft: ${sigNextCost} 🔥 FP`}
              </span>
              <button
                type="button"
                onClick={onOpenSignatureBox}
                className="w-full md:w-auto px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(251,191,36,0.4)] transition-all cursor-pointer active:scale-95"
              >
                {sigNextCost === null ? 'View Completed Box ✓' : 'Open Signature Box'}
              </button>
            </div>
          </div>
        </div>
      )}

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
                        setNotice('Successfully purchased +1 Draft Voucher for 500 Gems!');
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
