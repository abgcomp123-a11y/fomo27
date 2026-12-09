export type Position =
  | 'GK'
  | 'LB'
  | 'LWB'
  | 'CB'
  | 'RB'
  | 'RWB'
  | 'CDM'
  | 'CM'
  | 'CAM'
  | 'LM'
  | 'RM'
  | 'LW'
  | 'RW'
  | 'CF'
  | 'ST';

export type Rarity = 'Icon' | 'TOTY' | 'Heroes' | 'UCL' | 'Base';

export type PlayStyleId =
  | 'trickster'
  | 'power_shot'
  | 'finesse_expert'
  | 'accelerator'
  | 'anticipate'
  | 'bruiser'
  | 'incisive_pass';

export type PlayStyleTier = 'silver' | 'gold';
export type PlayStyleLevel = 1 | 2;
export type PlayStyleLevelsMap = Partial<Record<PlayStyleId, PlayStyleLevel>>;

export interface PlayerPlayStyle {
  id: PlayStyleId;
  tier: PlayStyleTier;
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  position: Position;
  ovr: number;
  rarity: Rarity;
  club: string;
  league: string;
  nation: string;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  skillMoves: number; // 1-5
  weakFoot: number; // 1-5
  marketValue: number;
  image?: string;
  imageUrl?: string;
  imageCredit?: string;
  starSigningExclusive?: boolean;
  playStyles?: PlayerPlayStyle[];
}

export interface StarSigningOffer {
  id: string;
  playerId: string;
  shardCost: number;
  tag: string;
}

export interface UserPlayerInstance {
  instanceId: string;
  playerId: string;
  level: number;
  rank?: number;
  trainedOvr: number;
  tradeable: boolean;
  playstyleLevels?: PlayStyleLevelsMap;
}

export interface InventoryItem {
  instanceId: string;
  playerId: string;
  level: number;
  rank?: number;
  playstyleLevels?: PlayStyleLevelsMap;
}

export interface Squad {
  formation: string;
  positions: Record<string, string | null>; // position key -> userPlayerInstanceId
  bench?: (string | null)[]; // bench slot index -> userPlayerInstanceId
  lineupPlaystyleLevels?: Record<string, PlayStyleLevelsMap>;
}

export type DraftPool = 'A' | 'B' | 'C';

export interface DraftPullResult {
  instanceId: string;
  player: Player;
  pool: DraftPool;
  isPity: boolean;
}

export interface DraftPityState {
  poolACount: number; // 0..69 (triggers Pool A at 70)
  poolBCount: number; // 0..9 (triggers Pool B at 10)
  totalPulls: number;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  type: 'daily' | 'weekly';
  target: number;
  progress: number;
  rewardType: 'coins' | 'gems' | 'vouchers';
  rewardAmount: number;
  shardReward?: number;
  rankUpReward?: number;
  claimed: boolean;
}

export interface MarketListing {
  id: string;
  instanceId: string;
  playerId: string;
  seller: string;
  price: number;
  listedAt: number;
}

export interface DivisionRank {
  name: string;
  division: string;
  fans: number;
  maxFans: number;
  badgeColor: string;
  h2hStars?: number;
  vsaStars?: number;
}

export type ScreenType = 'home' | 'draft' | 'myclub' | 'play' | 'market' | 'store' | 'quests' | 'signings';

export interface MatchPlayerSpec {
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  slotLabel: string;
  name: string;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  hx: number;
  hz: number;
  playStyles?: PlayerPlayStyle[];
  playstyleLevels?: PlayStyleLevelsMap;
}

export interface MatchRewardSummary {
  mode: 'h2h' | 'vs_attack';
  outcome: 'win' | 'draw' | 'loss';
  starDelta: number;
  bonusStreakStar: boolean;
  newWinStreak: number;
  oldStars: number;
  newStars: number;
  tierBeforeName: string;
  tierAfterName: string;
  tierAfterFormatted: string;
  promotedTiersCount: number;
  ppEarned: number;
  newTotalPp: number;
  coinsEarned: number;
  shardsEarned: number;
  rankUpEarned: number;
}

