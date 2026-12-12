import React from 'react';
import { PLAYER_PORTRAIT_META } from '../data/players';
import { X, Gamepad2, Camera, ShieldCheck, Crown, Megaphone } from 'lucide-react';

interface SettingsCreditsModalProps {
  currentUsername: string | null;
  isGuest: boolean;
  isOwner: boolean;
  canSendAnnouncement?: boolean;
  teamOvr: number;
  dailyLoginStreak: number;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenOwnerStudio: () => void;
  onOpenAnnouncementComposer?: () => void;
  onClose: () => void;
}

export const SettingsCreditsModal: React.FC<SettingsCreditsModalProps> = ({
  currentUsername,
  isGuest,
  isOwner,
  canSendAnnouncement = false,
  teamOvr,
  dailyLoginStreak,
  onOpenAuth,
  onOpenOwnerStudio,
  onOpenAnnouncementComposer,
  onClose,
}) => {
  const creditEntries = Object.entries(PLAYER_PORTRAIT_META);

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto [-webkit-overflow-scrolling:touch]">
      <div className="bg-[#0b1222] border border-cyan-500/40 rounded-3xl w-[94vw] max-w-2xl max-h-[86dvh] flex flex-col shadow-[0_20px_60px_rgba(0,0,0,0.9)] text-white overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-950/60">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              Club Settings &amp; Attributions
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">Settings &amp; Credits</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            aria-label="Close Settings and Credits"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-5 overflow-y-auto [-webkit-overflow-scrolling:touch]">
          {/* Club & Account Summary */}
          <div className="rounded-2xl bg-slate-950/75 border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center text-cyan-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-black text-white">
                  {currentUsername && !isGuest ? `${currentUsername} · Cloud Synced` : 'Guest · Local Save'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Team OVR <strong className="text-cyan-300 font-mono">{teamOvr}</strong> · Daily Streak{' '}
                  <strong className="text-amber-300 font-mono">{dailyLoginStreak}d</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canSendAnnouncement && onOpenAnnouncementComposer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAnnouncementComposer();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-[11px] flex items-center gap-1.5 whitespace-nowrap shadow-[0_0_16px_rgba(251,191,36,0.45)] cursor-pointer"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  📢 Send Global Announcement
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwnerStudio();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-[11px] flex items-center gap-1.5"
                >
                  <Crown className="w-3.5 h-3.5" />
                  Owner Studio
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth(currentUsername && !isGuest ? 'login' : 'register');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-cyan-300"
              >
                {currentUsername && !isGuest ? 'Switch Account' : 'Link Cloud Account'}
              </button>
            </div>
          </div>

          {/* 3D Pitch Controls Reference */}
          <div className="rounded-2xl bg-slate-950/75 border border-slate-800 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Gamepad2 className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                3D Match Controls
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Move / Aim</span>
                <span className="font-black text-white">Stick / WASD / Arrows</span>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Pass / Through / Cross</span>
                <span className="font-black text-cyan-300">J / K / C · Q</span>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Shoot / Finesse / Power</span>
                <span className="font-black text-rose-300">Space / Z / X</span>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Chip Lob</span>
                <span className="font-black text-sky-300">V Key / Swipe Down</span>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Sprint &amp; Press</span>
                <span className="font-black text-emerald-300">Shift / Hold Sprint</span>
              </div>
              <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2">
                <span className="text-slate-400 block text-[10px]">Skill Moves</span>
                <span className="font-black text-amber-300">Skill Wheel / Button</span>
              </div>
            </div>
          </div>

          {/* Wikimedia Commons Photo Credits */}
          <div className="rounded-2xl bg-slate-950/75 border border-slate-800 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                <h3 className="text-xs font-black uppercase tracking-wider text-cyan-300">
                  Player Photography Credits (Wikimedia Commons)
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-400">{creditEntries.length} Portraits</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1 text-[11px]">
              {creditEntries.map(([playerName, meta]) => (
                <div
                  key={playerName}
                  className="rounded-lg bg-slate-900/80 border border-slate-800/80 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="font-bold text-white truncate">{playerName}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">{meta.imageCredit}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
