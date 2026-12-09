/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ScreenType,
  Player,
  Squad,
  DraftPityState,
  DraftPullResult,
  DraftPool,
  Quest,
  MarketListing,
  DivisionRank,
  StarSigningOffer,
  InventoryItem,
  OnlineMatchConfig,
  VsaOnlineConfig,
  CloudUserProfile,
  PlayStyleId,
  PlayStyleLevelsMap,
  MatchRewardSummary,
} from './types';
import { PLAYERS_DATABASE, STARTER_SQUAD_IDS, INITIAL_QUESTS, STAR_SIGNINGS_GALLERY } from './data/players';
import {
  BENCH_SLOT_COUNT,
  DEFAULT_FORMATION_ID,
  getFormationDefinition,
  getFormationSlots,
} from './data/formations';
import {
  getPlayerPlayStyles,
  MAX_ACTIVE_PLAYSTYLES,
  MAX_GOLD_PLAYSTYLES,
  PLAYSTYLE_DEFINITIONS,
  PLAYSTYLE_UNLOCK_LV1_COST,
  PLAYSTYLE_UPGRADE_LV2_COST,
  STARTER_PLAYSTYLE_POINTS,
} from './data/playStyles';
import {
  computeStarMatchResult,
  formatDivisionWithStars,
  getDivisionFromStars,
  migrateLegacyFansToStars,
} from './utils/divisionRivals';
import {
  computeSquadOvrBreakdown,
  getActiveSquadNormalizedNames,
  getNextRankCost,
  MAX_PLAYER_RANK,
  normalizePlayerName,
  remapSquadToFormation,
  resolveSquadLineup,
  sanitizeSquadNoDuplicates,
} from './utils/teamOvr';
import {
  clearActiveMatchFromStorage,
  createCloudAccount,
  db,
  fetchCloudProfile,
  fetchMatchRoom,
  isClubOwner,
  loadActiveMatchFromStorage,
  loginCloudAccount,
  OnlineRoomRecord,
  reconnectMatchPresence,
  saveActiveMatchToStorage,
  subscribeMatchRoom,
  syncUserProfileToCloud,
} from './services/firebaseService';
import { ref as dbRef, set as dbSet } from 'firebase/database';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { AuthScreen } from './components/AuthScreen';
import { OwnerStudioModal } from './components/OwnerStudioModal';
import { HomeScreen, HomeRejoinBannerInfo } from './screens/HomeScreen';
import { DraftScreen } from './screens/DraftScreen';
import { MyClubScreen } from './screens/MyClubScreen';
import { PlayScreen } from './screens/PlayScreen';
import { MarketScreen } from './screens/MarketScreen';
import { StoreScreen } from './screens/StoreScreen';
import { StarSigningsScreen, getShardConvertValue } from './screens/StarSigningsScreen';
import { QuestsScreen } from './screens/QuestsScreen';
import { PackOpeningModal } from './components/PackOpeningModal';
import { MatchEngine } from './components/MatchEngine';
import { Home } from 'lucide-react';

