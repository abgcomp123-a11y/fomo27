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
  BADGE_STORE_EXPIRES_AT,
  WINTER_BADGE_ID,
  ChristmasDailyProgress,
  ChristmasMatchChallenge,
  SignatureBoxProgress,
  FriendRequestRecord,
  FriendSquadPreview,
  GlobalAnnouncement,
  InboxMessage,
  CustomOpponentConfig,
  MatchPlayerSpec,
  PreMatchShowcaseConfig,
} from './types';
import {
  ALL_PLAYERS_CATALOG,
  PLAYERS_DATABASE,
  SHAPESHIFTER_POOL_A_PLAYERS,
  LEV_YASHIN_SIGNATURE,
  STARTER_SQUAD_IDS,
  INITIAL_QUESTS,
  STAR_SIGNINGS_GALLERY,
} from './data/players';
import {
  ALL_FORMATIONS,
  BENCH_SLOT_COUNT,
  buildAiOpponentLineup,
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
  getPlayerAltPositions,
  MAX_PLAYER_RANK,
  normalizePlayerName,
  remapSquadToFormation,
  resolveSquadLineup,
  sanitizeSquadNoDuplicates,
} from './utils/teamOvr';
import {
  clearActiveMatchFromStorage,
  createCloudAccount,
  createWelcomeInboxMessage,
  db,
  fetchCloudProfile,
  fetchMatchRoom,
  isClubOwner,
  loadActiveMatchFromStorage,
  loginCloudAccount,
  normalizeClaimedAnnouncements,
  normalizeInboxMessages,
  OnlineRoomRecord,
  pushInboxMessageToCloud,
  reconnectMatchPresence,
  saveActiveMatchToStorage,
  saveClaimedAnnouncementsToCloud,
  saveUserInboxToCloud,
  subscribeGlobalAnnouncements,
  subscribeMatchRoom,
  subscribeUserSocialData,
  syncUserProfileToCloud,
  WELCOME_INBOX_ID,
} from './services/firebaseService';
import { ref as dbRef, set as dbSet } from 'firebase/database';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { AuthScreen } from './components/AuthScreen';
import { OwnerStudioModal } from './components/OwnerStudioModal';
import { SettingsCreditsModal } from './components/SettingsCreditsModal';
import { FriendsModal } from './components/FriendsModal';
import { InboxModal } from './components/InboxModal';
import { GlobalAnnouncementModal } from './components/GlobalAnnouncementModal';
import { HomeScreen, HomeRejoinBannerInfo } from './screens/HomeScreen';
import { DraftScreen } from './screens/DraftScreen';
import { MyClubScreen } from './screens/MyClubScreen';
import { PlayScreen } from './screens/PlayScreen';
import { MarketScreen } from './screens/MarketScreen';
import { StoreScreen } from './screens/StoreScreen';
import { StarSigningsScreen, getShardConvertValue } from './screens/StarSigningsScreen';
import { QuestsScreen } from './screens/QuestsScreen';
import { ChristmasEventScreen } from './screens/ChristmasEventScreen';
import { SignatureBoxScreen } from './screens/SignatureBoxScreen';
import { PackOpeningModal } from './components/PackOpeningModal';
import { MatchEngine } from './components/MatchEngine';
import {
  buildWinterAllStarsLineup,
  ChristmasGiftReward,
  createEmptyChristmasProgress,
  getChristmasGiftRewardForClaimCount,
  getTodayUtcDateStr,
  normalizeChristmasProgress,
} from './utils/christmasEvent';
import {
  createEmptySignatureBoxProgress,
  getNextSignatureDraftCost,
  normalizeSignatureBoxProgress,
  SignatureDraftOutcome,
  YASHIN_SIGNATURE_BOX_SLOTS,
} from './utils/signatureBox';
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

  const [fomoPoints, setFomoPoints] = useState<number>(() => {
    const saved = localStorage.getItem('fc_fomo_points');
    if (saved === null) return 0;
    const parsed = parseInt(saved, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });

  const [claimedFpMilestones, setClaimedFpMilestones] = useState<number[]>(() => {
    const saved = localStorage.getItem('fc_claimed_fp_milestones');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map((x) => Number(x)).filter(Number.isFinite);
      } catch {}
    }
    return [];
  });

  const [ownedBadges, setOwnedBadges] = useState<string[]>(() => {
    const saved = localStorage.getItem('fc_owned_badges');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const list = parsed.filter((x) => typeof x === 'string');
          return Date.now() >= BADGE_STORE_EXPIRES_AT
            ? list.filter((id) => id !== WINTER_BADGE_ID)
            : list;
        }
      } catch {}
    }
    return [];
  });

  const [equippedBadgeId, setEquippedBadgeId] = useState<string | null>(() => {
    const saved = localStorage.getItem('fc_equipped_badge_id') || null;
    if (saved === WINTER_BADGE_ID && Date.now() >= BADGE_STORE_EXPIRES_AT) {
      return null;
    }
    return saved;
  });

  const [lastDailyRewardDate, setLastDailyRewardDate] = useState<string>(() => {
    return localStorage.getItem('fc_daily_reward_date') || '';
  });

  const [dailyLoginStreak, setDailyLoginStreak] = useState<number>(() => {
    const saved = localStorage.getItem('fc_daily_login_streak');
    if (saved !== null) {
      const parsed = parseInt(saved, 10);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
    return localStorage.getItem('fc_daily_reward_date') ? 1 : 0;
  });

  const [christmasProgress, setChristmasProgress] = useState<ChristmasDailyProgress>(() => {
    const today = getTodayUtcDateStr();
    const saved = localStorage.getItem('fc_christmas_progress');
    if (saved) {
      try {
        return normalizeChristmasProgress(JSON.parse(saved), today);
      } catch {
        // ignore
      }
    }
    return createEmptyChristmasProgress(today);
  });

  const [christmasGiftClaimCount, setChristmasGiftClaimCount] = useState<number>(() => {
    const saved = localStorage.getItem('fc_christmas_gift_count');
    const parsed = saved !== null ? parseInt(saved, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });

  const [signatureBoxProgress, setSignatureBoxProgress] = useState<SignatureBoxProgress>(() => {
    const saved = localStorage.getItem('fc_signature_box_progress');
    if (saved) {
      try {
        return normalizeSignatureBoxProgress(JSON.parse(saved));
      } catch {
        // ignore invalid JSON
      }
    }
    return createEmptySignatureBoxProgress();
  });

  const [userInventory, setUserInventory] = useState<InventoryItem[]>(() => {
    const hydrateItem = (item: any): InventoryItem => {
      const base = ALL_PLAYERS_CATALOG.find((p) => p.id === item.playerId);
      const mergedPlayer = base ? { ...base, ...item.player } : item.player;
      return {
        ...item,
        level: typeof item.level === 'number' ? item.level : 1,
        rank: typeof item.rank === 'number' ? Math.max(0, Math.min(MAX_PLAYER_RANK, item.rank)) : 0,
        player: mergedPlayer
          ? {
              ...mergedPlayer,
              altPositions:
                mergedPlayer.altPositions ??
                base?.altPositions ??
                getPlayerAltPositions(mergedPlayer),
            }
          : mergedPlayer,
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
      const p = ALL_PLAYERS_CATALOG.find((item) => item.id === inv.playerId);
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
          const pA = ALL_PLAYERS_CATALOG.find((p) => p.id === a.playerId);
          const pB = ALL_PLAYERS_CATALOG.find((p) => p.id === b.playerId);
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
          ALL_PLAYERS_CATALOG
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
      ALL_PLAYERS_CATALOG
    );
  });

  const [draftPity, setDraftPity] = useState<DraftPityState>(() => {
    const saved = localStorage.getItem('fc_draft_pity');
    const savedA = localStorage.getItem('fc_pool_a_counter');
    const savedB = localStorage.getItem('fc_pool_b_counter');
    let parsed: Partial<DraftPityState> = {};
    if (saved !== null) {
      try {
        parsed = JSON.parse(saved) as Partial<DraftPityState>;
      } catch {
        // ignore invalid JSON
      }
    }
    const rawA =
      savedA !== null && Number.isFinite(parseInt(savedA, 10))
        ? parseInt(savedA, 10)
        : typeof parsed.poolACounter === 'number' && Number.isFinite(parsed.poolACounter)
          ? Math.floor(parsed.poolACounter)
          : typeof parsed.poolACount === 'number' && Number.isFinite(parsed.poolACount)
            ? 70 - Math.min(69, Math.max(0, Math.floor(parsed.poolACount)))
            : 70;
    const rawB =
      savedB !== null && Number.isFinite(parseInt(savedB, 10))
        ? parseInt(savedB, 10)
        : typeof parsed.poolBCounter === 'number' && Number.isFinite(parsed.poolBCounter)
          ? Math.floor(parsed.poolBCounter)
          : typeof parsed.poolBCount === 'number' && Number.isFinite(parsed.poolBCount)
            ? 10 - Math.min(9, Math.max(0, Math.floor(parsed.poolBCount)))
            : 10;
    const poolACounter = Math.max(1, Math.min(70, rawA));
    const poolBCounter = Math.max(1, Math.min(10, rawB));
    return {
      poolACounter,
      poolBCounter,
      poolACount: 70 - poolACounter,
      poolBCount: 10 - poolBCounter,
      totalPulls: typeof parsed.totalPulls === 'number' ? Math.max(0, Math.floor(parsed.totalPulls)) : 0,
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
        .filter((p) => !p.isSignatureExclusive && p.rarity !== 'Shapeshifter' && !existingPlayerIds.has(p.id))
        .sort((a, b) => b.ovr - a.ovr)
        .map((p, idx) => ({
          id: `list_${p.id}_${idx}`,
          instanceId: `market_inst_${p.id}_${idx}`,
          playerId: p.id,
          seller: 'System FC',
          price: Math.round(p.marketValue * (0.95 + Math.random() * 0.1)),
          listedAt: baseTs - idx * 1000
        }));
      const cleanExisting = existing.filter((l) => {
        const p = ALL_PLAYERS_CATALOG.find((item) => item.id === l.playerId);
        return !p?.isSignatureExclusive && !(l.seller === 'System FC' && p?.rarity === 'Shapeshifter');
      });
      return [...cleanExisting, ...extraListings];
    };

    const MARKET_SEED_VERSION = 'v5_shapeshifter_excl';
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
        return parsed.filter((l) => {
          const p = ALL_PLAYERS_CATALOG.find((item) => item.id === l.playerId);
          return !p?.isSignatureExclusive && !(l.seller === 'System FC' && p?.rarity === 'Shapeshifter');
        });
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
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showFriendsModal, setShowFriendsModal] = useState<boolean>(false);
  const [showInboxModal, setShowInboxModal] = useState<boolean>(false);
  const [showAnnouncementComposer, setShowAnnouncementComposer] = useState<boolean>(false);
  const [friends, setFriends] = useState<string[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [globalAnnouncements, setGlobalAnnouncements] = useState<GlobalAnnouncement[]>([]);
  const [claimedAnnouncements, setClaimedAnnouncements] = useState<string[]>(() => {
    try {
      const savedUser = localStorage.getItem('fc_active_user');
      const key = savedUser && savedUser.trim() ? 'fc_claimed_announcements' : 'fc_claimed_announcements_guest';
      const raw = localStorage.getItem(key) ?? localStorage.getItem('fc_claimed_announcements');
      return raw ? normalizeClaimedAnnouncements(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  });
  const [inboxMessages, setInboxMessages] = useState<InboxMessage[]>(() => {
    try {
      const raw = localStorage.getItem('fc_inbox');
      const seeded = localStorage.getItem('fc_inbox_welcome_seeded') === 'true';
      const parsed = raw ? normalizeInboxMessages(JSON.parse(raw)) : [];
      if (!seeded && !parsed.some((m) => m.id === WELCOME_INBOX_ID)) {
        localStorage.setItem('fc_inbox_welcome_seeded', 'true');
        return [createWelcomeInboxMessage(), ...parsed];
      }
      return parsed;
    } catch {
      return [createWelcomeInboxMessage()];
    }
  });
  const [activeMatchMode, setActiveMatchMode] = useState<'vs_attack' | 'h2h' | null>(null);
  const [activeChristmasChallenge, setActiveChristmasChallenge] = useState<ChristmasMatchChallenge | null>(null);
  const [lastClaimedChristmasGift, setLastClaimedChristmasGift] = useState<{
    reward: ChristmasGiftReward;
    awardedPlayer?: Player | null;
  } | null>(null);
  const [activeOnlineConfig, setActiveOnlineConfig] = useState<OnlineMatchConfig | undefined>(undefined);
  const [activeVsaConfig, setActiveVsaConfig] = useState<VsaOnlineConfig | undefined>(undefined);
  const [activeCustomOpponent, setActiveCustomOpponent] = useState<CustomOpponentConfig | null>(null);
  const [activeFriendlyMatch, setActiveFriendlyMatch] = useState<boolean>(false);
  const [activePreMatchShowcase, setActivePreMatchShowcase] = useState<PreMatchShowcaseConfig | null>(null);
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
    localStorage.setItem('fc_daily_login_streak', dailyLoginStreak.toString());
    localStorage.setItem('fc_christmas_progress', JSON.stringify(christmasProgress));
    localStorage.setItem('fc_christmas_gift_count', christmasGiftClaimCount.toString());
    localStorage.setItem('fc_signature_box_progress', JSON.stringify(signatureBoxProgress));
    localStorage.setItem('fc_squad', JSON.stringify(squad));
    localStorage.setItem('fc_selected_formation', squad.formation || DEFAULT_FORMATION_ID);
    localStorage.setItem('fc_inventory', JSON.stringify(userInventory));
    localStorage.setItem('fc_draft_pity', JSON.stringify(draftPity));
    localStorage.setItem('fc_pool_a_counter', String(draftPity.poolACounter ?? 70));
    localStorage.setItem('fc_pool_b_counter', String(draftPity.poolBCounter ?? 10));
    localStorage.setItem('fc_quests', JSON.stringify(quests));
    localStorage.setItem('fc_market', JSON.stringify(marketListings));
    localStorage.setItem('fc_division', JSON.stringify(divisionRank));
    localStorage.setItem('fc_h2h_stars', h2hStars.toString());
    localStorage.setItem('fc_vsa_stars', vsaStars.toString());
    localStorage.setItem('fc_total_stars', (h2hStars + vsaStars).toString());
    localStorage.setItem('fc_highest_h2h_tier', highestH2hTierIndex.toString());
    localStorage.setItem('fc_highest_vsa_tier', highestVsaTierIndex.toString());
    localStorage.setItem('fc_h2h_streak', h2hWinStreak.toString());
    localStorage.setItem('fc_vsa_streak', vsaWinStreak.toString());
    localStorage.setItem('fc_fomo_points', fomoPoints.toString());
    localStorage.setItem('fc_claimed_fp_milestones', JSON.stringify(claimedFpMilestones));
    localStorage.setItem('fc_owned_badges', JSON.stringify(ownedBadges));
    if (equippedBadgeId) {
      localStorage.setItem('fc_equipped_badge_id', equippedBadgeId);
    } else {
      localStorage.removeItem('fc_equipped_badge_id');
    }
    localStorage.setItem('fc_inbox', JSON.stringify(inboxMessages));
  }, [
    shards,
    claimedSignings,
    coins,
    gems,
    vouchers,
    rankUpPoints,
    playstylePoints,
    lastDailyRewardDate,
    dailyLoginStreak,
    christmasProgress,
    christmasGiftClaimCount,
    signatureBoxProgress,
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
    fomoPoints,
    claimedFpMilestones,
    ownedBadges,
    equippedBadgeId,
    inboxMessages,
  ]);

  const baseTeamOvrBreakdown = computeSquadOvrBreakdown(squad, userInventory, ALL_PLAYERS_CATALOG);
  const badgeOvrBonus =
    equippedBadgeId === WINTER_BADGE_ID && Date.now() < BADGE_STORE_EXPIRES_AT ? 2 : 0;
  const teamOvr = baseTeamOvrBreakdown.totalOvr + badgeOvrBonus;
  const teamOvrBreakdown = {
    ...baseTeamOvrBreakdown,
    totalOvr: teamOvr,
  };
  const isOwner = !isGuest && isClubOwner(currentUsername, isOwnerFlag);
  const isExactOwnerAccount = !isGuest && (currentUsername || '').trim().toLowerCase() === 'owner';

  const getDismissedStorageKey = (uname: string | null, guest: boolean) =>
    `fc_dismissed_announcements_${!guest && uname ? uname.trim().toLowerCase() : 'guest'}`;

  const loadDismissedAnnouncements = (uname: string | null, guest: boolean): Set<string> => {
    try {
      const raw = localStorage.getItem(getDismissedStorageKey(uname, guest));
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
    } catch {
      return new Set();
    }
  };

  const addDismissedAnnouncements = (ids: string[]) => {
    if (ids.length === 0) return;
    const key = getDismissedStorageKey(currentUsername, isGuest);
    const set = loadDismissedAnnouncements(currentUsername, isGuest);
    ids.forEach((id) => set.add(id));
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  };

  const mergeAnnouncementsIntoInbox = (
    baseInbox: InboxMessage[],
    announcements: GlobalAnnouncement[],
    claimedIds: string[],
    uname: string | null,
    guest: boolean
  ): InboxMessage[] => {
    const claimedSet = new Set(claimedIds);
    const dismissedSet = loadDismissedAnnouncements(uname, guest);
    const annById = new Map(announcements.map((a) => [a.id, a]));
    const existingIds = new Set<string>();
    const out: InboxMessage[] = [];

    baseInbox.forEach((msg) => {
      if (msg.isGlobalAnnouncement) {
        if (dismissedSet.has(msg.id)) return;
        const activeAnn = annById.get(msg.id);
        const isClaimed = Boolean(msg.claimed || claimedSet.has(msg.id));
        if (!activeAnn && !isClaimed) {
          // Announcement removed by owner before being claimed
          return;
        }
        existingIds.add(msg.id);
        out.push({
          ...msg,
          sender: activeAnn?.sender || msg.sender || 'ANNOUNCEMENT FROM ABG',
          title: activeAnn?.title || msg.title,
          body: activeAnn?.body || msg.body,
          reward: activeAnn?.reward ?? msg.reward,
          ...(activeAnn?.reward || msg.reward ? { claimed: isClaimed } : {}),
        });
      } else {
        existingIds.add(msg.id);
        out.push(msg);
      }
    });

    announcements.forEach((ann) => {
      if (existingIds.has(ann.id)) return;
      if (dismissedSet.has(ann.id)) return;
      if (claimedSet.has(ann.id)) return;
      out.push({
        id: ann.id,
        sender: ann.sender || 'ANNOUNCEMENT FROM ABG',
        isGlobalAnnouncement: true,
        title: ann.title,
        body: ann.body,
        sentAt: ann.sentAt,
        read: false,
        ...(ann.reward ? { reward: ann.reward, claimed: false } : {}),
      });
    });

    return out.sort((a, b) => b.sentAt - a.sentAt);
  };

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
      ALL_PLAYERS_CATALOG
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
    setDailyLoginStreak(
      typeof profile.dailyLoginStreak === 'number' && Number.isFinite(profile.dailyLoginStreak)
        ? Math.max(0, Math.floor(profile.dailyLoginStreak))
        : profile.lastDailyRewardDate
          ? 1
          : 0
    );
    setChristmasProgress(normalizeChristmasProgress(profile.christmasProgress, getTodayUtcDateStr()));
    setChristmasGiftClaimCount(
      typeof profile.christmasGiftClaimCount === 'number' &&
        Number.isFinite(profile.christmasGiftClaimCount)
        ? Math.max(0, Math.floor(profile.christmasGiftClaimCount))
        : 0
    );
    setSignatureBoxProgress(normalizeSignatureBoxProgress(profile.signatureBoxProgress));
    setUserInventory(profile.inventory);
    setSquad(cleanSquad);
    const resolvedPoolACounter = Math.max(
      1,
      Math.min(
        70,
        profile.poolACounter ??
          profile.draftPity?.poolACounter ??
          (70 - Math.min(69, Math.max(0, profile.draftPity?.poolACount ?? 0)))
      )
    );
    const resolvedPoolBCounter = Math.max(
      1,
      Math.min(
        10,
        profile.poolBCounter ??
          profile.draftPity?.poolBCounter ??
          (10 - Math.min(9, Math.max(0, profile.draftPity?.poolBCount ?? 0)))
      )
    );
    setDraftPity({
      poolACounter: resolvedPoolACounter,
      poolBCounter: resolvedPoolBCounter,
      poolACount: 70 - resolvedPoolACounter,
      poolBCount: 10 - resolvedPoolBCounter,
      totalPulls: profile.draftPity?.totalPulls ?? 0,
    });
    setQuests(profile.quests);
    setDivisionRank(profile.divisionRank);
    setH2hStars(profile.h2hStars ?? 0);
    setVsaStars(profile.vsaStars ?? 0);
    setHighestH2hTierIndex(profile.highestH2hTierIndex ?? getDivisionFromStars(profile.h2hStars ?? 0).index);
    setHighestVsaTierIndex(profile.highestVsaTierIndex ?? getDivisionFromStars(profile.vsaStars ?? 0).index);
    setH2hWinStreak(profile.h2hWinStreak ?? 0);
    setVsaWinStreak(profile.vsaWinStreak ?? 0);
    setFomoPoints(
      typeof profile.fomoPoints === 'number' && Number.isFinite(profile.fomoPoints)
        ? Math.max(0, Math.floor(profile.fomoPoints))
        : 0
    );
    setClaimedFpMilestones(Array.isArray(profile.claimedFpMilestones) ? profile.claimedFpMilestones : []);
    const badgeExpired = Date.now() >= BADGE_STORE_EXPIRES_AT;
    const rawOwnedBadges = Array.isArray(profile.ownedBadges) ? profile.ownedBadges : [];
    const filteredOwnedBadges = badgeExpired
      ? rawOwnedBadges.filter((id) => id !== WINTER_BADGE_ID)
      : rawOwnedBadges;
    const rawEquippedBadge = typeof profile.equippedBadgeId === 'string' ? profile.equippedBadgeId : null;
    const activeEquippedBadge =
      badgeExpired && rawEquippedBadge === WINTER_BADGE_ID ? null : rawEquippedBadge;
    setOwnedBadges(filteredOwnedBadges);
    setEquippedBadgeId(activeEquippedBadge);
    setFriends(profile.friends ?? []);
    setFriendRequests(profile.friendRequests ?? []);
    const cloudClaimedAnn = normalizeClaimedAnnouncements(profile.claimedAnnouncements ?? []);
    setClaimedAnnouncements(cloudClaimedAnn);
    localStorage.setItem('fc_claimed_announcements', JSON.stringify(cloudClaimedAnn));

    const cloudInbox = normalizeInboxMessages(profile.inbox ?? []);
    const userWelcomeKey = `fc_inbox_welcome_seeded_${profile.username}`;
    const welcomeAlreadySeeded = localStorage.getItem(userWelcomeKey) === 'true';
    let resolvedInbox = cloudInbox;
    if (!welcomeAlreadySeeded && !cloudInbox.some((m) => m.id === WELCOME_INBOX_ID)) {
      localStorage.setItem(userWelcomeKey, 'true');
      const welcomeMsg = createWelcomeInboxMessage();
      resolvedInbox = [welcomeMsg, ...cloudInbox];
      void saveUserInboxToCloud(profile.username, resolvedInbox);
    } else {
      localStorage.setItem(userWelcomeKey, 'true');
    }
    resolvedInbox = mergeAnnouncementsIntoInbox(
      resolvedInbox,
      globalAnnouncements,
      cloudClaimedAnn,
      profile.username,
      false
    );
    setInboxMessages(resolvedInbox);
    localStorage.setItem('fc_inbox', JSON.stringify(resolvedInbox));

    setCurrentUsername(profile.username);
    setIsOwnerFlag(Boolean(profile.isOwner || isClubOwner(profile.username)));
    if (profile.username.trim().toLowerCase() !== 'owner') {
      setShowAnnouncementComposer(false);
    }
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
        : resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);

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

  // Live Firebase subscription for Global Announcements Feed
  useEffect(() => {
    const unsub = subscribeGlobalAnnouncements((announcements) => {
      setGlobalAnnouncements(announcements);
    });
    return () => unsub();
  }, []);

  // Live Firebase subscription for Friends, Friend Requests, Club Inbox & Claimed Announcements
  useEffect(() => {
    if (!currentUsername || isGuest) {
      setFriends([]);
      setFriendRequests([]);
      return;
    }
    const unsub = subscribeUserSocialData(currentUsername, {
      onFriends: (nextFriends) => setFriends(nextFriends),
      onFriendRequests: (nextReqs) => setFriendRequests(nextReqs),
      onClaimedAnnouncements: (nextClaimed) => {
        setClaimedAnnouncements(nextClaimed);
        localStorage.setItem('fc_claimed_announcements', JSON.stringify(nextClaimed));
      },
      onInbox: (nextInbox) => {
        setInboxMessages((prev) => {
          const userWelcomeKey = `fc_inbox_welcome_seeded_${currentUsername}`;
          const seeded = localStorage.getItem(userWelcomeKey) === 'true';
          if (nextInbox.length === 0 && !seeded) {
            return prev;
          }
          const merged = mergeAnnouncementsIntoInbox(
            nextInbox,
            globalAnnouncements,
            claimedAnnouncements,
            currentUsername,
            false
          );
          localStorage.setItem('fc_inbox', JSON.stringify(merged));
          return merged;
        });
      },
    });
    return () => unsub();
  }, [currentUsername, isGuest, globalAnnouncements, claimedAnnouncements]);

  // Automatically sync active Global Announcements into Inbox whenever feed or claimed list updates
  useEffect(() => {
    setInboxMessages((prev) => {
      const merged = mergeAnnouncementsIntoInbox(
        prev,
        globalAnnouncements,
        claimedAnnouncements,
        currentUsername,
        isGuest
      );
      if (JSON.stringify(merged) === JSON.stringify(prev)) {
        return prev;
      }
      localStorage.setItem('fc_inbox', JSON.stringify(merged));
      if (!isGuest && currentUsername && cloudHydratedRef.current) {
        void saveUserInboxToCloud(currentUsername, merged);
      }
      return merged;
    });
  }, [globalAnnouncements, claimedAnnouncements, currentUsername, isGuest]);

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
        dailyLoginStreak,
        christmasProgress,
        christmasGiftClaimCount,
        signatureBoxProgress,
        inventory: userInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests,
        divisionRank,
        h2hStars,
        vsaStars,
        totalStars: h2hStars + vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity,
        poolACounter: draftPity.poolACounter ?? 70,
        poolBCounter: draftPity.poolBCounter ?? 10,
        claimedSignings,
        fomoPoints,
        claimedFpMilestones,
        ownedBadges,
        equippedBadgeId,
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
    dailyLoginStreak,
    christmasProgress,
    christmasGiftClaimCount,
    signatureBoxProgress,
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
    fomoPoints,
    claimedFpMilestones,
    ownedBadges,
    equippedBadgeId,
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
    const freshOvr = computeSquadOvrBreakdown(freshSquad, freshInv, ALL_PLAYERS_CATALOG).totalOvr;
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
      dailyLoginStreak: 0,
      christmasProgress: createEmptyChristmasProgress(getTodayUtcDateStr()),
      christmasGiftClaimCount: 0,
      signatureBoxProgress: createEmptySignatureBoxProgress(),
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
      totalStars: 0,
      highestH2hTierIndex: 0,
      highestVsaTierIndex: 0,
      h2hWinStreak: 0,
      vsaWinStreak: 0,
      draftPity: { poolACounter: 70, poolBCounter: 10, poolACount: 0, poolBCount: 0, totalPulls: 0 },
      poolACounter: 70,
      poolBCounter: 10,
      claimedSignings: [],
      fomoPoints: 0,
      claimedFpMilestones: [],
      ownedBadges: [],
      equippedBadgeId: null,
      claimedAnnouncements: [],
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
          dailyLoginStreak,
          christmasProgress,
          christmasGiftClaimCount,
          signatureBoxProgress,
          inventory: userInventory,
          startingXI: squad.positions,
          bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
          formation: squad.formation || '4-3-3',
          quests,
          divisionRank,
          h2hStars,
          vsaStars,
          totalStars: h2hStars + vsaStars,
          highestH2hTierIndex,
          highestVsaTierIndex,
          h2hWinStreak,
          vsaWinStreak,
          draftPity,
          poolACounter: draftPity.poolACounter ?? 70,
          poolBCounter: draftPity.poolBCounter ?? 10,
          claimedSignings,
          fomoPoints,
          claimedFpMilestones,
          ownedBadges,
          equippedBadgeId,
          claimedAnnouncements,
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
    setIsOwnerFlag(false);
    setShowAnnouncementComposer(false);
    setIsGuest(true);
    setFriends([]);
    setFriendRequests([]);
    try {
      const guestRaw = localStorage.getItem('fc_claimed_announcements_guest');
      setClaimedAnnouncements(guestRaw ? normalizeClaimedAnnouncements(JSON.parse(guestRaw)) : []);
    } catch {
      setClaimedAnnouncements([]);
    }
    localStorage.removeItem('fc_active_user');
    localStorage.setItem('fc_is_guest', 'true');
    setShowAuthModal(false);
    setCurrentScreen('home');
  };

  const handleSignOut = () => {
    cloudHydratedRef.current = false;
    setCurrentUsername(null);
    setIsOwnerFlag(false);
    setShowAnnouncementComposer(false);
    setIsGuest(false);
    setFriends([]);
    setFriendRequests([]);
    setClaimedAnnouncements([]);
    localStorage.removeItem('fc_active_user');
    localStorage.removeItem('fc_is_guest');
    localStorage.removeItem('fc_claimed_announcements');
    setAuthDefaultMode('login');
    setShowAuthModal(true);
  };

  const openAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthDefaultMode(mode);
    setShowAuthModal(true);
  };

  const handlePerformDraft = (count: 1 | 10): DraftPullResult[] | null => {
    const gemCost = count * 3000;
    const useVouchers = vouchers >= count;
    if (!useVouchers && gems < gemCost) return null;

    const poolAPlayers = SHAPESHIFTER_POOL_A_PLAYERS;
    const poolBPlayers = PLAYERS_DATABASE.filter(
      (p) =>
        !p.starSigningExclusive &&
        !p.isSignatureExclusive &&
        p.rarity !== 'Shapeshifter' &&
        p.ovr >= 119 &&
        p.ovr <= 121
    );
    const poolCPlayers = PLAYERS_DATABASE.filter(
      (p) =>
        !p.starSigningExclusive &&
        !p.isSignatureExclusive &&
        p.rarity !== 'Shapeshifter' &&
        p.ovr >= 114 &&
        p.ovr <= 118
    );

    let nextACounter =
      draftPity.poolACounter ??
      (70 - Math.min(69, Math.max(0, draftPity.poolACount ?? 0)));
    let nextBCounter =
      draftPity.poolBCounter ??
      (10 - Math.min(9, Math.max(0, draftPity.poolBCount ?? 0)));

    const results: DraftPullResult[] = [];
    const newInventoryItems: InventoryItem[] = [];
    const batchTs = Date.now();
    const coinsPerPull = 10000;

    for (let i = 0; i < count; i++) {
      nextACounter -= 1;
      nextBCounter -= 1;

      let pool: DraftPool;
      let isPity = false;
      const roll = Math.random() * 100;

      if (nextACounter <= 0 || roll < 1.5) {
        pool = 'A';
        isPity = nextACounter <= 0;
        nextACounter = 70;
        nextBCounter = 10;
      } else if (nextBCounter <= 0 || roll < 19.5) {
        pool = 'B';
        isPity = nextBCounter <= 0;
        nextBCounter = 10;
      } else {
        pool = 'C';
      }

      const sourcePool =
        pool === 'A' ? poolAPlayers : pool === 'B' ? poolBPlayers : poolCPlayers;
      const pickedBase = sourcePool[Math.floor(Math.random() * sourcePool.length)];
      const picked: Player = {
        ...pickedBase,
        altPositions: pickedBase.altPositions ?? getPlayerAltPositions(pickedBase),
      };
      const instanceId = `draft_${batchTs}_${i}_${Math.random().toString(36).slice(2, 7)}`;

      results.push({
        instanceId,
        player: picked,
        pool,
        isPity,
        coinsAwarded: coinsPerPull,
      });
      newInventoryItems.push({
        instanceId,
        playerId: picked.id,
        level: 1,
        rank: 0,
      });
    }

    const totalCoinsGained = count * coinsPerPull;
    const nextVouchers = useVouchers ? vouchers - count : vouchers;
    const nextGems = useVouchers ? gems : gems - gemCost;
    const nextCoins = coins + totalCoinsGained;
    const nextPity: DraftPityState = {
      poolACounter: nextACounter,
      poolBCounter: nextBCounter,
      poolACount: 70 - nextACounter,
      poolBCount: 10 - nextBCounter,
      totalPulls: draftPity.totalPulls + count,
    };
    const nextInventory = [...newInventoryItems, ...userInventory];
    const nextQuests = quests.map((q) =>
      q.id === 'q3' ? { ...q, progress: Math.min(q.target, q.progress + count) } : q
    );

    if (useVouchers) {
      setVouchers(nextVouchers);
    } else {
      setGems(nextGems);
    }
    setCoins(nextCoins);
    setDraftPity(nextPity);
    setUserInventory(nextInventory);
    setQuests(nextQuests);

    localStorage.setItem('fc_vouchers', nextVouchers.toString());
    localStorage.setItem('fc_gems', nextGems.toString());
    localStorage.setItem('fc_coins', nextCoins.toString());
    localStorage.setItem('fc_draft_pity', JSON.stringify(nextPity));
    localStorage.setItem('fc_pool_a_counter', String(nextACounter));
    localStorage.setItem('fc_pool_b_counter', String(nextBCounter));
    localStorage.setItem('fc_inventory', JSON.stringify(nextInventory));

    if (!isGuest && currentUsername && cloudHydratedRef.current) {
      void syncUserProfileToCloud(currentUsername, {
        ovr: teamOvr,
        coins: nextCoins,
        gems: nextGems,
        shards,
        rankUpPoints,
        playstylePoints,
        vouchers: nextVouchers,
        lastDailyRewardDate,
        dailyLoginStreak,
        christmasProgress,
        christmasGiftClaimCount,
        signatureBoxProgress: signatureBoxProgressRef.current,
        inventory: nextInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests: nextQuests,
        divisionRank,
        h2hStars,
        vsaStars,
        totalStars: h2hStars + vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity: nextPity,
        poolACounter: nextACounter,
        poolBCounter: nextBCounter,
        claimedSignings,
        fomoPoints,
        claimedFpMilestones,
        ownedBadges,
        equippedBadgeId,
      });
    }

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
      const p = ALL_PLAYERS_CATALOG.find((item) => item.id === inv.playerId);
      const ovr = p?.ovr ?? 110;
      if (ovr >= 122) {
        totalShards += 1500;
        voucherPoints += 6; // 3 Vouchers per Pool A card
      } else if (ovr >= 119) {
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
        const player = invItem ? ALL_PLAYERS_CATALOG.find((p) => p.id === invItem.playerId) : undefined;
        if (!invItem || !player) return prev;

        const targetNorm = normalizePlayerName(player.name);
        const activeNamesExcludingTarget = getActiveSquadNormalizedNames(
          prev,
          userInventory,
          ALL_PLAYERS_CATALOG,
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
    setSquad((prev) => remapSquadToFormation(prev, formationId, userInventory, ALL_PLAYERS_CATALOG));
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
    const basePlayer = ALL_PLAYERS_CATALOG.find((p) => p.id === target.playerId);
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
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextStreak = lastDailyRewardDate === yesterdayStr ? Math.max(1, dailyLoginStreak + 1) : 1;
    setLastDailyRewardDate(todayDateStr);
    setDailyLoginStreak(nextStreak);
    setRankUpPoints((prev) => prev + 150);
    setCoins((prev) => prev + 25000);
    setGems((prev) => prev + 50);
    return true;
  };

  // Automatically reset daily Christmas Event nodes at 00:00 UTC midnight
  useEffect(() => {
    const checkRollover = () => {
      const today = getTodayUtcDateStr();
      setChristmasProgress((prev) => (prev.date === today ? prev : createEmptyChristmasProgress(today)));
    };
    const timer = window.setInterval(checkRollover, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleClaimChristmasGrandGift = () => {
    if (
      !christmasProgress.node1Done ||
      !christmasProgress.node2Done ||
      !christmasProgress.node3Done ||
      christmasProgress.giftClaimedToday
    ) {
      return;
    }

    const reward = getChristmasGiftRewardForClaimCount(christmasGiftClaimCount);
    if (reward.gems > 0) setGems((prev) => prev + reward.gems);
    if (reward.coins > 0) setCoins((prev) => prev + reward.coins);
    if (reward.rankUpPoints > 0) setRankUpPoints((prev) => prev + reward.rankUpPoints);
    if (reward.shards > 0) setShards((prev) => prev + reward.shards);
    if (reward.vouchers > 0) setVouchers((prev) => prev + reward.vouchers);

    let awardedPlayer: Player | null = null;
    if (reward.guaranteedOvrCard !== null) {
      const exactPool = PLAYERS_DATABASE.filter(
        (p) => !p.isSignatureExclusive && p.rarity !== 'Shapeshifter' && p.ovr === reward.guaranteedOvrCard
      );
      const fallbackPool =
        exactPool.length > 0
          ? exactPool
          : PLAYERS_DATABASE.filter(
              (p) => !p.isSignatureExclusive && p.rarity !== 'Shapeshifter' && p.ovr >= reward.guaranteedOvrCard!
            );
      if (fallbackPool.length > 0) {
        awardedPlayer = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
        const instanceId = `xmas_gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setUserInventory((prev) => [
          {
            instanceId,
            playerId: awardedPlayer!.id,
            level: 1,
            rank: 0,
            player: {
              ...awardedPlayer!,
              altPositions: awardedPlayer!.altPositions ?? getPlayerAltPositions(awardedPlayer!),
            },
          },
          ...prev,
        ]);
      }
    }

    setChristmasProgress((prev) => ({ ...prev, giftClaimedToday: true }));
    setChristmasGiftClaimCount((prev) => prev + 1);
    setLastClaimedChristmasGift({ reward, awardedPlayer });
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
    const p = ALL_PLAYERS_CATALOG.find((pl) => pl.id === item.playerId);
    const saleValue = p ? Math.round(p.marketValue * 0.5) : 10000;

    removeInstanceFromSquad(instanceId);
    setUserInventory((prev) => prev.filter((i) => i.instanceId !== instanceId));
    setCoins((prev) => prev + saleValue);
  };

  const handleBuyPlayer = (listingId: string, price: number, playerId: string) => {
    const catalogPlayer = ALL_PLAYERS_CATALOG.find((p) => p.id === playerId);
    if (catalogPlayer?.isSignatureExclusive) return;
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
    const catalogPlayer = ALL_PLAYERS_CATALOG.find((p) => p.id === item.playerId);
    if (catalogPlayer?.isSignatureExclusive) return;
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
    let nextCoins = coins;
    let nextGems = gems;
    if (costType === 'coins') {
      if (coins < costAmount) return;
      nextCoins = coins - costAmount;
      setCoins(nextCoins);
    } else {
      if (gems < costAmount) return;
      nextGems = gems - costAmount;
      setGems(nextGems);
    }

    const count = packName.includes('Mega') ? 3 : packName.includes('Prime') ? 1 : 2;
    const bonusShards = packName.includes('Prime')
      ? 30
      : packName.includes('Mega')
        ? 25
        : packName.includes('Ultimate')
          ? 20
          : 10;
    const eligible = PLAYERS_DATABASE.filter(
      (p) =>
        !p.starSigningExclusive &&
        !p.isSignatureExclusive &&
        p.rarity !== 'Shapeshifter' &&
        p.ovr >= guaranteedOvr
    );
    const pulled: Player[] = [];
    const newItems: InventoryItem[] = [];
    const nowTs = Date.now();
    for (let i = 0; i < count; i++) {
      const randP = eligible[Math.floor(Math.random() * eligible.length)];
      if (!randP) continue;
      pulled.push(randP);
      newItems.push({
        instanceId: `pack_${nowTs}_${i}_${Math.random()}`,
        playerId: randP.id,
        level: 1,
        rank: 0
      });
    }

    const nextInventory = [...userInventory, ...newItems];
    const nextShards = shards + bonusShards;
    if (newItems.length > 0) {
      setUserInventory(nextInventory);
    }
    setShards(nextShards);
    setPackModalData({ packName, players: pulled, bonusShards });

    localStorage.setItem('fc_coins', nextCoins.toString());
    localStorage.setItem('fc_gems', nextGems.toString());
    localStorage.setItem('fc_shards', nextShards.toString());
    localStorage.setItem('fc_inventory', JSON.stringify(nextInventory));
    if (!isGuest && currentUsername && cloudHydratedRef.current) {
      void syncUserProfileToCloud(currentUsername, {
        ovr: teamOvr,
        coins: nextCoins,
        gems: nextGems,
        shards: nextShards,
        rankUpPoints,
        playstylePoints,
        vouchers,
        lastDailyRewardDate,
        dailyLoginStreak,
        christmasProgress,
        christmasGiftClaimCount,
        signatureBoxProgress: signatureBoxProgressRef.current,
        inventory: nextInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests,
        divisionRank,
        h2hStars,
        vsaStars,
        totalStars: h2hStars + vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity,
        poolACounter: draftPity.poolACounter ?? 70,
        poolBCounter: draftPity.poolBCounter ?? 10,
        claimedSignings,
        fomoPoints,
        claimedFpMilestones,
        ownedBadges,
        equippedBadgeId,
      });
    }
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
    if (!player || player.isSignatureExclusive) {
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
      const p = ALL_PLAYERS_CATALOG.find((item) => item.id === inv.playerId);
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

  const persistFpAndBadgeNow = (
    nextFp: number,
    nextMilestones: number[],
    nextOwnedBadges: string[],
    nextEquippedBadgeId: string | null
  ) => {
    localStorage.setItem('fc_fomo_points', nextFp.toString());
    localStorage.setItem('fc_claimed_fp_milestones', JSON.stringify(nextMilestones));
    localStorage.setItem('fc_owned_badges', JSON.stringify(nextOwnedBadges));
    if (nextEquippedBadgeId) {
      localStorage.setItem('fc_equipped_badge_id', nextEquippedBadgeId);
    } else {
      localStorage.removeItem('fc_equipped_badge_id');
    }
    localStorage.setItem('fc_total_stars', (h2hStars + vsaStars).toString());
    if (!isGuest && currentUsername && cloudHydratedRef.current) {
      const nextBadgeBonus = nextEquippedBadgeId === WINTER_BADGE_ID ? 2 : 0;
      void syncUserProfileToCloud(currentUsername, {
        ovr: baseTeamOvrBreakdown.totalOvr + nextBadgeBonus,
        coins,
        gems,
        shards,
        rankUpPoints,
        playstylePoints,
        vouchers,
        lastDailyRewardDate,
        dailyLoginStreak,
        christmasProgress,
        christmasGiftClaimCount,
        signatureBoxProgress: signatureBoxProgressRef.current,
        inventory: userInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests,
        divisionRank,
        h2hStars,
        vsaStars,
        totalStars: h2hStars + vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity,
        poolACounter: draftPity.poolACounter ?? 70,
        poolBCounter: draftPity.poolBCounter ?? 10,
        claimedSignings,
        fomoPoints: nextFp,
        claimedFpMilestones: nextMilestones,
        ownedBadges: nextOwnedBadges,
        equippedBadgeId: nextEquippedBadgeId,
      });
    }
  };

  const claimedFpMilestonesRef = useRef<number[]>(claimedFpMilestones);
  claimedFpMilestonesRef.current = claimedFpMilestones;
  const fomoPointsRef = useRef<number>(fomoPoints);
  fomoPointsRef.current = fomoPoints;
  const signatureBoxProgressRef = useRef<SignatureBoxProgress>(signatureBoxProgress);
  signatureBoxProgressRef.current = signatureBoxProgress;

  const handleDraftSignatureBox = (): {
    ok: boolean;
    error?: string;
    outcome?: SignatureDraftOutcome;
  } => {
    const currentProgress = signatureBoxProgressRef.current;
    const claimedSet = new Set(currentProgress.claimedSlotIds);
    const remainingSlots = YASHIN_SIGNATURE_BOX_SLOTS.filter((s) => !claimedSet.has(s.id));
    if (remainingSlots.length === 0) {
      return { ok: false, error: 'All 10 Signature Box rewards have already been claimed!' };
    }

    const cost = getNextSignatureDraftCost(claimedSet.size);
    if (cost === null) {
      return { ok: false, error: 'All 10 Signature Box rewards have already been claimed!' };
    }

    const currentFp = fomoPointsRef.current;
    if (currentFp < cost) {
      return {
        ok: false,
        error: `Need ${(cost - currentFp).toLocaleString()} more FOMO Points (FP).`,
      };
    }

    const chosen = remainingSlots[Math.floor(Math.random() * remainingSlots.length)];
    const nextFp = currentFp - cost;
    const nextProgress: SignatureBoxProgress = {
      claimedSlotIds: [...currentProgress.claimedSlotIds, chosen.id],
      lastClaimedAt: Date.now(),
    };

    fomoPointsRef.current = nextFp;
    signatureBoxProgressRef.current = nextProgress;
    setFomoPoints(nextFp);
    setSignatureBoxProgress(nextProgress);

    let awardedPlayer: Player | undefined;
    let nextInventory = userInventory;
    let nextCoins = coins;
    let nextGems = gems;
    let nextPp = playstylePoints;
    let nextRankUp = rankUpPoints;

    if (chosen.kind === 'signature_icon') {
      const yashinWithAlt: Player = {
        ...LEV_YASHIN_SIGNATURE,
        altPositions:
          LEV_YASHIN_SIGNATURE.altPositions ?? getPlayerAltPositions(LEV_YASHIN_SIGNATURE),
      };
      awardedPlayer = yashinWithAlt;
      const newInvItem: InventoryItem = {
        instanceId: `sig_yashin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: yashinWithAlt.id,
        level: 1,
        rank: 0,
      };
      nextInventory = [newInvItem, ...userInventory];
      setUserInventory(nextInventory);
    } else if (chosen.kind === 'elite_pack') {
      const minOvr = chosen.packOvrMin ?? 116;
      const maxOvr = chosen.packOvrMax ?? 120;
      const pool = PLAYERS_DATABASE.filter(
        (p) =>
          !p.isSignatureExclusive &&
          !p.starSigningExclusive &&
          p.rarity !== 'Shapeshifter' &&
          p.ovr >= minOvr &&
          p.ovr <= maxOvr
      );
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        const pickedWithAlt: Player = {
          ...picked,
          altPositions: picked.altPositions ?? getPlayerAltPositions(picked),
        };
        awardedPlayer = pickedWithAlt;
        const newInvItem: InventoryItem = {
          instanceId: `sig_pack_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: pickedWithAlt.id,
          level: 1,
          rank: 0,
        };
        nextInventory = [newInvItem, ...userInventory];
        setUserInventory(nextInventory);
      }
    } else if (chosen.kind === 'playstyle_points') {
      nextPp = playstylePoints + (chosen.ppAmount ?? 100);
      setPlaystylePoints(nextPp);
    } else if (chosen.kind === 'rank_up_points') {
      nextRankUp = rankUpPoints + (chosen.rankUpAmount ?? 500);
      setRankUpPoints(nextRankUp);
    } else if (chosen.kind === 'coins_gems') {
      nextCoins = coins + (chosen.coinsAmount ?? 0);
      nextGems = gems + (chosen.gemsAmount ?? 0);
      if (chosen.coinsAmount) setCoins(nextCoins);
      if (chosen.gemsAmount) setGems(nextGems);
    }

    localStorage.setItem('fc_fomo_points', nextFp.toString());
    localStorage.setItem('fc_signature_box_progress', JSON.stringify(nextProgress));
    if (!isGuest && currentUsername && cloudHydratedRef.current) {
      void syncUserProfileToCloud(currentUsername, {
        ovr: teamOvr,
        coins: nextCoins,
        gems: nextGems,
        shards,
        rankUpPoints: nextRankUp,
        playstylePoints: nextPp,
        vouchers,
        lastDailyRewardDate,
        dailyLoginStreak,
        christmasProgress,
        christmasGiftClaimCount,
        signatureBoxProgress: nextProgress,
        inventory: nextInventory,
        startingXI: squad.positions,
        bench: Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null),
        formation: squad.formation || DEFAULT_FORMATION_ID,
        selectedFormation: squad.formation || DEFAULT_FORMATION_ID,
        quests,
        divisionRank,
        h2hStars,
        vsaStars,
        totalStars: h2hStars + vsaStars,
        highestH2hTierIndex,
        highestVsaTierIndex,
        h2hWinStreak,
        vsaWinStreak,
        draftPity,
        poolACounter: draftPity.poolACounter ?? 70,
        poolBCounter: draftPity.poolBCounter ?? 10,
        claimedSignings,
        fomoPoints: nextFp,
        claimedFpMilestones,
        ownedBadges,
        equippedBadgeId,
      });
    }

    return {
      ok: true,
      outcome: {
        slot: chosen,
        costPaid: cost,
        claimedCountAfter: nextProgress.claimedSlotIds.length,
        awardedPlayer,
      },
    };
  };

  const pushClubInboxNotification = (msg: InboxMessage) => {
    setInboxMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      const next = [msg, ...prev].slice(0, 60);
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      return next;
    });
    if (!isGuest && currentUsername) {
      void pushInboxMessageToCloud(currentUsername, msg);
    }
  };

  const handleMarkInboxRead = (messageId: string) => {
    setInboxMessages((prev) => {
      const next = prev.map((m) => (m.id === messageId ? { ...m, read: true } : m));
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      if (!isGuest && currentUsername) void saveUserInboxToCloud(currentUsername, next);
      return next;
    });
  };

  const handleMarkAllInboxRead = () => {
    setInboxMessages((prev) => {
      const next = prev.map((m) => ({ ...m, read: true }));
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      if (!isGuest && currentUsername) void saveUserInboxToCloud(currentUsername, next);
      return next;
    });
  };

  const handleDeleteInboxMessage = (messageId: string) => {
    const removedMsg = inboxMessages.find((m) => m.id === messageId);
    if (removedMsg?.isGlobalAnnouncement) {
      addDismissedAnnouncements([messageId]);
    }
    setInboxMessages((prev) => {
      const next = prev.filter((m) => m.id !== messageId);
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      if (!isGuest && currentUsername) void saveUserInboxToCloud(currentUsername, next);
      return next;
    });
  };

  const handleClearReadInbox = () => {
    const clearedAnnIds = inboxMessages
      .filter((m) => m.isGlobalAnnouncement && m.read && (!m.reward || m.claimed))
      .map((m) => m.id);
    if (clearedAnnIds.length > 0) {
      addDismissedAnnouncements(clearedAnnIds);
    }
    setInboxMessages((prev) => {
      const next = prev.filter((m) => !(m.read && (!m.reward || m.claimed)));
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      if (!isGuest && currentUsername) void saveUserInboxToCloud(currentUsername, next);
      return next;
    });
  };

  const handleClaimInboxReward = (messageId: string) => {
    const target = inboxMessages.find((m) => m.id === messageId);
    if (!target || !target.reward || target.claimed) return;
    if (target.isGlobalAnnouncement && claimedAnnouncements.includes(target.id)) return;

    const r = target.reward;
    if (r.coins && r.coins > 0) setCoins((prev) => prev + r.coins!);
    if (r.gems && r.gems > 0) setGems((prev) => prev + r.gems!);
    if (r.fp && r.fp > 0) setFomoPoints((prev) => prev + r.fp!);
    if (r.pp && r.pp > 0) setPlaystylePoints((prev) => prev + r.pp!);
    if (r.vouchers && r.vouchers > 0) setVouchers((prev) => prev + r.vouchers!);

    if (target.isGlobalAnnouncement) {
      const nextClaimed = normalizeClaimedAnnouncements([...claimedAnnouncements, target.id]);
      setClaimedAnnouncements(nextClaimed);
      localStorage.setItem('fc_claimed_announcements', JSON.stringify(nextClaimed));
      if (isGuest || !currentUsername) {
        localStorage.setItem('fc_claimed_announcements_guest', JSON.stringify(nextClaimed));
      } else {
        void saveClaimedAnnouncementsToCloud(currentUsername, nextClaimed);
      }
    }

    setInboxMessages((prev) => {
      const next = prev.map((m) =>
        m.id === messageId ? { ...m, read: true, claimed: true } : m
      );
      localStorage.setItem('fc_inbox', JSON.stringify(next));
      if (!isGuest && currentUsername) void saveUserInboxToCloud(currentUsername, next);
      return next;
    });
  };

  const launchMatchWithShowcase = (params: {
    mode: 'vs_attack' | 'h2h';
    onlineConfig?: OnlineMatchConfig;
    onlineVsaConfig?: VsaOnlineConfig;
    christmasChallenge?: ChristmasMatchChallenge | null;
    customOpponent?: CustomOpponentConfig | null;
    isFriendly?: boolean;
  }) => {
    const userLineup = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
    const isFriendly = Boolean(params.isFriendly);

    let modeLabel = 'Division Rivals · Head-to-Head';
    let oppClubName = 'Rivals AI';
    let oppTeamOvr = 120;
    let oppFormation = '4-3-3';
    let oppBadgeId: string | null = null;
    let oppLineup: MatchPlayerSpec[] = [];
    let resolvedCustomOpponent: CustomOpponentConfig | null = params.customOpponent ?? null;

    if (params.christmasChallenge) {
      const isSkill = params.christmasChallenge.kind === 'skill';
      modeLabel = isSkill
        ? `Christmas Event · ${params.christmasChallenge.title}`
        : `Christmas Event · ${params.christmasChallenge.title}`;
      oppClubName = isSkill ? 'Winter Training XI' : 'Winter All-Stars';
      oppTeamOvr = isSkill ? 118 : 122;
      oppFormation = '4-3-3';
      oppLineup = buildWinterAllStarsLineup();
    } else if (isFriendly && params.customOpponent) {
      modeLabel = `Friendly Match · vs ${params.customOpponent.teamName}`;
      oppClubName = params.customOpponent.teamName;
      oppTeamOvr = params.customOpponent.teamOvr;
      oppFormation = params.customOpponent.formation;
      oppBadgeId = params.customOpponent.badgeId ?? null;
      oppLineup = params.customOpponent.lineup;
      resolvedCustomOpponent = params.customOpponent;
    } else if (params.onlineConfig) {
      modeLabel = 'Online Head-to-Head';
      oppClubName = params.onlineConfig.opponentUsername;
      oppTeamOvr = params.onlineConfig.opponentOvr;
      oppFormation = 'Online XI';
      oppLineup =
        params.onlineConfig.opponentLineup?.length === 11
          ? params.onlineConfig.opponentLineup
          : buildAiOpponentLineup('4-3-3');
    } else if (params.mode === 'vs_attack') {
      modeLabel = params.onlineVsaConfig ? 'Online VS Attack' : 'Division Rivals · VS Attack';
      oppClubName = params.onlineVsaConfig?.opponentUsername || 'Rivals AI';
      oppTeamOvr = params.onlineVsaConfig?.opponentOvr || 121;
      oppFormation = '4-3-3';
      oppLineup = buildAiOpponentLineup('4-3-3');
    } else {
      const randomForm =
        ALL_FORMATIONS[Math.floor(Math.random() * ALL_FORMATIONS.length)]?.id || '4-3-3';
      const aiLineup = buildAiOpponentLineup(randomForm);
      const avgAiOvr = Math.round(
        aiLineup.reduce((acc, p) => acc + p.ovr, 0) / Math.max(1, aiLineup.length)
      );
      oppClubName = 'Rivals AI';
      oppTeamOvr = avgAiOvr;
      oppFormation = randomForm;
      oppLineup = aiLineup;
      resolvedCustomOpponent = {
        teamName: 'Rivals AI',
        teamOvr: avgAiOvr,
        formation: randomForm,
        badgeId: null,
        lineup: aiLineup,
      };
    }

    setActivePreMatchShowcase({
      modeLabel,
      userClubName: !isGuest && currentUsername ? currentUsername : 'MY CLUB',
      userTeamOvr: teamOvr,
      userFormation: squad.formation || DEFAULT_FORMATION_ID,
      userBadgeId: equippedBadgeId,
      userLineup,
      oppClubName,
      oppTeamOvr,
      oppFormation,
      oppBadgeId,
      oppLineup,
    });
    setActiveChristmasChallenge(params.christmasChallenge ?? null);
    setActiveOnlineConfig(params.onlineConfig);
    setActiveVsaConfig(params.onlineVsaConfig);
    setActiveCustomOpponent(resolvedCustomOpponent);
    setActiveFriendlyMatch(isFriendly);
    setActiveMatchMode(params.mode);
  };

  const handleClaimFpMilestone = (milestone: number) => {
    const totalStars = (h2hStars || 0) + (vsaStars || 0);
    if (milestone <= 0 || milestone % 6 !== 0) return;
    if (totalStars < milestone) return;
    if (claimedFpMilestonesRef.current.includes(milestone)) return;

    const nextMilestones = [...claimedFpMilestonesRef.current, milestone].sort((a, b) => a - b);
    const nextFp = fomoPointsRef.current + 100;
    claimedFpMilestonesRef.current = nextMilestones;
    fomoPointsRef.current = nextFp;

    setClaimedFpMilestones(nextMilestones);
    setFomoPoints(nextFp);
    persistFpAndBadgeNow(nextFp, nextMilestones, ownedBadges, equippedBadgeId);
    pushClubInboxNotification({
      id: `fp_milestone_${milestone}`,
      title: `Season Milestone Claimed (${milestone} ⭐)`,
      body: `You reached ${milestone} Division Rivals Stars and collected +100 FOMO Points (FP)! Spend FP in the Store or Signature Box.`,
      sentAt: Date.now(),
      read: true,
    });
  };

  const handleBuyBadge = (badgeId: string, costFp: number) => {
    if (badgeId === WINTER_BADGE_ID && Date.now() >= BADGE_STORE_EXPIRES_AT) return;
    if (ownedBadges.includes(badgeId)) return;
    if (fomoPoints < costFp) return;

    const nextFp = fomoPoints - costFp;
    const nextOwned = [...ownedBadges, badgeId];
    const nextEquipped = badgeId;
    setFomoPoints(nextFp);
    setOwnedBadges(nextOwned);
    setEquippedBadgeId(nextEquipped);
    persistFpAndBadgeNow(nextFp, claimedFpMilestones, nextOwned, nextEquipped);
  };

  useEffect(() => {
    const expireWinterBadgeIfNeeded = () => {
      if (Date.now() < BADGE_STORE_EXPIRES_AT) return;
      const hasWinter = ownedBadges.includes(WINTER_BADGE_ID);
      const hasEquippedWinter = equippedBadgeId === WINTER_BADGE_ID;
      if (!hasWinter && !hasEquippedWinter) return;
      const nextOwned = ownedBadges.filter((id) => id !== WINTER_BADGE_ID);
      const nextEquipped = hasEquippedWinter ? null : equippedBadgeId;
      setOwnedBadges(nextOwned);
      setEquippedBadgeId(nextEquipped);
      persistFpAndBadgeNow(fomoPoints, claimedFpMilestones, nextOwned, nextEquipped);
    };
    expireWinterBadgeIfNeeded();
    const timer = window.setInterval(expireWinterBadgeIfNeeded, 60_000);
    return () => window.clearInterval(timer);
  }, [ownedBadges, equippedBadgeId]);

  const handleEquipBadge = (badgeId: string | null) => {
    if (badgeId === WINTER_BADGE_ID && Date.now() >= BADGE_STORE_EXPIRES_AT) return;
    if (badgeId !== null && !ownedBadges.includes(badgeId)) return;
    setEquippedBadgeId(badgeId);
    persistFpAndBadgeNow(fomoPoints, claimedFpMilestones, ownedBadges, badgeId);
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
          fomoPoints={fomoPoints}
          equippedBadgeId={equippedBadgeId}
          h2hStars={h2hStars}
          vsaStars={vsaStars}
          teamOvr={teamOvr}
          currentUsername={currentUsername}
          isGuest={isGuest}
          isOwner={isOwner}
          pendingFriendRequestsCount={friendRequests.length}
          unreadInboxCount={inboxMessages.filter((m) => !m.read).length}
          onOpenFriends={() => setShowFriendsModal(true)}
          onOpenInbox={() => setShowInboxModal(true)}
          onOpenOwnerStudio={() => {
            if (isOwner) setShowOwnerStudio(true);
          }}
          onOpenAuth={(mode) => openAuthModal(mode)}
          onSignOut={handleSignOut}
        />
      )}

      {/* Home Button when inside secondary sub-screens (hidden on Lobby, PLAY Hub, and Christmas Event which have dedicated Back navigation) */}
      {!activeMatchMode &&
        currentScreen !== 'home' &&
        currentScreen !== 'play' &&
        currentScreen !== 'christmas' && (
          <button
            onClick={() => setCurrentScreen('home')}
            className="fixed bottom-16 [@media(max-height:540px)]:bottom-12 left-3 sm:bottom-18 sm:left-6 z-40 flex items-center gap-1.5 sm:gap-2 bg-[#070b14]/95 backdrop-blur-md border border-amber-500/40 px-3 sm:px-4 py-2 [@media(max-height:540px)]:py-1.5 rounded-xl text-amber-400 hover:text-amber-300 shadow-lg transition-all"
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
            : currentScreen === 'play' || currentScreen === 'christmas'
              ? 'flex-1 min-h-[100dvh] w-full max-w-full overflow-y-auto touch-pan-y [-webkit-overflow-scrolling:touch] flex flex-col pt-14 sm:pt-[58px] [@media(max-height:540px)]:pt-11 pb-2'
              : currentScreen === 'home'
                ? 'flex-1 h-[100dvh] max-sm:portrait:h-auto max-sm:portrait:min-h-[100dvh] w-full max-w-full overflow-y-auto overflow-x-hidden flex flex-col pt-14 sm:pt-[58px] [@media(max-height:540px)]:pt-11 pb-14 sm:pb-[58px] [@media(max-height:540px)]:pb-11'
                : 'flex-1 min-h-[100dvh] w-full max-w-full overflow-y-auto touch-pan-y [-webkit-overflow-scrolling:touch] flex flex-col pt-14 sm:pt-[58px] [@media(max-height:540px)]:pt-11 pb-20 sm:pb-20 [@media(max-height:540px)]:pb-16'
        }
      >
        {currentScreen === 'home' && (
          <HomeScreen
            onNavigate={setCurrentScreen}
            teamOvr={teamOvr}
            teamOvrBreakdown={teamOvrBreakdown}
            squad={squad}
            equippedBadgeId={equippedBadgeId}
            vouchers={vouchers}
            dailyLoginStreak={dailyLoginStreak}
            dailyRewardClaimed={dailyRewardClaimedToday}
            onClaimDailyReward={handleClaimDailyReward}
            signatureBoxProgress={signatureBoxProgress}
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
            gems={gems}
            shards={shards}
            pityState={draftPity}
            playersDb={PLAYERS_DATABASE}
            userInventory={userInventory}
            squad={squad}
            onPerformDraft={handlePerformDraft}
            onExchangeCards={handleExchangeCards}
            onGoToMyClub={() => setCurrentScreen('myclub')}
            onOpenSignatureBox={() => setCurrentScreen('signature_box')}
            onBack={() => setCurrentScreen('home')}
          />
        )}
        {currentScreen === 'signature_box' && (
          <SignatureBoxScreen
            fomoPoints={fomoPoints}
            progress={signatureBoxProgress}
            onDraftSignatureBox={handleDraftSignatureBox}
            onOpenVoucherDraft={() => setCurrentScreen('draft')}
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
            playersDb={ALL_PLAYERS_CATALOG}
            userInventory={userInventory}
            ownedBadges={ownedBadges}
            equippedBadgeId={equippedBadgeId}
            onEquipBadge={handleEquipBadge}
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
            fomoPoints={fomoPoints}
            claimedFpMilestones={claimedFpMilestones}
            christmasProgress={christmasProgress}
            onOpenChristmasEvent={() => setCurrentScreen('christmas')}
            onBackToLobby={() => setCurrentScreen('home')}
            onClaimFpMilestone={handleClaimFpMilestone}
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
              launchMatchWithShowcase({
                mode,
                onlineConfig,
                onlineVsaConfig,
              });
            }}
          />
        )}
        {currentScreen === 'christmas' && (
          <ChristmasEventScreen
            progress={christmasProgress}
            giftClaimCount={christmasGiftClaimCount}
            lastClaimedReward={lastClaimedChristmasGift}
            onStartChallenge={(challenge) => {
              setLastClaimedChristmasGift(null);
              setLastMatchRewardSummary(null);
              launchMatchWithShowcase({
                mode: 'h2h',
                christmasChallenge: challenge,
              });
            }}
            onClaimGrandGift={handleClaimChristmasGrandGift}
            onDismissRewardModal={() => setLastClaimedChristmasGift(null)}
            onBack={() => setCurrentScreen('play')}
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
            fomoPoints={fomoPoints}
            ownedBadges={ownedBadges}
            equippedBadgeId={equippedBadgeId}
            signatureBoxProgress={signatureBoxProgress}
            onOpenSignatureBox={() => setCurrentScreen('signature_box')}
            onOpenPack={handleOpenPack}
            onBuyVouchers={(costGems, count) => {
              if (gems < costGems) return;
              setGems((prev) => prev - costGems);
              setVouchers((prev) => prev + count);
            }}
            onBuyBadge={handleBuyBadge}
            onEquipBadge={handleEquipBadge}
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
          fomoPoints={fomoPoints}
          rankUpPoints={rankUpPoints}
          coins={coins}
          gems={gems}
          onGrantPp={(amount) => setPlaystylePoints((prev) => prev + amount)}
          onGrantFp={(amount) => setFomoPoints((prev) => prev + amount)}
          onGrantRankUp={(amount) => setRankUpPoints((prev) => prev + amount)}
          onGrantCoins={(amount) => setCoins((prev) => prev + amount)}
          onGrantGems={(amount) => setGems((prev) => prev + amount)}
          onClose={() => setShowOwnerStudio(false)}
        />
      )}

      {/* Settings & Credits Modal */}
      {showSettingsModal && !activeMatchMode && (
        <SettingsCreditsModal
          currentUsername={currentUsername}
          isGuest={isGuest}
          isOwner={isOwner}
          canSendAnnouncement={isExactOwnerAccount}
          teamOvr={teamOvr}
          dailyLoginStreak={dailyLoginStreak}
          onOpenAuth={(mode) => {
            setShowSettingsModal(false);
            openAuthModal(mode ?? 'login');
          }}
          onOpenOwnerStudio={() => {
            setShowSettingsModal(false);
            if (isOwner) setShowOwnerStudio(true);
          }}
          onOpenAnnouncementComposer={() => {
            setShowSettingsModal(false);
            if (isExactOwnerAccount) setShowAnnouncementComposer(true);
          }}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Friends Modal */}
      {showFriendsModal && !activeMatchMode && (
        <FriendsModal
          currentUsername={currentUsername}
          isGuest={isGuest}
          friends={friends}
          friendRequests={friendRequests}
          onRequireAuth={(mode) => openAuthModal(mode)}
          onPlayFriendSquad={(friend: FriendSquadPreview) => {
            setShowFriendsModal(false);
            setLastMatchRewardSummary(null);
            launchMatchWithShowcase({
              mode: 'h2h',
              isFriendly: true,
              customOpponent: {
                teamName: friend.username,
                teamOvr: friend.ovr,
                formation: friend.formation,
                badgeId: friend.equippedBadgeId,
                lineup: friend.startingXI,
              },
            });
          }}
          onClose={() => setShowFriendsModal(false)}
        />
      )}

      {/* Inbox Modal */}
      {showInboxModal && !activeMatchMode && (
        <InboxModal
          messages={inboxMessages}
          canSendAnnouncement={isExactOwnerAccount}
          onOpenAnnouncementComposer={() => {
            setShowInboxModal(false);
            if (isExactOwnerAccount) setShowAnnouncementComposer(true);
          }}
          onMarkRead={handleMarkInboxRead}
          onMarkAllRead={handleMarkAllInboxRead}
          onClaimReward={handleClaimInboxReward}
          onDeleteMessage={handleDeleteInboxMessage}
          onClearRead={handleClearReadInbox}
          onClose={() => setShowInboxModal(false)}
        />
      )}

      {/* Global Announcement Broadcast Composer (Unlocked Exclusively for Username "owner") */}
      {showAnnouncementComposer && isExactOwnerAccount && !activeMatchMode && (
        <GlobalAnnouncementModal
          currentUsername={currentUsername}
          announcements={globalAnnouncements}
          onClose={() => setShowAnnouncementComposer(false)}
        />
      )}

      {/* Bottom Navigation Dock - hidden during active 3D match, PLAY Hub, and Christmas Event */}
      {!activeMatchMode && currentScreen !== 'play' && currentScreen !== 'christmas' && (
        <BottomNav
          currentScreen={currentScreen}
          onNavigate={setCurrentScreen}
          onOpenSettings={() => setShowSettingsModal(true)}
        />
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

      {/* Fullscreen 3D Match Engine Overlay (includes Pre-Match Broadcast Cards Overlay on Pitch) */}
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
          equippedBadgeId={equippedBadgeId}
          christmasChallenge={activeChristmasChallenge}
          customOpponent={activeCustomOpponent}
          preMatchShowcase={activePreMatchShowcase}
          onFinishMatch={(userScore, oppScore, won) => {
            if (activeChristmasChallenge) {
              const isCleared = won || userScore > oppScore;
              if (isCleared) {
                const today = getTodayUtcDateStr();
                setChristmasProgress((prev) => {
                  const base = normalizeChristmasProgress(prev, today);
                  if (activeChristmasChallenge.nodeIndex === 1) {
                    return { ...base, node1Done: true };
                  }
                  if (activeChristmasChallenge.nodeIndex === 2) {
                    return { ...base, node2Done: true };
                  }
                  return { ...base, node3Done: true };
                });
              }
              return;
            }

            if (activeFriendlyMatch) {
              const isWin = won || userScore > oppScore;
              const isDraw = !isWin && userScore === oppScore;
              const coinsEarned = isWin ? 50000 : isDraw ? 25000 : 15000;
              const shardsEarned = isWin ? 500 : isDraw ? 250 : 150;
              const rankUpEarned = isWin ? 100 : isDraw ? 50 : 25;
              setCoins((prev) => prev + coinsEarned);
              setShards((prev) => prev + shardsEarned);
              setRankUpPoints((prev) => prev + rankUpEarned);
              setQuests((prev) =>
                prev.map((q) => (q.id === 'q2' ? { ...q, progress: Math.min(q.target, q.progress + 1) } : q))
              );
              return;
            }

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

            if (starResult.promotedTiersCount > 0) {
              pushClubInboxNotification({
                id: `promo_${mode}_${starResult.tierAfter.name}_${Date.now()}`,
                title: `Division Promoted: ${starResult.tierAfter.name}! 🏆`,
                body: `Congrats! You climbed from ${starResult.tierBefore.name} to ${starResult.tierAfter.name} in ${mode === 'vs_attack' ? 'VS Attack' : 'Head-to-Head'} and earned +${starResult.ppEarned} PlayStyle Points (PP).`,
                sentAt: Date.now(),
                read: false,
              });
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
            setActivePreMatchShowcase(null);
            setActiveChristmasChallenge(null);
            setActiveOnlineConfig(undefined);
            setActiveVsaConfig(undefined);
            setActiveCustomOpponent(null);
            setActiveFriendlyMatch(false);
            setLastMatchRewardSummary(null);
          }}
        />
      )}
    </div>
  );
}
