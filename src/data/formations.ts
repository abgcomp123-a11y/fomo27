import { MatchPlayerSpec, Position } from '../types';
import { getPlayerPlayStyles } from './playStyles';

export type PositionCategory = 'GK' | 'DEF' | 'MID' | 'FWD';
export type FormationDefenseGroup = '4-Defender' | '3-Defender' | '5-Defender';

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

export interface FormationDefinition {
  id: string;
  name: string;
  group: FormationDefenseGroup;
  subtitle: string;
  slots: FormationSlotSpec[];
}

export const BENCH_SLOT_COUNT = 7;
export const DEFAULT_FORMATION_ID = '4-3-3';

const slot = (
  key: string,
  label: string,
  naturalPos: Position,
  category: PositionCategory,
  simRole: 'GK' | 'DEF' | 'MID' | 'FWD',
  top: string,
  left: string,
  hx: number,
  hz: number,
  fallbackPlayerId: string
): FormationSlotSpec => ({
  key,
  label,
  naturalPos,
  category,
  simRole,
  top,
  left,
  hx,
  hz,
  fallbackPlayerId,
});

const GK_SLOT = slot('GK', 'GK', 'GK', 'GK', 'GK', '50%', '7%', -50.2, 0, 'p_ter_stegen_118');

const DEF4_LB = slot('LB', 'LB', 'LB', 'DEF', 'DEF', '16%', '24%', -29, -20, 'p_grimaldo_118');
const DEF4_CB1 = slot('CB1', 'CB', 'CB', 'DEF', 'DEF', '38%', '21%', -34, -7.5, 'p_rudiger_120');
const DEF4_CB2 = slot('CB2', 'CB', 'CB', 'DEF', 'DEF', '62%', '21%', -34, 7.5, 'p_saliba_122');
const DEF4_RB = slot('RB', 'RB', 'RB', 'DEF', 'DEF', '84%', '24%', -29, 20, 'p_frimpong_118');
const BACK_4 = [DEF4_LB, DEF4_CB1, DEF4_CB2, DEF4_RB];

const DEF3_CB1 = slot('CB1', 'CB', 'CB', 'DEF', 'DEF', '24%', '22%', -33, -14, 'p_maldini_124');
const DEF3_CB2 = slot('CB2', 'CB', 'CB', 'DEF', 'DEF', '50%', '20%', -35, 0, 'p_saliba_122');
const DEF3_CB3 = slot('CB3', 'CB', 'CB', 'DEF', 'DEF', '76%', '22%', -33, 14, 'p_rudiger_120');
const BACK_3 = [DEF3_CB1, DEF3_CB2, DEF3_CB3];

const DEF5_LWB = slot('LWB', 'LWB', 'LB', 'DEF', 'DEF', '13%', '28%', -26, -20, 'p_grimaldo_118');
const DEF5_CB1 = slot('CB1', 'CB', 'CB', 'DEF', 'DEF', '31%', '21%', -34, -11, 'p_maldini_124');
const DEF5_CB2 = slot('CB2', 'CB', 'CB', 'DEF', 'DEF', '50%', '19%', -36, 0, 'p_saliba_122');
const DEF5_CB3 = slot('CB3', 'CB', 'CB', 'DEF', 'DEF', '69%', '21%', -34, 11, 'p_rudiger_120');
const DEF5_RWB = slot('RWB', 'RWB', 'RB', 'DEF', 'DEF', '87%', '28%', -26, 20, 'p_frimpong_118');
const BACK_5 = [DEF5_LWB, DEF5_CB1, DEF5_CB2, DEF5_CB3, DEF5_RWB];

export const FORMATION_433_SLOTS: FormationSlotSpec[] = [
  GK_SLOT,
  ...BACK_4,
  slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '41%', -19, 0, 'p_rodri_122'),
  slot('CM1', 'CM', 'CM', 'MID', 'MID', '26%', '56%', -10, -13, 'p_bellingham_123'),
  slot('CM2', 'CM', 'CM', 'MID', 'MID', '74%', '56%', -10, 13, 'p_debruyne_122'),
  slot('LW', 'LW', 'LW', 'FWD', 'FWD', '18%', '80%', -4, -18, 'p_vinicius_123'),
  slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
  slot('RW', 'RW', 'RW', 'FWD', 'FWD', '82%', '80%', -4, 18, 'p_messi_122'),
];