export default function App() {
  const [shards, setShards] = useState<number>(() => {
    const saved = localStorage.getItem('fc_shards');
    if (saved === null) return 5000;
    return parseInt(saved, 10) || 0;
  });

  const [claimedSignings, setClaimedSignings] = useState<string[]>(() => {
    const saved = localStorage.getItem('fc_claimed_signings');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback to empty list
      }
    }
    return [];
  });

  const [coins, setCoins] = useState<number>(() => {
    const saved = localStorage.getItem('fc_coins');
    return saved !== null ? parseInt(saved) : 500000;
  });

  const [gems, setGems] = useState<number>(() => {
    const saved = localStorage.getItem('fc_gems');
    const val = saved !== null ? parseInt(saved, 10) : 2000;
    return Number.isFinite(val) ? Math.max(val, 2000) : 2000;
  });

  const [vouchers, setVouchers] = useState<number>(() => {
    const saved = localStorage.getItem('fc_vouchers');
    return saved !== null ? parseInt(saved) : 12;
  });

  const [rankUpPoints, setRankUpPoints] = useState<number>(() => {
    const saved = localStorage.getItem('fc_rank_up_points');
    if (saved === null) return 500;
    const parsed = parseInt(saved, 10);
    return Number.isFinite(parsed) ? parsed : 500;
  });

  const [playstylePoints, setPlaystylePoints] = useState<number>(() => {
    const saved = localStorage.getItem('fc_playstyle_points');
    if (saved === null) return STARTER_PLAYSTYLE_POINTS;
    const parsed = parseInt(saved, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : STARTER_PLAYSTYLE_POINTS;
  });

  const [lastDailyRewardDate, setLastDailyRewardDate] = useState<string>(() => {
    return localStorage.getItem('fc_daily_reward_date') || '';
  });

  const [userInventory, setUserInventory] = useState<InventoryItem[]>(() => {
    const hydrateItem = (item: any): InventoryItem => {
      const base = PLAYERS_DATABASE.find((p) => p.id === item.playerId);
      return {
        ...item,
        level: typeof item.level === 'number' ? item.level : 1,
        rank: typeof item.rank === 'number' ? Math.max(0, Math.min(MAX_PLAYER_RANK, item.rank)) : 0,
        player: base ? { ...base, ...item.player } : item.player,
      };
    };

    const saved = localStorage.getItem('fc_inventory');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map(hydrateItem);
        }
      } catch {
        // fallback to starter squad
      }
    }
    return Object.values(STARTER_SQUAD_IDS.positions).map((pid, idx) => ({
      instanceId: `inv_${idx}_${pid}`,
      playerId: pid!,
      level: 1,
      rank: 0
    })).map(hydrateItem);
  });

  const [squad, setSquad] = useState<Squad>(() => {
    const invSaved = localStorage.getItem('fc_inventory');
    const initialInv: { instanceId: string; playerId: string; level: number }[] = invSaved !== null
      ? JSON.parse(invSaved)
      : Object.values(STARTER_SQUAD_IDS.positions).map((pid, idx) => ({
          instanceId: `inv_${idx}_${pid}`,
          playerId: pid!,
          level: 1
        }));

    const normalizeSlotValue = (val: string | null | undefined): string | null => {
      if (!val) return null;
      if (initialInv.some((i) => i.instanceId === val)) return val;
      // Migrate legacy playerId references to their matching instanceId
      const byPid = initialInv.find((i) => i.playerId === val);
      return byPid ? byPid.instanceId : null;
    };

    const getNormNameForInstance = (instId: string): string => {
      const inv = initialInv.find((i) => i.instanceId === instId);
      if (!inv) return '';
      const p = PLAYERS_DATABASE.find((item) => item.id === inv.playerId);
      return p ? normalizePlayerName(p.name) : '';
    };

    const autoFillBench = (
      currentBench: (string | null)[],
      occupiedIds: Set<string>
    ): (string | null)[] => {
      const next = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => currentBench[idx] ?? null);
      const used = new Set<string>(occupiedIds);
      const usedNames = new Set<string>();
      used.forEach((id) => {
        const n = getNormNameForInstance(id);
        if (n) usedNames.add(n);
      });
      next.forEach((id) => {
        if (id) {
          used.add(id);
          const n = getNormNameForInstance(id);
          if (n) usedNames.add(n);
        }
      });

      const available = initialInv
        .filter((item) => !used.has(item.instanceId))
        .sort((a, b) => {
          const pA = PLAYERS_DATABASE.find((p) => p.id === a.playerId);
          const pB = PLAYERS_DATABASE.find((p) => p.id === b.playerId);
          const ovrA = (pA?.ovr ?? 0) + (a.level - 1);
          const ovrB = (pB?.ovr ?? 0) + (b.level - 1);
          return ovrB - ovrA;
        });

      let availIdx = 0;
      for (let i = 0; i < BENCH_SLOT_COUNT && availIdx < available.length; i++) {
        if (next[i]) continue;
        while (availIdx < available.length) {
          const cand = available[availIdx++];
          const candName = getNormNameForInstance(cand.instanceId);
          if (candName && usedNames.has(candName)) continue;
          next[i] = cand.instanceId;
          used.add(cand.instanceId);
          if (candName) usedNames.add(candName);
          break;
        }
      }
      return next;
    };

    const savedFormation = localStorage.getItem('fc_selected_formation');
    const saved = localStorage.getItem('fc_squad');
    if (saved !== null) {
      try {
        const parsed: Squad = JSON.parse(saved);
        const resolvedFormation = getFormationDefinition(
          parsed.formation || savedFormation || DEFAULT_FORMATION_ID
        ).id;
        const formationSlots = getFormationSlots(resolvedFormation);
        const normalizedPos: Record<string, string | null> = {};
        formationSlots.forEach((slot) => {
          normalizedPos[slot.key] = normalizeSlotValue(parsed.positions?.[slot.key]);
        });
        const hasBenchField = Array.isArray(parsed.bench);
        const rawBench: (string | null)[] = Array.isArray(parsed.bench) ? parsed.bench : [];
        const normalizedBench = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) =>
          normalizeSlotValue(rawBench[idx])
        );
        const starterOccupied = new Set(
          Object.values(normalizedPos).filter(Boolean) as string[]
        );
        return sanitizeSquadNoDuplicates(
          {
            formation: resolvedFormation,
            positions: normalizedPos,
            bench: hasBenchField
              ? normalizedBench
              : autoFillBench(normalizedBench, starterOccupied),
          },
          initialInv,
          PLAYERS_DATABASE
        );
      } catch {
        // Fallback to starter squad
      }
    }

    const starterPositions: Record<string, string | null> = {};
    Object.entries(STARTER_SQUAD_IDS.positions).forEach(([key, pid], idx) => {
      const match = initialInv.find((i) => i.instanceId === `inv_${idx}_${pid}` || i.playerId === pid);
      starterPositions[key] = match ? match.instanceId : null;
    });
    const starterOccupied = new Set(Object.values(starterPositions).filter(Boolean) as string[]);
    const fallbackFormation = getFormationDefinition(savedFormation || STARTER_SQUAD_IDS.formation).id;
    return sanitizeSquadNoDuplicates(
      {
        formation: fallbackFormation,
        positions: starterPositions,
        bench: autoFillBench([], starterOccupied),
      },
      initialInv,
      PLAYERS_DATABASE
    );
  });

  const [draftPity, setDraftPity] = useState<DraftPityState>(() => {
    const saved = localStorage.getItem('fc_draft_pity');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (typeof parsed.poolACount === 'number' && typeof parsed.poolBCount === 'number') {
          return parsed;
        }
      } catch {
        // fallback to default pity counters
      }
    }
    return {
      poolACount: 0,
      poolBCount: 0,
      totalPulls: 0
    };
  });

  const [quests, setQuests] = useState<Quest[]>(() => {
    const saved = localStorage.getItem('fc_quests');
    if (saved !== null) {
      const parsed: Quest[] = JSON.parse(saved);
      return parsed.map((q) => {
        const template = INITIAL_QUESTS.find((initQ) => initQ.id === q.id);
        const migrated =
          q.id === 'q3' && q.target === 1
            ? { ...q, description: 'Perform 10 Draft Voucher pulls.', target: 10, rewardAmount: 3 }
            : q;
        return {
          ...migrated,
          shardReward: migrated.shardReward ?? template?.shardReward ?? 50,
          rankUpReward: migrated.rankUpReward ?? template?.rankUpReward ?? 100
        };
      });
    }
    return INITIAL_QUESTS;
  });

  const [marketListings, setMarketListings] = useState<MarketListing[]>(() => {
    const buildAllMarketListings = (existing: MarketListing[] = []): MarketListing[] => {
      const existingPlayerIds = new Set(existing.map((l) => l.playerId));
      const baseTs = Date.now();
      const extraListings = [...PLAYERS_DATABASE]
        .filter((p) => !existingPlayerIds.has(p.id))
        .sort((a, b) => b.ovr - a.ovr)
        .map((p, idx) => ({
          id: `list_${p.id}_${idx}`,
          instanceId: `market_inst_${p.id}_${idx}`,
          playerId: p.id,
          seller: 'System FC',
          price: Math.round(p.marketValue * (0.95 + Math.random() * 0.1)),
          listedAt: baseTs - idx * 1000
        }));
      return [...existing, ...extraListings];
    };

    const MARKET_SEED_VERSION = 'v3_neymar_125';
    const saved = localStorage.getItem('fc_market');
    const savedVer = localStorage.getItem('fc_market_seed_version');
    if (saved !== null) {
      try {
        const parsed: MarketListing[] = JSON.parse(saved);
        if (
          Array.isArray(parsed) &&
          ((parsed.length <= 10 && parsed.every((l) => l.seller === 'System FC')) ||
            savedVer !== MARKET_SEED_VERSION)
        ) {
          localStorage.setItem('fc_market_seed_version', MARKET_SEED_VERSION);
          return buildAllMarketListings(parsed);
        }
        return parsed;
      } catch {
        // fallback to full seeded market
      }
    }
    localStorage.setItem('fc_market_seed_version', MARKET_SEED_VERSION);
    return buildAllMarketListings();
  });

  const [divisionRank, setDivisionRank] = useState<DivisionRank>(() => {
    const saved = localStorage.getItem('fc_division');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved) as Partial<DivisionRank>;
        const stars = migrateLegacyFansToStars(parsed.h2hStars, parsed.fans);
        const tier = getDivisionFromStars(stars);
        return {
          name: tier.name,
          division: tier.division,
          fans: stars,
          maxFans: tier.maxStars === Infinity ? Math.max(stars, 51) : tier.maxStars,
          badgeColor: tier.badgeColor,
          h2hStars: stars,
          vsaStars: migrateLegacyFansToStars(parsed.vsaStars, parsed.fans),
        };
      } catch {
        // fallback below
      }
    }
    const baseTier = getDivisionFromStars(0);
    return {
      name: baseTier.name,
      division: baseTier.division,
      fans: 0,
      maxFans: baseTier.maxStars,
      badgeColor: baseTier.badgeColor,
      h2hStars: 0,
      vsaStars: 0,
    };
  });

  const [h2hStars, setH2hStars] = useState<number>(() => {
    const saved = localStorage.getItem('fc_h2h_stars');
    if (saved !== null) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    try {
      const divRaw = localStorage.getItem('fc_division');
      if (divRaw) {
        const parsed = JSON.parse(divRaw) as Partial<DivisionRank>;
        return migrateLegacyFansToStars(parsed.h2hStars, parsed.fans);
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const [vsaStars, setVsaStars] = useState<number>(() => {
    const saved = localStorage.getItem('fc_vsa_stars');
    if (saved !== null) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    try {
      const divRaw = localStorage.getItem('fc_division');
      if (divRaw) {
        const parsed = JSON.parse(divRaw) as Partial<DivisionRank>;
        return migrateLegacyFansToStars(parsed.vsaStars, parsed.fans);
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const [highestH2hTierIndex, setHighestH2hTierIndex] = useState<number>(() => {
    const saved = localStorage.getItem('fc_highest_h2h_tier');
    if (saved !== null) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    return getDivisionFromStars(h2hStars).index;
  });

  const [highestVsaTierIndex, setHighestVsaTierIndex] = useState<number>(() => {
    const saved = localStorage.getItem('fc_highest_vsa_tier');
    if (saved !== null) {
      const n = parseInt(saved, 10);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    return getDivisionFromStars(vsaStars).index;
  });

  const [h2hWinStreak, setH2hWinStreak] = useState<number>(() => {
    const saved = localStorage.getItem('fc_h2h_streak');
    const n = saved !== null ? parseInt(saved, 10) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });

  const [vsaWinStreak, setVsaWinStreak] = useState<number>(() => {
    const saved = localStorage.getItem('fc_vsa_streak');
    const n = saved !== null ? parseInt(saved, 10) : 0;
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });

  const [currentUsername, setCurrentUsername] = useState<string | null>(() => {
    const saved = localStorage.getItem('fc_active_user');
    return saved && saved.trim() ? saved.trim() : null;
  });
  const [isOwnerFlag, setIsOwnerFlag] = useState<boolean>(() => {
    const saved = localStorage.getItem('fc_active_user');
    return isClubOwner(saved);
  });
  const [showOwnerStudio, setShowOwnerStudio] = useState<boolean>(false);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    const savedUser = localStorage.getItem('fc_active_user');
    if (savedUser && savedUser.trim()) return false;
    return localStorage.getItem('fc_is_guest') === 'true';
  });
  const [authDefaultMode, setAuthDefaultMode] = useState<'login' | 'register'>('register');
  const [showAuthModal, setShowAuthModal] = useState<boolean>(() => {
    const savedUser = localStorage.getItem('fc_active_user');
    const guestActive = localStorage.getItem('fc_is_guest') === 'true';
    return !(savedUser && savedUser.trim()) && !guestActive;
  });
  const cloudHydratedRef = useRef<boolean>(false);

  const [currentScreen, setCurrentScreen] = useState<ScreenType>('home');
  const [activeMatchMode, setActiveMatchMode] = useState<'vs_attack' | 'h2h' | null>(null);
  const [activeOnlineConfig, setActiveOnlineConfig] = useState<OnlineMatchConfig | undefined>(undefined);
  const [activeVsaConfig, setActiveVsaConfig] = useState<VsaOnlineConfig | undefined>(undefined);
  const [lastMatchRewardSummary, setLastMatchRewardSummary] = useState<MatchRewardSummary | null>(null);
  const [rejoinRoom, setRejoinRoom] = useState<OnlineRoomRecord | null>(null);
  const [rejoinRole, setRejoinRole] = useState<'host' | 'guest'>('host');
  const [rejoinBusy, setRejoinBusy] = useState(false);
  const [packModalData, setPackModalData] = useState<{ packName: string; players: Player[]; bonusShards?: number } | null>(null);

  useEffect(() => {
    localStorage.setItem('fc_shards', (shards || 0).toString());
    localStorage.setItem('fc_claimed_signings', JSON.stringify(claimedSignings));
    localStorage.setItem('fc_coins', coins.toString());
    localStorage.setItem('fc_gems', gems.toString());
    localStorage.setItem('fc_vouchers', vouchers.toString());
    localStorage.setItem('fc_rank_up_points', rankUpPoints.toString());
    localStorage.setItem('fc_playstyle_points', playstylePoints.toString());
    localStorage.setItem('fc_daily_reward_date', lastDailyRewardDate);
    localStorage.setItem('fc_squad', JSON.stringify(squad));
    localStorage.setItem('fc_selected_formation', squad.formation || DEFAULT_FORMATION_ID);
    localStorage.setItem('fc_inventory', JSON.stringify(userInventory));
    localStorage.setItem('fc_draft_pity', JSON.stringify(draftPity));
    localStorage.setItem('fc_quests', JSON.stringify(quests));
    localStorage.setItem('fc_market', JSON.stringify(marketListings));
    localStorage.setItem('fc_division', JSON.stringify(divisionRank));
    localStorage.setItem('fc_h2h_stars', h2hStars.toString());
    localStorage.setItem('fc_vsa_stars', vsaStars.toString());
    localStorage.setItem('fc_highest_h2h_tier', highestH2hTierIndex.toString());
    localStorage.setItem('fc_highest_vsa_tier', highestVsaTierIndex.toString());
    localStorage.setItem('fc_h2h_streak', h2hWinStreak.toString());
    localStorage.setItem('fc_vsa_streak', vsaWinStreak.toString());
  }, [
    shards,
    claimedSignings,
    coins,
    gems,
    vouchers,
    rankUpPoints,
    playstylePoints,
    lastDailyRewardDate,
    squad,
    userInventory,
    draftPity,
    quests,
    marketListings,
    divisionRank,
    h2hStars,
    vsaStars,
    highestH2hTierIndex,
    highestVsaTierIndex,
    h2hWinStreak,
    vsaWinStreak,
  ]);

  const teamOvrBreakdown = computeSquadOvrBreakdown(squad, userInventory, PLAYERS_DATABASE);
  const teamOvr = teamOvrBreakdown.totalOvr;
  const isOwner = !isGuest && isClubOwner(currentUsername, isOwnerFlag);

  const applyCloudProfile = (profile: CloudUserProfile) => {
    cloudHydratedRef.current = false;
    const resolvedFormation = getFormationDefinition(
      profile.selectedFormation || profile.formation || DEFAULT_FORMATION_ID
    ).id;
    const cleanSquad = sanitizeSquadNoDuplicates(
      {
        formation: resolvedFormation,
        positions: profile.startingXI,
        bench: profile.bench,
        lineupPlaystyleLevels: profile.lineupPlaystyleLevels,
      },
      profile.inventory,
      PLAYERS_DATABASE
    );
    setShards(profile.shards);
    setClaimedSignings(profile.claimedSignings);
    setCoins(profile.coins);
    setGems(profile.gems);
    setVouchers(profile.vouchers);
    setRankUpPoints(profile.rankUpPoints);
    setPlaystylePoints(
      typeof profile.playstylePoints === 'number' && Number.isFinite(profile.playstylePoints)
        ? profile.playstylePoints
        : STARTER_PLAYSTYLE_POINTS
    );
    setLastDailyRewardDate(profile.lastDailyRewardDate);
    setUserInventory(profile.inventory);
    setSquad(cleanSquad);
    setDraftPity(profile.draftPity);
    setQuests(profile.quests);
    setDivisionRank(profile.divisionRank);
    setH2hStars(profile.h2hStars ?? 0);
    setVsaStars(profile.vsaStars ?? 0);
    setHighestH2hTierIndex(profile.highestH2hTierIndex ?? getDivisionFromStars(profile.h2hStars ?? 0).index);
    setHighestVsaTierIndex(profile.highestVsaTierIndex ?? getDivisionFromStars(profile.vsaStars ?? 0).index);
    setH2hWinStreak(profile.h2hWinStreak ?? 0);
    setVsaWinStreak(profile.vsaWinStreak ?? 0);
    setCurrentUsername(profile.username);
    setIsOwnerFlag(Boolean(profile.isOwner || isClubOwner(profile.username)));
    setIsGuest(false);
    localStorage.removeItem('fc_is_guest');
    localStorage.setItem('fc_active_user', profile.username);
    localStorage.setItem('fc_selected_formation', cleanSquad.formation);
    window.setTimeout(() => {
      cloudHydratedRef.current = true;
    }, 50);
  };

  const buildOnlineConfigFromRoom = (
    room: OnlineRoomRecord,
    role: 'host' | 'guest',
    localUser: string
  ): OnlineMatchConfig => {
    const oppUsername =
      role === 'host'
        ? room.guest || room.awayUsername || 'Opponent'
        : room.host || room.homeUsername || 'Opponent';
    const oppOvr =
      role === 'host'
        ? room.guestOvr || room.awayOvr || 120
        : room.hostOvr || room.homeOvr || 120;
    const rawLineup = role === 'host' ? room.awayLineup : room.homeLineup;
    const oppLineup =
      Array.isArray(rawLineup) && rawLineup.length === 11
        ? rawLineup
        : resolveSquadLineup(squad, userInventory, PLAYERS_DATABASE);

    return {
      roomId: room.roomId,
      role,
      localUsername: localUser,
      opponentUsername: oppUsername,
      opponentOvr: oppOvr,
      opponentLineup: oppLineup,
      initialState: room.state,
      initialGuestInput: room.guestInput,
    };
  };

  // On initial mount with a cached active user, pull cloud snapshot and recover any active online H2H match
  useEffect(() => {
    const initialUser = localStorage.getItem('fc_active_user');
    if (!initialUser) return;
    let cancelled = false;

    void fetchCloudProfile(initialUser).then((profile) => {
      if (cancelled) return;
      if (profile) {
        applyCloudProfile(profile);
      } else {
        cloudHydratedRef.current = true;
      }
    });

    const savedActiveMatch = loadActiveMatchFromStorage();
    if (savedActiveMatch) {
      void fetchMatchRoom(savedActiveMatch.roomId).then(async (room) => {
        if (cancelled) return;
        const isEnded = !room || room.status === 'finished' || room.state?.matchPhase === 'ENDED';
        if (isEnded) {
          clearActiveMatchFromStorage();
          setRejoinRoom(null);
          return;
        }
        const expectedUser =
          savedActiveMatch.role === 'host' ? room.homeUsername : room.awayUsername || room.guest;
        if (expectedUser && expectedUser !== initialUser) {
          return;
        }
        const matchStarted =
          room.status === 'playing' ||
          room.status === 'active' ||
          Boolean(room.awayUsername || room.guest || room.state);
        if (!matchStarted) {
          return;
        }

        await reconnectMatchPresence(room.roomId, savedActiveMatch.role);
        if (cancelled) return;

        setRejoinRoom(room);
        setRejoinRole(savedActiveMatch.role);
        setShowAuthModal(false);
        setActiveOnlineConfig(buildOnlineConfigFromRoom(room, savedActiveMatch.role, initialUser));
        setActiveMatchMode('h2h');
      });
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep live Home "Rejoin Live Match" banner synced with Firebase when not currently inside MatchEngine
  useEffect(() => {
    if (activeMatchMode || !currentUsername || isGuest) return;
    const saved = loadActiveMatchFromStorage();
    if (!saved) {
      setRejoinRoom(null);
      return;
    }

    const unsub = subscribeMatchRoom(saved.roomId, (room) => {
      if (!room || room.status === 'finished' || room.state?.matchPhase === 'ENDED') {
        clearActiveMatchFromStorage();
        setRejoinRoom(null);
        return;
      }
      const matchStarted =
        room.status === 'playing' ||
        room.status === 'active' ||
        Boolean(room.awayUsername || room.guest || room.state);
      if (matchStarted) {
        setRejoinRoom(room);
        setRejoinRole(saved.role);
      }
    });
    return () => unsub();
  }, [activeMatchMode, currentUsername, isGuest]);

  // Auto-sync currencies, OVR, inventory, ranks, PlayStyle Points, Stars, Starting XI, bench & quests to Firebase RTDB
  useEffect(() => {
    if (isGuest || !currentUsername || !cloudHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      void syncUserProfileToCloud(currentUsername, {
        ovr: teamOvr,
        coins,
        gems,
        shards,
        rankUpPoints,
        playstylePoints,
        vouchers,
        lastDailyRewardDate,
        inventory: userInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests,
        divisionRank,
        h2hStars,
        vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity,
        claimedSignings,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    isGuest,
    currentUsername,
    teamOvr,
    coins,
    gems,
    shards,
    rankUpPoints,
    playstylePoints,
    vouchers,
    lastDailyRewardDate,
    userInventory,
    squad,
    quests,
    divisionRank,
    h2hStars,
    vsaStars,
    highestH2hTierIndex,
    highestVsaTierIndex,
    h2hWinStreak,
    vsaWinStreak,
    draftPity,
    claimedSignings,
  ]);

  const buildFreshClubSeed = (): Omit<CloudUserProfile, 'username' | 'passwordHash' | 'updatedAt'> => {
    const freshInv: InventoryItem[] = Object.values(STARTER_SQUAD_IDS.positions).map((pid, idx) => ({
      instanceId: `inv_${idx}_${pid}`,
      playerId: pid!,
      level: 1,
      rank: 0,
    }));
    const starterPositions: Record<string, string | null> = {};
    Object.entries(STARTER_SQUAD_IDS.positions).forEach(([key, pid], idx) => {
      const match = freshInv.find((i) => i.instanceId === `inv_${idx}_${pid}` || i.playerId === pid);
      starterPositions[key] = match ? match.instanceId : null;
    });
    const freshSquad: Squad = {
      formation: STARTER_SQUAD_IDS.formation,
      positions: starterPositions,
      bench: Array.from({ length: BENCH_SLOT_COUNT }, () => null),
    };
    const freshOvr = computeSquadOvrBreakdown(freshSquad, freshInv, PLAYERS_DATABASE).totalOvr;
    const starterTier = getDivisionFromStars(0);
    return {
      ovr: freshOvr,
      coins: 500000,
      gems: 1500,
      shards: 5000,
      rankUpPoints: 500,
      playstylePoints: STARTER_PLAYSTYLE_POINTS,
      vouchers: 12,
      lastDailyRewardDate: '',
      inventory: freshInv,
      startingXI: freshSquad.positions,
      bench: freshSquad.bench!,
      formation: freshSquad.formation,
      selectedFormation: freshSquad.formation,
      quests: INITIAL_QUESTS,
      divisionRank: {
        name: starterTier.name,
        division: starterTier.division,
        fans: 0,
        maxFans: starterTier.maxStars,
        badgeColor: starterTier.badgeColor,
        h2hStars: 0,
        vsaStars: 0,
      },
      h2hStars: 0,
      vsaStars: 0,
      highestH2hTierIndex: 0,
      highestVsaTierIndex: 0,
      h2hWinStreak: 0,
      vsaWinStreak: 0,
      draftPity: { poolACount: 0, poolBCount: 0, totalPulls: 0 },
      claimedSignings: [],
    };
  };

  const handleSignIn = async (usernameInput: string, passwordInput: string) => {
    const res = await loginCloudAccount(usernameInput, passwordInput);
    if (!res.ok) return { ok: false, error: res.error };
    applyCloudProfile(res.profile);
    setShowAuthModal(false);
    setCurrentScreen('home');
    return { ok: true };
  };

  const handleCreateAccount = async (usernameInput: string, passwordInput: string) => {
    // First-time onboarding preserves existing local club; switching accounts starts a fresh club
    const seed = !currentUsername
      ? {
          ovr: teamOvr,
          coins,
          gems,
          shards,
          rankUpPoints,
          playstylePoints,
          vouchers,
          lastDailyRewardDate,
          inventory: userInventory,
          startingXI: squad.positions,
          bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
          formation: squad.formation || '4-3-3',
          quests,
          divisionRank,
          h2hStars,
          vsaStars,
          highestH2hTierIndex,
          highestVsaTierIndex,
          h2hWinStreak,
          vsaWinStreak,
          draftPity,
          claimedSignings,
        }
      : buildFreshClubSeed();

    const res = await createCloudAccount(usernameInput, passwordInput, seed);
    if (!res.ok) return { ok: false, error: res.error };
    applyCloudProfile(res.profile);
    setShowAuthModal(false);
    setCurrentScreen('home');
    return { ok: true };
  };

  const handlePlayAsGuest = () => {
    cloudHydratedRef.current = false;
    setCurrentUsername(null);
    setIsGuest(true);
    localStorage.removeItem('fc_active_user');
    localStorage.setItem('fc_is_guest', 'true');
    setShowAuthModal(false);
    setCurrentScreen('home');
  };

  const handleSignOut = () => {
    cloudHydratedRef.current = false;
    setCurrentUsername(null);
    setIsGuest(false);
    localStorage.removeItem('fc_active_user');
    localStorage.removeItem('fc_is_guest');
    setAuthDefaultMode('login');
    setShowAuthModal(true);
  };

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthDefaultMode(mode);
    setShowAuthModal(true);
  };

  const handlePerformDraft = (count: 1 | 10): DraftPullResult[] | null => {
    if (vouchers < count) return null;

    const poolAPlayers = PLAYERS_DATABASE.filter((p) => !p.starSigningExclusive && p.ovr >= 122 && p.ovr <= 124);
    const poolBPlayers = PLAYERS_DATABASE.filter((p) => !p.starSigningExclusive && p.ovr >= 118 && p.ovr <= 121);
    const poolCPlayers = PLAYERS_DATABASE.filter((p) => !p.starSigningExclusive && p.ovr >= 108 && p.ovr <= 117);

    let nextA = draftPity.poolACount;
    let nextB = draftPity.poolBCount;
    const results: DraftPullResult[] = [];
    const newInventoryItems: InventoryItem[] = [];
    const batchTs = Date.now();

    for (let i = 0; i < count; i++) {
      nextA += 1;
      nextB += 1;

      let pool: DraftPool;
      let isPity = false;

      if (nextA >= 70 && nextB >= 10) {
        // Both counters hit max on the same pull -> prioritize Pool A
        pool = 'A';
        isPity = true;
        nextA = 0;
        nextB = 9; // Keep Pool B guarantee primed for the very next non-Pool-A pull
      } else if (nextA >= 70) {
        pool = 'A';
        isPity = true;
        nextA = 0;
      } else if (nextB >= 10) {
        pool = 'B';
        isPity = true;
        nextB = 0;
      } else {
        const roll = Math.random() * 100;
        if (roll < 1.5) {
          pool = 'A';
          nextA = 0;
        } else if (roll < 20.0) {
          pool = 'B';
          nextB = 0;
        } else {
          pool = 'C';
        }
      }

      const sourcePool =
        pool === 'A' ? poolAPlayers : pool === 'B' ? poolBPlayers : poolCPlayers;
      const picked = sourcePool[Math.floor(Math.random() * sourcePool.length)];
      const instanceId = `draft_${batchTs}_${i}_${Math.random().toString(36).slice(2, 7)}`;

      results.push({
        instanceId,
        player: picked,
        pool,
        isPity
      });
      newInventoryItems.push({
        instanceId,
        playerId: picked.id,
        level: 1,
        rank: 0
      });
    }

    setVouchers((prev) => prev - count);
    setDraftPity((prev) => ({
      poolACount: nextA,
      poolBCount: nextB,
      totalPulls: prev.totalPulls + count
    }));
    setUserInventory((prev) => [...newInventoryItems, ...prev]);
    setQuests((prev) =>
      prev.map((q) => (q.id === 'q3' ? { ...q, progress: Math.min(q.target, q.progress + count) } : q))
    );

    return results;
  };

  const handleExchangeCards = (
    instanceIds: string[],
    rewardType: 'shards' | 'vouchers'
  ): { gained: number; exchangedCount: number } => {
    const equippedSet = new Set(Object.values(squad.positions).filter(Boolean) as string[]);
    const validIds = new Set(
      instanceIds.filter((id) => !equippedSet.has(id) && userInventory.some((inv) => inv.instanceId === id))
    );
    if (validIds.size === 0) return { gained: 0, exchangedCount: 0 };

    let totalShards = 0;
    let voucherPoints = 0;

    userInventory.forEach((inv) => {
      if (!validIds.has(inv.instanceId)) return;
      const p = PLAYERS_DATABASE.find((item) => item.id === inv.playerId);
      const ovr = p?.ovr ?? 110;
      if (ovr >= 122) {
        totalShards += 1500;
        voucherPoints += 6; // 3 Vouchers per Pool A card
      } else if (ovr >= 118) {
        totalShards += 450;
        voucherPoints += 2; // 1 Voucher per Pool B card
      } else {
        totalShards += 150;
        voucherPoints += 1; // 1 Voucher per 2 Pool C cards
      }
    });

    const vouchersGained = Math.floor(voucherPoints / 2);
    if (rewardType === 'vouchers' && vouchersGained <= 0) {
      return { gained: 0, exchangedCount: 0 };
    }

    setUserInventory((prev) => prev.filter((item) => !validIds.has(item.instanceId)));
    if (rewardType === 'shards') {
      setShards((prev) => prev + totalShards);
      return { gained: totalShards, exchangedCount: validIds.size };
    } else {
      setVouchers((prev) => prev + vouchersGained);
      return { gained: vouchersGained, exchangedCount: validIds.size };
    }
  };

  const handleAssignSquadSlot = (
    target: { kind: 'pitch'; key: string } | { kind: 'bench'; index: number },
    instanceId: string | null
  ) => {
    setSquad((prev) => {
      const nextPositions = { ...prev.positions };
      const nextBench = Array.from(
        { length: BENCH_SLOT_COUNT },
        (_, idx) => prev.bench?.[idx] ?? null
      );

      if (instanceId !== null) {
        const invItem = userInventory.find((i) => i.instanceId === instanceId);
        const player = invItem ? PLAYERS_DATABASE.find((p) => p.id === invItem.playerId) : undefined;
        if (!invItem || !player) return prev;

        const targetNorm = normalizePlayerName(player.name);
        const activeNamesExcludingTarget = getActiveSquadNormalizedNames(
          prev,
          userInventory,
          PLAYERS_DATABASE,
          target
        );
        if (targetNorm && activeNamesExcludingTarget.has(targetNorm)) {
          return prev;
        }

        // Vacate any other slot currently holding this exact player instance
        Object.keys(nextPositions).forEach((k) => {
          if (nextPositions[k] === instanceId) nextPositions[k] = null;
        });
        for (let i = 0; i < nextBench.length; i++) {
          if (nextBench[i] === instanceId) nextBench[i] = null;
        }
      }

      if (target.kind === 'pitch') {
        nextPositions[target.key] = instanceId;
      } else if (target.index >= 0 && target.index < BENCH_SLOT_COUNT) {
        nextBench[target.index] = instanceId;
      }

      return {
        ...prev,
        positions: nextPositions,
        bench: nextBench
      };
    });
  };

  const handleSelectFormation = (formationId: string) => {
    setSquad((prev) => remapSquadToFormation(prev, formationId, userInventory, PLAYERS_DATABASE));
  };

  const handleSwapSquadSlots = (
    slotA: { kind: 'pitch'; key: string } | { kind: 'bench'; index: number },
    slotB: { kind: 'pitch'; key: string } | { kind: 'bench'; index: number }
  ) => {
    if (
      slotA.kind === slotB.kind &&
      ((slotA.kind === 'pitch' && slotB.kind === 'pitch' && slotA.key === slotB.key) ||
        (slotA.kind === 'bench' && slotB.kind === 'bench' && slotA.index === slotB.index))
    ) {
      return;
    }

    setSquad((prev) => {
      const nextPositions = { ...prev.positions };
      const nextBench = Array.from(
        { length: BENCH_SLOT_COUNT },
        (_, idx) => prev.bench?.[idx] ?? null
      );

      const getVal = (s: typeof slotA) =>
        s.kind === 'pitch' ? nextPositions[s.key] ?? null : nextBench[s.index] ?? null;
      const setVal = (s: typeof slotA, v: string | null) => {
        if (s.kind === 'pitch') nextPositions[s.key] = v;
        else if (s.index >= 0 && s.index < BENCH_SLOT_COUNT) nextBench[s.index] = v;
      };

      const valA = getVal(slotA);
      const valB = getVal(slotB);
      setVal(slotA, valB);
      setVal(slotB, valA);

      return {
        ...prev,
        positions: nextPositions,
        bench: nextBench
      };
    });
  };

  const handleTrainPlayer = (instanceId: string): boolean => {
    if (coins < 10000) {
      return false;
    }
    setCoins((prev) => prev - 10000);
    setUserInventory((prev) =>
      prev.map((item) => (item.instanceId === instanceId ? { ...item, level: item.level + 1 } : item))
    );
    return true;
  };

  const handleRankUpPlayer = (
    instanceId: string
  ): { success: boolean; newRank?: number; cost?: number; reason?: string } => {
    const target = userInventory.find((item) => item.instanceId === instanceId);
    if (!target) return { success: false, reason: 'Player not found in My Club.' };
    const currentRank = target.rank ?? 0;
    if (currentRank >= MAX_PLAYER_RANK) {
      return { success: false, reason: 'Player is already at Max Rank 5 (Gold).' };
    }
    const cost = getNextRankCost(currentRank);
    if (cost === null) {
      return { success: false, reason: 'Player is already at Max Rank.' };
    }
    if (rankUpPoints < cost) {
      return {
        success: false,
        reason: `Need ${(cost - rankUpPoints).toLocaleString()} more Rank-Up Points (Cost: ${cost.toLocaleString()}).`
      };
    }
    const nextRank = currentRank + 1;
    setRankUpPoints((prev) => prev - cost);
    setUserInventory((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId ? { ...item, rank: nextRank } : item
      )
    );
    return { success: true, newRank: nextRank, cost };
  };

  const handleUpgradePlayStyle = (
    instanceId: string,
    playStyleId: PlayStyleId
  ): { success: boolean; level?: 1 | 2; cost?: number; reason?: string } => {
    const target = userInventory.find((item) => item.instanceId === instanceId);
    if (!target) {
      return { success: false, reason: 'Player not found in My Club.' };
    }
    const basePlayer = PLAYERS_DATABASE.find((p) => p.id === target.playerId);
    if (!basePlayer) {
      return { success: false, reason: 'Base player record unavailable.' };
    }

    const activeStyles = getPlayerPlayStyles(basePlayer, target.playstyleLevels);
    const existing = activeStyles.find((ps) => ps.id === playStyleId);
    const def = PLAYSTYLE_DEFINITIONS[playStyleId];

    if (existing?.tier === 'gold') {
      return { success: false, reason: `${def.plusName} is already Golden Lv.2+.` };
    }

    let nextLevel: 1 | 2;
    let cost: number;

    if (existing?.tier === 'silver') {
      const goldCount = activeStyles.filter((ps) => ps.tier === 'gold').length;
      if (goldCount >= MAX_GOLD_PLAYSTYLES) {
        return {
          success: false,
          reason: `Maximum ${MAX_GOLD_PLAYSTYLES} Golden Lv.2+ PlayStyles reached for this card.`,
        };
      }
      cost = PLAYSTYLE_UPGRADE_LV2_COST;
      if (playstylePoints < cost) {
        return {
          success: false,
          reason: `Need ${cost - playstylePoints} more PlayStyle Points (Cost: ${cost} PP).`,
        };
      }
      nextLevel = 2;
    } else {
      if (activeStyles.length >= MAX_ACTIVE_PLAYSTYLES) {
        return {
          success: false,
          reason: `Maximum ${MAX_ACTIVE_PLAYSTYLES} active PlayStyles reached for this card.`,
        };
      }
      cost = PLAYSTYLE_UNLOCK_LV1_COST;
      if (playstylePoints < cost) {
        return {
          success: false,
          reason: `Need ${cost - playstylePoints} more PlayStyle Points (Cost: ${cost} PP).`,
        };
      }
      nextLevel = 1;
    }

    const updatedLevels: PlayStyleLevelsMap = {
      ...(target.playstyleLevels || {}),
      [playStyleId]: nextLevel,
    };

    setPlaystylePoints((prev) => Math.max(0, prev - cost));
    setUserInventory((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId
          ? { ...item, playstyleLevels: updatedLevels }
          : item
      )
    );
    setSquad((prev) => ({
      ...prev,
      lineupPlaystyleLevels: {
        ...(prev.lineupPlaystyleLevels || {}),
        [instanceId]: updatedLevels,
      },
    }));

    return { success: true, level: nextLevel, cost };
  };

  const todayDateStr = new Date().toISOString().slice(0, 10);
  const dailyRewardClaimedToday = lastDailyRewardDate === todayDateStr;

  const handleClaimDailyReward = (): boolean => {
    if (dailyRewardClaimedToday) return false;
    setLastDailyRewardDate(todayDateStr);
    setRankUpPoints((prev) => prev + 150);
    setCoins((prev) => prev + 25000);
    setGems((prev) => prev + 50);
    return true;
  };

  const removeInstanceFromSquad = (instanceId: string) => {
    setSquad((prev) => {
      const nextPositions = { ...prev.positions };
      Object.keys(nextPositions).forEach((k) => {
        if (nextPositions[k] === instanceId) nextPositions[k] = null;
      });
      const nextBench = (prev.bench || []).map((id) => (id === instanceId ? null : id));
      return { ...prev, positions: nextPositions, bench: nextBench };
    });
  };

  const handleSellPlayer = (instanceId: string) => {
    const item = userInventory.find((i) => i.instanceId === instanceId);
    if (!item) return;
    const p = PLAYERS_DATABASE.find((pl) => pl.id === item.playerId);
    const saleValue = p ? Math.round(p.marketValue * 0.5) : 10000;

    removeInstanceFromSquad(instanceId);
    setUserInventory((prev) => prev.filter((i) => i.instanceId !== instanceId));
    setCoins((prev) => prev + saleValue);
  };

  const handleBuyPlayer = (listingId: string, price: number, playerId: string) => {
    setCoins((prev) => prev - price);
    setMarketListings((prev) => prev.filter((l) => l.id !== listingId));
    const newInstance: InventoryItem = {
      instanceId: `inv_${Date.now()}_${Math.random()}`,
      playerId,
      level: 1,
      rank: 0
    };
    setUserInventory((prev) => [...prev, newInstance]);
  };

  const handleListPlayer = (instanceId: string, price: number) => {
    const item = userInventory.find((i) => i.instanceId === instanceId);
    if (!item) return;
    removeInstanceFromSquad(instanceId);
    setUserInventory((prev) => prev.filter((i) => i.instanceId !== instanceId));
    const newListing: MarketListing = {
      id: `list_${Date.now()}`,
      instanceId,
      playerId: item.playerId,
      seller: 'You',
      price,
      listedAt: Date.now()
    };
    setMarketListings((prev) => [newListing, ...prev]);
  };

  const handleOpenPack = (packName: string, costType: 'coins' | 'gems', costAmount: number, guaranteedOvr: number) => {
    if (costType === 'coins') {
      if (coins < costAmount) return;
      setCoins((prev) => prev - costAmount);
    } else {
      if (gems < costAmount) return;
      setGems((prev) => prev - costAmount);
    }

    const count = packName.includes('Mega') ? 3 : packName.includes('Prime') ? 1 : 2;
    const bonusShards = packName.includes('Prime')
      ? 30
      : packName.includes('Mega')
        ? 25
        : packName.includes('Ultimate')
          ? 20
          : 10;
    const eligible = PLAYERS_DATABASE.filter((p) => !p.starSigningExclusive && p.ovr >= guaranteedOvr);
    const pulled: Player[] = [];
    for (let i = 0; i < count; i++) {
      const randP = eligible[Math.floor(Math.random() * eligible.length)];
      pulled.push(randP);
      setUserInventory((prev) => [
        ...prev,
        {
          instanceId: `pack_${Date.now()}_${i}_${Math.random()}`,
          playerId: randP.id,
          level: 1,
          rank: 0
        }
      ]);
    }

    setShards((prev) => prev + bonusShards);
    setPackModalData({ packName, players: pulled, bonusShards });
  };

  const handleClaimStarSigning = (
    offer: StarSigningOffer
  ): { success: boolean; player?: Player; reason?: string } => {
    if (claimedSignings.includes(offer.id)) {
      return { success: false, reason: 'This Star Signing has already been claimed.' };
    }
    if (shards < offer.shardCost) {
      return {
        success: false,
        reason: `You need ${(offer.shardCost - shards).toLocaleString()} more Event Shards.`
      };
    }
    const player = PLAYERS_DATABASE.find((p) => p.id === offer.playerId);
    if (!player) {
      return { success: false, reason: 'Featured player unavailable.' };
    }

    const newInstanceId = `signing_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setShards((prev) => prev - offer.shardCost);
    setUserInventory((prev) => [
      { instanceId: newInstanceId, playerId: player.id, level: 1, rank: 0 },
      ...prev
    ]);
    setClaimedSignings((prev) => [...prev, offer.id]);
    return { success: true, player };
  };

  const handleConvertPlayersToShards = (
    instanceIds: string[]
  ): { gained: number; convertedCount: number } => {
    const equippedSet = new Set(Object.values(squad.positions).filter(Boolean) as string[]);
    const validIds = new Set(
      instanceIds.filter((id) => !equippedSet.has(id) && userInventory.some((inv) => inv.instanceId === id))
    );
    if (validIds.size === 0) return { gained: 0, convertedCount: 0 };

    let totalGained = 0;
    userInventory.forEach((inv) => {
      if (!validIds.has(inv.instanceId)) return;
      const p = PLAYERS_DATABASE.find((item) => item.id === inv.playerId);
      totalGained += getShardConvertValue(p?.ovr ?? 110);
    });

    setUserInventory((prev) => prev.filter((item) => !validIds.has(item.instanceId)));
    setSquad((prev) => ({
      ...prev,
      bench: (prev.bench || []).map((id) => (id && validIds.has(id) ? null : id))
    }));
    setShards((prev) => prev + totalGained);
    return { gained: totalGained, convertedCount: validIds.size };
  };


  const handleClaimQuest = (questId: string) => {
    const q = quests.find((item) => item.id === questId);
    if (!q || q.claimed || q.progress < q.target) return;

    if (q.rewardType === 'coins') setCoins((prev) => prev + q.rewardAmount);
    if (q.rewardType === 'gems') setGems((prev) => prev + q.rewardAmount);
    if (q.rewardType === 'vouchers') setVouchers((prev) => prev + q.rewardAmount);

    const shardBonus = q.shardReward ?? 50;
    const rankUpBonus = q.rankUpReward ?? 100;
    setShards((prev) => prev + shardBonus);
    setRankUpPoints((prev) => prev + rankUpBonus);

    setQuests((prev) => prev.map((item) => (item.id === questId ? { ...item, claimed: true } : item)));
  };

  return (
    <div
      className={
        activeMatchMode
          ? 'h-[100dvh] w-screen overflow-hidden touch-none select-none bg-[#04060b] text-white flex flex-col font-sans relative'
          : 'min-h-screen w-full max-w-full bg-[#04060b] text-white flex flex-col font-sans relative'
      }
    >
      {/* Top Currency Bar - hidden during active 3D match */}
      {!activeMatchMode && (
        <TopBar
          shards={shards}
          coins={coins}
          gems={gems}
          vouchers={vouchers}
          rankUpPoints={rankUpPoints}
          playstylePoints={playstylePoints}
          h2hStars={h2hStars}
          vsaStars={vsaStars}
          teamOvr={teamOvr}
          currentUsername={currentUsername}
          isGuest={isGuest}
          isOwner={isOwner}
          onOpenOwnerStudio={() => {
            if (isOwner) setShowOwnerStudio(true);
          }}
          onOpenAuth={(mode) => openAuthModal(mode)}
          onSignOut={handleSignOut}
        />
      )}

      {/* Home Button when inside sub-screens (positioned above bottom nav on narrow phones so it never overlaps TopBar) */}
      {!activeMatchMode && currentScreen !== 'home' && (
        <button
          onClick={() => setCurrentScreen('home')}
          className="fixed bottom-20 left-3 sm:bottom-auto sm:top-3 sm:left-6 z-40 flex items-center gap-1.5 sm:gap-2 bg-[#070b14]/95 backdrop-blur-md border border-amber-500/40 px-3 sm:px-4 py-2 rounded-xl text-amber-400 hover:text-amber-300 shadow-lg transition-all"
        >
          <Home className="w-4 h-4" />
          <span className="text-xs font-black uppercase tracking-wider">Home</span>
        </button>
      )}

      {/* Main Content Viewport */}
      <main
        className={
          activeMatchMode
            ? 'flex-1 overflow-hidden flex flex-col'
            : 'flex-1 min-h-[100dvh] w-full max-w-full overflow-y-auto touch-pan-y [-webkit-overflow-scrolling:touch] flex flex-col pt-28 sm:pt-16 pb-28'
        }
      >
        {currentScreen === 'home' && (
          <HomeScreen
            onNavigate={setCurrentScreen}
            teamOvr={teamOvr}
            teamOvrBreakdown={teamOvrBreakdown}
            squad={squad}
            dailyRewardClaimed={dailyRewardClaimedToday}
            onClaimDailyReward={handleClaimDailyReward}
            rejoinMatch={
              rejoinRoom
                ? ({
                    roomId: rejoinRoom.roomId,
                    role: rejoinRole,
                    opponentName:
                      rejoinRole === 'host'
                        ? rejoinRoom.guest || rejoinRoom.awayUsername || 'Opponent'
                        : rejoinRoom.host || rejoinRoom.homeUsername || 'Opponent',
                    score: rejoinRoom.state?.score || { home: 0, away: 0 },
                    clock: rejoinRoom.state?.clock || 0,
                  } as HomeRejoinBannerInfo)
                : null
            }
            rejoinBusy={rejoinBusy}
            onRejoinMatch={async () => {
              if (!rejoinRoom || !currentUsername) return;
              setRejoinBusy(true);
              const latest = await fetchMatchRoom(rejoinRoom.roomId);
              if (!latest || latest.status === 'finished' || latest.state?.matchPhase === 'ENDED') {
                clearActiveMatchFromStorage();
                setRejoinRoom(null);
                setRejoinBusy(false);
                return;
              }
              await reconnectMatchPresence(latest.roomId, rejoinRole);
              saveActiveMatchToStorage({
                roomId: latest.roomId,
                role: rejoinRole,
                opponentName:
                  rejoinRole === 'host'
                    ? latest.guest || latest.awayUsername || 'Opponent'
                    : latest.host || latest.homeUsername || 'Opponent',
              });
              setRejoinBusy(false);
              setLastMatchRewardSummary(null);
              setActiveOnlineConfig(buildOnlineConfigFromRoom(latest, rejoinRole, currentUsername));
              setActiveMatchMode('h2h');
            }}
            onAbandonRejoinMatch={() => {
              if (rejoinRoom) {
                const field = rejoinRole === 'host' ? 'homeConnected' : 'awayConnected';
                void dbSet(dbRef(db, `matches/${rejoinRoom.roomId}/${field}`), false);
              }
              clearActiveMatchFromStorage();
              setRejoinRoom(null);
            }}
          />
        )}
        {currentScreen === 'draft' && (
          <DraftScreen
            vouchers={vouchers}
            shards={shards}
            pityState={draftPity}
            playersDb={PLAYERS_DATABASE}
            userInventory={userInventory}
            squad={squad}
            onPerformDraft={handlePerformDraft}
            onExchangeCards={handleExchangeCards}
            onGoToMyClub={() => setCurrentScreen('myclub')}
            onBack={() => setCurrentScreen('home')}
          />
        )}
        {currentScreen === 'myclub' && (
          <MyClubScreen
            squad={squad}
            teamOvr={teamOvr}
            teamOvrBreakdown={teamOvrBreakdown}
            coins={coins}
            rankUpPoints={rankUpPoints}
            playstylePoints={playstylePoints}
            playersDb={PLAYERS_DATABASE}
            userInventory={userInventory}
            onAssignSlot={handleAssignSquadSlot}
            onSwapSlots={handleSwapSquadSlots}
            onSelectFormation={handleSelectFormation}
            onTrainPlayer={handleTrainPlayer}
            onRankUpPlayer={handleRankUpPlayer}
            onUpgradePlayStyle={handleUpgradePlayStyle}
            onSellPlayer={handleSellPlayer}
          />
        )}
        {currentScreen === 'play' && (
          <PlayScreen
            divisionRank={divisionRank}
            h2hStars={h2hStars}
            vsaStars={vsaStars}
            h2hWinStreak={h2hWinStreak}
            vsaWinStreak={vsaWinStreak}
            teamOvr={teamOvr}
            teamOvrBreakdown={teamOvrBreakdown}
            squad={squad}
            userInventory={userInventory}
            currentUsername={currentUsername}
            isGuest={isGuest}
            onRequireAuth={(mode) => openAuthModal(mode ?? 'register')}
            onStartMatch={(mode, onlineConfig, onlineVsaConfig) => {
              if (onlineConfig) {
                saveActiveMatchToStorage({
                  roomId: onlineConfig.roomId,
                  role: onlineConfig.role,
                  opponentName: onlineConfig.opponentUsername,
                });
              }
              setLastMatchRewardSummary(null);
              setActiveOnlineConfig(onlineConfig);
              setActiveVsaConfig(onlineVsaConfig);
              setActiveMatchMode(mode);
            }}
          />
        )}
        {currentScreen === 'market' && (
          <MarketScreen
            playersDb={PLAYERS_DATABASE}
            marketListings={marketListings}
            coins={coins}
            userInventory={userInventory}
            onBuyPlayer={handleBuyPlayer}
            onListPlayer={handleListPlayer}
          />
        )}
        {currentScreen === 'store' && (
          <StoreScreen
            coins={coins}
            gems={gems}
            onOpenPack={handleOpenPack}
            onBuyVouchers={(costGems, count) => {
              if (gems < costGems) return;
              setGems((prev) => prev - costGems);
              setVouchers((prev) => prev + count);
            }}
          />
        )}
        {currentScreen === 'signings' && (
          <StarSigningsScreen
            shards={shards}
            galleryOffers={STAR_SIGNINGS_GALLERY}
            claimedOfferIds={claimedSignings}
            playersDb={PLAYERS_DATABASE}
            userInventory={userInventory}
            squad={squad}
            onClaimStarSigning={handleClaimStarSigning}
            onConvertPlayersToShards={handleConvertPlayersToShards}
            onGoToMyClub={() => setCurrentScreen('myclub')}
          />
        )}
        {currentScreen === 'quests' && (
          <QuestsScreen
            quests={quests}
            onClaimQuest={handleClaimQuest}
          />
        )}
      </main>

      {/* Pack Opening Modal */}
      {packModalData && (
        <PackOpeningModal
          packName={packModalData.packName}
          players={packModalData.players}
          bonusShards={packModalData.bonusShards}
          onClose={() => setPackModalData(null)}
        />
      )}

      {/* Owner Studio Modal (Owner Only) */}
      {showOwnerStudio && isOwner && currentUsername && (
        <OwnerStudioModal
          username={currentUsername}
          playstylePoints={playstylePoints}
          rankUpPoints={rankUpPoints}
          coins={coins}
          gems={gems}
          onGrantPp={(amount) => setPlaystylePoints((prev) => prev + amount)}
          onGrantRankUp={(amount) => setRankUpPoints((prev) => prev + amount)}
          onGrantCoins={(amount) => setCoins((prev) => prev + amount)}
          onGrantGems={(amount) => setGems((prev) => prev + amount)}
          onClose={() => setShowOwnerStudio(false)}
        />
      )}

      {/* Bottom Navigation Dock - hidden during active 3D match */}
      {!activeMatchMode && (
        <BottomNav currentScreen={currentScreen} onNavigate={setCurrentScreen} />
      )}

      {/* Login / Create Account / Switch Account / Guest Gate */}
      {showAuthModal && !activeMatchMode && (
        <AuthScreen
          currentUsername={currentUsername}
          isGuest={isGuest}
          initialMode={authDefaultMode}
          canCancel={Boolean(currentUsername || isGuest)}
          onCancel={() => setShowAuthModal(false)}
          onPlayAsGuest={handlePlayAsGuest}
          onSignIn={handleSignIn}
          onCreateAccount={handleCreateAccount}
        />
      )}

      {/* Fullscreen 3D Match Engine Overlay */}
      {activeMatchMode && (
        <MatchEngine
          mode={activeMatchMode}
          squad={squad}
          userInventory={userInventory}
          divisionRank={divisionRank}
          teamOvr={teamOvr}
          onlineConfig={activeOnlineConfig}
          onlineVsaConfig={activeVsaConfig}
          rewardSummary={lastMatchRewardSummary}
          onFinishMatch={(userScore, oppScore, won) => {
            if (activeOnlineConfig) {
              clearActiveMatchFromStorage();
              setRejoinRoom(null);
            }
            const mode = activeMatchMode || 'h2h';
            const isWin = won || userScore > oppScore;
            const isDraw = !isWin && userScore === oppScore;

            const currentStars = mode === 'vs_attack' ? vsaStars : h2hStars;
            const currentHighest = mode === 'vs_attack' ? highestVsaTierIndex : highestH2hTierIndex;
            const currentStreak = mode === 'vs_attack' ? vsaWinStreak : h2hWinStreak;

            const starResult = computeStarMatchResult({
              currentStars,
              highestTierIndex: currentHighest,
              currentWinStreak: currentStreak,
              userScore,
              oppScore,
            });

            const coinsEarned = isWin ? 50000 : isDraw ? 25000 : 15000;
            const shardsEarned = isWin ? 500 : isDraw ? 250 : 150;
            const rankUpEarned = isWin ? 100 : isDraw ? 50 : 25;
            if (isWin) {
              setVouchers((prev) => prev + 2);
            }

            const newTotalPp = playstylePoints + starResult.ppEarned;
            if (starResult.ppEarned > 0) {
              setPlaystylePoints(newTotalPp);
            }

            if (mode === 'vs_attack') {
              setVsaStars(starResult.newStars);
              setHighestVsaTierIndex(starResult.nextHighestTierIndex);
              setVsaWinStreak(starResult.newWinStreak);
            } else {
              setH2hStars(starResult.newStars);
              setHighestH2hTierIndex(starResult.nextHighestTierIndex);
              setH2hWinStreak(starResult.newWinStreak);
            }

            const nextH2hStars = mode === 'h2h' ? starResult.newStars : h2hStars;
            const nextVsaStars = mode === 'vs_attack' ? starResult.newStars : vsaStars;
            const bestTier = getDivisionFromStars(Math.max(nextH2hStars, nextVsaStars));

            setCoins((prev) => prev + coinsEarned);
            setShards((prev) => prev + shardsEarned);
            setRankUpPoints((prev) => prev + rankUpEarned);
            setDivisionRank({
              name: bestTier.name,
              division: bestTier.division,
              fans: Math.max(nextH2hStars, nextVsaStars),
              maxFans: bestTier.maxStars === Infinity ? Math.max(nextH2hStars, nextVsaStars) : bestTier.maxStars,
              badgeColor: bestTier.badgeColor,
              h2hStars: nextH2hStars,
              vsaStars: nextVsaStars,
            });
            setQuests((prev) =>
              prev.map((q) => (q.id === 'q2' ? { ...q, progress: Math.min(q.target, q.progress + 1) } : q))
            );

            setLastMatchRewardSummary({
              mode,
              outcome: starResult.outcome,
              starDelta: starResult.starDelta,
              bonusStreakStar: starResult.bonusStreakStar,
              newWinStreak: starResult.newWinStreak,
              oldStars: starResult.oldStars,
              newStars: starResult.newStars,
              tierBeforeName: starResult.tierBefore.name,
              tierAfterName: starResult.tierAfter.name,
              tierAfterFormatted: formatDivisionWithStars(starResult.newStars),
              promotedTiersCount: starResult.promotedTiersCount,
              ppEarned: starResult.ppEarned,
              newTotalPp,
              coinsEarned,
              shardsEarned,
              rankUpEarned,
            });
          }}
          onExit={() => {
            setActiveMatchMode(null);
            setActiveOnlineConfig(undefined);
            setActiveVsaConfig(undefined);
            setLastMatchRewardSummary(null);
          }}
        />
      )}
    </div>
  );
}
