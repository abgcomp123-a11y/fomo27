import React, { useState } from 'react';
import { SignatureBoxProgress } from '../types';
import { PlayerCard } from '../components/PlayerCard';
import {
  DRAFT_COSTS,
  getNextSignatureDraftCost,
  SignatureBoxRewardSlot,
  SignatureDraftOutcome,
  YASHIN_SIGNATURE_BOX_SLOTS,
} from '../utils/signatureBox';
import { LEV_YASHIN_SIGNATURE } from '../data/players';
import {
  ArrowLeft,
  ArrowUpCircle,
  Check,
  Coins,
  Flame,
  Gem,
  Lock,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';

interface SignatureBoxScreenProps {
  fomoPoints: number;
  progress: SignatureBoxProgress;
  onDraftSignatureBox: () => {
    ok: boolean;
    error?: string;
    outcome?: SignatureDraftOutcome;
  };
  onOpenVoucherDraft: () => void;
  onGoToMyClub: () => void;
  onBack: () => void;
}

export const SignatureBoxScreen: React.FC<SignatureBoxScreenProps> = ({
  fomoPoints,
  progress,
  onDraftSignatureBox,
  onOpenVoucherDraft,
  onGoToMyClub,
  onBack,
}) => {
  const [revealOutcome, setRevealOutcome] = useState<SignatureDraftOutcome | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const claimedSet = new Set(progress.claimedSlotIds);
  const claimedCount = claimedSet.size;
  const totalCount = YASHIN_SIGNATURE_BOX_SLOTS.length;
  const allClaimed = claimedCount >= totalCount;
  const nextCost = getNextSignatureDraftCost(claimedCount);
  const canAfford = nextCost !== null && fomoPoints >= nextCost;

  const grandPrizeSlot = YASHIN_SIGNATURE_BOX_SLOTS[0];
  const otherSlots = YASHIN_SIGNATURE_BOX_SLOTS.slice(1);
  const grandPrizeClaimed = claimedSet.has(grandPrizeSlot.id);

  const handleDraftClick = () => {
    if (allClaimed || nextCost === null) return;
    if (fomoPoints < nextCost) {
      setNotice(
        `Need ${(nextCost - fomoPoints).toLocaleString()} more FOMO Points (FP). Claim +100 FP every 6 Division Rivals Stars!`
      );
      return;
    }
    const res = onDraftSignatureBox();
    if (!res.ok || !res.outcome) {
      setNotice(res.error || 'Unable to draft from Signature Box.');
      return;
    }
    setNotice(null);
    setRevealOutcome(res.outcome);
  };

  const renderSlotIcon = (slot: SignatureBoxRewardSlot) => {
    switch (slot.kind) {
      case 'elite_pack':
        return <Sparkles className="w-6 h-6 text-cyan-300" />;
      case 'playstyle_points':
        return <Zap className="w-6 h-6 text-amber-300" />;
      case 'rank_up_points':
        return <ArrowUpCircle className="w-6 h-6 text-purple-300" />;
      case 'coins_gems':
        return (slot.gemsAmount ?? 0) > 0 && (slot.coinsAmount ?? 0) === 0 ? (
          <Gem className="w-6 h-6 text-cyan-300" />
        ) : (
          <Coins className="w-6 h-6 text-amber-300" />
        );
      default:
        return <Trophy className="w-6 h-6 text-amber-300" />;
    }
  };

  const renderClaimedTickOverlay = (large = false) => (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/45 backdrop-blur-[1.5px] rounded-2xl pointer-events-none select-none">
      <div
        className={`${
          large ? 'w-20 h-20 border-4' : 'w-12 h-12 border-2'
        } rounded-full bg-gradient-to-br from-emerald-400 via-amber-300 to-yellow-400 border-white shadow-[0_0_28px_rgba(52,211,153,0.85)] flex items-center justify-center`}
      >
        <Check
          className={`${large ? 'w-11 h-11 stroke-[3.5]' : 'w-7 h-7 stroke-[3.5]'} text-slate-950`}
        />
      </div>
      <span
        className={`mt-2 px-3 py-0.5 rounded-full bg-slate-950/90 border border-emerald-400/80 font-black uppercase tracking-widest text-emerald-300 shadow-lg ${
          large ? 'text-xs' : 'text-[10px]'
        }`}
      >
        CLAIMED
      </span>
    </div>
  );

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 pb-24 flex flex-col gap-3.5 text-white animate-in fade-in duration-300">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-black text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-amber-300">
              <span>🕷️ Signature Box #1</span>
              <span className="text-slate-600">•</span>
              <span>One-Time-Only Guarantee</span>
            </div>
            <h1 className="text-base sm:text-xl font-black text-white tracking-tight truncate">
              124 OVR Lev Yashin (&quot;The Black Spider&quot;)
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-950/75 border border-orange-400/50 text-xs font-mono font-black text-orange-200 tabular-nums">
            <Flame className="w-4 h-4 text-orange-400" />
            <span>{fomoPoints.toLocaleString()} FP</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-amber-400/45 text-xs font-mono font-black text-amber-300 tabular-nums">
            {allClaimed ? 'ALL 10 REWARDS CLAIMED ✓' : `${claimedCount} / ${totalCount} Claimed`}
          </div>
          <button
            type="button"
            onClick={onOpenVoucherDraft}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/45 text-xs font-black text-cyan-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Voucher Draft</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-4 py-2 flex items-center justify-between gap-2 text-xs text-amber-200 shrink-0">
          <span className="font-bold">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded hover:bg-white/10"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Step-Up Draft Price Tracker Strip + Primary Draft Action */}
      <div className="rounded-2xl bg-gradient-to-r from-[#130f0a] via-[#101420] to-[#0a0f1c] border border-amber-500/45 p-3.5 sm:p-4 shadow-[0_0_30px_rgba(245,158,11,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 shrink-0">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
              Step-Up Draft Cost Tracker (10 One-Time Draws · No Duplicates)
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              100% Guaranteed Yashin by Draw #10
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {DRAFT_COSTS.map((cost, idx) => {
              const isPast = idx < claimedCount;
              const isCurrent = !allClaimed && idx === claimedCount;
              return (
                <div
                  key={idx}
                  className={`rounded-lg px-1.5 py-1.5 border text-center font-mono tabular-nums transition-all ${
                    isPast
                      ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300 opacity-75'
                      : isCurrent
                        ? 'bg-amber-500/25 border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400'
                  }`}
                >
                  <span className="block text-[9px] font-bold text-slate-400">#{idx + 1}</span>
                  <span className="block text-[11px] font-black leading-tight mt-0.5">
                    {isPast ? '✓' : cost === 0 ? 'FREE' : `${cost} FP`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 flex flex-col items-stretch lg:items-end gap-1.5">
          {allClaimed ? (
            <div className="px-6 py-3.5 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 text-emerald-200 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.28)]">
              <Check className="w-5 h-5 stroke-[3]" />
              <span>ALL 10 REWARDS CLAIMED ✓</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDraftClick}
              disabled={!canAfford}
              className={`px-6 py-3.5 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                canAfford
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.5)] active:scale-95'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              }`}
            >
              <Flame className={`w-4 h-4 ${canAfford ? 'text-slate-950' : 'text-orange-400'}`} />
              <span>
                {nextCost === 0
                  ? 'FREE DRAFT (0 FP)'
                  : `DRAFT NEXT (${nextCost} FP)`}
              </span>
            </button>
          )}
          {!allClaimed && nextCost !== null && !canAfford && (
            <span className="text-[11px] text-amber-300 font-semibold text-center lg:text-right">
              Need {(nextCost - fomoPoints).toLocaleString()} more FP from Division Rivals
            </span>
          )}
        </div>
      </div>

      {/* Main Content Split: Grand Prize Lev Yashin (Left) + 9 Box Rewards (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Grand Prize Centerpiece: 124 OVR Lev Yashin */}
        <div className="lg:col-span-4 relative rounded-3xl bg-gradient-to-b from-[#1a1307] via-[#0c101b] to-[#06080f] border-2 border-amber-400/75 p-4 sm:p-5 flex flex-col items-center justify-between gap-3 shadow-[0_0_36px_rgba(245,158,11,0.2)] overflow-hidden">
          <div className="w-full flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              {grandPrizeSlot.badgeTag}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-300">
              <Lock className="w-3 h-3" />
              Signature Exclusive
            </span>
          </div>

          <div className={`relative my-1 transition-opacity ${grandPrizeClaimed ? 'opacity-60' : ''}`}>
            <PlayerCard player={LEV_YASHIN_SIGNATURE} size="lg" />
          </div>

          <div className={`w-full text-center space-y-1 transition-opacity ${grandPrizeClaimed ? 'opacity-60' : ''}`}>
            <h2 className="text-base font-black text-white">
              🕷️ Lev Yashin — &quot;The Black Spider&quot;
            </h2>
            <p className="text-xs text-slate-300">
              GK • Soviet Union / Russia • Dynamo Moscow
            </p>
            <p className="text-[11px] font-bold text-amber-200">
              PlayStyles: Anticipate+ (Golden Lv.2) &amp; Bruiser (Silver Lv.1)
            </p>
            <p className="text-[10px] text-slate-400">
              Never appears in Star Signings, Market, or Regular Packs.
            </p>
          </div>

          {grandPrizeClaimed && renderClaimedTickOverlay(true)}
        </div>

        {/* Remaining 9 Box Rewards */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {otherSlots.map((slot) => {
            const isClaimed = claimedSet.has(slot.id);
            return (
              <div
                key={slot.id}
                className={`relative rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 overflow-hidden transition-all ${
                  isClaimed
                    ? 'bg-slate-950/75 border-emerald-500/45'
                    : 'bg-gradient-to-b from-[#0f1628] to-[#080d18] border-slate-700/80 hover:border-amber-400/50'
                }`}
              >
                <div className={`flex flex-col justify-between gap-2 h-full ${isClaimed ? 'opacity-60' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                      {slot.badgeTag}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      Slot #{slot.slotNumber}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 my-1">
                    <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
                      {renderSlotIcon(slot)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-white leading-snug">
                        {slot.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 leading-tight mt-0.5">
                        {slot.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                {isClaimed && renderClaimedTickOverlay(false)}
              </div>
            );
          })}
        </div>
      </div>

      {/* Walkout / Reward Reveal Modal */}
      {revealOutcome && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-lg flex items-center justify-center p-3 sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRevealOutcome(null);
          }}
        >
          <div className="relative w-[94vw] max-w-md max-h-[85dvh] overflow-y-auto [-webkit-overflow-scrolling:touch] rounded-3xl bg-gradient-to-b from-[#1a1308] via-[#0c111e] to-[#05070c] border-2 border-amber-400/80 p-5 sm:p-6 text-center flex flex-col items-center gap-4 shadow-[0_0_70px_rgba(251,191,36,0.4)]">
            <button
              type="button"
              onClick={() => setRevealOutcome(null)}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="Close Reward Reveal"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <span className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                {revealOutcome.slot.kind === 'signature_icon'
                  ? '🕷️ SIGNATURE ICON WALKOUT!'
                  : revealOutcome.awardedPlayer
                    ? '⭐ ELITE STAR PACK WALKOUT!'
                    : '🎁 SIGNATURE BOX REWARD'}
              </span>
              <h2 className="text-xl font-black text-white mt-1">
                {revealOutcome.slot.kind === 'signature_icon'
                  ? '124 OVR Lev Yashin Unlocked!'
                  : revealOutcome.awardedPlayer
                    ? `${revealOutcome.awardedPlayer.ovr} OVR ${revealOutcome.awardedPlayer.name}`
                    : revealOutcome.slot.title}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                Draw #{revealOutcome.claimedCountAfter} of 10 • Cost:{' '}
                {revealOutcome.costPaid === 0 ? 'FREE (0 FP)' : `${revealOutcome.costPaid} FP`}
              </p>
            </div>

            {revealOutcome.awardedPlayer ? (
              <div className="flex flex-col items-center gap-2">
                <div className="scale-105 my-1">
                  <PlayerCard player={revealOutcome.awardedPlayer} size="lg" />
                </div>
                <p className="text-xs text-emerald-300 font-bold">
                  Added to My Club Inventory!
                </p>
              </div>
            ) : (
              <div className="w-full rounded-2xl bg-slate-900/90 border border-amber-500/40 p-5 flex flex-col items-center gap-2">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center">
                  {renderSlotIcon(revealOutcome.slot)}
                </div>
                <p className="text-lg font-black text-amber-200">{revealOutcome.slot.title}</p>
                <p className="text-xs text-emerald-300 font-bold">
                  Credited to your Club balance!
                </p>
              </div>
            )}

            <div className="w-full flex items-center gap-2.5">
              {revealOutcome.awardedPlayer && (
                <button
                  type="button"
                  onClick={() => {
                    setRevealOutcome(null);
                    onGoToMyClub();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-400/60 text-cyan-200 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>My Club</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRevealOutcome(null)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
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
