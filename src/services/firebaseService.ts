import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  remove,
  onValue,
  onDisconnect,
  runTransaction,
  Unsubscribe,
} from 'firebase/database';
import {
  ActiveMatchRecovery,
  BADGE_STORE_EXPIRES_AT,
  CloudUserProfile,
  DivisionRank,
  DraftPityState,
  FriendRequestRecord,
  FriendSquadPreview,
  GlobalAnnouncement,
  GuestInputPayload,
  InboxMessage,
  InboxReward,
  InventoryItem,
  MatchPlayerSpec,
  NetMatchState,
  NetPlayerState,
  OnlineVsaRoomRecord,
  PlayStyleId,
  PlayStyleLevelsMap,
  Quest,
  Squad,
  WINTER_BADGE_ID,
} from '../types';
import {
  BENCH_SLOT_COUNT,
  DEFAULT_FORMATION_ID,
  getFormationDefinition,
  getFormationSlots,
} from '../data/formations';
import { ALL_PLAYSTYLE_IDS, STARTER_PLAYSTYLE_POINTS } from '../data/playStyles';
import { getDivisionFromStars, migrateLegacyFansToStars } from '../utils/divisionRivals';
import { createEmptyChristmasProgress, normalizeChristmasProgress } from '../utils/christmasEvent';
import { createEmptySignatureBoxProgress, normalizeSignatureBoxProgress } from '../utils/signatureBox';
import { ALL_PLAYERS_CATALOG, INITIAL_QUESTS } from '../data/players';
import { resolveSquadLineup } from '../utils/teamOvr';

const OWNER_USERNAMES = new Set(['owner', 'admin', 'abgcomp', 'abgcomp123', 'fomo27', 'creator']);

export function isClubOwner(username: string | null | undefined, isOwnerFlag?: boolean): boolean {
  if (isOwnerFlag) return true;
  if (!username) return false;
  return OWNER_USERNAMES.has(username.trim().toLowerCase());
}

function normalizePlayStyleLevels(raw: unknown): PlayStyleLevelsMap | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: PlayStyleLevelsMap = {};
  let hasAny = false;
  ALL_PLAYSTYLE_IDS.forEach((id: PlayStyleId) => {
    const val = src[id];
    if (val === 1 || val === 2) {
      out[id] = val;
      hasAny = true;
    }
  });
  return hasAny ? out : undefined;
}

function serializeInventoryForCloud(inventory: InventoryItem[]): InventoryItem[] {
  return inventory.map((item) => {
    const clean: InventoryItem = {
      instanceId: String(item.instanceId),
      playerId: String(item.playerId),
      level: typeof item.level === 'number' ? item.level : 1,
      rank: typeof item.rank === 'number' ? Math.max(0, Math.min(5, item.rank)) : 0,
    };
    const levels = normalizePlayStyleLevels(item.playstyleLevels);
    if (levels) {
      clean.playstyleLevels = levels;
    }
    return clean;
  });
}

function buildLineupPlaystyleMap(
  startingXI: Squad['positions'],
  inventory: InventoryItem[]
): Record<string, PlayStyleLevelsMap> {
  const out: Record<string, PlayStyleLevelsMap> = {};
  const invMap = new Map<string, InventoryItem>();
  inventory.forEach((item) => invMap.set(item.instanceId, item));
  Object.values(startingXI || {}).forEach((instId) => {
    if (!instId) return;
    const inv = invMap.get(instId);
    const levels = inv ? normalizePlayStyleLevels(inv.playstyleLevels) : undefined;
    if (levels) {
      out[instId] = levels;
    }
  });
  return out;
}

