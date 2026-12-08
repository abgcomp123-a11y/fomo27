import { Player } from '../types';

export interface PlayerFilterState {
  query: string;
  position: string;
  ovrFilter: string;
  club: string;
  rarity: string;
  viewMode: 'top' | 'all';
}

export const DEFAULT_PLAYER_FILTER: PlayerFilterState = {
  query: '',
  position: 'ALL',
  ovrFilter: 'ALL',
  club: 'ALL',
  rarity: 'ALL',
  viewMode: 'top'
};

export function hasCustomPlayerFilter(filter: PlayerFilterState): boolean {
  return (
    filter.query.trim().length > 0 ||
    filter.position !== 'ALL' ||
    filter.ovrFilter !== 'ALL' ||
    filter.club !== 'ALL' ||
    filter.rarity !== 'ALL'
  );
}

export function matchesPlayerFilter(player: Player, filter: PlayerFilterState): boolean {
  const customActive = hasCustomPlayerFilter(filter);

  // Default Top Players view when no search or dropdown filters are active
  if (!customActive && filter.viewMode === 'top') {
    return player.ovr >= 122;
  }

  const q = filter.query.trim().toLowerCase();
  if (q) {
    const haystack = [
      player.name,
      player.shortName,
      String(player.ovr),
      player.club,
      player.position,
      player.nation,
      player.league,
      player.rarity
    ]
      .join(' ')
      .toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    if (!tokens.every((t) => haystack.includes(t))) {
      return false;
    }
  }

  if (filter.position !== 'ALL') {
    if (filter.position === 'FWD') {
      if (!['ST', 'LW', 'RW', 'CF'].includes(player.position)) return false;
    } else if (filter.position === 'MID') {
      if (!['CAM', 'CM', 'CDM'].includes(player.position)) return false;
    } else if (filter.position === 'DEF') {
      if (!['CB', 'LB', 'RB'].includes(player.position)) return false;
    } else if (player.position !== filter.position) {
      return false;
    }
  }

  if (filter.ovrFilter !== 'ALL') {
    if (filter.ovrFilter === '125' && player.ovr !== 125) return false;
    if (filter.ovrFilter === '124+' && player.ovr < 124) return false;
    if (filter.ovrFilter === '122+' && player.ovr < 122) return false;
    if (filter.ovrFilter === '118-121' && (player.ovr < 118 || player.ovr > 121)) return false;
    if (filter.ovrFilter === '108-117' && (player.ovr < 108 || player.ovr > 117)) return false;
  }

  if (filter.club !== 'ALL' && player.club !== filter.club) {
    return false;
  }

  if (filter.rarity !== 'ALL' && player.rarity !== filter.rarity) {
    return false;
  }

  return true;
}
