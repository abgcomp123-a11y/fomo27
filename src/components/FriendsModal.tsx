import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  X,
  Check,
  Shield,
  Star,
  Eye,
  Swords,
  ArrowLeft,
  Loader2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import {
  CLUB_BADGES,
  FriendRequestRecord,
  FriendSquadPreview,
  MatchPlayerSpec,
} from '../types';
import { getFormationDefinition } from '../data/formations';
import { PLAYSTYLE_DEFINITIONS } from '../data/playStyles';
import {
  acceptFriendRequest,
  declineFriendRequest,
  fetchFriendSquadPreview,
  removeFriend,
  sendFriendRequest,
} from '../services/firebaseService';

interface FriendsModalProps {
  currentUsername: string | null;
  isGuest: boolean;
  friends: string[];
  friendRequests: FriendRequestRecord[];
  onRequireAuth: (mode?: 'login' | 'register') => void;
  onPlayFriendSquad: (friend: FriendSquadPreview) => void;
  onClose: () => void;
}

const getTopPlayStyle = (player: MatchPlayerSpec) => {
  const list = player.playStyles ?? [];
  if (list.length === 0) return null;
  const gold = list.find((ps) => ps.tier === 'gold');
  return gold ?? list[0];
};

export const FriendsModal: React.FC<FriendsModalProps> = ({
  currentUsername,
  isGuest,
  friends,
  friendRequests,
  onRequireAuth,
  onPlayFriendSquad,
  onClose,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [actionBusyKey, setActionBusyKey] = useState<string | null>(null);

  const [previews, setPreviews] = useState<Record<string, FriendSquadPreview | null>>({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [inspectedFriend, setInspectedFriend] = useState<FriendSquadPreview | null>(null);

  const isLoggedIn = Boolean(currentUsername && !isGuest);

  const loadAllPreviews = async (friendList: string[]) => {
    if (!isLoggedIn || friendList.length === 0) {
      setPreviews({});
      return;
    }
    setLoadingRoster(true);
    try {
      const results = await Promise.all(
        friendList.map(async (uname) => [uname, await fetchFriendSquadPreview(uname)] as const)
      );
      const map: Record<string, FriendSquadPreview | null> = {};
      results.forEach(([uname, preview]) => {
        map[uname] = preview;
      });
      setPreviews(map);
    } finally {
      setLoadingRoster(false);
    }
  };

  useEffect(() => {
    void loadAllPreviews(friends);
  }, [friends.join(','), isLoggedIn]);

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn || !currentUsername) {
      onRequireAuth('login');
      return;
    }
    if (!searchInput.trim()) return;
    setSending(true);
    setStatusMsg(null);
    const res = await sendFriendRequest(currentUsername, searchInput);
    setSending(false);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
      return;
    }
    setSearchInput('');
    setStatusMsg({ kind: 'ok', text: `Friend request sent to ${res.targetUsername}!` });
  };

  const handleAccept = async (fromUser: string) => {
    if (!currentUsername) return;
    setActionBusyKey(`accept:${fromUser}`);
    setStatusMsg(null);
    const res = await acceptFriendRequest(currentUsername, fromUser);
    setActionBusyKey(null);
    if (!res.ok) {
      setStatusMsg({ kind: 'err', text: res.error });
    } else {
      setStatusMsg({ kind: 'ok', text: `${fromUser} added to your Friends list!` });
    }
  };

  const handleDecline = async (fromUser: string) => {
    if (!currentUsername) return;
    setActionBusyKey(`decline:${fromUser}`);
    await declineFriendRequest(currentUsername, fromUser);
    setActionBusyKey(null);
  };

  const handleRemove = async (friendUsername: string) => {
    if (!currentUsername) return;
    setActionBusyKey(`remove:${friendUsername}`);
    await removeFriend(currentUsername, friendUsername);
    if (inspectedFriend?.username === friendUsername) {
      setInspectedFriend(null);
    }
    setActionBusyKey(null);
  };

  const handleViewSquad = async (friendUsername: string) => {
    const cached = previews[friendUsername];
    if (cached) {
      setInspectedFriend(cached);
      return;
    }
    setActionBusyKey(`view:${friendUsername}`);
    const fresh = await fetchFriendSquadPreview(friendUsername);
    setActionBusyKey(null);
    if (fresh) {
      setPreviews((prev) => ({ ...prev, [friendUsername]: fresh }));
      setInspectedFriend(fresh);
    } else {
      setStatusMsg({ kind: 'err', text: `Could not load ${friendUsername}'s squad.` });
    }
  };

  const inspectedBadge =
    inspectedFriend?.equippedBadgeId && CLUB_BADGES[inspectedFriend.equippedBadgeId]
      ? CLUB_BADGES[inspectedFriend.equippedBadgeId]
      : null;

  const roleOrder: Record<MatchPlayerSpec['role'], number> = {
    GK: 0,
    DEF: 1,
    MID: 2,
    FWD: 3,
  };

  const sortedInspectedXI = inspectedFriend
    ? [...inspectedFriend.startingXI].sort((a, b) => roleOrder[a.role] - roleOrder[b.role])
    : [];

  return (
    <div className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[90dvh] bg-[#0b1222] border border-cyan-500/45 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden text-white">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-[#070b14] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {inspectedFriend ? (
              <button
                type="button"
                onClick={() => setInspectedFriend(null)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-black text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-cyan-300" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-white truncate">
                {inspectedFriend ? `${inspectedFriend.username} · Starting XI` : 'Club Friends'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {inspectedFriend
                  ? `${getFormationDefinition(inspectedFriend.formation).name} · ${inspectedFriend.ovr} Team OVR`
                  : `${friends.length} Friend${friends.length === 1 ? '' : 's'} · ${friendRequests.length} Pending Request${friendRequests.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!inspectedFriend && isLoggedIn && friends.length > 0 && (
              <button
                type="button"
                onClick={() => void loadAllPreviews(friends)}
                disabled={loadingRoster}
                title="Refresh Friends Roster"
                className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingRoster ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Friends Modal"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!isLoggedIn ? (
            <div className="bg-slate-900/80 border border-amber-500/40 rounded-2xl p-6 text-center space-y-3">
              <Users className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="text-base font-black uppercase tracking-wider text-white">
                Cloud Account Required for Friends
              </h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                Sign in or create a free cloud account to search players by username, send friend requests, inspect squads, and play Friendly matches.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequireAuth('login');
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 transition-all cursor-pointer"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : inspectedFriend ? (
            /* Squad Inspector View */
            <div className="space-y-4">
              {/* Friend Club Banner */}
              <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500/25 to-indigo-600/30 border border-cyan-400/50 flex items-center justify-center shrink-0">
                    {inspectedBadge ? (
                      <span className="text-xl leading-none">{inspectedBadge.icon}</span>
                    ) : (
                      <Shield className="w-5 h-5 text-cyan-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-white truncate">
                        {inspectedFriend.username}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-xs font-black font-mono text-cyan-200 tabular-nums">
                        {inspectedFriend.ovr} OVR
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-300 mt-0.5 flex-wrap">
                      <span className="font-bold text-amber-300 flex items-center gap-1 tabular-nums">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {inspectedFriend.totalStars} Stars ({inspectedFriend.h2hStars} H2H · {inspectedFriend.vsaStars} VSA)
                      </span>
                      <span className="text-slate-400">
                        Formation: <strong className="text-white">{getFormationDefinition(inspectedFriend.formation).name}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {inspectedBadge ? (
                    <div className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/45 text-[11px] font-black text-cyan-200 whitespace-nowrap">
                      {inspectedBadge.icon} {inspectedBadge.name} (+{inspectedBadge.ovrBonus} OVR)
                    </div>
                  ) : (
                    <div className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-bold text-slate-400 whitespace-nowrap">
                      No Club Badge
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onPlayFriendSquad(inspectedFriend)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-lg"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Play Friendly
                  </button>
                </div>
              </div>

              {/* Starting XI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sortedInspectedXI.map((player, idx) => {
                  const topPs = getTopPlayStyle(player);
                  const psDef = topPs ? PLAYSTYLE_DEFINITIONS[topPs.id] : null;
                  return (
                    <div
                      key={`${player.slotLabel}_${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-800"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-10 text-center py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border shrink-0 ${
                            player.role === 'GK'
                              ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                              : player.role === 'DEF'
                                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                                : player.role === 'MID'
                                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                  : 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                          }`}
                        >
                          {player.slotLabel}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {player.name}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono tabular-nums">
                            PAC {player.pace} · SHO {player.shooting} · PAS {player.passing}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {psDef && topPs && (
                          <span
                            title={topPs.tier === 'gold' ? psDef.plusName : psDef.name}
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-black border flex items-center gap-1 whitespace-nowrap ${
                              topPs.tier === 'gold'
                                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                                : 'bg-slate-800 border-slate-600 text-slate-200'
                            }`}
                          >
                            <span>{psDef.badgeIcon}</span>
                            <span>{topPs.tier === 'gold' ? `${psDef.shortLabel}+` : psDef.shortLabel}</span>
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-black font-mono text-amber-300 tabular-nums">
                          {player.ovr}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Main Friends Hub View */
            <>
              {/* Search & Add Friend */}
              <form
                onSubmit={handleSendRequest}
                className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5"
              >
                <label className="text-[11px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Friend by Username
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Enter exact player username..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-cyan-400 outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={sending || !searchInput.trim()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                    Send Request
                  </button>
                </div>

                {statusMsg && (
                  <p
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${
                      statusMsg.kind === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-red-500/15 border-red-400/40 text-red-300'
                    }`}
                  >
                    {statusMsg.text}
                  </p>
                )}
              </form>

              {/* Pending Friend Requests */}
              {friendRequests.length > 0 && (
                <div className="bg-slate-900/90 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                      Pending Friend Requests ({friendRequests.length})
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {friendRequests.map((req) => {
                      const busyAcc = actionBusyKey === `accept:${req.from}`;
                      const busyDec = actionBusyKey === `decline:${req.from}`;
                      return (
                        <div
                          key={req.from}
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-950/85 border border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-black text-white truncate">
                              {req.from}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Sent {new Date(req.sentAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyAcc || busyDec}
                              onClick={() => void handleAccept(req.from)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
                            >
                              {busyAcc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyAcc || busyDec}
                              onClick={() => void handleDecline(req.from)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-xs whitespace-nowrap cursor-pointer disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Friends Roster */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                    Friends Roster ({friends.length})
                  </h3>
                  {loadingRoster && (
                    <span className="text-[11px] text-cyan-300 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Syncing...
                    </span>
                  )}
                </div>

                {friends.length === 0 ? (
                  <div className="py-8 text-center border border-dashed border-slate-800 rounded-xl space-y-1.5">
                    <Users className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-xs font-bold text-slate-300">No friends added yet</p>
                    <p className="text-[11px] text-slate-500">
                      Search a friend&apos;s username above to add them and inspect their squad.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {friends.map((fname) => {
                      const preview = previews[fname];
                      const badge =
                        preview?.equippedBadgeId && CLUB_BADGES[preview.equippedBadgeId]
                          ? CLUB_BADGES[preview.equippedBadgeId]
                          : null;
                      const busyView = actionBusyKey === `view:${fname}`;
                      const busyRem = actionBusyKey === `remove:${fname}`;
                      return (
                        <div
                          key={fname}
                          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-cyan-500/40 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
                              {badge ? (
                                <span className="text-base leading-none">{badge.icon}</span>
                              ) : (
                                <Shield className="w-4 h-4 text-cyan-300" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs sm:text-sm font-black text-white truncate">
                                  {fname}
                                </span>
                                {preview && (
                                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/45 text-[10px] font-black font-mono text-cyan-300 tabular-nums">
                                    {preview.ovr} OVR
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 tabular-nums">
                                {preview ? (
                                  <>
                                    <span className="text-amber-300 font-bold flex items-center gap-1">
                                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                      {preview.totalStars} Stars
                                    </span>
                                    <span>· {getFormationDefinition(preview.formation).name}</span>
                                  </>
                                ) : (
                                  <span>Loading club stats...</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                            <button
                              type="button"
                              disabled={busyView}
                              onClick={() => void handleViewSquad(fname)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-cyan-200 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              {busyView ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                              View Squad
                            </button>
                            {preview && (
                              <button
                                type="button"
                                onClick={() => onPlayFriendSquad(preview)}
                                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                <Swords className="w-3.5 h-3.5" />
                                Play
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyRem}
                              onClick={() => void handleRemove(fname)}
                              title="Remove Friend"
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-600/20 border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
