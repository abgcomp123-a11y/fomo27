import {
  Player,
  PlayerPlayStyle,
  PlayStyleId,
  PlayStyleLevelsMap,
  PlayStyleTier,
} from '../types';

export interface PlayStyleDefinition {
  id: PlayStyleId;
  name: string;
  plusName: string;
  shortLabel: string;
  badgeIcon: string;
  calloutText: string;
  silverSummary: string;
  goldSummary: string;
}

export const ALL_PLAYSTYLE_IDS: PlayStyleId[] = [
  'power_shot',
  'finesse_expert',
  'accelerator',
  'trickster',
  'anticipate',
  'bruiser',
  'incisive_pass',
];

export const MAX_ACTIVE_PLAYSTYLES = 3;
export const MAX_GOLD_PLAYSTYLES = 2;
export const PLAYSTYLE_UNLOCK_LV1_COST = 50;
export const PLAYSTYLE_UPGRADE_LV2_COST = 100;
export const STARTER_PLAYSTYLE_POINTS = 150;

export const PLAYSTYLE_DEFINITIONS: Record<PlayStyleId, PlayStyleDefinition> = {
  power_shot: {
    id: 'power_shot',
    name: 'Power Shot',
    plusName: 'Power Shot+',
    shortLabel: 'PWR',
    badgeIcon: '🔥',
    calloutText: 'POWER SHOT',
    silverSummary: '75%+ charge shots fire a +28% velocity dipped rocket with fire trail.',
    goldSummary: '75%+ charge shots fire a +34% velocity dipped rocket with intense fire trail.',
  },
  finesse_expert: {
    id: 'finesse_expert',
    name: 'Finesse Expert',
    plusName: 'Finesse Expert+',
    shortLabel: 'FIN',
    badgeIcon: '🌀',
    calloutText: 'FINESSE EXPERT',
    silverSummary: 'Finesse shots bend +28% sharper toward the far post with higher whip.',
    goldSummary: 'Finesse shots bend +45% tighter inside the upper corner with crisp curl.',
  },
  accelerator: {
    id: 'accelerator',
    name: 'Accelerator',
    plusName: 'Accelerator+',
    shortLabel: 'RAP',
    badgeIcon: '⚡',
    calloutText: 'RAPID',
    silverSummary: '+20% initial 1.5s sprint burst acceleration & tighter knock-on control.',
    goldSummary: '+24% initial 1.5s sprint burst acceleration & razor-sharp speed dribbling.',
  },
  trickster: {
    id: 'trickster',
    name: 'Trickster',
    plusName: 'Trickster+',
    shortLabel: 'TRK',
    badgeIcon: '✨',
    calloutText: 'TRICKSTER',
    silverSummary: '35% faster skill moves, 50% lower cooldown & 2.4m ankle-breaker stun.',
    goldSummary: '45% faster skill moves, 65% lower cooldown & explosive exit burst.',
  },
  anticipate: {
    id: 'anticipate',
    name: 'Anticipate',
    plusName: 'Anticipate+',
    shortLabel: 'ANT',
    badgeIcon: '🛡️',
    calloutText: 'ANTICIPATE',
    silverSummary: '+30% standing-tackle cone reach & clean ball-glued possession steals.',
    goldSummary: '+38% standing-tackle cone reach & instant ball-retention tackles.',
  },
  bruiser: {
    id: 'bruiser',
    name: 'Bruiser',
    plusName: 'Bruiser+',
    shortLabel: 'BRU',
    badgeIcon: '💥',
    calloutText: 'BRUISER',
    silverSummary: '+35% shoulder-to-shoulder knockback impulse with shockwave ring.',
    goldSummary: '+42% dominant physical knockback impulse with heavy shockwave ring.',
  },
  incisive_pass: {
    id: 'incisive_pass',
    name: 'Incisive Pass',
    plusName: 'Incisive Pass+',
    shortLabel: 'INC',
    badgeIcon: '🎯',
    calloutText: 'INCISIVE',
    silverSummary: '+22% faster through balls with curve around defenders & cyan laser trail.',
    goldSummary: '+28% faster curving through balls locked onto runners in behind.',
  },
};

