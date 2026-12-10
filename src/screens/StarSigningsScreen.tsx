import React, { useMemo, useState } from 'react';
import { InventoryItem, Player, Squad, StarSigningOffer } from '../types';
import { PlayerCard } from '../components/PlayerCard';
import {
  Cpu,
  Sparkles,
  CheckCircle2,
  ArrowRightLeft,
  ShieldCheck,
  Check,
  Users,
  X,
  Star,
  Search
} from 'lucide-react';
import {
  DEFAULT_PLAYER_FILTER,
  PlayerFilterState,
  hasCustomPlayerFilter,
  matchesPlayerFilter
} from '../utils/playerFilter';

export function getShardConvertValue(ovr: number): number {
  if (ovr >= 123) return 200;
  if (ovr >= 120) return 100;
  if (ovr >= 115) return 45;
  return 20;
}

interface StarSigningsScreenProps {
  shards: number;
  galleryOffers: StarSigningOffer[];
  claimedOfferIds: string[];
  playersDb: Player[];
  userInventory: InventoryItem[];
  squad: Squad;
  onClaimStarSigning: (offer: StarSigningOffer) => { success: boolean; player?: Player; reason?: string };
  onConvertPlayersToShards: (instanceIds: string[]) => { gained: number; convertedCount: number };
  onGoToMyClub: () => void;
}

