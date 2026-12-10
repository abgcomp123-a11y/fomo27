import { Player, SignatureBoxProgress } from '../types';
import { LEV_YASHIN_SIGNATURE } from '../data/players';

export const DRAFT_COSTS: readonly number[] = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];

export type SignatureBoxRewardKind =
  | 'signature_icon'
  | 'elite_pack'
  | 'playstyle_points'
  | 'rank_up_points'
  | 'coins_gems';

export interface SignatureBoxRewardSlot {
  id: string;
  slotNumber: number;
  kind: SignatureBoxRewardKind;
  title: string;
  subtitle: string;
  shortLabel: string;
  badgeTag: string;
  isGrandPrize?: boolean;
  player?: Player;
  packOvrMin?: number;
  packOvrMax?: number;
  ppAmount?: number;
  rankUpAmount?: number;
  coinsAmount?: number;
  gemsAmount?: number;
}

export const YASHIN_SIGNATURE_BOX_SLOTS: SignatureBoxRewardSlot[] = [
  {
    id: 'sig_slot_1_yashin',
    slotNumber: 1,
    kind: 'signature_icon',
    title: '124 OVR Lev Yashin',
    subtitle: 'GK • Dynamo Moscow • Anticipate+ & Bruiser',
    shortLabel: '124 OVR Lev Yashin',
    badgeTag: 'GRAND PRIZE • 1x',
    isGrandPrize: true,
    player: LEV_YASHIN_SIGNATURE,
  },
  {
    id: 'sig_slot_2_elite_pack_a',
    slotNumber: 2,
    kind: 'elite_pack',
    title: '116–120 OVR Elite Star Pack I',
    subtitle: 'Guaranteed 116–120 OVR Non-Exclusive Star',
    shortLabel: '116–120 Elite Pack',
    badgeTag: 'ELITE PACK • 1/2',
    packOvrMin: 116,
    packOvrMax: 120,
  },
  {
    id: 'sig_slot_3_elite_pack_b',
    slotNumber: 3,
    kind: 'elite_pack',
    title: '116–120 OVR Elite Star Pack II',
    subtitle: 'Guaranteed 116–120 OVR Non-Exclusive Star',
    shortLabel: '116–120 Elite Pack',
    badgeTag: 'ELITE PACK • 2/2',
    packOvrMin: 116,
    packOvrMax: 120,
  },
  {
    id: 'sig_slot_4_pp_a',
    slotNumber: 4,
    kind: 'playstyle_points',
    title: '+100 PlayStyle Points',
    subtitle: 'Unlock & Upgrade Silver/Golden PlayStyles',
    shortLabel: '+100 PP',
    badgeTag: 'PLAYSTYLES • 1/2',
    ppAmount: 100,
  },
  {
    id: 'sig_slot_5_pp_b',
    slotNumber: 5,
    kind: 'playstyle_points',
    title: '+100 PlayStyle Points',
    subtitle: 'Unlock & Upgrade Silver/Golden PlayStyles',
    shortLabel: '+100 PP',
    badgeTag: 'PLAYSTYLES • 2/2',
    ppAmount: 100,
  },
  {
    id: 'sig_slot_6_rankup_a',
    slotNumber: 6,
    kind: 'rank_up_points',
    title: '+500 Rank-Up Points',
    subtitle: 'Boost Ranks & Unlock Alternate Positions',
    shortLabel: '+500 Rank-Up',
    badgeTag: 'RANK-UP • 1/2',
    rankUpAmount: 500,
  },
  {
    id: 'sig_slot_7_rankup_b',
    slotNumber: 7,
    kind: 'rank_up_points',
    title: '+500 Rank-Up Points',
    subtitle: 'Boost Ranks & Unlock Alternate Positions',
    shortLabel: '+500 Rank-Up',
    badgeTag: 'RANK-UP • 2/2',
    rankUpAmount: 500,
  },
  {
    id: 'sig_slot_8_coins',
    slotNumber: 8,
    kind: 'coins_gems',
    title: '50,000 Coins Bundle',
    subtitle: 'Club Treasury Boost (+50,000 Coins)',
    shortLabel: '50,000 Coins',
    badgeTag: 'TREASURY • 1/3',
    coinsAmount: 50000,
    gemsAmount: 0,
  },
  {
    id: 'sig_slot_9_gems',
    slotNumber: 9,
    kind: 'coins_gems',
    title: '1,500 Gems Bundle',
    subtitle: 'Store Gem Vault (+1,500 Gems)',
    shortLabel: '1,500 Gems',
    badgeTag: 'TREASURY • 2/3',
    coinsAmount: 0,
    gemsAmount: 1500,
  },
  {
    id: 'sig_slot_10_combo',
    slotNumber: 10,
    kind: 'coins_gems',
    title: '50,000 Coins & 1,500 Gems',
    subtitle: 'Dual Vault Treasury Bundle',
    shortLabel: '50k Coins + 1.5k Gems',
    badgeTag: 'TREASURY • 3/3',
    coinsAmount: 50000,
    gemsAmount: 1500,
  },
];

const VALID_SLOT_IDS = new Set(YASHIN_SIGNATURE_BOX_SLOTS.map((s) => s.id));

export function createEmptySignatureBoxProgress(): SignatureBoxProgress {
  return {
    claimedSlotIds: [],
  };
}

export function normalizeSignatureBoxProgress(
  raw: Partial<SignatureBoxProgress> | null | undefined
): SignatureBoxProgress {
  if (!raw || !Array.isArray(raw.claimedSlotIds)) {
    return createEmptySignatureBoxProgress();
  }
  const seen = new Set<string>();
  const cleanIds: string[] = [];
  raw.claimedSlotIds.forEach((id) => {
    if (typeof id === 'string' && VALID_SLOT_IDS.has(id) && !seen.has(id)) {
      seen.add(id);
      cleanIds.push(id);
    }
  });
  return {
    claimedSlotIds: cleanIds,
    lastClaimedAt:
      typeof raw.lastClaimedAt === 'number' && Number.isFinite(raw.lastClaimedAt)
        ? raw.lastClaimedAt
        : undefined,
  };
}

export function getNextSignatureDraftCost(claimedCount: number): number | null {
  if (claimedCount < 0 || claimedCount >= DRAFT_COSTS.length) return null;
  return DRAFT_COSTS[claimedCount];
}

export interface SignatureDraftOutcome {
  slot: SignatureBoxRewardSlot;
  costPaid: number;
  awardedPlayer?: Player | null;
  claimedCountAfter: number;
}