// Authentic signature PlayStyle presets keyed by base player identity
const SIGNATURE_PLAYSTYLES: Record<string, PlayStyleId[]> = {
  'neymar jr': ['trickster', 'finesse_expert'],
  'ousmane dembele': ['trickster', 'accelerator'],
  'dembele': ['trickster', 'accelerator'],
  'ronaldinho': ['trickster', 'finesse_expert'],
  'vinicius jr': ['trickster', 'accelerator'],
  'marcelo': ['trickster', 'incisive_pass'],
  'pele': ['trickster', 'power_shot'],
  'zinedine zidane': ['incisive_pass', 'trickster'],
  'zidane': ['incisive_pass', 'trickster'],
  'ronaldo nazario': ['trickster', 'accelerator'],
  'r9': ['trickster', 'accelerator'],
  'cristiano ronaldo': ['power_shot', 'accelerator'],
  'ronaldo': ['power_shot', 'trickster'],
  'kylian mbappe': ['accelerator', 'power_shot'],
  'mbappe': ['accelerator', 'power_shot'],
  'thierry henry': ['finesse_expert', 'accelerator'],
  'henry': ['finesse_expert', 'accelerator'],
  'lionel messi': ['finesse_expert', 'incisive_pass'],
  'messi': ['finesse_expert', 'incisive_pass'],
  'kevin de bruyne': ['incisive_pass', 'power_shot'],
  'de bruyne': ['incisive_pass', 'power_shot'],
  'david beckham': ['incisive_pass', 'finesse_expert'],
  'beckham': ['incisive_pass', 'finesse_expert'],
  'kaka': ['accelerator', 'finesse_expert'],
  'paolo maldini': ['anticipate', 'bruiser'],
  'maldini': ['anticipate', 'bruiser'],
  'virgil van dijk': ['anticipate', 'bruiser'],
  'van dijk': ['anticipate', 'bruiser'],
  'franz beckenbauer': ['anticipate', 'incisive_pass'],
  'beckenbauer': ['anticipate', 'incisive_pass'],
  'lothar matthaus': ['bruiser', 'power_shot'],
  'matthaus': ['bruiser', 'power_shot'],
  'ruud gullit': ['bruiser', 'power_shot'],
  'gullit': ['bruiser', 'power_shot'],
  'cafu': ['accelerator', 'anticipate'],
  'roberto carlos': ['power_shot', 'accelerator'],
  'r. carlos': ['power_shot', 'accelerator'],
  'erling haaland': ['power_shot', 'bruiser'],
  'haaland': ['power_shot', 'bruiser'],
  'harry kane': ['power_shot', 'finesse_expert'],
  'kane': ['power_shot', 'finesse_expert'],
  'mohamed salah': ['finesse_expert', 'accelerator'],
  'salah': ['finesse_expert', 'accelerator'],
  'jude bellingham': ['incisive_pass', 'bruiser'],
  'bellingham': ['incisive_pass', 'bruiser'],
  'rodri': ['anticipate', 'incisive_pass'],
  'william saliba': ['anticipate', 'bruiser'],
  'theo hernandez': ['accelerator', 'bruiser'],
  'theo': ['accelerator', 'bruiser'],
  'carlos alberto': ['anticipate', 'accelerator'],
  'c. alberto': ['anticipate', 'accelerator'],
  'lamine yamal': ['finesse_expert', 'trickster'],
  'yamal': ['finesse_expert', 'trickster'],
  'florian wirtz': ['incisive_pass', 'trickster'],
  'wirtz': ['incisive_pass', 'trickster'],
  'jamal musiala': ['trickster', 'accelerator'],
  'musiala': ['trickster', 'accelerator'],
  'achraf hakimi': ['accelerator', 'anticipate'],
  'hakimi': ['accelerator', 'anticipate'],
  'federico valverde': ['power_shot', 'accelerator'],
  'valverde': ['power_shot', 'accelerator'],
  'antonio rudiger': ['bruiser', 'anticipate'],
  'rudiger': ['bruiser', 'anticipate'],
  'khvicha kvaratskhelia': ['trickster', 'finesse_expert'],
  'kvara': ['trickster', 'finesse_expert'],
  'martin odegaard': ['incisive_pass', 'finesse_expert'],
  'pedri gonzalez': ['incisive_pass', 'trickster'],
  'bukayo saka': ['finesse_expert', 'accelerator'],
  'saka': ['finesse_expert', 'accelerator'],
  'rafael leao': ['accelerator', 'trickster'],
  'leao': ['accelerator', 'trickster'],
  'jeremie frimpong': ['accelerator'],
  'eduardo camavinga': ['anticipate', 'accelerator'],
  'aurelien tchouameni': ['bruiser', 'anticipate'],
  'alex grimaldo': ['incisive_pass', 'finesse_expert'],
  'cole palmer': ['finesse_expert', 'incisive_pass'],
  'viktor gyokeres': ['bruiser', 'power_shot'],
  'phil foden': ['finesse_expert', 'trickster'],
  'nicolo barella': ['incisive_pass', 'anticipate'],
  'alessandro bastoni': ['anticipate'],
  'jules kounde': ['anticipate', 'accelerator'],
  'gabriel magalhaes': ['bruiser', 'anticipate'],
  'joshko gvardiol': ['anticipate'],
  'josko gvardiol': ['anticipate'],
  'lautaro martinez': ['power_shot', 'finesse_expert'],
  'alexander isak': ['finesse_expert', 'accelerator'],
};

