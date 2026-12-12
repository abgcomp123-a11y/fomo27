import React from 'react';
import {
  Mail,
  X,
  CheckCheck,
  Trash2,
  Gift,
  Sparkles,
  Check,
  Megaphone,
} from 'lucide-react';
import { InboxMessage } from '../types';

interface InboxModalProps {
  messages: InboxMessage[];
  canSendAnnouncement?: boolean;
  onOpenAnnouncementComposer?: () => void;
  onMarkRead: (messageId: string) => void;
  onMarkAllRead: () => void;
  onClaimReward: (messageId: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onClearRead: () => void;
  onClose: () => void;
}

export const InboxModal: React.FC<InboxModalProps> = ({
  messages,
  canSendAnnouncement = false,
  onOpenAnnouncementComposer,
  onMarkRead,
  onMarkAllRead,
  onClaimReward,
  onDeleteMessage,
  onClearRead,
  onClose,
}) => {
  const sorted = [...messages].sort((a, b) => b.sentAt - a.sentAt);
  const unreadCount = sorted.filter((m) => !m.read).length;
  const readDeletableCount = sorted.filter((m) => m.read && (!m.reward || m.claimed)).length;

  const formatRewardBadges = (msg: InboxMessage) => {
    const r = msg.reward;
    if (!r) return [];
    const pills: Array<{ label: string; colorClass: string }> = [];
    if (r.vouchers && r.vouchers > 0) {
      pills.push({
        label: `+${r.vouchers} Draft Voucher${r.vouchers > 1 ? 's' : ''}`,
        colorClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
      });
    }
    if (r.pp && r.pp > 0) {
      pills.push({
        label: `+${r.pp.toLocaleString()} PP`,
        colorClass: 'bg-yellow-500/20 border-yellow-400/55 text-yellow-200',
      });
    }
    if (r.fp && r.fp > 0) {
      pills.push({
        label: `+${r.fp.toLocaleString()} FP`,
        colorClass: 'bg-orange-500/20 border-orange-400/55 text-orange-200',
      });
    }
    if (r.gems && r.gems > 0) {
      pills.push({
        label: `+${r.gems.toLocaleString()} Gems`,
        colorClass: 'bg-rose-500/20 border-rose-400/55 text-rose-200',
      });
    }
    if (r.coins && r.coins > 0) {
      pills.push({
        label: `+${r.coins.toLocaleString()} Coins`,
        colorClass: 'bg-amber-500/20 border-amber-400/55 text-amber-200',
      });
    }
    return pills;
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90dvh] bg-[#0b1222] border border-amber-500/45 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-[#070b14] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
                  Club Inbox
                </h2>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black font-mono tabular-nums">
                    {unreadCount} New
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Gifts, friend notifications &amp; season rewards
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {canSendAnnouncement && onOpenAnnouncementComposer && (
              <button
                type="button"
                onClick={onOpenAnnouncementComposer}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 text-[11px] font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-[0_0_16px_rgba(251,191,36,0.45)]"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>📢 Send Global Announcement</span>
              </button>
            )}
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-bold text-cyan-300 flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark Read
              </button>
            )}
            {readDeletableCount > 0 && (
              <button
                type="button"
                onClick={onClearRead}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-red-500/15 border border-slate-700 hover:border-red-500/50 text-[11px] font-bold text-slate-300 hover:text-red-300 flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Inbox Modal"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {sorted.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-800 rounded-2xl space-y-2">
              <Mail className="w-9 h-9 text-slate-600 mx-auto" />
              <p className="text-xs font-bold text-slate-300">Your inbox is empty</p>
              <p className="text-[11px] text-slate-500">
                Friend request alerts and season reward gifts will appear here.
              </p>
            </div>
          ) : (
            sorted.map((msg) => {
              const rewardPills = formatRewardBadges(msg);
              const hasUnclaimedReward = Boolean(msg.reward && !msg.claimed);
              return (
                <div
                  key={msg.id}
                  onClick={() => {
                    if (!msg.read) onMarkRead(msg.id);
                  }}
                  className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                    !msg.read
                      ? 'bg-slate-900/95 border-cyan-400/55 shadow-[0_0_20px_rgba(34,211,238,0.08)]'
                      : 'bg-slate-950/85 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {(msg.isGlobalAnnouncement || msg.sender) && (
                        <div className="mb-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-amber-500/25 to-orange-500/20 border border-amber-400/60 text-[10px] font-black uppercase tracking-wider text-amber-200">
                            <Megaphone className="w-3 h-3 text-amber-300" />
                            {msg.sender || 'ANNOUNCEMENT FROM ABG'}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 flex-wrap">
                        {!msg.read && (
                          <span
                            className="w-2 h-2 rounded-full bg-cyan-400 shrink-0"
                            aria-label="Unread"
                          />
                        )}
                        <h3 className="text-xs sm:text-sm font-black text-white">
                          {msg.title}
                        </h3>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(msg.sentAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                        {msg.body}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMessage(msg.id);
                      }}
                      title="Delete message"
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-600/20 border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {rewardPills.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rewardPills.map((pill, idx) => (
                          <span
                            key={idx}
                            className={`px-2 py-0.5 rounded-lg border text-[11px] font-black font-mono tabular-nums flex items-center gap-1 ${pill.colorClass}`}
                          >
                            <Gift className="w-3 h-3" />
                            {pill.label}
                          </span>
                        ))}
                      </div>

                      {hasUnclaimedReward ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClaimReward(msg.id);
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-md"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Claim Reward
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-black flex items-center gap-1 whitespace-nowrap">
                          <Check className="w-3.5 h-3.5" />
                          Claimed
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