export const ALL_FORMATIONS: FormationDefinition[] = [
  // ==================== 4-DEFENDER FORMATIONS (14) ====================
  {
    id: '4-3-3',
    name: '4-3-3',
    group: '4-Defender',
    subtitle: 'Balanced 1 CDM · 2 CM · 3 FWD',
    slots: FORMATION_433_SLOTS,
  },
  {
    id: '4-3-3 Attack',
    name: '4-3-3 Attack',
    group: '4-Defender',
    subtitle: '2 CM · 1 CAM · 3 FWD',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '29%', '49%', -14, -12, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '71%', '49%', -14, 12, 'p_debruyne_122'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '65%', -7.5, 0, 'p_zidane_124'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '18%', '80%', -4, -18, 'p_vinicius_123'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '82%', '80%', -4, 18, 'p_messi_122'),
    ],
  },
  {
    id: '4-3-3 Holding',
    name: '4-3-3 Holding',
    group: '4-Defender',
    subtitle: 'Deep CDM Anchor · 2 CM · 3 FWD',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '37%', -22, 0, 'p_rodri_122'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '30%', '54%', -11.5, -11, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '70%', '54%', -11.5, 11, 'p_debruyne_122'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '18%', '80%', -4, -18, 'p_vinicius_123'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '82%', '80%', -4, 18, 'p_messi_122'),
    ],
  },
  {
    id: '4-3-3 False 9',
    name: '4-3-3 False 9',
    group: '4-Defender',
    subtitle: 'CDM · 2 CM · LW · CF · RW',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '40%', -20, 0, 'p_rodri_122'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '28%', '55%', -11, -12, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '72%', '55%', -11, 12, 'p_debruyne_122'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '17%', '83%', -3, -18, 'p_vinicius_123'),
      slot('CF', 'CF', 'CF', 'FWD', 'FWD', '50%', '75%', -5.5, 0, 'p_messi_122'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '83%', '83%', -3, 18, 'p_salah_122'),
    ],
  },
  {
    id: '4-4-2',
    name: '4-4-2',
    group: '4-Defender',
    subtitle: 'Classic Flat 4 MID · Twin Strikers',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '54%', -11.5, -20, 'p_vinicius_123'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '38%', '50%', -14, -7.5, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '62%', '50%', -14, 7.5, 'p_debruyne_122'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '54%', -11.5, 20, 'p_messi_122'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '84%', -2.5, -8.5, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '84%', -2.5, 8.5, 'p_haaland_123'),
    ],
  },
  {
    id: '4-4-2 Holding',
    name: '4-4-2 Holding',
    group: '4-Defender',
    subtitle: '2 CDM Shield · LM/RM · 2 ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '56%', -10.5, -20, 'p_vinicius_123'),
      slot('CDM1', 'CDM', 'CDM', 'MID', 'MID', '38%', '42%', -18.5, -7.5, 'p_rodri_122'),
      slot('CDM2', 'CDM', 'CDM', 'MID', 'MID', '62%', '42%', -18.5, 7.5, 'p_tchouameni_120'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '56%', -10.5, 20, 'p_messi_122'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '84%', -2.5, -8.5, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '84%', -2.5, 8.5, 'p_haaland_123'),
    ],
  },
  {
    id: '4-2-4',
    name: '4-2-4',
    group: '4-Defender',
    subtitle: 'Ultra Attacking · 2 CM · 4 FWD',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '35%', '48%', -15, -9, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '65%', '48%', -15, 9, 'p_debruyne_122'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '14%', '78%', -4.5, -20, 'p_vinicius_123'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '37%', '86%', -2, -7.5, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '63%', '86%', -2, 7.5, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '86%', '78%', -4.5, 20, 'p_messi_122'),
    ],
  },
  {
    id: '4-2-4 Attack',
    name: '4-2-4 Attack',
    group: '4-Defender',
    subtitle: '2 CAM Playmakers · LW · 2 ST · RW',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CAM1', 'CAM', 'CAM', 'MID', 'MID', '34%', '56%', -11.5, -9.5, 'p_wirtz_122'),
      slot('CAM2', 'CAM', 'CAM', 'MID', 'MID', '66%', '56%', -11.5, 9.5, 'p_zidane_124'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '13%', '78%', -4.5, -20, 'p_vinicius_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '87%', '78%', -4.5, 20, 'p_messi_122'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '37%', '87%', -2, -7.5, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '63%', '87%', -2, 7.5, 'p_haaland_123'),
    ],
  },
  {
    id: '4-1-2-1-2 Narrow',
    name: '4-1-2-1-2 Narrow',
    group: '4-Defender',
    subtitle: 'Diamond Midfield · 2 Central ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '39%', -20.5, 0, 'p_rodri_122'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '28%', '53%', -12.5, -12, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '72%', '53%', -12.5, 12, 'p_debruyne_122'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '66%', -7, 0, 'p_zidane_124'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '4-1-2-1-2 Wide',
    name: '4-1-2-1-2 Wide',
    group: '4-Defender',
    subtitle: 'CDM · Wide LM/RM · CAM · 2 ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '39%', -20.5, 0, 'p_rodri_122'),
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '54%', -12, -20, 'p_vinicius_123'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '54%', -12, 20, 'p_messi_122'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '66%', -7, 0, 'p_zidane_124'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '4-2-3-1 Narrow',
    name: '4-2-3-1 Narrow',
    group: '4-Defender',
    subtitle: 'Double Pivot · 3 CAM · Lone ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM1', 'CDM', 'CDM', 'MID', 'MID', '37%', '42%', -19, -8, 'p_rodri_122'),
      slot('CDM2', 'CDM', 'CDM', 'MID', 'MID', '63%', '42%', -19, 8, 'p_tchouameni_120'),
      slot('CAM1', 'CAM', 'CAM', 'MID', 'MID', '22%', '65%', -7.5, -14, 'p_wirtz_122'),
      slot('CAM2', 'CAM', 'CAM', 'MID', 'MID', '50%', '68%', -6.5, 0, 'p_zidane_124'),
      slot('CAM3', 'CAM', 'CAM', 'MID', 'MID', '78%', '65%', -7.5, 14, 'p_musiala_121'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },
  {
    id: '4-2-3-1 Wide',
    name: '4-2-3-1 Wide',
    group: '4-Defender',
    subtitle: 'Double Pivot · LM · CAM · RM · ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CDM1', 'CDM', 'CDM', 'MID', 'MID', '37%', '42%', -19, -8, 'p_rodri_122'),
      slot('CDM2', 'CDM', 'CDM', 'MID', 'MID', '63%', '42%', -19, 8, 'p_tchouameni_120'),
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '63%', -8.5, -20, 'p_vinicius_123'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '68%', -6.5, 0, 'p_zidane_124'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '63%', -8.5, 20, 'p_messi_122'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },
  {
    id: '4-5-1',
    name: '4-5-1',
    group: '4-Defender',
    subtitle: '5-Man Midfield · Twin CAM · 1 ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '50%', -14, -20, 'p_vinicius_123'),
      slot('CM', 'CM', 'CM', 'MID', 'MID', '50%', '46%', -16.5, 0, 'p_bellingham_123'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '50%', -14, 20, 'p_messi_122'),
      slot('CAM1', 'CAM', 'CAM', 'MID', 'MID', '31%', '66%', -7, -11, 'p_wirtz_122'),
      slot('CAM2', 'CAM', 'CAM', 'MID', 'MID', '69%', '66%', -7, 11, 'p_zidane_124'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },
  {
    id: '4-3-2-1',
    name: '4-3-2-1',
    group: '4-Defender',
    subtitle: 'Christmas Tree · 3 CM · 2 CAM · ST',
    slots: [
      GK_SLOT,
      ...BACK_4,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '26%', '47%', -15, -13, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '50%', '43%', -17.5, 0, 'p_valverde_121'),
      slot('CM3', 'CM', 'CM', 'MID', 'MID', '74%', '47%', -15, 13, 'p_debruyne_122'),
      slot('CAM1', 'CAM', 'CAM', 'MID', 'MID', '32%', '68%', -6.5, -10, 'p_wirtz_122'),
      slot('CAM2', 'CAM', 'CAM', 'MID', 'MID', '68%', '68%', -6.5, 10, 'p_zidane_124'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },

  // ==================== 3-DEFENDER FORMATIONS (5) ====================
  {
    id: '3-4-3 Diamond',
    name: '3-4-3 Diamond',
    group: '3-Defender',
    subtitle: '3 CB · Diamond MID · 3 FWD',
    slots: [
      GK_SLOT,
      ...BACK_3,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '39%', -20.5, 0, 'p_rodri_122'),
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '54%', -12, -20, 'p_grimaldo_118'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '54%', -12, 20, 'p_frimpong_118'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '66%', -7, 0, 'p_zidane_124'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '18%', '81%', -3.5, -18, 'p_vinicius_123'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '82%', '81%', -3.5, 18, 'p_messi_122'),
    ],
  },
  {
    id: '3-4-3 Flat',
    name: '3-4-3 Flat',
    group: '3-Defender',
    subtitle: '3 CB · Flat 4 MID · 3 FWD',
    slots: [
      GK_SLOT,
      ...BACK_3,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '52%', -13, -20, 'p_grimaldo_118'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '38%', '49%', -14.5, -7.5, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '62%', '49%', -14.5, 7.5, 'p_debruyne_122'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '52%', -13, 20, 'p_frimpong_118'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '18%', '81%', -3.5, -18, 'p_vinicius_123'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '82%', '81%', -3.5, 18, 'p_messi_122'),
    ],
  },
  {
    id: '3-5-2',
    name: '3-5-2',
    group: '3-Defender',
    subtitle: '3 CB · 2 CDM · LM/CAM/RM · 2 ST',
    slots: [
      GK_SLOT,
      ...BACK_3,
      slot('CDM1', 'CDM', 'CDM', 'MID', 'MID', '37%', '42%', -19, -8, 'p_rodri_122'),
      slot('CDM2', 'CDM', 'CDM', 'MID', 'MID', '63%', '42%', -19, 8, 'p_tchouameni_120'),
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '56%', -11, -20, 'p_grimaldo_118'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '66%', -7, 0, 'p_zidane_124'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '56%', -11, 20, 'p_frimpong_118'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '3-4-1-2',
    name: '3-4-1-2',
    group: '3-Defender',
    subtitle: '3 CB · 4 Flat MID · CAM · 2 ST',
    slots: [
      GK_SLOT,
      ...BACK_3,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '52%', -13, -20, 'p_grimaldo_118'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '38%', '48%', -15, -7.5, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '62%', '48%', -15, 7.5, 'p_debruyne_122'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '52%', -13, 20, 'p_frimpong_118'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '67%', -6.5, 0, 'p_zidane_124'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '3-5-1-1',
    name: '3-5-1-1',
    group: '3-Defender',
    subtitle: '3 CB · 5 MID · CF · ST',
    slots: [
      GK_SLOT,
      ...BACK_3,
      slot('CDM', 'CDM', 'CDM', 'MID', 'MID', '50%', '39%', -20.5, 0, 'p_rodri_122'),
      slot('LM', 'LM', 'LM', 'MID', 'MID', '14%', '52%', -13, -20, 'p_grimaldo_118'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '33%', '49%', -14.5, -10, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '67%', '49%', -14.5, 10, 'p_debruyne_122'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '86%', '52%', -13, 20, 'p_frimpong_118'),
      slot('CF', 'CF', 'CF', 'FWD', 'FWD', '50%', '69%', -6, 0, 'p_messi_122'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },

  // ==================== 5-DEFENDER FORMATIONS (4) ====================
  {
    id: '5-2-2-1',
    name: '5-2-2-1',
    group: '5-Defender',
    subtitle: '5 Back · 2 CM · LW/RW · ST',
    slots: [
      GK_SLOT,
      ...BACK_5,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '36%', '51%', -13.5, -8.5, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '64%', '51%', -13.5, 8.5, 'p_debruyne_122'),
      slot('LW', 'LW', 'LW', 'FWD', 'FWD', '21%', '75%', -5, -15, 'p_vinicius_123'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
      slot('RW', 'RW', 'RW', 'FWD', 'FWD', '79%', '75%', -5, 15, 'p_messi_122'),
    ],
  },
  {
    id: '5-3-2',
    name: '5-3-2',
    group: '5-Defender',
    subtitle: '5 Back · 3 CM Trio · Twin ST',
    slots: [
      GK_SLOT,
      ...BACK_5,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '28%', '53%', -12.5, -12, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '50%', '47%', -15.5, 0, 'p_rodri_122'),
      slot('CM3', 'CM', 'CM', 'MID', 'MID', '72%', '53%', -12.5, 12, 'p_debruyne_122'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '5-2-1-2',
    name: '5-2-1-2',
    group: '5-Defender',
    subtitle: '5 Back · 2 CM · CAM · 2 ST',
    slots: [
      GK_SLOT,
      ...BACK_5,
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '36%', '49%', -14.5, -8, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '64%', '49%', -14.5, 8, 'p_debruyne_122'),
      slot('CAM', 'CAM', 'CAM', 'MID', 'MID', '50%', '67%', -6.5, 0, 'p_zidane_124'),
      slot('ST1', 'ST', 'ST', 'FWD', 'FWD', '35%', '85%', -2, -8, 'p_mbappe_124'),
      slot('ST2', 'ST', 'ST', 'FWD', 'FWD', '65%', '85%', -2, 8, 'p_haaland_123'),
    ],
  },
  {
    id: '5-4-1',
    name: '5-4-1',
    group: '5-Defender',
    subtitle: '5 Back · 4 Flat MID · Lone ST',
    slots: [
      GK_SLOT,
      ...BACK_5,
      slot('LM', 'LM', 'LM', 'MID', 'MID', '15%', '56%', -11, -19, 'p_vinicius_123'),
      slot('CM1', 'CM', 'CM', 'MID', 'MID', '38%', '51%', -13.5, -7, 'p_bellingham_123'),
      slot('CM2', 'CM', 'CM', 'MID', 'MID', '62%', '51%', -13.5, 7, 'p_debruyne_122'),
      slot('RM', 'RM', 'RM', 'MID', 'MID', '85%', '56%', -11, 19, 'p_messi_122'),
      slot('ST', 'ST', 'ST', 'FWD', 'FWD', '50%', '86%', -2, 0, 'p_haaland_123'),
    ],
  },
];

export const FORMATIONS_MAP: Record<string, FormationDefinition> = Object.fromEntries(
  ALL_FORMATIONS.map((f) => [f.id, f])
);

export const FORMATION_GROUPS: FormationDefenseGroup[] = [
  '4-Defender',
  '3-Defender',
  '5-Defender',
];

export function getFormationDefinition(formationId?: string | null): FormationDefinition {
  if (formationId && FORMATIONS_MAP[formationId]) {
    return FORMATIONS_MAP[formationId];
  }
  return FORMATIONS_MAP[DEFAULT_FORMATION_ID];
}

export function getFormationSlots(formationId?: string | null): FormationSlotSpec[] {
  return getFormationDefinition(formationId).slots;
}

export function getPositionCategory(pos: Position): PositionCategory {
  if (pos === 'GK') return 'GK';
  if (pos === 'LB' || pos === 'LWB' || pos === 'CB' || pos === 'RB' || pos === 'RWB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM' || pos === 'LM' || pos === 'RM') return 'MID';
  return 'FWD';
}

export function isNaturalPositionFit(
  playerPos: Position,
  slotKey: string,
  formationId: string = DEFAULT_FORMATION_ID
): boolean {
  const slots = getFormationSlots(formationId);
  const found = slots.find((s) => s.key === slotKey);
  if (!found) return true;
  return playerPos === found.naturalPos;
}

interface AiStarTemplate {
  name: string;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
}

const AI_STARS_BY_POS: Record<Position, AiStarTemplate[]> = {
  GK: [{ name: 'Courtois', ovr: 123, pace: 92, shooting: 95, passing: 93 }],
  LB: [
    { name: 'Theo', ovr: 122, pace: 99, shooting: 80, passing: 87 },
    { name: 'R. Carlos', ovr: 122, pace: 98, shooting: 90, passing: 91 },
  ],
  LWB: [{ name: 'Theo', ovr: 122, pace: 99, shooting: 80, passing: 87 }],
  CB: [
    { name: 'Maldini', ovr: 124, pace: 95, shooting: 65, passing: 88 },
    { name: 'Van Dijk', ovr: 123, pace: 90, shooting: 60, passing: 85 },
    { name: 'Beckenbauer', ovr: 124, pace: 93, shooting: 82, passing: 94 },
  ],
  RB: [
    { name: 'C. Alberto', ovr: 122, pace: 96, shooting: 78, passing: 89 },
    { name: 'Hakimi', ovr: 121, pace: 99, shooting: 81, passing: 88 },
  ],
  RWB: [{ name: 'C. Alberto', ovr: 122, pace: 96, shooting: 78, passing: 89 }],
  CDM: [
    { name: 'Rodri', ovr: 122, pace: 82, shooting: 86, passing: 94 },
    { name: 'Matthäus', ovr: 124, pace: 92, shooting: 91, passing: 94 },
  ],
  CM: [
    { name: 'Gullit', ovr: 124, pace: 96, shooting: 95, passing: 95 },
    { name: 'Bellingham', ovr: 123, pace: 92, shooting: 91, passing: 93 },
    { name: 'Valverde', ovr: 121, pace: 95, shooting: 89, passing: 91 },
  ],
  CAM: [
    { name: 'Zidane', ovr: 124, pace: 95, shooting: 97, passing: 99 },
    { name: 'Kaká', ovr: 123, pace: 97, shooting: 92, passing: 94 },
    { name: 'Wirtz', ovr: 122, pace: 92, shooting: 89, passing: 95 },
  ],
  LM: [{ name: 'Vini Jr', ovr: 123, pace: 100, shooting: 92, passing: 90 }],
  RM: [{ name: 'Beckham', ovr: 123, pace: 90, shooting: 92, passing: 98 }],
  LW: [
    { name: 'Vini Jr', ovr: 123, pace: 100, shooting: 92, passing: 90 },
    { name: 'Ronaldinho', ovr: 123, pace: 98, shooting: 94, passing: 96 },
  ],
  RW: [
    { name: 'Mbappé', ovr: 124, pace: 101, shooting: 98, passing: 92 },
    { name: 'Messi', ovr: 122, pace: 92, shooting: 98, passing: 99 },
  ],
  CF: [{ name: 'Messi', ovr: 122, pace: 92, shooting: 98, passing: 99 }],
  ST: [
    { name: 'Pelé', ovr: 124, pace: 99, shooting: 99, passing: 96 },
    { name: 'Ronaldo', ovr: 124, pace: 100, shooting: 99, passing: 90 },
  ],
};

export function buildAiOpponentLineup(formationId?: string | null): MatchPlayerSpec[] {
  const slots = getFormationSlots(formationId);
  const usedCounts = new Map<Position, number>();

  return slots.map((s) => {
    const pool = AI_STARS_BY_POS[s.naturalPos] || AI_STARS_BY_POS.CM;
    const count = usedCounts.get(s.naturalPos) ?? 0;
    usedCounts.set(s.naturalPos, count + 1);
    const star = pool[count % pool.length];

    const aiRarity = star.ovr >= 123 ? 'Icon' : 'TOTY';
    return {
      role: s.simRole,
      slotLabel: s.label,
      name: star.name,
      ovr: star.ovr,
      pace: star.pace,
      shooting: star.shooting,
      passing: star.passing,
      hx: -s.hx,
      hz: -s.hz,
      rarity: aiRarity,
      playStyles: getPlayerPlayStyles({
        name: star.name,
        position: s.naturalPos,
        ovr: star.ovr,
        rarity: aiRarity,
        pace: star.pace,
        shooting: star.shooting,
        passing: star.passing,
        dribbling: star.ovr - 26,
        defending: s.simRole === 'DEF' ? 95 : 55,
        physical: 88,
        skillMoves: s.simRole === 'FWD' || s.naturalPos === 'CAM' ? 5 : 4,
      }),
    };
  });
}