const firebaseConfig = {
  apiKey: "AIzaSyC1xFWqMrFDqYXFzSKxMDskB_IdztT7nDs",
  authDomain: "https://firebaseapp.com",
  databaseURL: "https://" + "fc-mobile-3d-default-rtdb" + "." + "asia-southeast1" + ".firebasedatabase.app",
  projectId: "fc-mobile-3d",
  storageBucket: "fc-mobile-3d.firebasestorage.app",
  messagingSenderId: "314934713985",
  appId: "1:314934713985:web:289ae3029fce2b1a957780",
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getDatabase(app);

export const round1 = (val: number): number => Math.round(val * 10) / 10;

export type { GuestInputPayload, NetPlayerState, NetMatchState };

export const ACTIVE_MATCH_STORAGE_KEY = 'fomo27_active_match';

export function saveActiveMatchToStorage(record: ActiveMatchRecovery): void {
  try {
    localStorage.setItem(ACTIVE_MATCH_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveMatchFromStorage(): ActiveMatchRecovery | null {
  try {
    const raw = localStorage.getItem(ACTIVE_MATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveMatchRecovery>;
    if (
      typeof parsed?.roomId === 'string' &&
      parsed.roomId.trim() &&
      (parsed.role === 'host' || parsed.role === 'guest')
    ) {
      return {
        roomId: parsed.roomId.trim(),
        role: parsed.role,
        opponentName: typeof parsed.opponentName === 'string' ? parsed.opponentName : 'Opponent',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearActiveMatchFromStorage(): void {
  try {
    localStorage.removeItem(ACTIVE_MATCH_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export interface OnlineRoomRecord {
  roomId: string;
  mode: 'quick' | 'friend';
  status: 'waiting' | 'playing' | 'active' | 'finished';
  createdAt: number;
  host?: string;
  hostOvr?: number;
  homeUsername: string;
  homeOvr: number;
  homeLineup: MatchPlayerSpec[];
  homeConnected: boolean;
  guest?: string;
  guestOvr?: number;
  awayUsername?: string;
  awayOvr?: number;
  awayLineup?: MatchPlayerSpec[];
  awayConnected: boolean;
  state?: NetMatchState;
  guestInput?: GuestInputPayload;
}

export function validateUsername(raw: string): { valid: boolean; clean: string; error?: string } {
  const clean = raw.trim().toLowerCase();
  if (!clean) {
    return { valid: false, clean: '', error: 'Please enter a username.' };
  }
  if (clean.length < 3 || clean.length > 20) {
    return { valid: false, clean, error: 'Username must be 3–20 characters.' };
  }
  if (!/^[a-z0-9_]+$/.test(clean)) {
    return {
      valid: false,
      clean,
      error: 'Username can only contain letters, numbers, and underscores.',
    };
  }
  return { valid: true, clean };
}

async function hashPassword(username: string, password: string): Promise<string> {
  const material = `fc3d:${username}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(material);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash only if WebCrypto subtle is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < material.length; i++) {
    const ch = material.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((h1 >>> 0) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function toArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw.filter((v): v is T => v !== undefined && v !== null);
  if (raw && typeof raw === 'object') {
    return Object.keys(raw)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => (raw as Record<string, T>)[k])
      .filter((v) => v !== undefined && v !== null);
  }
  return [];
}

function normalizeBench(raw: unknown): (string | null)[] {
  const result: (string | null)[] = Array.from({ length: BENCH_SLOT_COUNT }, () => null);
  if (Array.isArray(raw)) {
    for (let i = 0; i < BENCH_SLOT_COUNT; i++) {
      result[i] = typeof raw[i] === 'string' && raw[i] ? raw[i] : null;
    }
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, string | null>;
    for (let i = 0; i < BENCH_SLOT_COUNT; i++) {
      const val = obj[String(i)];
      result[i] = typeof val === 'string' && val ? val : null;
    }
  }
  return result;
}

function serializeBench(bench: (string | null)[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < BENCH_SLOT_COUNT; i++) {
    out[String(i)] = bench[i] ?? null;
  }
  return out;
}

function normalizePositions(raw: unknown, formation: string): Squad['positions'] {
  const pos: Squad['positions'] = {};
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, string | null>) : {};
  getFormationSlots(formation).forEach((slot) => {
    const val = obj[slot.key];
    pos[slot.key] = typeof val === 'string' && val ? val : null;
  });
  return pos;
}

export const WELCOME_INBOX_ID = 'welcome_fomo27_starter';

export function createWelcomeInboxMessage(sentAt = Date.now()): InboxMessage {
  return {
    id: WELCOME_INBOX_ID,
    title: 'Welcome to FOMO27! 🎉',
    body: 'Welcome to your club! Claim your starter gift of +1 Draft Voucher and +50 PlayStyle Points (PP) to kick off your season.',
    sentAt,
    read: false,
    claimed: false,
    reward: {
      vouchers: 1,
      pp: 50,
    },
  };
}

export function normalizeFriends(raw: unknown): string[] {
  const arr = toArray<unknown>(raw);
  const seen = new Set<string>();
  const out: string[] = [];
  arr.forEach((item) => {
    if (typeof item !== 'string') return;
    const clean = item.trim().toLowerCase();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  });
  return out;
}

export function normalizeFriendRequests(raw: unknown): FriendRequestRecord[] {
  const arr = toArray<unknown>(raw);
  const seen = new Set<string>();
  const out: FriendRequestRecord[] = [];
  arr.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const rec = item as Partial<FriendRequestRecord>;
    if (typeof rec.from !== 'string') return;
    const cleanFrom = rec.from.trim().toLowerCase();
    if (!cleanFrom || seen.has(cleanFrom)) return;
    seen.add(cleanFrom);
    out.push({
      from: cleanFrom,
      sentAt: typeof rec.sentAt === 'number' && Number.isFinite(rec.sentAt) ? rec.sentAt : Date.now(),
    });
  });
  return out;
}

function normalizeInboxReward(raw: unknown): InboxReward | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const reward: InboxReward = {};
  if (typeof r.coins === 'number' && Number.isFinite(r.coins) && r.coins > 0) reward.coins = Math.floor(r.coins);
  if (typeof r.gems === 'number' && Number.isFinite(r.gems) && r.gems > 0) reward.gems = Math.floor(r.gems);
  if (typeof r.fp === 'number' && Number.isFinite(r.fp) && r.fp > 0) reward.fp = Math.floor(r.fp);
  if (typeof r.pp === 'number' && Number.isFinite(r.pp) && r.pp > 0) reward.pp = Math.floor(r.pp);
  if (typeof r.vouchers === 'number' && Number.isFinite(r.vouchers) && r.vouchers > 0) reward.vouchers = Math.floor(r.vouchers);
  return Object.keys(reward).length > 0 ? reward : undefined;
}

export function normalizeInboxMessages(raw: unknown): InboxMessage[] {
  const arr = toArray<unknown>(raw);
  const seen = new Set<string>();
  const out: InboxMessage[] = [];
  arr.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const m = item as Partial<InboxMessage>;
    if (typeof m.id !== 'string' || !m.id.trim()) return;
    if (seen.has(m.id)) return;
    seen.add(m.id);
    const reward = normalizeInboxReward(m.reward);
    const clean: InboxMessage = {
      id: m.id,
      title: typeof m.title === 'string' ? m.title : 'Club Notice',
      body: typeof m.body === 'string' ? m.body : '',
      sentAt: typeof m.sentAt === 'number' && Number.isFinite(m.sentAt) ? m.sentAt : Date.now(),
      read: Boolean(m.read),
    };
    if (typeof m.sender === 'string' && m.sender.trim()) {
      clean.sender = m.sender.trim();
    }
    if (m.isGlobalAnnouncement) {
      clean.isGlobalAnnouncement = true;
    }
    if (reward) {
      clean.reward = reward;
      clean.claimed = Boolean(m.claimed);
    }
    out.push(clean);
  });
  return out.sort((a, b) => b.sentAt - a.sentAt);
}

function serializeInboxMessages(messages: InboxMessage[]): InboxMessage[] {
  return messages.slice(0, 60).map((m) => {
    const clean: InboxMessage = {
      id: m.id,
      title: m.title,
      body: m.body,
      sentAt: m.sentAt,
      read: Boolean(m.read),
    };
    if (m.sender) {
      clean.sender = m.sender;
    }
    if (m.isGlobalAnnouncement) {
      clean.isGlobalAnnouncement = true;
    }
    if (m.reward) {
      clean.reward = m.reward;
      clean.claimed = Boolean(m.claimed);
    }
    return clean;
  });
}

export function normalizeClaimedAnnouncements(raw: unknown): string[] {
  const arr = toArray<unknown>(raw);
  const seen = new Set<string>();
  const out: string[] = [];
  arr.forEach((item) => {
    if (typeof item !== 'string') return;
    const clean = item.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  });
  return out;
}

function normalizeCloudRecord(username: string, raw: Record<string, unknown>): CloudUserProfile {
  const inv = toArray<InventoryItem>(raw.inventory).map((item) => {
    const levels = normalizePlayStyleLevels((item as unknown as Record<string, unknown>).playstyleLevels);
    const normalized: InventoryItem = {
      instanceId: String(item.instanceId),
      playerId: String(item.playerId),
      level: typeof item.level === 'number' ? item.level : 1,
      rank: typeof item.rank === 'number' ? Math.max(0, Math.min(5, item.rank)) : 0,
    };
    if (levels) {
      normalized.playstyleLevels = levels;
    }
    return normalized;
  });

  const rawQuests = toArray<Quest>(raw.quests);
  const quests: Quest[] =
    rawQuests.length > 0
      ? rawQuests.map((q) => {
          const tmpl = INITIAL_QUESTS.find((t) => t.id === q.id);
          return {
            ...q,
            shardReward: q.shardReward ?? tmpl?.shardReward ?? 50,
            rankUpReward: q.rankUpReward ?? tmpl?.rankUpReward ?? 100,
          };
        })
      : INITIAL_QUESTS;

  const rawDiv = (raw.divisionRank || {}) as Partial<DivisionRank>;
  const legacyFans = typeof rawDiv.fans === 'number' ? rawDiv.fans : 0;
  const h2hStars = migrateLegacyFansToStars(
    typeof raw.h2hStars === 'number' ? raw.h2hStars : rawDiv.h2hStars,
    legacyFans
  );
  const vsaStars = migrateLegacyFansToStars(
    typeof raw.vsaStars === 'number' ? raw.vsaStars : rawDiv.vsaStars,
    legacyFans
  );
  const h2hTier = getDivisionFromStars(h2hStars);
  const vsaTier = getDivisionFromStars(vsaStars);
  const highestH2hTierIndex =
    typeof raw.highestH2hTierIndex === 'number'
      ? Math.max(h2hTier.index, Math.floor(raw.highestH2hTierIndex))
      : h2hTier.index;
  const highestVsaTierIndex =
    typeof raw.highestVsaTierIndex === 'number'
      ? Math.max(vsaTier.index, Math.floor(raw.highestVsaTierIndex))
      : vsaTier.index;

  const divisionRank: DivisionRank = {
    name: h2hTier.name,
    division: h2hTier.division,
    fans: h2hStars,
    maxFans: Math.max(1, h2hTier.maxStars === Infinity ? h2hStars : h2hTier.maxStars),
    badgeColor: h2hTier.badgeColor,
    h2hStars,
    vsaStars,
  };

  const rawPity = (raw.draftPity || {}) as Partial<DraftPityState>;
  const rawPoolACounter =
    typeof raw.poolACounter === 'number' && Number.isFinite(raw.poolACounter)
      ? Math.floor(raw.poolACounter)
      : typeof rawPity.poolACounter === 'number' && Number.isFinite(rawPity.poolACounter)
        ? Math.floor(rawPity.poolACounter)
        : typeof rawPity.poolACount === 'number' && Number.isFinite(rawPity.poolACount)
          ? 70 - Math.min(69, Math.max(0, Math.floor(rawPity.poolACount)))
          : 70;
  const rawPoolBCounter =
    typeof raw.poolBCounter === 'number' && Number.isFinite(raw.poolBCounter)
      ? Math.floor(raw.poolBCounter)
      : typeof rawPity.poolBCounter === 'number' && Number.isFinite(rawPity.poolBCounter)
        ? Math.floor(rawPity.poolBCounter)
        : typeof rawPity.poolBCount === 'number' && Number.isFinite(rawPity.poolBCount)
          ? 10 - Math.min(9, Math.max(0, Math.floor(rawPity.poolBCount)))
          : 10;
  const poolACounter = Math.max(1, Math.min(70, rawPoolACounter));
  const poolBCounter = Math.max(1, Math.min(10, rawPoolBCounter));
  const draftPity: DraftPityState = {
    poolACounter,
    poolBCounter,
    poolACount: 70 - poolACounter,
    poolBCount: 10 - poolBCounter,
    totalPulls: typeof rawPity.totalPulls === 'number' ? rawPity.totalPulls : 0,
  };

  const resolvedFormation = getFormationDefinition(
    typeof raw.selectedFormation === 'string'
      ? raw.selectedFormation
      : typeof raw.formation === 'string'
        ? raw.formation
        : DEFAULT_FORMATION_ID
  ).id;

  const normalizedXI = normalizePositions(raw.startingXI, resolvedFormation);
  const rawLineupLevels =
    raw.lineupPlaystyleLevels && typeof raw.lineupPlaystyleLevels === 'object'
      ? (raw.lineupPlaystyleLevels as Record<string, unknown>)
      : null;
  const lineupPlaystyleLevels: Record<string, PlayStyleLevelsMap> = buildLineupPlaystyleMap(
    normalizedXI,
    inv
  );
  if (rawLineupLevels) {
    Object.entries(rawLineupLevels).forEach(([instId, lv]) => {
      const clean = normalizePlayStyleLevels(lv);
      if (clean && !lineupPlaystyleLevels[instId]) {
        lineupPlaystyleLevels[instId] = clean;
      }
    });
  }

  return {
    username,
    passwordHash: String(raw.password || raw.passwordHash || ''),
    ovr: typeof raw.ovr === 'number' ? raw.ovr : 120,
    coins: typeof raw.coins === 'number' ? raw.coins : 500000,
    gems: typeof raw.gems === 'number' ? raw.gems : 1500,
    shards: typeof raw.shards === 'number' ? raw.shards : 5000,
    rankUpPoints: typeof raw.rankUpPoints === 'number' ? raw.rankUpPoints : 500,
    playstylePoints:
      typeof raw.playstylePoints === 'number' && Number.isFinite(raw.playstylePoints)
        ? Math.max(0, Math.floor(raw.playstylePoints))
        : STARTER_PLAYSTYLE_POINTS,
    vouchers: typeof raw.vouchers === 'number' ? raw.vouchers : 12,
    lastDailyRewardDate: typeof raw.lastDailyRewardDate === 'string' ? raw.lastDailyRewardDate : '',
    inventory: inv,
    startingXI: normalizedXI,
    bench: normalizeBench(raw.bench),
    lineupPlaystyleLevels,
    formation: resolvedFormation,
    selectedFormation: resolvedFormation,
    quests,
    divisionRank,
    h2hStars,
    vsaStars,
    totalStars: typeof raw.totalStars === 'number' ? Math.max(0, Math.floor(raw.totalStars)) : h2hStars + vsaStars,
    highestH2hTierIndex,
    highestVsaTierIndex,
    h2hWinStreak: typeof raw.h2hWinStreak === 'number' ? Math.max(0, Math.floor(raw.h2hWinStreak)) : 0,
    vsaWinStreak: typeof raw.vsaWinStreak === 'number' ? Math.max(0, Math.floor(raw.vsaWinStreak)) : 0,
    draftPity,
    poolACounter,
    poolBCounter,
    claimedSignings: toArray<string>(raw.claimedSignings),
    fomoPoints:
      typeof raw.fomoPoints === 'number' && Number.isFinite(raw.fomoPoints)
        ? Math.max(0, Math.floor(raw.fomoPoints))
        : 0,
    claimedFpMilestones: toArray<number>(raw.claimedFpMilestones),
    ownedBadges: toArray<string>(raw.ownedBadges),
    equippedBadgeId: typeof raw.equippedBadgeId === 'string' ? raw.equippedBadgeId : null,
    dailyLoginStreak:
      typeof raw.dailyLoginStreak === 'number' && Number.isFinite(raw.dailyLoginStreak)
        ? Math.max(0, Math.floor(raw.dailyLoginStreak))
        : 0,
    christmasProgress: normalizeChristmasProgress(
      raw.christmasProgress && typeof raw.christmasProgress === 'object'
        ? (raw.christmasProgress as CloudUserProfile['christmasProgress'])
        : undefined
    ),
    christmasGiftClaimCount:
      typeof raw.christmasGiftClaimCount === 'number' && Number.isFinite(raw.christmasGiftClaimCount)
        ? Math.max(0, Math.floor(raw.christmasGiftClaimCount))
        : 0,
    signatureBoxProgress: normalizeSignatureBoxProgress(
      raw.signatureBoxProgress && typeof raw.signatureBoxProgress === 'object'
        ? (raw.signatureBoxProgress as CloudUserProfile['signatureBoxProgress'])
        : undefined
    ),
    friends: normalizeFriends(raw.friends),
    friendRequests: normalizeFriendRequests(raw.friendRequests),
    inbox: normalizeInboxMessages(raw.inbox),
    claimedAnnouncements: normalizeClaimedAnnouncements(raw.claimedAnnouncements),
    isOwner: raw.isOwner === true || raw.role === 'owner' || isClubOwner(username),
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
  };
}

export async function createCloudAccount(
  usernameInput: string,
  passwordInput: string,
  seed: Omit<CloudUserProfile, 'username' | 'passwordHash' | 'updatedAt'>
): Promise<{ ok: true; profile: CloudUserProfile } | { ok: false; error: string }> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return { ok: false, error: check.error || 'Invalid username.' };
  if (passwordInput.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }

  try {
    const userRef = ref(db, `users/${check.clean}`);
    const existing = await get(userRef);
    if (existing.exists()) {
      return { ok: false, error: 'Username already exists. Sign in or choose another name.' };
    }

    const digest = await hashPassword(check.clean, passwordInput);
    const now = Date.now();
    const resolvedFormation = getFormationDefinition(
      seed.selectedFormation || seed.formation || DEFAULT_FORMATION_ID
    ).id;
    const cleanInv = serializeInventoryForCloud(seed.inventory);
    const lineupPlaystyleLevels = buildLineupPlaystyleMap(seed.startingXI, cleanInv);
    const initialFriends = normalizeFriends(seed.friends);
    const initialRequests = normalizeFriendRequests(seed.friendRequests);
    const initialInbox =
      seed.inbox && seed.inbox.length > 0
        ? serializeInboxMessages(seed.inbox)
        : [createWelcomeInboxMessage(now)];
    const initialClaimedAnnouncements = normalizeClaimedAnnouncements(seed.claimedAnnouncements);

    const record = {
      username: check.clean,
      password: digest,
      ovr: seed.ovr,
      coins: seed.coins,
      gems: seed.gems,
      shards: seed.shards,
      rankUpPoints: seed.rankUpPoints,
      playstylePoints: seed.playstylePoints ?? STARTER_PLAYSTYLE_POINTS,
      vouchers: seed.vouchers,
      lastDailyRewardDate: seed.lastDailyRewardDate || '',
      inventory: cleanInv,
      startingXI: seed.startingXI,
      bench: serializeBench(seed.bench),
      lineupPlaystyleLevels,
      formation: resolvedFormation,
      selectedFormation: resolvedFormation,
      quests: seed.quests,
      divisionRank: seed.divisionRank,
      h2hStars: seed.h2hStars ?? 0,
      vsaStars: seed.vsaStars ?? 0,
      totalStars: seed.totalStars ?? ((seed.h2hStars ?? 0) + (seed.vsaStars ?? 0)),
      highestH2hTierIndex: seed.highestH2hTierIndex ?? 0,
      highestVsaTierIndex: seed.highestVsaTierIndex ?? 0,
      h2hWinStreak: seed.h2hWinStreak ?? 0,
      vsaWinStreak: seed.vsaWinStreak ?? 0,
      draftPity: seed.draftPity,
      poolACounter: seed.poolACounter ?? seed.draftPity.poolACounter ?? 70,
      poolBCounter: seed.poolBCounter ?? seed.draftPity.poolBCounter ?? 10,
      claimedSignings: seed.claimedSignings,
      fomoPoints: seed.fomoPoints ?? 0,
      claimedFpMilestones: seed.claimedFpMilestones ?? [],
      ownedBadges: seed.ownedBadges ?? [],
      equippedBadgeId: seed.equippedBadgeId ?? null,
      dailyLoginStreak: seed.dailyLoginStreak ?? 0,
      christmasProgress: seed.christmasProgress ?? createEmptyChristmasProgress(),
      christmasGiftClaimCount: seed.christmasGiftClaimCount ?? 0,
      signatureBoxProgress: normalizeSignatureBoxProgress(seed.signatureBoxProgress),
      friends: initialFriends,
      friendRequests: initialRequests,
      inbox: initialInbox,
      claimedAnnouncements: initialClaimedAnnouncements,
      isOwner: isClubOwner(check.clean, seed.isOwner),
      updatedAt: now,
    };

    await set(userRef, record);
    return {
      ok: true,
      profile: {
        ...seed,
        inventory: cleanInv,
        lineupPlaystyleLevels,
        signatureBoxProgress: record.signatureBoxProgress,
        friends: initialFriends,
        friendRequests: initialRequests,
        inbox: initialInbox,
        claimedAnnouncements: initialClaimedAnnouncements,
        username: check.clean,
        passwordHash: digest,
        isOwner: isClubOwner(check.clean, seed.isOwner),
        updatedAt: now,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach Firebase Realtime Database.',
    };
  }
}

export async function loginCloudAccount(
  usernameInput: string,
  passwordInput: string
): Promise<{ ok: true; profile: CloudUserProfile } | { ok: false; error: string }> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return { ok: false, error: check.error || 'Invalid username.' };
  if (!passwordInput) return { ok: false, error: 'Please enter your password.' };

  try {
    const snap = await get(ref(db, `users/${check.clean}`));
    if (!snap.exists()) {
      return { ok: false, error: 'Account not found. Check spelling or Create Account.' };
    }
    const raw = snap.val() as Record<string, unknown>;
    const storedHash = String(raw.password || raw.passwordHash || '');
    const digest = await hashPassword(check.clean, passwordInput);
    if (!storedHash || storedHash !== digest) {
      return { ok: false, error: 'Incorrect password.' };
    }
    return {
      ok: true,
      profile: normalizeCloudRecord(check.clean, raw),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to connect to Firebase.',
    };
  }
}

export async function fetchCloudProfile(usernameInput: string): Promise<CloudUserProfile | null> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return null;
  try {
    const snap = await get(ref(db, `users/${check.clean}`));
    if (!snap.exists()) return null;
    return normalizeCloudRecord(check.clean, snap.val() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function syncUserProfileToCloud(
  usernameInput: string,
  data: Omit<CloudUserProfile, 'username' | 'passwordHash' | 'updatedAt'>
): Promise<void> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return;
  const resolvedFormation = getFormationDefinition(
    data.selectedFormation || data.formation || DEFAULT_FORMATION_ID
  ).id;
  try {
    const cleanInv = serializeInventoryForCloud(data.inventory);
    const lineupPlaystyleLevels = buildLineupPlaystyleMap(data.startingXI, cleanInv);
    await update(ref(db, `users/${check.clean}`), {
      ovr: data.ovr,
      coins: data.coins,
      gems: data.gems,
      shards: data.shards,
      rankUpPoints: data.rankUpPoints,
      playstylePoints: data.playstylePoints,
      vouchers: data.vouchers,
      lastDailyRewardDate: data.lastDailyRewardDate || '',
      inventory: cleanInv,
      startingXI: data.startingXI,
      bench: serializeBench(data.bench),
      lineupPlaystyleLevels,
      formation: resolvedFormation,
      selectedFormation: resolvedFormation,
      quests: data.quests,
      divisionRank: data.divisionRank,
      h2hStars: data.h2hStars,
      vsaStars: data.vsaStars,
      totalStars: data.totalStars ?? ((data.h2hStars ?? 0) + (data.vsaStars ?? 0)),
      highestH2hTierIndex: data.highestH2hTierIndex,
      highestVsaTierIndex: data.highestVsaTierIndex,
      h2hWinStreak: data.h2hWinStreak,
      vsaWinStreak: data.vsaWinStreak,
      draftPity: data.draftPity,
      poolACounter: data.poolACounter ?? data.draftPity.poolACounter ?? 70,
      poolBCounter: data.poolBCounter ?? data.draftPity.poolBCounter ?? 10,
      claimedSignings: data.claimedSignings,
      fomoPoints: data.fomoPoints ?? 0,
      claimedFpMilestones: data.claimedFpMilestones ?? [],
      ownedBadges: data.ownedBadges ?? [],
      equippedBadgeId: data.equippedBadgeId ?? null,
      dailyLoginStreak: data.dailyLoginStreak ?? 0,
      christmasProgress: data.christmasProgress ?? createEmptyChristmasProgress(),
      christmasGiftClaimCount: data.christmasGiftClaimCount ?? 0,
      signatureBoxProgress: data.signatureBoxProgress
        ? normalizeSignatureBoxProgress(data.signatureBoxProgress)
        : createEmptySignatureBoxProgress(),
      updatedAt: Date.now(),
    });
  } catch {
    // Best-effort auto-sync; localStorage cache retains latest state
  }
}

// ---------- ONLINE H2H MATCHMAKING & ROOMS (matches/{roomId}) ----------

async function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

const STALE_ROOM_MAX_AGE_MS = 10 * 60 * 1000;

export async function cleanupStaleMatches(): Promise<void> {
  try {
    const now = Date.now();
    const [h2hRes, vsaRes] = await withTimeout(
      Promise.allSettled([get(ref(db, 'matches')), get(ref(db, 'vsa_matches'))]),
      5000,
      'Cleanup timed out.'
    );

    const removals: Promise<void>[] = [];

    const collectRemovals = (
      basePath: 'matches' | 'vsa_matches',
      res: PromiseSettledResult<Awaited<ReturnType<typeof get>>>
    ) => {
      if (res.status !== 'fulfilled' || !res.value.exists()) return;
      const all = res.value.val() as Record<string, Record<string, unknown> | null>;
      Object.entries(all).forEach(([roomKey, room]) => {
        if (!room || typeof room !== 'object') {
          removals.push(remove(ref(db, `${basePath}/${roomKey}`)).catch(() => undefined));
          return;
        }
        const createdAt = typeof room.createdAt === 'number' ? room.createdAt : 0;
        const isTooOld = now - createdAt > STALE_ROOM_MAX_AGE_MS;
        const isFinished = room.status === 'finished';
        const isAbandonedHost = room.homeConnected === false && !room.awayConnected;
        if (isTooOld || isFinished || isAbandonedHost) {
          removals.push(remove(ref(db, `${basePath}/${roomKey}`)).catch(() => undefined));
        }
      });
    };

    collectRemovals('matches', h2hRes);
    collectRemovals('vsa_matches', vsaRes);

    if (removals.length > 0) {
      await Promise.allSettled(removals);
    }
  } catch {
    // Best-effort stale cleanup; never block lobby or matchmaking flow
  }
}

export async function createFriendMatchRoom(
  hostUsername: string,
  hostOvr: number,
  hostLineup: MatchPlayerSpec[]
): Promise<{ ok: true; roomId: string } | { ok: false; error: string }> {
  try {
    await cleanupStaleMatches();
    let chosenCode = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      const snap = await withTimeout(
        get(ref(db, `matches/${candidate}`)),
        7000,
        'Firebase is unreachable. Please check your connection and try again.'
      );
      const existing = snap.val() as OnlineRoomRecord | null;
      const isStale =
        existing &&
        (!existing.homeConnected || Date.now() - (existing.createdAt || 0) > 15 * 60 * 1000);
      if (!snap.exists() || isStale) {
        chosenCode = candidate;
        break;
      }
    }
    if (!chosenCode) {
      return { ok: false, error: 'Could not allocate a 4-digit room code. Please try again.' };
    }

    const roomData: OnlineRoomRecord = {
      roomId: chosenCode,
      mode: 'friend',
      status: 'waiting',
      createdAt: Date.now(),
      host: hostUsername,
      hostOvr,
      homeUsername: hostUsername,
      homeOvr: hostOvr,
      homeLineup: hostLineup,
      homeConnected: true,
      awayConnected: false,
    };

    await withTimeout(
      set(ref(db, `matches/${chosenCode}`), roomData),
      7000,
      'Firebase is unreachable. Unable to create room.'
    );
    await onDisconnect(ref(db, `matches/${chosenCode}/homeConnected`)).set(false);
    return { ok: true, roomId: chosenCode };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase is unreachable. Failed to create room.',
    };
  }
}

export async function joinFriendMatchRoom(
  codeInput: string,
  guestUsername: string,
  guestOvr: number,
  guestLineup: MatchPlayerSpec[]
): Promise<
  | { ok: true; room: OnlineRoomRecord }
  | { ok: false; error: string }
> {
  const code = codeInput.trim();
  if (!/^\d{4}$/.test(code)) {
    return { ok: false, error: 'Enter a valid 4-digit room code.' };
  }

  try {
    await cleanupStaleMatches();
    const roomRef = ref(db, `matches/${code}`);
    const snap = await withTimeout(
      get(roomRef),
      7000,
      'Firebase is unreachable. Please check your connection and try again.'
    );
    if (!snap.exists()) {
      return { ok: false, error: 'Room not found' };
    }

    const existing = snap.val() as OnlineRoomRecord;
    if (existing.status !== 'waiting') {
      return { ok: false, error: 'Room not found or match already started.' };
    }

    const updates = {
      guest: guestUsername,
      guestOvr,
      awayUsername: guestUsername,
      awayOvr: guestOvr,
      awayLineup: guestLineup,
      awayConnected: true,
      status: 'playing' as const,
    };

    await withTimeout(
      update(roomRef, updates),
      7000,
      'Firebase is unreachable. Unable to join room.'
    );
    await onDisconnect(ref(db, `matches/${code}/awayConnected`)).set(false);
    return {
      ok: true,
      room: {
        ...existing,
        ...updates,
        roomId: existing.roomId || code,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase is unreachable. Failed to join room.',
    };
  }
}

export async function findOrCreateQuickMatch(
  username: string,
  ovr: number,
  lineup: MatchPlayerSpec[]
): Promise<
  | { ok: true; role: 'host'; roomId: string }
  | { ok: true; role: 'guest'; room: OnlineRoomRecord }
  | { ok: false; error: string }
> {
  try {
    await cleanupStaleMatches();
    const matchesSnap = await get(ref(db, 'matches'));
    const now = Date.now();
    const candidates: OnlineRoomRecord[] = [];

    if (matchesSnap.exists()) {
      const all = matchesSnap.val() as Record<string, OnlineRoomRecord>;
      Object.values(all).forEach((room) => {
        if (
          room &&
          room.mode === 'quick' &&
          room.status === 'waiting' &&
          room.homeConnected === true &&
          !room.awayUsername &&
          room.homeUsername !== username &&
          now - (room.createdAt || 0) < 120000
        ) {
          candidates.push(room);
        }
      });
    }

    // Prefer closest Team OVR opponent
    candidates.sort((a, b) => Math.abs((a.homeOvr || 120) - ovr) - Math.abs((b.homeOvr || 120) - ovr));

    for (const candidate of candidates) {
      const tx = await runTransaction(ref(db, `matches/${candidate.roomId}`), (current: OnlineRoomRecord | null) => {
        if (!current || current.status !== 'waiting' || current.awayUsername || !current.homeConnected) {
          return;
        }
        return {
          ...current,
          status: 'active',
          awayUsername: username,
          awayOvr: ovr,
          awayLineup: lineup,
          awayConnected: true,
        };
      });
      if (tx.committed && tx.snapshot.exists()) {
        await onDisconnect(ref(db, `matches/${candidate.roomId}/awayConnected`)).set(false);
        return { ok: true, role: 'guest', room: tx.snapshot.val() as OnlineRoomRecord };
      }
    }

    // No suitable opponent waiting: create a new quick-match waiting room
    const roomId = `qm_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const roomData: OnlineRoomRecord = {
      roomId,
      mode: 'quick',
      status: 'waiting',
      createdAt: now,
      homeUsername: username,
      homeOvr: ovr,
      homeLineup: lineup,
      homeConnected: true,
      awayConnected: false,
    };
    await set(ref(db, `matches/${roomId}`), roomData);
    await onDisconnect(ref(db, `matches/${roomId}/homeConnected`)).set(false);
    return { ok: true, role: 'host', roomId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Matchmaking connection failed.',
    };
  }
}

export async function fetchMatchRoom(roomId: string): Promise<OnlineRoomRecord | null> {
  const cleanId = roomId.trim();
  if (!cleanId) return null;
  try {
    const snap = await withTimeout(
      get(ref(db, `matches/${cleanId}`)),
      7000,
      'Firebase is unreachable.'
    );
    if (!snap.exists()) return null;
    return snap.val() as OnlineRoomRecord;
  } catch {
    return null;
  }
}

export async function reconnectMatchPresence(roomId: string, role: 'host' | 'guest'): Promise<void> {
  const field = role === 'host' ? 'homeConnected' : 'awayConnected';
  const connRef = ref(db, `matches/${roomId}/${field}`);
  try {
    await onDisconnect(connRef).set(false);
    await set(connRef, true);
  } catch {
    // Best-effort presence update
  }
}

export function attachRoomPresence(roomId: string, role: 'host' | 'guest'): () => void {
  const field = role === 'host' ? 'homeConnected' : 'awayConnected';
  const connRef = ref(db, `matches/${roomId}/${field}`);
  const onDisc = onDisconnect(connRef);

  const assertConnected = () => {
    void onDisc.set(false).then(() => set(connRef, true)).catch(() => {
      void set(connRef, true);
    });
  };

  assertConnected();

  // Re-attach onDisconnect and restore connected=true whenever RTDB reconnects after a Wi-Fi drop
  const unsubInfo = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) {
      assertConnected();
    }
  });

  const handleOnline = () => assertConnected();
  window.addEventListener('online', handleOnline);

  return () => {
    unsubInfo();
    window.removeEventListener('online', handleOnline);
    void onDisc.cancel();
  };
}

export function subscribeMatchRoom(
  roomId: string,
  callback: (room: OnlineRoomRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, `matches/${roomId}`),
    (snap) => {
      callback(snap.exists() ? (snap.val() as OnlineRoomRecord) : null);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function publishHostState(roomId: string, state: NetMatchState): Promise<void> {
  try {
    await set(ref(db, `matches/${roomId}/state`), state);
  } catch {
    // Ignore transient frame drop
  }
}

export function subscribeHostState(
  roomId: string,
  callback: (state: NetMatchState | null) => void
): Unsubscribe {
  return onValue(ref(db, `matches/${roomId}/state`), (snap) => {
    callback(snap.exists() ? (snap.val() as NetMatchState) : null);
  });
}

export async function sendGuestInput(roomId: string, input: GuestInputPayload): Promise<void> {
  try {
    await set(ref(db, `matches/${roomId}/guestInput`), input);
  } catch {
    // Ignore transient frame drop
  }
}

export function subscribeGuestInput(
  roomId: string,
  callback: (input: GuestInputPayload | null) => void
): Unsubscribe {
  return onValue(ref(db, `matches/${roomId}/guestInput`), (snap) => {
    callback(snap.exists() ? (snap.val() as GuestInputPayload) : null);
  });
}

export async function wipeMatchRoom(roomId: string): Promise<void> {
  try {
    await remove(ref(db, `matches/${roomId}`));
  } catch {
    // Ignore cleanup errors if room already removed
  }
}

// ---------- Online VS Attack (vsa_matches/{roomId}) ----------

export async function createFriendVsaRoom(
  hostUsername: string,
  hostOvr: number
): Promise<{ ok: true; roomId: string } | { ok: false; error: string }> {
  try {
    await cleanupStaleMatches();
    let chosenCode = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = String(Math.floor(1000 + Math.random() * 9000));
      const snap = await withTimeout(
        get(ref(db, `vsa_matches/${candidate}`)),
        7000,
        'Firebase is unreachable. Please try again.'
      );
      const val = snap.exists() ? (snap.val() as OnlineVsaRoomRecord) : null;
      const isStale = val && Date.now() - (val.createdAt || 0) > 600000;
      if (!snap.exists() || isStale) {
        chosenCode = candidate;
        break;
      }
    }
    if (!chosenCode) {
      return { ok: false, error: 'Could not allocate a 4-digit VSA room code. Please try again.' };
    }

    const roomData: OnlineVsaRoomRecord = {
      roomId: chosenCode,
      mode: 'friend',
      status: 'waiting',
      host: hostUsername,
      hostOvr,
      homeUsername: hostUsername,
      homeOvr: hostOvr,
      homeConnected: true,
      awayConnected: false,
      homeScore: 0,
      awayScore: 0,
      homeFinished: false,
      awayFinished: false,
      lastEvent: null,
      createdAt: Date.now(),
    };

    await withTimeout(
      set(ref(db, `vsa_matches/${chosenCode}`), roomData),
      7000,
      'Firebase is unreachable. Unable to create VSA room.'
    );
    await onDisconnect(ref(db, `vsa_matches/${chosenCode}/homeConnected`)).set(false);
    return { ok: true, roomId: chosenCode };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase is unreachable. Failed to create VSA room.',
    };
  }
}

export async function joinFriendVsaRoom(
  codeInput: string,
  guestUsername: string,
  guestOvr: number
): Promise<{ ok: true; room: OnlineVsaRoomRecord } | { ok: false; error: string }> {
  const code = codeInput.trim();
  if (!/^\d{4}$/.test(code)) {
    return { ok: false, error: 'Enter a valid 4-digit room code.' };
  }

  try {
    await cleanupStaleMatches();
    const roomRef = ref(db, `vsa_matches/${code}`);
    const snap = await withTimeout(
      get(roomRef),
      7000,
      'Firebase is unreachable. Please check your connection and try again.'
    );
    if (!snap.exists()) {
      return { ok: false, error: 'Room not found' };
    }

    const existing = snap.val() as OnlineVsaRoomRecord;
    if (existing.status !== 'waiting') {
      return { ok: false, error: 'Room not found or match already started.' };
    }

    const updates = {
      guest: guestUsername,
      guestOvr,
      awayUsername: guestUsername,
      awayOvr: guestOvr,
      awayConnected: true,
      status: 'playing' as const,
    };

    await withTimeout(
      update(roomRef, updates),
      7000,
      'Firebase is unreachable. Unable to join VSA room.'
    );
    await onDisconnect(ref(db, `vsa_matches/${code}/awayConnected`)).set(false);
    return {
      ok: true,
      room: {
        ...existing,
        ...updates,
        roomId: existing.roomId || code,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Firebase is unreachable. Failed to join VSA room.',
    };
  }
}

export async function findOrCreateQuickVsaMatch(
  username: string,
  ovr: number
): Promise<
  | { ok: true; role: 'host'; roomId: string }
  | { ok: true; role: 'guest'; room: OnlineVsaRoomRecord }
  | { ok: false; error: string }
> {
  try {
    await cleanupStaleMatches();
    const vsaSnap = await withTimeout(
      get(ref(db, 'vsa_matches')),
      7000,
      'Firebase is unreachable. Please try again.'
    );
    const now = Date.now();
    const candidates: OnlineVsaRoomRecord[] = [];

    if (vsaSnap.exists()) {
      const all = vsaSnap.val() as Record<string, OnlineVsaRoomRecord>;
      Object.values(all).forEach((room) => {
        if (
          room &&
          room.mode === 'quick' &&
          room.status === 'waiting' &&
          room.homeConnected === true &&
          !room.awayUsername &&
          room.homeUsername !== username &&
          now - (room.createdAt || 0) < 120000
        ) {
          candidates.push(room);
        }
      });
    }

    candidates.sort((a, b) => Math.abs((a.homeOvr || 120) - ovr) - Math.abs((b.homeOvr || 120) - ovr));

    for (const candidate of candidates) {
      const tx = await runTransaction(
        ref(db, `vsa_matches/${candidate.roomId}`),
        (current: OnlineVsaRoomRecord | null) => {
          if (!current || current.status !== 'waiting' || current.awayUsername || !current.homeConnected) {
            return;
          }
          return {
            ...current,
            status: 'playing',
            guest: username,
            guestOvr: ovr,
            awayUsername: username,
            awayOvr: ovr,
            awayConnected: true,
          };
        }
      );
      if (tx.committed && tx.snapshot.exists()) {
        await onDisconnect(ref(db, `vsa_matches/${candidate.roomId}/awayConnected`)).set(false);
        return { ok: true, role: 'guest', room: tx.snapshot.val() as OnlineVsaRoomRecord };
      }
    }

    const roomId = `vsa_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const roomData: OnlineVsaRoomRecord = {
      roomId,
      mode: 'quick',
      status: 'waiting',
      host: username,
      hostOvr: ovr,
      homeUsername: username,
      homeOvr: ovr,
      homeConnected: true,
      awayConnected: false,
      homeScore: 0,
      awayScore: 0,
      homeFinished: false,
      awayFinished: false,
      lastEvent: null,
      createdAt: now,
    };
    await set(ref(db, `vsa_matches/${roomId}`), roomData);
    await onDisconnect(ref(db, `vsa_matches/${roomId}/homeConnected`)).set(false);
    return { ok: true, role: 'host', roomId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'VSA matchmaking connection failed.',
    };
  }
}

export function attachVsaRoomPresence(roomId: string, role: 'host' | 'guest'): () => void {
  const field = role === 'host' ? 'homeConnected' : 'awayConnected';
  const connRef = ref(db, `vsa_matches/${roomId}/${field}`);
  const onDisc = onDisconnect(connRef);

  const assertConnected = () => {
    void onDisc.set(false).then(() => set(connRef, true)).catch(() => {
      void set(connRef, true);
    });
  };

  assertConnected();

  const unsubInfo = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() === true) {
      assertConnected();
    }
  });

  const handleOnline = () => assertConnected();
  window.addEventListener('online', handleOnline);

  return () => {
    unsubInfo();
    window.removeEventListener('online', handleOnline);
    void onDisc.cancel();
  };
}

export function subscribeVsaRoom(
  roomId: string,
  callback: (room: OnlineVsaRoomRecord | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onValue(
    ref(db, `vsa_matches/${roomId}`),
    (snap) => {
      callback(snap.exists() ? (snap.val() as OnlineVsaRoomRecord) : null);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function updateVsaProgress(
  roomId: string,
  role: 'host' | 'guest',
  score: number,
  username: string,
  opts: { isGoalEvent?: boolean; finished?: boolean }
): Promise<void> {
  try {
    const updates: Record<string, unknown> =
      role === 'host'
        ? { homeScore: score }
        : { awayScore: score };

    if (opts.isGoalEvent) {
      updates.lastEvent = {
        scorerUsername: username,
        team: role === 'host' ? 'home' : 'away',
        score,
        ts: Date.now(),
      };
    }
    if (opts.finished) {
      updates[role === 'host' ? 'homeFinished' : 'awayFinished'] = true;
    }

    await update(ref(db, `vsa_matches/${roomId}`), updates);
  } catch {
    // Best-effort sync
  }
}

export async function wipeVsaRoom(roomId: string): Promise<void> {
  try {
    await remove(ref(db, `vsa_matches/${roomId}`));
  } catch {
    // Ignore cleanup errors if room already removed
  }
}

// ---------- SOCIAL: FRIENDS LIST & IN-GAME INBOX (users/{username}/...) ----------

export function subscribeUserSocialData(
  usernameInput: string,
  callbacks: {
    onFriends?: (friends: string[]) => void;
    onFriendRequests?: (requests: FriendRequestRecord[]) => void;
    onInbox?: (inbox: InboxMessage[]) => void;
    onClaimedAnnouncements?: (claimedIds: string[]) => void;
  }
): () => void {
  const check = validateUsername(usernameInput);
  if (!check.valid) return () => {};
  const uname = check.clean;

  const unsubs: Unsubscribe[] = [];
  if (callbacks.onFriends) {
    const cb = callbacks.onFriends;
    unsubs.push(
      onValue(ref(db, `users/${uname}/friends`), (snap) => {
        cb(normalizeFriends(snap.exists() ? snap.val() : []));
      })
    );
  }
  if (callbacks.onFriendRequests) {
    const cb = callbacks.onFriendRequests;
    unsubs.push(
      onValue(ref(db, `users/${uname}/friendRequests`), (snap) => {
        cb(normalizeFriendRequests(snap.exists() ? snap.val() : []));
      })
    );
  }
  if (callbacks.onInbox) {
    const cb = callbacks.onInbox;
    unsubs.push(
      onValue(ref(db, `users/${uname}/inbox`), (snap) => {
        cb(normalizeInboxMessages(snap.exists() ? snap.val() : []));
      })
    );
  }
  if (callbacks.onClaimedAnnouncements) {
    const cb = callbacks.onClaimedAnnouncements;
    unsubs.push(
      onValue(ref(db, `users/${uname}/claimedAnnouncements`), (snap) => {
        cb(normalizeClaimedAnnouncements(snap.exists() ? snap.val() : []));
      })
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function pushInboxMessageToCloud(
  usernameInput: string,
  message: InboxMessage
): Promise<void> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return;
  try {
    const inboxRef = ref(db, `users/${check.clean}/inbox`);
    const snap = await get(inboxRef);
    const existing = normalizeInboxMessages(snap.exists() ? snap.val() : []);
    if (existing.some((m) => m.id === message.id)) return;
    const next = serializeInboxMessages([message, ...existing]);
    await set(inboxRef, next);
  } catch {
    // Best-effort inbox push
  }
}

export async function saveUserInboxToCloud(
  usernameInput: string,
  messages: InboxMessage[]
): Promise<void> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return;
  try {
    await set(ref(db, `users/${check.clean}/inbox`), serializeInboxMessages(messages));
  } catch {
    // Best-effort inbox save
  }
}

export async function sendFriendRequest(
  fromUsernameInput: string,
  targetUsernameInput: string
): Promise<{ ok: true; targetUsername: string } | { ok: false; error: string }> {
  const fromCheck = validateUsername(fromUsernameInput);
  if (!fromCheck.valid) {
    return { ok: false, error: 'Sign in with a cloud account to add friends.' };
  }
  const targetCheck = validateUsername(targetUsernameInput);
  if (!targetCheck.valid) {
    return { ok: false, error: targetCheck.error || 'Enter a valid username.' };
  }

  const fromUser = fromCheck.clean;
  const targetUser = targetCheck.clean;
  if (fromUser === targetUser) {
    return { ok: false, error: 'You cannot send a friend request to yourself.' };
  }

  try {
    const [targetSnap, mySnap] = await withTimeout(
      Promise.all([
        get(ref(db, `users/${targetUser}`)),
        get(ref(db, `users/${fromUser}`)),
      ]),
      7000,
      'Firebase is unreachable. Please try again.'
    );

    if (!targetSnap.exists()) {
      return { ok: false, error: `Player "${targetUser}" not found.` };
    }

    const targetRaw = targetSnap.val() as Record<string, unknown>;
    const targetFriends = normalizeFriends(targetRaw.friends);
    const targetRequests = normalizeFriendRequests(targetRaw.friendRequests);

    const myRaw = mySnap.exists() ? (mySnap.val() as Record<string, unknown>) : {};
    const myFriends = normalizeFriends(myRaw.friends);
    const myRequests = normalizeFriendRequests(myRaw.friendRequests);

    if (targetFriends.includes(fromUser) || myFriends.includes(targetUser)) {
      return { ok: false, error: `You and ${targetUser} are already friends!` };
    }

    if (myRequests.some((r) => r.from === targetUser)) {
      return {
        ok: false,
        error: `${targetUser} already sent you a request — accept it in Pending Requests!`,
      };
    }

    if (targetRequests.some((r) => r.from === fromUser)) {
      return { ok: false, error: `Friend request already sent to ${targetUser}.` };
    }

    const now = Date.now();
    const nextTargetRequests: FriendRequestRecord[] = [
      { from: fromUser, sentAt: now },
      ...targetRequests,
    ];
    const existingTargetInbox = normalizeInboxMessages(targetRaw.inbox);
    const notifMsg: InboxMessage = {
      id: `fr_${fromUser}_${now}`,
      title: 'New Friend Request 👥',
      body: `${fromUser} sent you a friend request! Open Friends in the top bar to accept or decline.`,
      sentAt: now,
      read: false,
    };

    await withTimeout(
      update(ref(db, `users/${targetUser}`), {
        friendRequests: nextTargetRequests,
        inbox: serializeInboxMessages([notifMsg, ...existingTargetInbox]),
      }),
      7000,
      'Failed to deliver friend request.'
    );

    return { ok: true, targetUsername: targetUser };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send friend request right now.',
    };
  }
}

export async function acceptFriendRequest(
  currentUsernameInput: string,
  fromUsernameInput: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const meCheck = validateUsername(currentUsernameInput);
  const fromCheck = validateUsername(fromUsernameInput);
  if (!meCheck.valid || !fromCheck.valid) {
    return { ok: false, error: 'Invalid user.' };
  }
  const me = meCheck.clean;
  const sender = fromCheck.clean;

  try {
    const [meSnap, senderSnap] = await withTimeout(
      Promise.all([get(ref(db, `users/${me}`)), get(ref(db, `users/${sender}`))]),
      7000,
      'Firebase is unreachable.'
    );
    if (!meSnap.exists()) {
      return { ok: false, error: 'Account not found.' };
    }

    const meRaw = meSnap.val() as Record<string, unknown>;
    const meFriends = normalizeFriends(meRaw.friends);
    const meRequests = normalizeFriendRequests(meRaw.friendRequests);

    const nextMeFriends = meFriends.includes(sender) ? meFriends : [sender, ...meFriends];
    const nextMeRequests = meRequests.filter((r) => r.from !== sender);

    const writes: Promise<void>[] = [
      update(ref(db, `users/${me}`), {
        friends: nextMeFriends,
        friendRequests: nextMeRequests,
      }),
    ];

    if (senderSnap.exists()) {
      const senderRaw = senderSnap.val() as Record<string, unknown>;
      const senderFriends = normalizeFriends(senderRaw.friends);
      const senderRequests = normalizeFriendRequests(senderRaw.friendRequests);
      const nextSenderFriends = senderFriends.includes(me) ? senderFriends : [me, ...senderFriends];
      const nextSenderRequests = senderRequests.filter((r) => r.from !== me);
      const now = Date.now();
      const senderInbox = normalizeInboxMessages(senderRaw.inbox);
      const acceptedMsg: InboxMessage = {
        id: `fr_acc_${me}_${now}`,
        title: 'Friend Request Accepted 🤝',
        body: `${me} accepted your friend request! Inspect their Starting XI or challenge their squad in Friends.`,
        sentAt: now,
        read: false,
      };
      writes.push(
        update(ref(db, `users/${sender}`), {
          friends: nextSenderFriends,
          friendRequests: nextSenderRequests,
          inbox: serializeInboxMessages([acceptedMsg, ...senderInbox]),
        })
      );
    }

    await withTimeout(Promise.all(writes), 7000, 'Failed to accept friend request.');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to accept friend request.',
    };
  }
}

export async function declineFriendRequest(
  currentUsernameInput: string,
  fromUsernameInput: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const meCheck = validateUsername(currentUsernameInput);
  const fromCheck = validateUsername(fromUsernameInput);
  if (!meCheck.valid || !fromCheck.valid) {
    return { ok: false, error: 'Invalid user.' };
  }
  const me = meCheck.clean;
  const sender = fromCheck.clean;

  try {
    const reqRef = ref(db, `users/${me}/friendRequests`);
    const snap = await get(reqRef);
    const existing = normalizeFriendRequests(snap.exists() ? snap.val() : []);
    const next = existing.filter((r) => r.from !== sender);
    await set(reqRef, next);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to decline friend request.',
    };
  }
}

export async function removeFriend(
  currentUsernameInput: string,
  friendUsernameInput: string
): Promise<void> {
  const meCheck = validateUsername(currentUsernameInput);
  const friendCheck = validateUsername(friendUsernameInput);
  if (!meCheck.valid || !friendCheck.valid) return;
  const me = meCheck.clean;
  const friend = friendCheck.clean;

  try {
    const [meSnap, friendSnap] = await Promise.all([
      get(ref(db, `users/${me}/friends`)),
      get(ref(db, `users/${friend}/friends`)),
    ]);
    const nextMe = normalizeFriends(meSnap.exists() ? meSnap.val() : []).filter((u) => u !== friend);
    const writes: Promise<void>[] = [set(ref(db, `users/${me}/friends`), nextMe)];
    if (friendSnap.exists()) {
      const nextFriend = normalizeFriends(friendSnap.val()).filter((u) => u !== me);
      writes.push(set(ref(db, `users/${friend}/friends`), nextFriend));
    }
    await Promise.all(writes);
  } catch {
    // Ignore errors on best-effort unfriend
  }
}

export async function fetchFriendSquadPreview(
  usernameInput: string
): Promise<FriendSquadPreview | null> {
  const profile = await fetchCloudProfile(usernameInput);
  if (!profile) return null;
  const formationId = getFormationDefinition(
    profile.selectedFormation || profile.formation || DEFAULT_FORMATION_ID
  ).id;
  const friendSquad: Squad = {
    formation: formationId,
    positions: profile.startingXI || {},
    bench: profile.bench || [],
    lineupPlaystyleLevels: profile.lineupPlaystyleLevels,
  };
  const startingXI = resolveSquadLineup(friendSquad, profile.inventory || [], ALL_PLAYERS_CATALOG);
  const activeBadge =
    profile.equippedBadgeId === WINTER_BADGE_ID && Date.now() >= BADGE_STORE_EXPIRES_AT
      ? null
      : profile.equippedBadgeId ?? null;
  return {
    username: profile.username,
    ovr: profile.ovr,
    h2hStars: profile.h2hStars ?? 0,
    vsaStars: profile.vsaStars ?? 0,
    totalStars: (profile.h2hStars ?? 0) + (profile.vsaStars ?? 0),
    formation: formationId,
    equippedBadgeId: activeBadge,
    startingXI,
  };
}

// ---------- GLOBAL ANNOUNCEMENTS FEED (users/owner/globalAnnouncements/{id}) ----------
// Stored under users/owner/globalAnnouncements so Firebase RTDB security rules allow
// all clients to read active broadcasts and allow owner broadcasts without root-node permission errors.
const GLOBAL_ANNOUNCEMENTS_PATH = 'users/owner/globalAnnouncements';

export function normalizeGlobalAnnouncements(raw: unknown): GlobalAnnouncement[] {
  if (!raw || typeof raw !== 'object') return [];
  const entries: Record<string, unknown>[] = Array.isArray(raw)
    ? raw.filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
    : Object.entries(raw as Record<string, unknown>)
        .map(([k, v]): Record<string, unknown> | null => {
          if (!v || typeof v !== 'object') return null;
          const obj = v as Record<string, unknown>;
          return { ...obj, id: typeof obj.id === 'string' && obj.id ? obj.id : k };
        })
        .filter((v): v is Record<string, unknown> => v !== null);

  const seen = new Set<string>();
  const out: GlobalAnnouncement[] = [];
  entries.forEach((item) => {
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    if (!id || seen.has(id)) return;
    seen.add(id);
    const reward = normalizeInboxReward(item.reward);
    const ann: GlobalAnnouncement = {
      id,
      sender: typeof item.sender === 'string' && item.sender.trim() ? item.sender.trim() : 'ANNOUNCEMENT FROM ABG',
      title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : '📢 ANNOUNCEMENT FROM ABG',
      body: typeof item.body === 'string' ? item.body : '',
      sentAt: typeof item.sentAt === 'number' && Number.isFinite(item.sentAt) ? item.sentAt : Date.now(),
    };
    if (reward) {
      ann.reward = reward;
    }
    out.push(ann);
  });

  return out.sort((a, b) => b.sentAt - a.sentAt);
}

export function subscribeGlobalAnnouncements(
  callback: (announcements: GlobalAnnouncement[]) => void
): () => void {
  return onValue(
    ref(db, GLOBAL_ANNOUNCEMENTS_PATH),
    (snap) => {
      callback(normalizeGlobalAnnouncements(snap.exists() ? snap.val() : null));
    },
    () => {
      callback([]);
    }
  );
}

export async function saveClaimedAnnouncementsToCloud(
  usernameInput: string,
  claimedIds: string[]
): Promise<void> {
  const check = validateUsername(usernameInput);
  if (!check.valid) return;
  try {
    await set(
      ref(db, `users/${check.clean}/claimedAnnouncements`),
      normalizeClaimedAnnouncements(claimedIds)
    );
  } catch {
    // Best-effort sync
  }
}

export async function createGlobalAnnouncement(
  senderUsernameInput: string | null | undefined,
  payload: { title: string; body: string; reward?: InboxReward }
): Promise<{ ok: true; announcement: GlobalAnnouncement } | { ok: false; error: string }> {
  const cleanUser = (senderUsernameInput || '').trim().toLowerCase();
  if (cleanUser !== 'owner') {
    return { ok: false, error: 'Only username "owner" can broadcast global announcements.' };
  }

  const title = payload.title.trim() || '📢 ANNOUNCEMENT FROM ABG';
  const body = payload.body.trim();
  if (!body) {
    return { ok: false, error: 'Please enter a message body before broadcasting.' };
  }

  const cleanReward = normalizeInboxReward(payload.reward);
  const now = Date.now();
  const id = `ann_${now}_${Math.random().toString(36).slice(2, 7)}`;

  const announcement: GlobalAnnouncement = {
    id,
    sender: 'ANNOUNCEMENT FROM ABG',
    title,
    body,
    sentAt: now,
    ...(cleanReward ? { reward: cleanReward } : {}),
  };

  try {
    await withTimeout(
      set(ref(db, `${GLOBAL_ANNOUNCEMENTS_PATH}/${id}`), announcement),
      7000,
      'Firebase is unreachable. Failed to broadcast announcement.'
    );
    return { ok: true, announcement };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to send global announcement.',
    };
  }
}

export async function deleteGlobalAnnouncement(
  senderUsernameInput: string | null | undefined,
  announcementId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cleanUser = (senderUsernameInput || '').trim().toLowerCase();
  if (cleanUser !== 'owner') {
    return { ok: false, error: 'Only username "owner" can remove global announcements.' };
  }
  const cleanId = announcementId.trim();
  if (!cleanId) return { ok: false, error: 'Invalid announcement ID.' };

  try {
    await withTimeout(
      remove(ref(db, `${GLOBAL_ANNOUNCEMENTS_PATH}/${cleanId}`)),
      7000,
      'Firebase is unreachable. Failed to delete announcement.'
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to delete global announcement.',
    };
  }
}