export interface GuestInputPayload {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  press: boolean;
  action: 'none' | 'pass' | 'through' | 'cross' | 'shoot' | 'tackle' | 'switch';
  actionSeq: number;
  charge: number;
  shotType: 'normal' | 'finesse' | 'power' | 'chip';
  skill: 'none' | 'rainbow' | 'elastico' | 'roulette';
  skillSeq: number;
  ts: number;
}

export interface NetPlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  f: number;
  st?: number;
  sk?: number;
}

export interface NetMatchState {
  ball: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    ownerId: string | null;
    powerTrail: boolean;
  };
  homePlayers: NetPlayerState[];
  awayPlayers: NetPlayerState[];
  score: { home: number; away: number };
  clock: number;
  matchPhase: 'PLAYING' | 'KICKOFF_WAIT' | 'GOAL_KICK_WAIT' | 'SET_PIECE_WAIT' | 'HALFTIME' | 'ENDED';
  ballOwnerId: string | null;
  ballOwnerTeam: 'home' | 'away' | null;
  kickoffTeam?: 'home' | 'away' | null;
  ctrlHomeIdx: number;
  ctrlAwayIdx: number;
  stoppage?: {
    active: boolean;
    baseMinute: 45 | 90;
    addedMinutes: number;
    extraMinute: number;
    inAdvantage: boolean;
  } | null;
  goalBanner?: { scorer: string; isHome: boolean } | null;
  banner?: string | null;
  phaseTitle?: string | null;
  phaseSubtitle?: string | null;
  seq: number;
}

export interface ActiveMatchRecovery {
  roomId: string;
  role: 'host' | 'guest';
  opponentName: string;
}

export interface OnlineMatchConfig {
  roomId: string;
  role: 'host' | 'guest';
  localUsername: string;
  opponentUsername: string;
  opponentOvr: number;
  opponentLineup: MatchPlayerSpec[];
  initialState?: NetMatchState;
  initialGuestInput?: GuestInputPayload;
}

export interface VsaChanceOdds {
  great: number;
  good: number;
  basic: number;
  tierLabel: string;
}

export function getVsaChanceOdds(myOvr: number, oppOvr: number): VsaChanceOdds {
  const diff = myOvr - oppOvr;
  if (diff >= 3) {
    return {
      great: 40,
      good: 50,
      basic: 10,
      tierLabel: `+${diff} OVR Advantage`,
    };
  }
  if (diff <= -3) {
    return {
      great: 15,
      good: 55,
      basic: 30,
      tierLabel: `${diff} OVR Disadvantage`,
    };
  }
  return {
    great: 25,
    good: 55,
    basic: 20,
    tierLabel: 'Even Matchup',
  };
}

export interface OnlineVsaRoomRecord {
  roomId: string;
  mode: 'quick' | 'friend';
  status: 'waiting' | 'playing' | 'finished';
  host: string;
  hostOvr: number;
  guest?: string;
  guestOvr?: number;
  homeUsername: string;
  homeOvr: number;
  awayUsername?: string;
  awayOvr?: number;
  homeConnected: boolean;
  awayConnected: boolean;
  homeScore: number;
  awayScore: number;
  homeFinished: boolean;
  awayFinished: boolean;
  lastEvent?: {
    scorerUsername: string;
    team: 'home' | 'away';
    score: number;
    ts: number;
  } | null;
  createdAt: number;
}

export interface VsaOnlineConfig {
  roomId: string;
  role: 'host' | 'guest';
  localUsername: string;
  opponentUsername: string;
  opponentOvr: number;
}

export interface CloudUserProfile {
  username: string;
  passwordHash: string;
  ovr: number;
  coins: number;
  gems: number;
  shards: number;
  rankUpPoints: number;
  playstylePoints: number;
  vouchers: number;
  lastDailyRewardDate: string;
  inventory: InventoryItem[];
  startingXI: Squad['positions'];
  bench: (string | null)[];
  lineupPlaystyleLevels?: Record<string, PlayStyleLevelsMap>;
  formation: string;
  selectedFormation?: string;
  quests: Quest[];
  divisionRank: DivisionRank;
  h2hStars: number;
  vsaStars: number;
  highestH2hTierIndex: number;
  highestVsaTierIndex: number;
  h2hWinStreak: number;
  vsaWinStreak: number;
  draftPity: DraftPityState;
  claimedSignings: string[];
  isOwner?: boolean;
  updatedAt: number;
}

