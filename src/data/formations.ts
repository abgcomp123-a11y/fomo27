import { Position } from '../types';

export type PositionCategory = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface FormationSlotSpec {
  key: string;
  label: string;
  naturalPos: Position;
  category: PositionCategory;
  simRole: 'GK' | 'DEF' | 'MID' | 'FWD';
  top: string;
  left: string;
  hx: number;
  hz: number;
  fallbackPlayerId: string;
}

export const BENCH_SLOT_COUNT = 7;

export const FORMATION_433_SLOTS: FormationSlotSpec[] = [
  {
    key: 'GK',
    label: 'GK',
    naturalPos: 'GK',
    category: 'GK',
    simRole: 'GK',
    top: '50%',
    left: '7%',
    hx: -50.2,
    hz: 0,
    fallbackPlayerId: 'p_ter_stegen_118',
  },
  {
    key: 'LB',
    label: 'LB',
    naturalPos: 'LB',
    category: 'DEF',
    simRole: 'DEF',
    top: '16%',
    left: '24%',
    hx: -29,
    hz: -20,
    fallbackPlayerId: 'p_grimaldo_118',
  },
  {
    key: 'CB1',
    label: 'CB',
    naturalPos: 'CB',
    category: 'DEF',
    simRole: 'DEF',
    top: '38%',
    left: '21%',
    hx: -34,
    hz: -7.5,
    fallbackPlayerId: 'p_rudiger_120',
  },
  {
    key: 'CB2',
    label: 'CB',
    naturalPos: 'CB',
    category: 'DEF',
    simRole: 'DEF',
    top: '62%',
    left: '21%',
    hx: -34,
    hz: 7.5,
    fallbackPlayerId: 'p_saliba_122',
  },
  {
    key: 'RB',
    label: 'RB',
    naturalPos: 'RB',
    category: 'DEF',
    simRole: 'DEF',
    top: '84%',
    left: '24%',
    hx: -29,
    hz: 20,
    fallbackPlayerId: 'p_frimpong_118',
  },
  {
    key: 'CDM',
    label: 'CDM',
    naturalPos: 'CDM',
    category: 'MID',
    simRole: 'MID',
    top: '50%',
    left: '41%',
    hx: -19,
    hz: 0,
    fallbackPlayerId: 'p_rodri_122',
  },
  {
    key: 'CM1',
    label: 'CM',
    naturalPos: 'CM',
    category: 'MID',
    simRole: 'MID',
    top: '26%',
    left: '56%',
    hx: -10,
    hz: -13,
    fallbackPlayerId: 'p_bellingham_123',
  },
  {
    key: 'CM2',
    label: 'CM',
    naturalPos: 'CM',
    category: 'MID',
    simRole: 'MID',
    top: '74%',
    left: '56%',
    hx: -10,
    hz: 13,
    fallbackPlayerId: 'p_debruyne_122',
  },
  {
    key: 'LW',
    label: 'LW',
    naturalPos: 'LW',
    category: 'FWD',
    simRole: 'FWD',
    top: '18%',
    left: '80%',
    hx: -4,
    hz: -18,
    fallbackPlayerId: 'p_vinicius_123',
  },
  {
    key: 'ST',
    label: 'ST',
    naturalPos: 'ST',
    category: 'FWD',
    simRole: 'FWD',
    top: '50%',
    left: '86%',
    hx: -2,
    hz: 0,
    fallbackPlayerId: 'p_haaland_123',
  },
  {
    key: 'RW',
    label: 'RW',
    naturalPos: 'RW',
    category: 'FWD',
    simRole: 'FWD',
    top: '82%',
    left: '80%',
    hx: -4,
    hz: 18,
    fallbackPlayerId: 'p_messi_122',
  },
];

export function getPositionCategory(pos: Position): PositionCategory {
  if (pos === 'GK') return 'GK';
  if (pos === 'LB' || pos === 'CB' || pos === 'RB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM' || pos === 'LM' || pos === 'RM') return 'MID';
  return 'FWD';
}

export function isNaturalPositionFit(playerPos: Position, slotKey: string): boolean {
  const slot = FORMATION_433_SLOTS.find((s) => s.key === slotKey);
  if (!slot) return true;
  return playerPos === slot.naturalPos;
}
