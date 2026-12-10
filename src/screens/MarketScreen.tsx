import React, { useMemo, useState } from 'react';
import { Player, MarketListing, InventoryItem } from '../types';
import { PlayerCard } from '../components/PlayerCard';
import { Store as StoreIcon, Search, X } from 'lucide-react';
import {
  DEFAULT_PLAYER_FILTER,
  PlayerFilterState,
  hasCustomPlayerFilter,
  matchesPlayerFilter
} from '../utils/playerFilter';

interface MarketScreenProps {
  playersDb: Player[];
  marketListings: MarketListing[];
  coins: number;
  userInventory: InventoryItem[];
  onBuyPlayer: (listingId: string, price: number, playerId: string) => void;
  onListPlayer: (instanceId: string, price: number) => void;
}

export const MarketScreen: React.FC<MarketScreenProps> = ({
  playersDb,
  marketListings,
  coins,
  userInventory,
  onBuyPlayer,
  onListPlayer
}) => {
  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');
  const [filter, setFilter] = useState<PlayerFilterState>(DEFAULT_PLAYER_FILTER);
  const [sellQuery, setSellQuery] = useState('');
  const [listingPrice, setListingPrice] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: 'warn' | 'success'; text: string } | null>(null);

  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    playersDb.forEach((p) => map.set(p.id, p));
    return map;
  }, [playersDb]);

  const availableClubs = useMemo(
    () => Array.from(new Set(playersDb.map((p) => p.club))).sort((a, b) => a.localeCompare(b)),
    [playersDb]
  );

  const isCustomFilterActive = hasCustomPlayerFilter(filter);

  const sortedMarketEntries = useMemo(() => {
    return marketListings
      .map((listing) => ({
        listing,
        player: playerMap.get(listing.playerId)
      }))
      .filter(
        (entry): entry is { listing: MarketListing; player: Player } =>
          Boolean(entry.player) && !entry.player!.isSignatureExclusive
      )
      .sort((a, b) => b.player.ovr - a.player.ovr || b.listing.listedAt - a.listing.listedAt);
  }, [marketListings, playerMap]);

  const filteredListings = useMemo(() => {
    return sortedMarketEntries.filter(({ player }) => matchesPlayerFilter(player, filter));
  }, [sortedMarketEntries, filter]);

  const filteredSellItems = useMemo(() => {
    const q = sellQuery.trim().toLowerCase();
    return userInventory
      .map((item) => ({ item, player: playerMap.get(item.playerId) }))
      .filter(
        (entry): entry is { item: InventoryItem; player: Player } =>
          Boolean(entry.player) && !entry.player!.isSignatureExclusive
      )
      .filter(({ player }) => {
        if (!q) return true;
        return [player.name, player.shortName, String(player.ovr), player.club, player.position, player.rarity]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.player.ovr - a.player.ovr);
  }, [userInventory, playerMap, sellQuery]);

  return (
    <div className="min-h-[100dvh] w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 pb-28 flex flex-col gap-2.5 overflow-y-auto [-webkit-overflow-scrolling:touch] text-white animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
            <StoreIcon className="w-4 h-4 text-amber-400" /> TRANSFER MARKET
          </h2>
          <p className="text-[11px] text-slate-400">
            Browse top-rated stars or filter by name, OVR, club, position, and rarity
          </p>
        </div>
        <div className="flex overflow-x-auto gap-1.5 whitespace-nowrap bg-slate-900 border border-slate-800 p-1 rounded-xl max-w-full">
          <button
            onClick={() => setActiveTab('buy')}
            className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all shrink-0 ${
              activeTab === 'buy' ? 'bg-amber-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            Buy Players ({sortedMarketEntries.length})
          </button>
          <button
            onClick={() => setActiveTab('sell')}
            className={`px-3 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all shrink-0 ${
              activeTab === 'sell' ? 'bg-amber-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sell Players ({userInventory.length})
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-1.5 rounded-xl border flex items-center justify-between text-xs shrink-0 ${
            notice.tone === 'warn'
              ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
              : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
          }`}
        >
          <span className="font-bold">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="p-0.5 hover:bg-white/10 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeTab === 'buy' ? (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          {/* Search & Multi-Criteria Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-900/70 border border-slate-800 rounded-xl px-3 py-2">
            <div className="relative w-full sm:flex-1 sm:min-w-[180px] sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search name, OVR, club, pos..."
                value={filter.query}
                onChange={(e) => setFilter((prev) => ({ ...prev, query: e.target.value }))}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={filter.position}
                onChange={(e) => setFilter((prev) => ({ ...prev, position: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-amber-500"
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
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All OVR</option>
                <option value="125">125 OVR</option>
                <option value="124+">124+ OVR</option>
                <option value="122+">122+ OVR</option>
                <option value="118-121">118–121 OVR</option>
                <option value="108-117">108–117 OVR</option>
              </select>

              <select
                value={filter.club}
                onChange={(e) => setFilter((prev) => ({ ...prev, club: e.target.value }))}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 max-w-[140px] focus:outline-none focus:border-amber-500"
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
                className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Rarities</option>
                <option value="Icon">Icon</option>
                <option value="TOTY">TOTY</option>
                <option value="UCL">UCL</option>
                <option value="Heroes">Heroes</option>
                <option value="Base">Base</option>
              </select>

              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5">
                <button
                  onClick={() => setFilter({ ...DEFAULT_PLAYER_FILTER, viewMode: 'top' })}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-colors whitespace-nowrap ${
                    !isCustomFilterActive && filter.viewMode === 'top'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Top Players
                </button>
                <button
                  onClick={() => setFilter((prev) => ({ ...prev, viewMode: 'all' }))}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-colors whitespace-nowrap ${
                    isCustomFilterActive || filter.viewMode === 'all'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({sortedMarketEntries.length})
                </button>
              </div>

              {isCustomFilterActive && (
                <button
                  onClick={() => setFilter(DEFAULT_PLAYER_FILTER)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-black uppercase text-amber-300 whitespace-nowrap"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 pr-1 pb-6">
            {filteredListings.length === 0 ? (
              <div className="h-full min-h-[220px] rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-sm">
                <p className="font-bold text-slate-200">No transfer listings match your filters</p>
                <button
                  onClick={() => setFilter(DEFAULT_PLAYER_FILTER)}
                  className="mt-3 px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-black uppercase"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {filteredListings.map(({ listing, player }) => {
                  const canAfford = coins >= listing.price;
                  return (
                    <div
                      key={listing.id}
                      className="flex flex-col items-center bg-slate-900 border border-slate-800 p-2 rounded-2xl"
                    >
                      <PlayerCard player={player} size="sm" />
                      <div className="w-full mt-2 flex flex-col gap-1">
                        <span className="text-[10px] text-amber-400 font-bold font-mono text-center tabular-nums">
                          {listing.price.toLocaleString()}
                        </span>
                        <button
                          onClick={() => {
                            if (canAfford) {
                              onBuyPlayer(listing.id, listing.price, listing.playerId);
                              setNotice({
                                tone: 'success',
                                text: `Signed ${player.name} (${player.ovr} ${player.position}) for ${listing.price.toLocaleString()} Coins!`
                              });
                            } else {
                              setNotice({
                                tone: 'warn',
                                text: `Not enough Coins for ${player.shortName} (need ${(listing.price - coins).toLocaleString()} more).`
                              });
                            }
                          }}
                          className={`w-full py-1 font-black text-[10px] rounded-lg shadow-sm transition-colors ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                          }`}
                        >
                          Buy Now
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col gap-2.5">
          <div className="relative max-w-xs shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Filter your club by name, OVR, club, pos..."
              value={sellQuery}
              onChange={(e) => setSellQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex-1 pr-1 pb-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredSellItems.map(({ item, player }) => {
                const priceVal = listingPrice[item.instanceId] || Math.round(player.marketValue * 0.9).toString();
                return (
                  <div
                    key={item.instanceId}
                    className="flex flex-col items-center bg-slate-900 border border-slate-800 p-2 rounded-2xl"
                  >
                    <PlayerCard player={player} rank={item.rank ?? 0} level={item.level} size="sm" />
                    <div className="w-full mt-2 flex flex-col gap-1">
                      <input
                        type="number"
                        value={priceVal}
                        onChange={(e) => setListingPrice({ ...listingPrice, [item.instanceId]: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-1.5 py-1 text-[10px] text-amber-400 font-mono text-center"
                      />
                      <button
                        onClick={() => {
                          const price = parseInt(priceVal, 10);
                          if (price > 0) {
                            onListPlayer(item.instanceId, price);
                            setNotice({
                              tone: 'success',
                              text: `Listed ${player.shortName} (${player.ovr} ${player.position}) for ${price.toLocaleString()} Coins.`
                            });
                          }
                        }}
                        className="w-full py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] rounded-lg shadow-sm"
                      >
                        List
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
