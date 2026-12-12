import React, { useState } from 'react';
import {
  Megaphone,
  X,
  Send,
  Trash2,
  Gift,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { GlobalAnnouncement, InboxReward } from '../types';
import {
  createGlobalAnnouncement,
  deleteGlobalAnnouncement,
} from '../services/firebaseService';

interface GlobalAnnouncementModalProps {
  currentUsername: string | null;
  announcements: GlobalAnnouncement[];
  onClose: () => void;
}

export const GlobalAnnouncementModal: React.FC<GlobalAnnouncementModalProps> = ({
  currentUsername,
  announcements,
  onClose,
}) => {
  const [title, setTitle] = useState('📢 ANNOUNCEMENT FROM ABG');
  const [body, setBody] = useState('');
  const [fpInput, setFpInput] = useState('');
  const [ppInput, setPpInput] = useState('');
  const [vouchersInput, setVouchersInput] = useState('');
  const [coinsInput, setCoinsInput] = useState('');
  const [gemsInput, setGemsInput] = useState('');

  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if ((currentUsername || '').trim().toLowerCase() !== 'owner') {
    return null;
  }

  const parsePositiveInt = (val: string): number | undefined => {
    const n = parseInt(val.trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    const reward: InboxReward = {};
    const fp = parsePositiveInt(fpInput);
    const pp = parsePositiveInt(ppInput);
    const vouchers = parsePositiveInt(vouchersInput);
    const coins = parsePositiveInt(coinsInput);
    const gems = parsePositiveInt(gemsInput);

    if (fp) reward.fp = fp;
    if (pp) reward.pp = pp;
    if (vouchers) reward.vouchers = vouchers;
    if (coins) reward.coins = coins;
    if (gems) reward.gems = gems;

    setBusy(true);
    const res = await createGlobalAnnouncement(currentUsername, {
      title,
      body,
      reward: Object.keys(reward).length > 0 ? reward : undefined,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
      return;
    }

    setBody('');
    setFpInput('');
    setPpInput('');
    setVouchersInput('');
    setCoinsInput('');
    setGemsInput('');
    setStatusMsg({
      kind: 'ok',
      text: 'Global announcement broadcast live to all players!',
    });
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setStatusMsg(null);
    const res = await deleteGlobalAnnouncement(currentUsername, id);
    setDeletingId(null);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
    }
  };

  const formatRewardList = (reward?: InboxReward) => {
    if (!reward) return [];
    const items: string[] = [];
    if (reward.fp) items.push(`+${reward.fp.toLocaleString()} FP`);
    if (reward.pp) items.push(`+${reward.pp.toLocaleString()} PP`);
    if (reward.vouchers) items.push(`+${reward.vouchers} Voucher${reward.vouchers > 1 ? 's' : ''}`);
    if (reward.coins) items.push(`+${reward.coins.toLocaleString()} Coins`);
    if (reward.gems) items.push(`+${reward.gems.toLocaleString()} Gems`);
    return items;
  };

  return (
    <div className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[90dvh] bg-[#0b1222] border border-amber-400/60 rounded-2xl shadow-[0_20px_70px_rgba(251,191,36,0.2)] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-[#070b14] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400/25 to-orange-500/25 border border-amber-400/60 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-amber-300 truncate">
                Global Announcement Studio
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Broadcast live messages &amp; gifts to every player&apos;s Inbox
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Global Announcement Studio"
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          <form onSubmit={handleBroadcast} className="space-y-3.5 bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-amber-300 block">
                Announcement Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="📢 ANNOUNCEMENT FROM ABG"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-xs sm:text-sm font-bold text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-amber-300 block">
                Message Body
              </label>
              <textarea
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your announcement message for all FOMO27 managers..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500 resize-y"
              />
            </div>

            {/* Optional Attachable Gift Rewards */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-300">
                <Gift className="w-3.5 h-3.5" />
                Optional Attachable Gift Rewards
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-orange-300 block mb-1">FOMO Pts (FP)</label>
                  <input
                    type="number"
                    min={0}
                    value={fpInput}
                    onChange={(e) => setFpInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-orange-400 outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-yellow-300 block mb-1">PlayStyle (PP)</label>
                  <input
                    type="number"
                    min={0}
                    value={ppInput}
                    onChange={(e) => setPpInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-yellow-400 outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-emerald-300 block mb-1">Vouchers</label>
                  <input
                    type="number"
                    min={0}
                    value={vouchersInput}
                    onChange={(e) => setVouchersInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-emerald-400 outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-amber-300 block mb-1">Coins</label>
                  <input
                    type="number"
                    min={0}
                    value={coinsInput}
                    onChange={(e) => setCoinsInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-rose-300 block mb-1">Gems</label>
                  <input
                    type="number"
                    min={0}
                    value={gemsInput}
                    onChange={(e) => setGemsInput(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-rose-400 outline-none text-xs font-mono text-white"
                  />
                </div>
              </div>
            </div>

            {statusMsg && (
              <div
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                  statusMsg.kind === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                    : 'bg-red-500/15 border-red-400/50 text-red-300'
                }`}
              >
                {statusMsg.kind === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !body.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(251,191,36,0.35)] cursor-pointer transition-all"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Broadcast to All Players 🚀</span>
            </button>
          </form>

          {/* Active Global Announcements Management List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                Active Global Announcements ({announcements.length})
              </h3>
            </div>

            {announcements.length === 0 ? (
              <div className="py-6 text-center border border-dashed border-slate-800 rounded-2xl text-xs text-slate-500">
                No active global announcements in Firebase yet.
              </div>
            ) : (
              <div className="space-y-2">
                {announcements.map((ann) => {
                  const rewards = formatRewardList(ann.reward);
                  const isDeleting = deletingId === ann.id;
                  return (
                    <div
                      key={ann.id}
                      className="rounded-xl bg-slate-950/90 border border-slate-800 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[9px] font-black uppercase tracking-wider text-amber-300">
                            {ann.sender}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {new Date(ann.sentAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs font-black text-white">{ann.title}</p>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{ann.body}</p>
                        {rewards.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {rewards.map((label, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-black font-mono text-cyan-200"
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleDelete(ann.id)}
                        title="Remove announcement"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-red-600/25 border border-slate-700 hover:border-red-500/60 text-slate-300 hover:text-red-300 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Delete
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