export const StarSigningsScreen: React.FC<StarSigningsScreenProps> = ({
  shards,
  galleryOffers,
  claimedOfferIds,
  playersDb,
  userInventory,
  squad,
  onClaimStarSigning,
  onConvertPlayersToShards,
  onGoToMyClub
}) => {
  const GALLERY_DEFAULT_FILTER: PlayerFilterState = {
    ...DEFAULT_PLAYER_FILTER,
    viewMode: 'all'
  };

  const [activeTab, setActiveTab] = useState<'gallery' | 'convert'>('gallery');
  const [filter, setFilter] = useState<PlayerFilterState>(GALLERY_DEFAULT_FILTER);
  const [selectedConvertIds, setSelectedConvertIds] = useState<string[]>([]);
  const [banner, setBanner] = useState<{
    tone: 'success' | 'warn';
    title: string;
    detail: string;
  } | null>(null);

  const equippedIds = useMemo(
    () => new Set(Object.values(squad.positions).filter(Boolean) as string[]),
    [squad]
  );

  const galleryEntries = useMemo(() => {
    return galleryOffers
      .map((offer) => ({
        offer,
        player: playersDb.find((p) => p.id === offer.playerId)
      }))
      .filter(
        (entry): entry is { offer: StarSigningOffer; player: Player } =>
          Boolean(entry.player) && !entry.player!.isSignatureExclusive
      );
  }, [galleryOffers, playersDb]);

  const availableClubs = useMemo(
    () =>
      Array.from(new Set(galleryEntries.map((entry) => entry.player.club))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [galleryEntries]
  );

  const isCustomFilterActive = hasCustomPlayerFilter(filter);

  const filteredGalleryEntries = useMemo(() => {
    return galleryEntries.filter(({ player }) => matchesPlayerFilter(player, filter));
  }, [galleryEntries, filter]);

  // All My Club players NOT currently in the active Starting XI
  const convertibleItems = useMemo(() => {
    return userInventory
      .filter((inv) => !equippedIds.has(inv.instanceId))
      .map((inv) => {
        const player = playersDb.find((p) => p.id === inv.playerId);
        if (!player || player.isSignatureExclusive) return null;
        const effectiveOvr = player.ovr + (inv.level - 1) + (inv.rank ?? 0);
        return {
          ...inv,
          rank: inv.rank ?? 0,
          player,
          effectiveOvr,
          shardValue: getShardConvertValue(player.ovr)
        };
      })
      .filter(
        (
          item
        ): item is {
          instanceId: string;
          playerId: string;
          level: number;
          rank: number;
          player: Player;
          effectiveOvr: number;
          shardValue: number;
        } => Boolean(item)
      )
      .sort((a, b) => a.effectiveOvr - b.effectiveOvr);
  }, [userInventory, equippedIds, playersDb]);

  const duplicateIds = useMemo(() => {
    const seen = new Set<string>();
    userInventory.forEach((inv) => {
      if (equippedIds.has(inv.instanceId)) {
        seen.add(inv.playerId);
      }
    });
    const dupes: string[] = [];
    [...convertibleItems]
      .sort((a, b) => b.level - a.level)
      .forEach((item) => {
        if (seen.has(item.playerId)) {
          dupes.push(item.instanceId);
        } else {
          seen.add(item.playerId);
        }
      });
    return dupes;
  }, [userInventory, equippedIds, convertibleItems]);

  const totalPreviewShards = useMemo(() => {
    const selectedSet = new Set(selectedConvertIds);
    return convertibleItems.reduce(
      (sum, item) => (selectedSet.has(item.instanceId) ? sum + item.shardValue : sum),
      0
    );
  }, [selectedConvertIds, convertibleItems]);

  const handleExchangeOffer = (offer: StarSigningOffer) => {
    if (claimedOfferIds.includes(offer.id)) return;
    const res = onClaimStarSigning(offer);
    if (res.success && res.player) {
      setBanner({
        tone: 'success',
        title: `CLAIMED ${res.player.shortName.toUpperCase()} (${res.player.ovr} ${res.player.position})`,
        detail: `${res.player.name} joined My Club for ${offer.shardCost.toLocaleString()} Event Shards.`
      });
    } else {
      setBanner({
        tone: 'warn',
        title: 'NOT ENOUGH EVENT SHARDS',
        detail: res.reason || 'Convert spare players or complete Quests to earn more Shards.'
      });
    }
  };

  const toggleConvertId = (instanceId: string) => {
    setSelectedConvertIds((prev) =>
      prev.includes(instanceId) ? prev.filter((id) => id !== instanceId) : [...prev, instanceId]
    );
  };

  const handleConfirmConvert = () => {
    if (selectedConvertIds.length === 0) return;
    const res = onConvertPlayersToShards(selectedConvertIds);
    if (res.convertedCount > 0) {
      setSelectedConvertIds([]);
      setBanner({
        tone: 'success',
        title: `+${res.gained.toLocaleString()} EVENT SHARDS EARNED`,
        detail: `Converted ${res.convertedCount} spare player${res.convertedCount > 1 ? 's' : ''} into Event Shards.`
      });
    }
  };

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 pb-28 flex flex-col gap-3 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      {/* Header with Live Event Shards Balance Counter & Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 max-w-full">
          <div>
            <h2 className="text-lg font-black tracking-tight flex items-center gap-2 uppercase leading-none">
              <Star className="w-4 h-4 text-cyan-400 fill-cyan-400" />
              STAR SIGNINGS
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Shard Exchange Gallery · Guaranteed Event Icons & Stars
            </p>
          </div>

          <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap items-center bg-slate-900/90 border border-slate-800 p-1 rounded-xl max-w-full">
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-black uppercase tracking-wider transition-all shrink-0 ${
                activeTab === 'gallery'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Shard Gallery ({galleryEntries.length})
            </button>
            <button
              onClick={() => setActiveTab('convert')}
              className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shrink-0 ${
                activeTab === 'convert'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Convert Players ({convertibleItems.length})
            </button>
          </div>
        </div>

        {/* Dedicated Live Event Shards Balance Counter (Separate from Coins & Gems) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 bg-gradient-to-r from-blue-950/90 to-cyan-950/80 border border-cyan-400/50 px-4 py-1.5 rounded-xl shadow-[0_0_20px_rgba(34,211,238,0.2)] tabular-nums">
            <div className="w-6 h-6 rounded-md bg-blue-500 flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.7)]">
              <Cpu className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <span className="block text-[9px] font-extrabold uppercase tracking-widest text-cyan-300">
                Event Shards
              </span>
              <span className="text-sm font-black font-mono text-white">
                {shards.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Claim / Conversion Banner */}
      {banner && (
        <div
          className={`px-4 py-2 rounded-xl border flex items-center justify-between gap-3 shrink-0 ${
            banner.tone === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100'
              : 'bg-amber-500/15 border-amber-400/50 text-amber-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles
              className={`w-4 h-4 shrink-0 ${
                banner.tone === 'success' ? 'text-emerald-300' : 'text-amber-300'
              }`}
            />
            <div className="text-xs">
              <strong className="font-black tracking-wide mr-2">{banner.title}</strong>
              <span className="text-slate-200">{banner.detail}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {banner.tone === 'success' && (
              <button
                onClick={onGoToMyClub}
                className="px-3 py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center gap-1"
              >
                <Users className="w-3.5 h-3.5" />
                My Club
              </button>
            )}
            <button
              onClick={() => setBanner(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'gallery' ? (
        /* TAB 1: SHARD EXCHANGE GALLERY (Top Players Default + Full Search & Filters) */
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-900/60 border border-slate-800/80 rounded-xl px-3 py-2">
            <div className="relative w-full sm:flex-1 sm:min-w-[180px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filter.query}
                onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
                placeholder="Search name, OVR, club, pos..."
                className="w-full bg-slate-950/90 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={filter.position}
                onChange={(e) => setFilter((prev) => ({ ...prev, position: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Pos</option>
                <option value="FWD">Forwards (ST/LW/RW)</option>
                <option value="MID">Midfield (CAM/CM/CDM)</option>
                <option value="DEF">Defense (CB/LB/RB)</option>
                <option value="ST">ST</option>
                <option value="LW">LW</option>
                <option value="RW">RW</option>
                <option value="CAM">CAM</option>
                <option value="CM">CM</option>
                <option value="CDM">CDM</option>
                <option value="LB">LB</option>
                <option value="CB">CB</option>
                <option value="RB">RB</option>
                <option value="GK">GK</option>
              </select>

              <select
                value={filter.ovrFilter}
                onChange={(e) => setFilter((prev) => ({ ...prev, ovrFilter: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="ALL">All OVR</option>
                <option value="125">125 OVR</option>
                <option value="124+">124+ OVR</option>
                <option value="122+">122+ OVR</option>
              </select>

              <select
                value={filter.club}
                onChange={(e) => setFilter((prev) => ({ ...prev, club: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 max-w-[150px] focus:outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Clubs</option>
                {availableClubs.map((club) => (
                  <option key={club} value={club}>
                    {club}
                  </option>
                ))}
              </select>

              <select
                value={filter.rarity}
                onChange={(e) => setFilter((prev) => ({ ...prev, rarity: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Rarities</option>
                <option value="Icon">Icon</option>
                <option value="TOTY">TOTY</option>
              </select>

              {isCustomFilterActive && (
                <button
                  onClick={() => setFilter(GALLERY_DEFAULT_FILTER)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase text-amber-300 whitespace-nowrap"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 pr-1 pb-6">
            {filteredGalleryEntries.length === 0 ? (
              <div className="h-full min-h-[220px] rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-sm">
                <p className="font-bold text-slate-200">No players match your filters</p>
                <button
                  onClick={() => setFilter(GALLERY_DEFAULT_FILTER)}
                  className="mt-3 px-4 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-black uppercase"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredGalleryEntries.map(({ offer, player }) => {
              const isClaimed = claimedOfferIds.includes(offer.id);
              const canAfford = shards >= offer.shardCost;
              return (
                <div
                  key={offer.id}
                  className={`rounded-2xl border p-3 flex flex-col items-center justify-between gap-2 transition-all ${
                    isClaimed
                      ? 'bg-slate-950/80 border-emerald-500/40'
                      : 'bg-gradient-to-b from-[#0f172a] via-slate-950 to-[#070b14] border-slate-800 hover:border-cyan-400/50 shadow-xl'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      {offer.tag}
                    </span>
                    <div className="flex items-center gap-1 text-[11px] font-mono font-black text-blue-300 bg-blue-500/15 px-2 py-0.5 rounded border border-blue-400/30 tabular-nums">
                      <Cpu className="w-3 h-3 text-blue-400" />
                      <span>{offer.shardCost.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="my-0.5 scale-[0.9] origin-center">
                    <PlayerCard player={player} size="sm" />
                  </div>

                  {isClaimed ? (
                    <div className="w-full py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      CLAIMED
                    </div>
                  ) : (
                    <button
                      onClick={() => handleExchangeOffer(offer)}
                      className={`w-full py-2 rounded-xl font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                        canAfford
                          ? 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.28)]'
                          : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                      }`}
                    >
                      <Cpu className="w-3.5 h-3.5" />
                      {canAfford
                        ? 'Exchange Shards'
                        : `Need ${(offer.shardCost - shards).toLocaleString()} More`}
                    </button>
                  )}
                </div>
              );
            })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 2: CONVERT UNUSED / DUPLICATE PLAYERS TO EVENT SHARDS */
        <div className="flex-1 flex flex-col gap-2.5 pb-6">
          {/* Rate Info & Bulk Quick Selectors */}
          <div className="rounded-xl bg-[#0a101d] border border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Starting XI players are protected. Rates:{' '}
                <strong className="text-slate-100">108–114 = 20</strong> ·{' '}
                <strong className="text-cyan-300">115–119 = 45</strong> ·{' '}
                <strong className="text-blue-300">120–122 = 100</strong> ·{' '}
                <strong className="text-amber-300">123+ = 200 Shards</strong>
              </span>
            </div>

            <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap max-w-full shrink-0">
              <button
                onClick={() => setSelectedConvertIds(duplicateIds)}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-amber-300 shrink-0"
              >
                Select Duplicates ({duplicateIds.length})
              </button>
              <button
                onClick={() =>
                  setSelectedConvertIds(
                    convertibleItems.filter((i) => i.player.ovr < 118).map((i) => i.instanceId)
                  )
                }
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-200 shrink-0"
              >
                Select Base (&lt;118)
              </button>
              <button
                onClick={() => setSelectedConvertIds([])}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs sm:text-sm font-bold text-slate-400 shrink-0"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Convertible Spare Players Grid */}
          <div className="flex-1 pr-1">
            {convertibleItems.length === 0 ? (
              <div className="h-full rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-sm">
                <p className="font-bold text-slate-200">No unused spare players in My Club</p>
                <p className="text-xs mt-1">
                  All players are currently in your active Starting XI, or you have no spares yet. Pull from Draft or Store to earn convertible players!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {convertibleItems.map((item) => {
                  const isSelected = selectedConvertIds.includes(item.instanceId);
                  const isDupe = duplicateIds.includes(item.instanceId);
                  return (
                    <div
                      key={item.instanceId}
                      onClick={() => toggleConvertId(item.instanceId)}
                      className={`rounded-2xl p-2 border cursor-pointer transition-all flex flex-col items-center ${
                        isSelected
                          ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                          : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between px-1 mb-1">
                        <span
                          className={`text-[9px] font-black uppercase ${
                            isDupe ? 'text-amber-300' : 'text-blue-300'
                          }`}
                        >
                          {isDupe ? 'DUPE · ' : ''}+{item.shardValue} Shards
                        </span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            isSelected
                              ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                              : 'border-slate-600'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </span>
                      </div>
                      <div className="scale-[0.88] origin-top">
                        <PlayerCard player={item.player} rank={item.rank} level={item.level} size="sm" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Convert Confirmation Bar */}
          <div className="rounded-xl bg-[#0a101d] border border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <span className="text-xs text-slate-300 tabular-nums">
              Selected:{' '}
              <strong className="text-white">{selectedConvertIds.length}</strong> player
              {selectedConvertIds.length === 1 ? '' : 's'}
            </span>
            <button
              disabled={selectedConvertIds.length === 0}
              onClick={handleConfirmConvert}
              className={`px-4 sm:px-5 py-2 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all tabular-nums ${
                selectedConvertIds.length > 0
                  ? 'bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.3)]'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Cpu className="w-4 h-4" />
              Convert for +{totalPreviewShards.toLocaleString()} Event Shards
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