function normalizeLookupName(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface PlayStyleSource {
  name?: string;
  shortName?: string;
  position: Player['position'] | string;
  role?: 'GK' | 'DEF' | 'MID' | 'FWD';
  ovr: number;
  rarity?: Player['rarity'];
  pace: number;
  shooting: number;
  passing: number;
  dribbling?: number;
  defending?: number;
  physical?: number;
  skillMoves?: number;
  starSigningExclusive?: boolean;
  playStyles?: PlayerPlayStyle[];
  playstyleLevels?: PlayStyleLevelsMap;
}

export function getBasePlayerPlayStyles(player: PlayStyleSource): PlayerPlayStyle[] {
  if (player.playStyles && player.playStyles.length > 0) {
    return player.playStyles;
  }
  if (player.role === 'GK' || player.position === 'GK') {
    return [];
  }

  const key = normalizeLookupName(player.name || player.shortName || '');
  let ids = SIGNATURE_PLAYSTYLES[key];

  if (!ids) {
    const inferred: PlayStyleId[] = [];
    const skillMoves = player.skillMoves ?? 4;
    const dribbling = player.dribbling ?? 0;
    const defending = player.defending ?? (player.role === 'DEF' ? 90 : 50);
    const physical = player.physical ?? (player.role === 'DEF' ? 90 : 75);

    if (skillMoves >= 5 || dribbling >= 94) inferred.push('trickster');
    if (player.pace >= 94) inferred.push('accelerator');
    if (player.shooting >= 92) inferred.push('power_shot');
    if (player.shooting >= 90 && (player.position === 'RW' || player.position === 'LW' || player.position === 'CAM' || player.position === 'CF')) {
      inferred.push('finesse_expert');
    }
    if (player.passing >= 90) inferred.push('incisive_pass');
    if (defending >= 87) inferred.push('anticipate');
    if (physical >= 89) inferred.push('bruiser');

    if (inferred.length === 0) {
      if (player.position === 'CB' || player.position === 'CDM' || player.role === 'DEF') {
        inferred.push('anticipate');
      } else if (player.position === 'LB' || player.position === 'RB' || player.position === 'LWB' || player.position === 'RWB') {
        inferred.push('accelerator');
      } else if (player.position === 'CM' || player.position === 'CAM' || player.role === 'MID') {
        inferred.push('incisive_pass');
      } else {
        inferred.push('power_shot');
      }
    }
    ids = inferred.slice(0, 2);
  }

  const hasGoldPrimary =
    Boolean(player.starSigningExclusive) ||
    player.rarity === 'Icon' ||
    player.ovr >= 123;

  const hasGoldSecondary =
    player.ovr >= 124 && (player.rarity === 'Icon' || Boolean(player.starSigningExclusive));

  return ids.slice(0, 2).map((id, index): PlayerPlayStyle => ({
    id,
    tier:
      index === 0
        ? hasGoldPrimary
          ? 'gold'
          : 'silver'
        : hasGoldSecondary
          ? 'gold'
          : 'silver',
  }));
}

/**
 * Resolves effective PlayStyles for a card by merging its natural base traits with any
 * PP-unlocked / upgraded `playstyleLevels` (up to MAX_ACTIVE_PLAYSTYLES = 3 and MAX_GOLD_PLAYSTYLES = 2).
 */
export function getEffectivePlayStyleLevelsMap(
  player: PlayStyleSource,
  customLevels?: PlayStyleLevelsMap
): PlayStyleLevelsMap {
  const levels: PlayStyleLevelsMap = {};
  const mergedCustom = customLevels ?? player.playstyleLevels;

  const base = getBasePlayerPlayStyles(player);
  base.forEach((ps) => {
    levels[ps.id] = ps.tier === 'gold' ? 2 : 1;
  });

  if (mergedCustom) {
    ALL_PLAYSTYLE_IDS.forEach((id) => {
      const lv = mergedCustom[id];
      if (lv === 1 || lv === 2) {
        const existing = levels[id] ?? 0;
        levels[id] = Math.max(existing, lv) as 1 | 2;
      }
    });
  }

  return levels;
}

export function getPlayerPlayStyles(
  player: PlayStyleSource,
  customLevels?: PlayStyleLevelsMap
): PlayerPlayStyle[] {
  const levels = getEffectivePlayStyleLevelsMap(player, customLevels);
  const result: PlayerPlayStyle[] = [];

  // Preserve base order first, then any additional PP-unlocked styles
  const base = getBasePlayerPlayStyles(player);
  const seen = new Set<PlayStyleId>();
  base.forEach((ps) => {
    const lv = levels[ps.id];
    if (lv === 1 || lv === 2) {
      seen.add(ps.id);
      result.push({ id: ps.id, tier: lv === 2 ? 'gold' : 'silver' });
    }
  });

  ALL_PLAYSTYLE_IDS.forEach((id) => {
    if (seen.has(id) || result.length >= MAX_ACTIVE_PLAYSTYLES) return;
    const lv = levels[id];
    if (lv === 1 || lv === 2) {
      seen.add(id);
      result.push({ id, tier: lv === 2 ? 'gold' : 'silver' });
    }
  });

  // Enforce at most MAX_GOLD_PLAYSTYLES golden slots cleanly
  let goldSeen = 0;
  return result.slice(0, MAX_ACTIVE_PLAYSTYLES).map((ps) => {
    if (ps.tier === 'gold') {
      if (goldSeen < MAX_GOLD_PLAYSTYLES) {
        goldSeen++;
        return ps;
      }
      return { id: ps.id, tier: 'silver' };
    }
    return ps;
  });
}

export function getPlayStyleTier(
  playStyles: PlayerPlayStyle[] | undefined,
  id: PlayStyleId
): 'none' | PlayStyleTier {
  if (!playStyles || playStyles.length === 0) return 'none';
  for (let i = 0; i < playStyles.length; i++) {
    if (playStyles[i].id === id) return playStyles[i].tier;
  }
  return 'none';
}
