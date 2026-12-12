import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Squad,
  DivisionRank,
  InventoryItem,
  OnlineMatchConfig,
  MatchPlayerSpec,
  MatchRewardSummary,
  VsaOnlineConfig,
  PlayerPlayStyle,
  ChristmasMatchChallenge,
  CustomOpponentConfig,
  PreMatchShowcaseConfig,
  getVsaChanceOdds,
  BADGE_STORE_EXPIRES_AT,
} from '../types';
import { getPlayStyleTier, getPlayerPlayStyles } from '../data/playStyles';
import { ALL_PLAYERS_CATALOG } from '../data/players';
import { ALL_FORMATIONS, BENCH_SLOT_COUNT, buildAiOpponentLineup, getPositionCategory } from '../data/formations';
import { getRankedPlayer, resolveSquadLineup } from '../utils/teamOvr';
import { CHRISTMAS_MATCH_SCENARIOS, buildWinterAllStarsLineup } from '../utils/christmasEvent';
import {
  attachRoomPresence,
  attachVsaRoomPresence,
  db,
  GuestInputPayload,
  NetMatchState,
  publishHostState,
  round1,
  sendGuestInput,
  subscribeGuestInput,
  subscribeHostState,
  subscribeMatchRoom,
  subscribeVsaRoom,
  updateVsaProgress,
  wipeMatchRoom,
  wipeVsaRoom,
} from '../services/firebaseService';
import { ref as dbRef, set as dbSet } from 'firebase/database';
import {
  buildStadium,
  createBallMesh,
  PITCH_LENGTH,
  PITCH_WIDTH,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
} from '../three/stadiumBuilder';
import {
  createPlayerRig,
  animatePlayerRig,
  updatePlayerRigNameTag,
  PlayerRig,
} from '../three/playerModel';
import {
  createAimChevronArrow,
  createTargetTeammateRing,
  createPressRing,
  createRunArrow,
  AimMode,
} from '../three/aimIndicators';
import {
  createTricksterFlairBurst,
  createBruiserShockwave,
  createSpeedLinesEffect,
  createPlayStyleCalloutPool,
  PlayStyleCalloutKey,
} from '../three/playStyleFx';
import { Trophy, Pause, Play as PlayIcon, Flag, Sparkles, Zap, ArrowRightLeft, WifiOff, Loader2 } from 'lucide-react';
import { PreMatchShowcase } from './PreMatchShowcase';

interface MatchEngineProps {
  mode: 'h2h' | 'vs_attack';
  squad: Squad;
  userInventory: InventoryItem[];
  divisionRank: DivisionRank;
  teamOvr: number;
  onlineConfig?: OnlineMatchConfig;
  onlineVsaConfig?: VsaOnlineConfig;
  rewardSummary?: MatchRewardSummary | null;
  equippedBadgeId?: string | null;
  christmasChallenge?: ChristmasMatchChallenge | null;
  customOpponent?: CustomOpponentConfig | null;
  preMatchShowcase?: PreMatchShowcaseConfig | null;
  onFinishMatch: (userScore: number, oppScore: number, won: boolean) => void;
  onExit: () => void;
}

interface SimPlayer {
  id: string;
  role: 'GK' | 'DEF' | 'MID' | 'FWD';
  positionLabel: string;
  name: string;
  ovr: number;
  pace: number;
  dribbling?: number;
  shooting: number;
  passing: number;
  stamina: number;
  isSubbedIn?: boolean;
  isUser: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  homeX: number;
  homeZ: number;
  facing: number;
  rig: PlayerRig;
  rouletteTimer: number;
  tackleTimer: number;
  diveTimer: number;
  diveDuration: number;
  diveDir: number;
  diveTargetZ: number;
  diveHeight: number;
  gkHoldTimer: number;
  gkReactTimer: number;
  gkPendingDive: boolean;
  gkTrackedShotId: number;
  switchMomentumTimer: number;
  pickupCooldown: number;
  skillMoveType: 'none' | 'rainbow' | 'elastico' | 'roulette';
  skillMoveTimer: number;
  skillMoveDuration: number;
  skillDodgeTimer: number;
  skillDirX: number;
  skillDirZ: number;
  skillSide: number;
  standTackleCooldown: number;
  aiPassCooldown: number;
  aiRunSign: number;
  playStyles?: PlayerPlayStyle[];
  ankleBrokenTimer: number;
  rapidBurstTimer: number;
  rapidWasSprinting: boolean;
  bruiserCd: number;
}

interface HalftimePitchSlot {
  simId: string;
  slotLabel: string;
  role: SimPlayer['role'];
  name: string;
  position: string;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  stamina: number;
  subbedIn: boolean;
  playStyles?: PlayerPlayStyle[];
}

interface HalftimeBenchSlot {
  key: string;
  name: string;
  position: string;
  role: SimPlayer['role'];
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  stamina: number;
  subbedOff?: boolean;
  playStyles?: PlayerPlayStyle[];
}

// Lazy-initialized Web Audio referee whistle helper
let _whistleAudioCtx: AudioContext | null = null;
function playWhistleSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!_whistleAudioCtx) {
      _whistleAudioCtx = new AudioCtx();
    }
    if (_whistleAudioCtx.state === 'suspended') {
      void _whistleAudioCtx.resume();
    }
    const ctx = _whistleAudioCtx;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const master = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(2820, now);
    osc2.frequency.setValueAtTime(2980, now);

    // Subtle referee pea-whistle trill
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(85, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
    master.gain.setValueAtTime(0.1, now + 0.22);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc1.connect(master);
    osc2.connect(master);
    master.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + 0.35);
    osc2.stop(now + 0.35);
    lfo.stop(now + 0.35);
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

// Pre-allocated vectors to avoid GC in render loop
const _camTarget = new THREE.Vector3(0, 0.8, 0);
const _camForward = new THREE.Vector3(0, 0, -1);

export const MatchEngine: React.FC<MatchEngineProps> = ({
  mode,
  squad,
  userInventory,
  teamOvr,
  onlineConfig,
  onlineVsaConfig,
  rewardSummary,
  equippedBadgeId = null,
  christmasChallenge = null,
  customOpponent = null,
  preMatchShowcase = null,
  onFinishMatch,
  onExit,
}) => {
  const hasPreMatchShowcase = Boolean(preMatchShowcase && !onlineConfig?.initialState);
  const isChristmasSkill = christmasChallenge?.kind === 'skill';
  const isChristmasMatch = christmasChallenge?.kind === 'match';
  const initialScenarioMeta = isChristmasMatch
    ? CHRISTMAS_MATCH_SCENARIOS[christmasChallenge?.scenarioId ?? 'down_0_1_0']
    : null;

  const isOnlineH2H = Boolean(onlineConfig);
  const isOnlineVsa = Boolean(onlineVsaConfig);
  const isOnline = isOnlineH2H || isOnlineVsa;
  const isOnlineHost = onlineConfig?.role === 'host';
  const isOnlineGuest = onlineConfig?.role === 'guest';
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [matchState, setMatchState] = useState<'playing' | 'paused' | 'halftime' | 'ended'>('playing');
  const [score, setScore] = useState(() => ({
    user: initialScenarioMeta ? initialScenarioMeta.initialUserScore : 0,
    opp: initialScenarioMeta ? initialScenarioMeta.initialOppScore : 0,
  }));
  const [matchTime, setMatchTime] = useState(() =>
    mode === 'vs_attack' ? 90 : initialScenarioMeta ? initialScenarioMeta.startMinute : 0
  );
  const [skillAttemptHud, setSkillAttemptHud] = useState(1);
  const [extraTimeHud, setExtraTimeHud] = useState(false);
  const [penaltyHud, setPenaltyHud] = useState<{
    active: boolean;
    round: number;
    turn: 'user_kick' | 'user_save';
    userHistory: ('goal' | 'miss')[];
    oppHistory: ('goal' | 'miss')[];
    userScore: number;
    oppScore: number;
    statusText: string;
  } | null>(null);
  const [penaltySubText, setPenaltySubText] = useState<string | null>(null);
  const [showPreMatchOverlay, setShowPreMatchOverlay] = useState<boolean>(hasPreMatchShowcase);
  const [vsaPreKickoffSec, setVsaPreKickoffSec] = useState<number>(
    mode === 'vs_attack' && !hasPreMatchShowcase ? 3 : 0
  );
  const [vsaWaitingForOpponent, setVsaWaitingForOpponent] = useState(false);
  const [vsaOppGoalFlash, setVsaOppGoalFlash] = useState<string | null>(null);
  const [stoppageHud, setStoppageHud] = useState<{
    active: boolean;
    baseMinute: 45 | 90;
    addedMinutes: number;
    extraMinute: number;
    inAdvantage: boolean;
  } | null>(null);
  const [chanceBanner, setChanceBanner] = useState<string | null>(null);
  const [phasePrompt, setPhasePrompt] = useState<{ title: string; subtitle?: string } | null>(null);
  const [goalBanner, setGoalBanner] = useState<{ scorer: string; isUser: boolean } | null>(null);
  const [reconnectCountdown, setReconnectCountdown] = useState<number | null>(null);
  const [forfeitVictory, setForfeitVictory] = useState(false);
  const [matchResult, setMatchResult] = useState<{
    userScore: number;
    oppScore: number;
    won: boolean;
  } | null>(null);

  // Halftime Substitution Overlay State
  const [halftimePitch, setHalftimePitch] = useState<HalftimePitchSlot[]>([]);
  const [halftimeBench, setHalftimeBench] = useState<HalftimeBenchSlot[]>([]);
  const [subsRemaining, setSubsRemaining] = useState(3);
  const [selectedPitchIdx, setSelectedPitchIdx] = useState<number | null>(null);
  const [selectedBenchIdx, setSelectedBenchIdx] = useState<number | null>(null);

  // HUD dynamic state (derive initial possession cleanly for Guest kickoff / mid-match rejoin)
  const [hasPossession, setHasPossession] = useState(() => {
    if (!isOnlineGuest) return true;
    const init = onlineConfig?.initialState;
    if (!init) return false;
    const initOwnerId = init.ballOwnerId ?? init.ball?.ownerId ?? null;
    const initAtCenter = init.ball ? Math.hypot(init.ball.x, init.ball.z) <= 9.5 : false;
    return (
      init.ballOwnerTeam === 'away' ||
      (init.kickoffTeam === 'away' && initAtCenter) ||
      Boolean(initOwnerId?.startsWith('o_'))
    );
  });
  const [activePlayerId, setActivePlayerId] = useState(isOnlineGuest ? 'o_9' : 'u_9');
  const [shootCharge, setShootCharge] = useState(0);
  const [passChargeHud, setPassChargeHud] = useState<{
    mode: 'pass' | 'through' | 'cross' | null;
    charge: number;
  }>({
    mode: null,
    charge: 0,
  });
  const [shotModAim, setShotModAim] = useState<'normal' | 'finesse' | 'power' | 'chip'>('normal');
  const [skillGestureAim, setSkillGestureAim] = useState<'none' | 'rainbow' | 'elastico' | 'roulette'>('none');
  const [skillCooldownHud, setSkillCooldownHud] = useState(0);
  const [isCrossAim, setIsCrossAim] = useState(false);
  const [joystickVisual, setJoystickVisual] = useState({ active: false, dx: 0, dy: 0 });

  // Refs for mutable loop access without tearing down Three.js
  const activePlayerIdRef = useRef(isOnlineGuest ? 'o_9' : 'u_9');
  const matchTimeRef = useRef(
    mode === 'vs_attack' ? 90 : initialScenarioMeta ? initialScenarioMeta.startMinute : 0
  );
  const scoreRef = useRef({
    user: initialScenarioMeta ? initialScenarioMeta.initialUserScore : 0,
    opp: initialScenarioMeta ? initialScenarioMeta.initialOppScore : 0,
  });
  const pausedRef = useRef(false);
  const preMatchOverlayActiveRef = useRef(hasPreMatchShowcase);
  const manualPauseRef = useRef(false);
  const disconnectPausedRef = useRef(false);
  const vsaPreKickoffActiveRef = useRef(mode === 'vs_attack' && !hasPreMatchShowcase);
  const vsaLocalFinishedRef = useRef(false);
  const vsaLastEventTsRef = useRef(0);
  const endedRef = useRef(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const christmasRef = useRef(christmasChallenge);
  christmasRef.current = christmasChallenge;
  const onlineRef = useRef(onlineConfig);
  onlineRef.current = onlineConfig;
  const onlineVsaRef = useRef(onlineVsaConfig);
  onlineVsaRef.current = onlineVsaConfig;
  const cameraBasisRef = useRef({ fwdX: 0, fwdZ: -1, rightX: 1, rightZ: 0 });
  const secondHalfKickoffRef = useRef<((aiSubNames: string[]) => void) | null>(null);
  const pushImmediateHostSyncRef = useRef<(() => void) | null>(null);
  const prevOppConnectedRef = useRef<boolean | null>(null);
  const skillCooldownMaxRef = useRef(1.5);
  const playStyleFxRef = useRef<{
    triggerTrickster?: (x: number, z: number, isGold?: boolean) => void;
    triggerBruiser?: (x: number, z: number, isGold?: boolean) => void;
    triggerCallout?: (key: PlayStyleCalloutKey, x: number, z: number) => void;
  }>({});

  // Online sync refs
  const guestInputRef = useRef<GuestInputPayload>({
    moveX: 0,
    moveZ: 0,
    sprint: false,
    press: false,
    action: 'none',
    actionSeq: 0,
    charge: 0.4,
    shotType: 'normal',
    skill: 'none',
    skillSeq: 0,
    ts: 0,
  });
  const lastProcessedGuestSeqRef = useRef({ actionSeq: 0, skillSeq: 0 });
  const netStateTargetRef = useRef<NetMatchState | null>(onlineConfig?.initialState ?? null);
  const guestSendStateRef = useRef({
    actionSeq: onlineConfig?.initialGuestInput?.actionSeq ?? 0,
    skillSeq: onlineConfig?.initialGuestInput?.skillSeq ?? 0,
    lastMoveX: 0,
    lastMoveZ: 0,
    lastSprint: false,
    lastPress: false,
    lastSentAt: 0,
  });
  const hudSyncRef = useRef<{
    banner: string | null;
    phaseTitle: string | null;
    phaseSubtitle: string | null;
    goalBanner: { scorer: string; isHome: boolean } | null;
    stoppage: {
      active: boolean;
      baseMinute: 45 | 90;
      addedMinutes: number;
      extraMinute: number;
      inAdvantage: boolean;
    } | null;
  }>({
    banner: null,
    phaseTitle: null,
    phaseSubtitle: null,
    goalBanner: null,
    stoppage: null,
  });

  const callbacksRef = useRef({ onFinishMatch });
  callbacksRef.current = { onFinishMatch };

  const simRef = useRef({
    matchPhase: 'PLAYING' as
      | 'PLAYING'
      | 'KICKOFF_WAIT'
      | 'GOAL_KICK_WAIT'
      | 'SET_PIECE_WAIT'
      | 'HALFTIME',
    kickoffState: {
      isUserTeam: true,
      timer: 0,
      isHalftime: false,
    },
    kickoffTeam: null as 'home' | 'away' | null,
    kickoffBannerTimer: 0,
    halftimeTriggered: false,
    halftimeTimer: 0,
    halfStoppageEvents: 0,
    stoppage: {
      active: false,
      half: 1 as 1 | 2,
      baseMinute: 45 as 45 | 90,
      addedMinutes: 2,
      extraElapsed: 0,
      inAdvantage: false,
      defendingHoldTimer: 0,
    },
    goalKickState: {
      isUserTeam: true,
      spotX: -45.6,
      spotZ: 7.6,
      aimAngle: Math.PI / 2,
      aiTimer: 0,
    },
    ball: {
      x: 0,
      y: 0.45,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      curveZ: 0,
      dipAccel: 0,
      trailMode: 'fire' as 'fire' | 'cyan',
      owner: null as SimPlayer | null,
      lastTouchIsUser: true,
      lastTouchName: 'Striker',
      pickupCooldown: 0,
      shotId: 0,
      shotModifier: 'normal' as 'normal' | 'finesse' | 'power' | 'chip',
      shotIsVolley: false,
      shotOriginX: 0,
      shotHasFinesseExpert: false,
      shotHasPowerShot: false,
    },
    userTeam: [] as SimPlayer[],
    oppTeam: [] as SimPlayer[],
    controlledIndex: 9,
    awayControlledIndex: 9,
    awayPassTargetLockTimer: 0,
    awayLockedReceiverId: null as string | null,
    awayCrossTargetId: null as string | null,
    awayCrossDestX: 0,
    awayCrossDestZ: 0,
    awayAutoSwitchCheckTimer: 0,
    awayAutoSwitchCooldown: 0,
    awaySkillCooldown: 0,
    awayPowerShotWindup: {
      active: false,
      timer: 0,
      duration: 0.35,
      shooterId: null as string | null,
      charge: 0.85,
      isAirborne: false,
    },
    joystick: {
      active: false,
      touchId: null as number | null,
      startX: 0,
      startY: 0,
      dirX: 0,
      dirZ: 0,
      power: 0,
    },
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      sprint: false,
    },
    sprintHeld: false,
    pressHeld: false,
    lastSprintTap: 0,
    skillCooldown: 0,
    skillCooldownMax: 1.5,
    rainbowProtectTimer: 0,
    powerTrailTimer: 0,
    skillGesture: {
      active: false,
      pointerId: null as number | null,
      startX: 0,
      startY: 0,
      triggered: false,
      preview: 'none' as 'none' | 'rainbow' | 'elastico' | 'roulette',
    },
    shootTouch: {
      active: false,
      pointerId: null as number | null,
      startX: 0,
      startY: 0,
      charge: 0,
      modifier: 'normal' as 'normal' | 'finesse' | 'power' | 'chip',
    },
    powerShotWindup: {
      active: false,
      timer: 0,
      duration: 0.35,
      shooterId: null as string | null,
      charge: 0.85,
      isAirborne: false,
    },
    passCharge: {
      active: false,
      isThrough: false,
      isCross: false,
      pointerId: null as number | null,
      startY: 0,
      charge: 0.3,
    },
    goalResetTimer: 0,
    goalConcedingUser: false,
    vsaResetTimer: 0,
    vsaTurnIdleTimer: 0,
    autoSwitchCheckTimer: 0,
    autoSwitchCooldown: 0,
    passTargetLockTimer: 0,
    lockedReceiverId: null as string | null,
    crossTargetId: null as string | null,
    crossDestX: 0,
    crossDestZ: 0,
    setPiece: {
      active: false,
      type: 'THROW-IN' as 'THROW-IN' | 'GOAL KICK' | 'CORNER',
      isUserTeam: true,
      spotX: 0,
      spotZ: 0,
      timer: 0,
      taker: null as SimPlayer | null,
    },
    xmas: {
      skillAttempt: 1,
      skillMaxAttempts: christmasChallenge?.totalAttempts ?? 5,
      skillTargetGoals: christmasChallenge?.targetGoals ?? 3,
      skillResetTimer: 0,
      skillPassDone: false,
      skillPassFailNotice: false,
      skillShotFired: false,
      skillWaveTimer: 0,
      skillWallIds: [] as string[],
      skillActiveUserIds: [] as string[],
      skillActiveOppIds: [] as string[],
      fkSpotX: 28,
      fkSpotZ: 0,
      isExtraTime: false,
      etHalf: 1 as 1 | 2,
    },
  });

  const emitGuestAction = (
    overrides: Partial<
      Pick<GuestInputPayload, 'action' | 'charge' | 'shotType' | 'skill'>
    > & { triggerAction?: boolean; triggerSkill?: boolean }
  ) => {
    const cfg = onlineRef.current;
    if (!cfg || cfg.role !== 'guest') return;
    const sim = simRef.current;
    const dir = getScreenDirectionalInput();
    const gState = guestSendStateRef.current;
    if (overrides.triggerAction) gState.actionSeq += 1;
    if (overrides.triggerSkill) gState.skillSeq += 1;
    const mx = dir.hasInput ? round1(dir.x) : 0;
    const mz = dir.hasInput ? round1(dir.z) : 0;
    gState.lastMoveX = mx;
    gState.lastMoveZ = mz;
    gState.lastSprint = sim.sprintHeld;
    gState.lastPress = sim.pressHeld;
    gState.lastSentAt = performance.now();

    void sendGuestInput(cfg.roomId, {
      moveX: mx,
      moveZ: mz,
      sprint: sim.sprintHeld,
      press: sim.pressHeld,
      action: overrides.action ?? 'none',
      actionSeq: gState.actionSeq,
      charge: overrides.charge ?? 0.5,
      shotType: overrides.shotType ?? 'normal',
      skill: overrides.skill ?? 'none',
      skillSeq: gState.skillSeq,
      ts: Date.now(),
    });
  };

  const syncActivePlayer = (player: SimPlayer | undefined) => {
    if (!player || player.role === 'GK') return;
    const idx = simRef.current.userTeam.indexOf(player);
    if (idx >= 0) {
      simRef.current.controlledIndex = idx;
    }
    if (isOnlineGuest) return;
    if (activePlayerIdRef.current !== player.id) {
      activePlayerIdRef.current = player.id;
      setActivePlayerId(player.id);
    }
  };

  const getScreenDirectionalInput = () => {
    const sim = simRef.current;
    let screenRight = sim.joystick.active ? sim.joystick.dirX : 0;
    let screenUp = sim.joystick.active ? -sim.joystick.dirZ : 0;
    if (sim.keys.left) screenRight -= 1;
    if (sim.keys.right) screenRight += 1;
    if (sim.keys.up) screenUp += 1;
    if (sim.keys.down) screenUp -= 1;

    const mag = Math.hypot(screenRight, screenUp);
    if (mag > 0.05) {
      const clampedMag = Math.min(1, mag);
      const sr = screenRight / mag;
      const su = screenUp / mag;
      const b = cameraBasisRef.current;
      const wx = sr * b.rightX + su * b.fwdX;
      const wz = sr * b.rightZ + su * b.fwdZ;
      const wMag = Math.max(1e-5, Math.hypot(wx, wz));
      return {
        hasInput: true,
        mag: clampedMag,
        x: wx / wMag,
        z: wz / wMag,
      };
    }

    return { hasInput: false, mag: 0, x: 0, z: 0 };
  };

  const getAimVector = (actor?: SimPlayer) => {
    const dir = getScreenDirectionalInput();
    if (dir.hasInput) {
      return { x: dir.x, z: dir.z, angle: Math.atan2(dir.x, dir.z), hasInput: true };
    }
    // Fall back to player's facing direction only when no direction input is pressed
    if (actor) {
      const nx = Math.sin(actor.facing);
      const nz = Math.cos(actor.facing);
      return { x: nx, z: nz, angle: actor.facing, hasInput: false };
    }
    return { x: 1, z: 0, angle: Math.PI / 2, hasInput: false };
  };

  const findBestPassTarget = (
    passer: SimPlayer,
    aimX: number,
    aimZ: number,
    isThrough: boolean,
    charge: number
  ): SimPlayer | null => {
    let best: SimPlayer | null = null;
    let bestScore = -Infinity;
    const normCharge = THREE.MathUtils.clamp((charge - 0.3) / 0.7, 0, 1);
    const idealDist = isThrough ? 15 + normCharge * 25 : 10 + normCharge * 24;

    simRef.current.userTeam.forEach((mate) => {
      if (mate === passer || mate.role === 'GK') return;
      const dx = mate.x - passer.x;
      const dz = mate.z - passer.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.75) return;

      const dirDot = (dx / dist) * aimX + (dz / dist) * aimZ;
      // 70-degree cone filter (cos 70° ≈ 0.34)
      if (dirDot < 0.34) return;

      // Prioritize alignment first, distance match to button hold duration second, plus runner lead bonus for Incisive Pass
      const alignmentScore = dirDot * 14.0;
      const distScore = -Math.abs(dist - idealDist) * 0.08;
      const hasIncisive = isThrough && getPlayStyleTier(passer.playStyles, 'incisive_pass') !== 'none';
      const runnerBonus =
        hasIncisive &&
        mate.x > passer.x + 2 &&
        (mate.role === 'FWD' || mate.positionLabel === 'CAM')
          ? 4.2
          : 0;
      const sc = alignmentScore + distScore + runnerBonus;
      if (sc > bestScore) {
        bestScore = sc;
        best = mate;
      }
    });
    return best;
  };

  // Resolve up to 7 bench players from My Club (falling back to top unused inventory if bench slots are unconfigured)
  const resolveBench = (): HalftimeBenchSlot[] => {
    const slottedBench = Array.from({ length: BENCH_SLOT_COUNT }, (_, idx) => squad.bench?.[idx] ?? null)
      .filter((id): id is string => Boolean(id));

    const toBenchSlot = (inv: InventoryItem): HalftimeBenchSlot | null => {
      const p = ALL_PLAYERS_CATALOG.find((item) => item.id === inv.playerId);
      if (!p) return null;
      const ranked = getRankedPlayer(p, inv.rank ?? 0, inv.level);
      return {
        key: inv.instanceId,
        name: p.shortName,
        position: p.position,
        role: getPositionCategory(p.position),
        ovr: ranked.ovr,
        pace: ranked.pace,
        shooting: ranked.shooting,
        passing: ranked.passing,
        stamina: 100,
        subbedOff: false,
        playStyles: getPlayerPlayStyles(p, inv.playstyleLevels ?? squad.lineupPlaystyleLevels?.[inv.instanceId]),
      };
    };

    const resolvedFromBench = slottedBench
      .map((instId) => userInventory.find((i) => i.instanceId === instId))
      .filter((inv): inv is NonNullable<typeof inv> => Boolean(inv))
      .map(toBenchSlot)
      .filter((item): item is HalftimeBenchSlot => Boolean(item));

    if (resolvedFromBench.length > 0) {
      return resolvedFromBench;
    }

    const activeIds = new Set(Object.values(squad.positions).filter(Boolean) as string[]);
    return userInventory
      .filter((inv) => !activeIds.has(inv.instanceId))
      .map(toBenchSlot)
      .filter((item): item is HalftimeBenchSlot => Boolean(item))
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, BENCH_SLOT_COUNT);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect Software WebGL
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer Setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Scene, Fog & Studio Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    scene.fog = new THREE.FogExp2(0x060b16, 0.0028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // 4. Elevated Tele Broadcast Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    const camera = new THREE.PerspectiveCamera(46, aspect, 0.5, 480);
    camera.position.set(0, 26, 35);
    camera.lookAt(0, 0, 0);

    // 5. Stadium Lighting Rig (Warm Key + Cool Hemisphere)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f291e, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.8);
    sunLight.position.set(22, 46, 28);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -62;
    sunLight.shadow.camera.right = 62;
    sunLight.shadow.camera.top = 42;
    sunLight.shadow.camera.bottom = -42;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-28, 30, -34);
    scene.add(rimLight);

    // 6. Build 3D Stadium & Ball
    const stadium = buildStadium(renderer);
    scene.add(stadium.group);

    const ballMesh = createBallMesh();
    scene.add(ballMesh);

    // Power Shot Glowing Trail Pool (zero per-frame allocations)
    const POWER_TRAIL_COUNT = 16;
    const trailGeo = new THREE.SphereGeometry(0.36, 10, 10);
    const auraGeo = new THREE.SphereGeometry(0.68, 12, 12);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const powerAuraMesh = new THREE.Mesh(auraGeo, auraMat);
    powerAuraMesh.visible = false;
    scene.add(powerAuraMesh);

    const powerTrailGroup = new THREE.Group();
    powerTrailGroup.visible = false;
    scene.add(powerTrailGroup);

    const trailMeshes: THREE.Mesh[] = [];
    const trailMats: THREE.MeshBasicMaterial[] = [];
    const fireTrailColors: THREE.Color[] = [];
    const cyanTrailColors: THREE.Color[] = [];
    const trailHistory: Array<{ x: number; y: number; z: number }> = [];
    const tmpColor = new THREE.Color();
    for (let i = 0; i < POWER_TRAIL_COUNT; i++) {
      const t = i / (POWER_TRAIL_COUNT - 1);
      tmpColor.setHex(0xfef9c3).lerp(new THREE.Color(t < 0.45 ? 0xf59e0b : 0xef4444), t);
      fireTrailColors.push(tmpColor.clone());
      tmpColor.setHex(0xcffafe).lerp(new THREE.Color(t < 0.45 ? 0x06b6d4 : 0x3b82f6), t);
      cyanTrailColors.push(tmpColor.clone());
      const mat = new THREE.MeshBasicMaterial({
        color: fireTrailColors[i].clone(),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      powerTrailGroup.add(mesh);
      trailMeshes.push(mesh);
      trailMats.push(mat);
      trailHistory.push({ x: 0, y: 0.45, z: 0 });
    }
    let activeTrailMode: 'fire' | 'cyan' = 'fire';
    let lastTrailTimer = 0;

    const aimArrow = createAimChevronArrow();
    scene.add(aimArrow.group);

    const targetRing = createTargetTeammateRing();
    scene.add(targetRing.group);

    const pressRing = createPressRing();
    scene.add(pressRing.group);

    const runArrowA = createRunArrow();
    const runArrowB = createRunArrow();
    scene.add(runArrowA.group);
    scene.add(runArrowB.group);

    const tricksterBurst = createTricksterFlairBurst();
    const bruiserWave = createBruiserShockwave();
    const speedLines = createSpeedLinesEffect();
    const calloutPool = createPlayStyleCalloutPool();
    scene.add(tricksterBurst.group);
    scene.add(bruiserWave.group);
    scene.add(speedLines.group);
    scene.add(calloutPool.group);

    playStyleFxRef.current = {
      triggerTrickster: (x, z, isGold) => tricksterBurst.trigger(x, z, isGold),
      triggerBruiser: (x, z, isGold) => bruiserWave.trigger(x, z, isGold),
      triggerCallout: (key, x, z) => calloutPool.trigger(key, x, z),
    };

    let simElapsed = 0;

    // Pre-allocated zero-GC buffers for per-frame off-ball AI targets (max 11 per team)
    const userAiTargetsX = new Float64Array(11);
    const userAiTargetsZ = new Float64Array(11);
    const userAiSprint = new Uint8Array(11);
    const oppAiTargetsX = new Float64Array(11);
    const oppAiTargetsZ = new Float64Array(11);
    const oppAiSprint = new Uint8Array(11);

    const aiMetaOut = {
      pressIdx: -1,
      runner1Idx: -1,
      runner1Angle: 0,
      runner2Idx: -1,
      runner2Angle: 0,
    };

    // 7. Spawn 11v11 Teams from Active My Club Squad (or Online Opponent Lineup)
    const localSpecs: MatchPlayerSpec[] = resolveSquadLineup(squad, userInventory, ALL_PLAYERS_CATALOG);
    const mirrorSpecs = (specs: MatchPlayerSpec[]): MatchPlayerSpec[] =>
      specs.map((sp) => ({ ...sp, hx: -sp.hx, hz: -sp.hz }));

    const aiOpponentFormation =
      ALL_FORMATIONS[Math.floor(Math.random() * ALL_FORMATIONS.length)]?.id || '4-3-3';
    const defaultOppSpecs: MatchPlayerSpec[] =
      christmasRef.current?.kind === 'match'
        ? buildWinterAllStarsLineup()
        : buildAiOpponentLineup(aiOpponentFormation);

    const userSpecs: MatchPlayerSpec[] =
      isOnlineGuest && onlineConfig?.opponentLineup?.length === 11
        ? onlineConfig.opponentLineup
        : localSpecs;

    const oppSpecs: MatchPlayerSpec[] =
      isOnlineGuest
        ? mirrorSpecs(localSpecs)
        : isOnlineHost && onlineConfig?.opponentLineup?.length === 11
          ? mirrorSpecs(onlineConfig.opponentLineup)
          : !christmasRef.current && customOpponent?.lineup?.length === 11
            ? mirrorSpecs(customOpponent.lineup)
            : defaultOppSpecs;

    const isWinterBadgeActive =
      equippedBadgeId === 'winter_badge' && Date.now() < BADGE_STORE_EXPIRES_AT;
    const isCustomOppWinterBadgeActive =
      !isOnlineHost &&
      !isOnlineGuest &&
      !christmasRef.current &&
      customOpponent?.badgeId === 'winter_badge' &&
      Date.now() < BADGE_STORE_EXPIRES_AT;
    const userTeamOvrBoost = !isOnlineGuest && isWinterBadgeActive ? 2 : 0;
    const userTeamPaceBoost = !isOnlineGuest && isWinterBadgeActive ? 4 : 0;
    const userTeamDribbleBoost = !isOnlineGuest && isWinterBadgeActive ? 3 : 0;
    const oppTeamOvrBoost =
      (isOnlineGuest && isWinterBadgeActive) || isCustomOppWinterBadgeActive ? 2 : 0;
    const oppTeamPaceBoost =
      (isOnlineGuest && isWinterBadgeActive) || isCustomOppWinterBadgeActive ? 4 : 0;
    const oppTeamDribbleBoost =
      (isOnlineGuest && isWinterBadgeActive) || isCustomOppWinterBadgeActive ? 3 : 0;

    const sim = simRef.current;
    sim.userTeam = userSpecs.map((sp, i) => {
      const rig = createPlayerRig(sp.name, sp.ovr, true, sp.role === 'GK');
      rig.group.position.set(sp.hx, 0, sp.hz);
      scene.add(rig.group);
      return {
        id: `u_${i}`,
        role: sp.role,
        positionLabel: sp.slotLabel,
        name: sp.name,
        ovr: sp.ovr + userTeamOvrBoost,
        pace: sp.pace + userTeamPaceBoost,
        dribbling: 90 + userTeamDribbleBoost,
        shooting: sp.shooting,
        passing: sp.passing,
        stamina: 100,
        isSubbedIn: false,
        isUser: true,
        x: sp.hx,
        z: sp.hz,
        vx: 0,
        vz: 0,
        homeX: sp.hx,
        homeZ: sp.hz,
        facing: Math.PI / 2,
        rig,
        rouletteTimer: 0,
        tackleTimer: 0,
        diveTimer: 0,
        diveDuration: 0.75,
        diveDir: 1,
        diveTargetZ: 0,
        diveHeight: 1.0,
        gkHoldTimer: 0,
        gkReactTimer: 0,
        gkPendingDive: false,
        gkTrackedShotId: 0,
        switchMomentumTimer: 0,
        pickupCooldown: 0,
        skillMoveType: 'none',
        skillMoveTimer: 0,
        skillMoveDuration: 0,
        skillDodgeTimer: 0,
        skillDirX: 1,
        skillDirZ: 0,
        skillSide: 1,
        standTackleCooldown: 0,
        aiPassCooldown: 0,
        aiRunSign: i % 2 === 0 ? 1 : -1,
        playStyles: sp.playStyles ?? getPlayerPlayStyles({ shortName: sp.name, position: sp.slotLabel, role: sp.role, ovr: sp.ovr, pace: sp.pace, shooting: sp.shooting, passing: sp.passing }),
        ankleBrokenTimer: 0,
        rapidBurstTimer: 0,
        rapidWasSprinting: false,
        bruiserCd: 0,
      };
    });

    sim.oppTeam = oppSpecs.map((sp, i) => {
      const rig = createPlayerRig(sp.name, sp.ovr, false, sp.role === 'GK');
      rig.group.position.set(sp.hx, 0, sp.hz);
      scene.add(rig.group);
      return {
        id: `o_${i}`,
        role: sp.role,
        positionLabel: sp.slotLabel,
        name: sp.name,
        ovr: sp.ovr + oppTeamOvrBoost,
        pace: sp.pace + oppTeamPaceBoost,
        dribbling: 90 + oppTeamDribbleBoost,
        shooting: sp.shooting,
        passing: sp.passing,
        stamina: 100,
        isSubbedIn: false,
        isUser: false,
        x: sp.hx,
        z: sp.hz,
        vx: 0,
        vz: 0,
        homeX: sp.hx,
        homeZ: sp.hz,
        facing: -Math.PI / 2,
        rig,
        rouletteTimer: 0,
        tackleTimer: 0,
        diveTimer: 0,
        diveDuration: 0.75,
        diveDir: 1,
        diveTargetZ: 0,
        diveHeight: 1.0,
        gkHoldTimer: 0,
        gkReactTimer: 0,
        gkPendingDive: false,
        gkTrackedShotId: 0,
        switchMomentumTimer: 0,
        pickupCooldown: 0,
        skillMoveType: 'none',
        skillMoveTimer: 0,
        skillMoveDuration: 0,
        skillDodgeTimer: 0,
        skillDirX: -1,
        skillDirZ: 0,
        skillSide: 1,
        standTackleCooldown: 0,
        aiPassCooldown: 0,
        aiRunSign: i % 2 === 0 ? 1 : -1,
        playStyles: sp.playStyles ?? getPlayerPlayStyles({ shortName: sp.name, position: sp.slotLabel, role: sp.role, ovr: sp.ovr, pace: sp.pace, shooting: sp.shooting, passing: sp.passing }),
        ankleBrokenTimer: 0,
        rapidBurstTimer: 0,
        rapidWasSprinting: false,
        bruiserCd: 0,
      };
    });

    const resetPlayersForKickoffFormation = () => {
      sim.powerShotWindup.active = false;
      sim.awayPowerShotWindup.active = false;
      sim.powerTrailTimer = 0;
      sim.ball.dipAccel = 0;
      sim.ball.trailMode = 'fire';
      sim.rainbowProtectTimer = 0;
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.awayPassTargetLockTimer = 0;
      sim.awayLockedReceiverId = null;
      sim.crossTargetId = null;
      sim.setPiece.active = false;

      sim.userTeam.forEach((p) => {
        p.x = Math.min(-2.2, p.homeX);
        p.z = p.homeZ;
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.switchMomentumTimer = 0;
        p.pickupCooldown = 0;
        p.tackleTimer = 0;
        p.rouletteTimer = 0;
        p.skillMoveType = 'none';
        p.skillMoveTimer = 0;
        p.skillDodgeTimer = 0;
        p.ankleBrokenTimer = 0;
        p.rapidBurstTimer = 0;
        p.rapidWasSprinting = false;
        p.bruiserCd = 0;
        p.facing = Math.PI / 2;
        p.rig.group.position.set(p.x, 0, p.z);
      });
      sim.oppTeam.forEach((p) => {
        p.x = Math.max(2.2, p.homeX);
        p.z = p.homeZ;
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.switchMomentumTimer = 0;
        p.pickupCooldown = 0;
        p.tackleTimer = 0;
        p.rouletteTimer = 0;
        p.skillMoveType = 'none';
        p.skillMoveTimer = 0;
        p.skillDodgeTimer = 0;
        p.ankleBrokenTimer = 0;
        p.rapidBurstTimer = 0;
        p.rapidWasSprinting = false;
        p.bruiserCd = 0;
        p.facing = -Math.PI / 2;
        p.rig.group.position.set(p.x, 0, p.z);
      });
    };

    const setupKickoff = (isUserKickoff: boolean, isHalftime = false) => {
      sim.ball.x = 0;
      sim.ball.y = 0.45;
      sim.ball.z = 0;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.curveZ = 0;
      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.1;

      resetPlayersForKickoffFormation();

      const findPrimaryStriker = (team: SimPlayer[]) =>
        team.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
        team.find((p) => p.role === 'FWD') ||
        team[9] ||
        team[1];
      const userStriker = findPrimaryStriker(sim.userTeam);
      const oppStriker = findPrimaryStriker(sim.oppTeam);

      if (isUserKickoff && userStriker) {
        userStriker.x = -1.15;
        userStriker.z = 0;
        userStriker.facing = Math.PI / 2;
        userStriker.rig.group.position.set(userStriker.x, 0, userStriker.z);
        if (oppStriker) {
          oppStriker.x = 7.5;
          oppStriker.z = 0;
          oppStriker.rig.group.position.set(oppStriker.x, 0, oppStriker.z);
        }
        syncActivePlayer(userStriker);
        setHasPossession(true);
        const koTitle = 'PRESS PASS TO KICK OFF';
        const koSub = 'J / Pass button or C / Q to launch';
        hudSyncRef.current.phaseTitle = koTitle;
        hudSyncRef.current.phaseSubtitle = koSub;
        setPhasePrompt({
          title: koTitle,
          subtitle: koSub,
        });
      } else if (oppStriker) {
        oppStriker.x = 1.15;
        oppStriker.z = 0;
        oppStriker.facing = -Math.PI / 2;
        oppStriker.rig.group.position.set(oppStriker.x, 0, oppStriker.z);
        const oppIdx = sim.oppTeam.indexOf(oppStriker);
        if (oppIdx >= 0) sim.awayControlledIndex = oppIdx;
        if (userStriker) {
          userStriker.x = -7.5;
          userStriker.z = 0;
          userStriker.rig.group.position.set(userStriker.x, 0, userStriker.z);
          syncActivePlayer(userStriker);
        }
        setHasPossession(false);
        const oppKoTitle = isOnlineHost
          ? isHalftime
            ? '2ND HALF · OPPONENT KICKOFF'
            : 'OPPONENT KICKOFF'
          : isHalftime
            ? '2ND HALF · AI KICKOFF'
            : 'AI KICKOFF';
        const oppKoSub = isOnlineHost
          ? 'Waiting for opponent kickoff'
          : 'Defend the restart';
        hudSyncRef.current.phaseTitle = oppKoTitle;
        hudSyncRef.current.phaseSubtitle = oppKoSub;
        setPhasePrompt({
          title: oppKoTitle,
          subtitle: oppKoSub,
        });
      }

      sim.kickoffTeam = isUserKickoff ? 'home' : 'away';
      sim.matchPhase = 'KICKOFF_WAIT';
      sim.kickoffState = {
        isUserTeam: isUserKickoff,
        timer: isUserKickoff ? 0 : 1.5,
        isHalftime,
      };
    };

    const startSecondHalfKickoff = (aiSubNames: string[] = []) => {
      resetPlayersForKickoffFormation();

      const findPrimaryStriker = (team: SimPlayer[]) =>
        team.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
        team.find((p) => p.role === 'FWD') ||
        team[9] ||
        team[1];
      const userStriker = findPrimaryStriker(sim.userTeam);
      const oppStriker = findPrimaryStriker(sim.oppTeam);

      if (userStriker) {
        userStriker.x = -7.5;
        userStriker.z = 0;
        userStriker.facing = Math.PI / 2;
        userStriker.rig.group.position.set(userStriker.x, 0, userStriker.z);
        syncActivePlayer(userStriker);
      }

      if (oppStriker) {
        // Place striker 1.05u right of center facing -X so dribbled ball sits at exact (0, 0.45, 0)
        oppStriker.x = 1.05;
        oppStriker.z = 0;
        oppStriker.facing = -Math.PI / 2;
        oppStriker.rig.group.position.set(oppStriker.x, 0, oppStriker.z);
        const oppIdx = sim.oppTeam.indexOf(oppStriker);
        if (oppIdx >= 0) sim.awayControlledIndex = oppIdx;
      }

      sim.ball.x = 0;
      sim.ball.y = 0.45;
      sim.ball.z = 0;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.curveZ = 0;
      sim.ball.owner = oppStriker || null;
      sim.ball.pickupCooldown = 0.22;
      sim.ball.lastTouchIsUser = false;
      sim.ball.lastTouchName = oppStriker?.name || 'Striker';
      ballMesh.position.set(0, 0, 0);

      sim.halftimeTriggered = true;
      sim.halftimeTimer = 0;
      sim.kickoffTeam = 'away';
      sim.kickoffBannerTimer = 2.0;
      sim.matchPhase = 'PLAYING';
      sim.kickoffState = {
        isUserTeam: false,
        timer: 0,
        isHalftime: true,
      };
      setHasPossession(false);

      const title = '2ND HALF · KICKOFF';
      const subtitle = isOnlineHost
        ? `${onlineRef.current?.opponentUsername || 'Opponent'} kickoff`
        : aiSubNames.length > 0
          ? `AI Subs: ${aiSubNames.join(', ')} · Live`
          : 'Away kickoff · Live';

      hudSyncRef.current.banner = null;
      hudSyncRef.current.phaseTitle = title;
      hudSyncRef.current.phaseSubtitle = subtitle;
      setChanceBanner(null);
      setPhasePrompt({ title, subtitle });
    };

    secondHalfKickoffRef.current = (aiSubNames: string[]) => {
      startSecondHalfKickoff(aiSubNames);
    };

    const setupGoalKick = (isUserTeam: boolean, exitZ: number) => {
      const halfLen = PITCH_LENGTH / 2 - 1.2; // 50.8
      const sideSign = isUserTeam ? -1 : 1;
      const spotX = sideSign * (halfLen - 5.2); // 6-yard box corner (±45.6)
      const spotZ = exitZ >= 0 ? 7.6 : -7.6;

      sim.ball.owner = null;
      sim.ball.x = spotX;
      sim.ball.y = 0.45;
      sim.ball.z = spotZ;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.curveZ = 0;
      sim.ball.pickupCooldown = 0.1;
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.crossTargetId = null;
      sim.setPiece.active = false;

      const gkTeam = isUserTeam ? sim.userTeam : sim.oppTeam;
      const gk = gkTeam.find((p) => p.role === 'GK') || gkTeam[0];

      // Clear all outfield players outside the penalty box (|x| < 33.5 or |z| > 19.5)
      [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.pickupCooldown = 0;
        if (p === gk) return;
        if (p.role === 'GK') {
          p.x = p.isUser ? -50.2 : 50.2;
          p.z = 0;
          return;
        }
        // Place outfield players cleanly outside the active penalty box
        if (isUserTeam) {
          p.x = p.isUser
            ? THREE.MathUtils.clamp(Math.max(-31, p.homeX + 10), -32, 24)
            : THREE.MathUtils.clamp(Math.max(-29, p.homeX), -29, 36);
        } else {
          p.x = !p.isUser
            ? THREE.MathUtils.clamp(Math.min(31, p.homeX - 10), -24, 32)
            : THREE.MathUtils.clamp(Math.min(29, p.homeX), -36, 29);
        }
        if (Math.abs(p.x - sideSign * halfLen) < 17.5 && Math.abs(p.z) < 19.5) {
          p.x = sideSign * (halfLen - 18.2);
        }
        p.facing = isUserTeam ? Math.PI / 2 : -Math.PI / 2;
      });

      const defaultAim = isUserTeam ? Math.PI / 2 : -Math.PI / 2;
      if (gk) {
        gk.x = spotX - Math.sin(defaultAim) * 1.15;
        gk.z = spotZ - Math.cos(defaultAim) * 1.15;
        gk.facing = defaultAim;
      }

      sim.matchPhase = 'GOAL_KICK_WAIT';
      sim.goalKickState = {
        isUserTeam,
        spotX,
        spotZ,
        aimAngle: defaultAim,
        aiTimer: 1.2,
      };
      setHasPossession(isUserTeam);
      setChanceBanner(null);
      const gkPrompt = isUserTeam
        ? {
            title: 'GOAL KICK',
            subtitle: 'Aim ←/→ · Pass (J), Cross (C/Q/↑Pass), or Shoot (Space)',
          }
        : {
            title: 'OPPONENT GOAL KICK',
            subtitle: 'Preparing restart...',
          };
      hudSyncRef.current.phaseTitle = gkPrompt.title;
      hudSyncRef.current.phaseSubtitle = gkPrompt.subtitle;
      setPhasePrompt(gkPrompt);
    };

    const setupVSAChance = () => {
      // Exact OVR-difference Chance Quality Odds against opponent OVR
      const oppOvrVal = onlineVsaRef.current?.opponentOvr ?? 121;
      const odds = getVsaChanceOdds(teamOvr, oppOvrVal);
      const roll = Math.random() * 100;
      const chanceType: 'GREAT' | 'GOOD' | 'BASIC' =
        roll < odds.great ? 'GREAT' : roll < odds.great + odds.good ? 'GOOD' : 'BASIC';

      if (chanceType === 'GREAT') {
        setChanceBanner('GREAT CHANCE!');
      } else if (chanceType === 'GOOD') {
        setChanceBanner('GOOD CHANCE');
      } else {
        setChanceBanner('BASIC CHANCE');
      }
      window.setTimeout(() => setChanceBanner(null), 1300);

      // Position attackers & defenders to match exact VSA chance scenario
      sim.userTeam.forEach((p, idx) => {
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.switchMomentumTimer = 0;
        p.pickupCooldown = 0;
        if (p.role === 'GK') {
          p.x = -50.2;
          p.z = 0;
        } else if (chanceType === 'GREAT') {
          // Great Chance: 1v1 or 2v1 inside/near the penalty box
          if (idx === 9) {
            p.x = 32;
            p.z = -1.5;
          } else if (p.role === 'FWD') {
            p.x = idx === 8 ? 30.5 : 27;
            p.z = idx === 8 ? 8.5 : -13;
          } else if (p.role === 'MID') {
            p.x = 18;
            p.z = p.homeZ * 0.65;
          } else {
            p.x = 6;
            p.z = p.homeZ * 0.75;
          }
        } else if (chanceType === 'GOOD') {
          // Good Chance: 3v3 build-up 25-30m from goal with overlapping attacker
          if (idx === 9) {
            p.x = 24;
            p.z = -0.5;
          } else if (p.role === 'FWD') {
            p.x = idx === 8 ? 25.5 : 22.5;
            p.z = idx === 8 ? -12 : 12.5;
          } else if (p.role === 'MID') {
            p.x = idx === 5 ? 11 : 17;
            p.z = p.homeZ * 0.7;
          } else {
            p.x = 3;
            p.z = p.homeZ * 0.8;
          }
        } else {
          // Basic Chance: Counter-attack from near midfield (45m out)
          if (idx === 9) {
            p.x = 6;
            p.z = 0;
          } else if (p.role === 'FWD') {
            p.x = 8.5;
            p.z = idx === 8 ? -13 : 13;
          } else if (p.role === 'MID') {
            p.x = idx === 5 ? -4 : 2;
            p.z = p.homeZ * 0.75;
          } else {
            p.x = -10;
            p.z = p.homeZ * 0.85;
          }
        }
        p.vx = 0;
        p.vz = 0;
        p.facing = Math.PI / 2;
      });

      sim.oppTeam.forEach((p, idx) => {
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.switchMomentumTimer = 0;
        p.pickupCooldown = 0;
        if (p.role === 'GK') {
          p.x = 50.2;
          p.z = 0;
        } else if (chanceType === 'GREAT') {
          // 1v1 / 2v1 -> 1 central defender tracking beside/slightly ahead, others out of play
          if (idx === 2) {
            p.x = 35.5;
            p.z = 7.5;
          } else if (idx === 3) {
            p.x = 32;
            p.z = -14;
          } else {
            p.x = -18;
            p.z = p.homeZ * 0.8;
          }
        } else if (chanceType === 'GOOD') {
          // 3v3 -> 3 defenders defending the 25-30m zone
          if (idx === 1 || idx === 2 || idx === 3) {
            p.x = idx === 2 ? 35 : 33;
            p.z = idx === 1 ? -10 : idx === 2 ? 1.5 : 11;
          } else {
            p.x = -16;
            p.z = p.homeZ * 0.8;
          }
        } else {
          // Basic -> 4 defenders back in organized shape (21-26m) + midfield screen
          if (p.role === 'DEF') {
            p.x = idx === 2 || idx === 3 ? 25.5 : 22.5;
            p.z = idx === 1 ? -14 : idx === 2 ? -4.5 : idx === 3 ? 4.5 : 14;
          } else if (p.role === 'MID') {
            p.x = 13.5;
            p.z = p.homeZ * 0.75;
          } else {
            p.x = -18;
            p.z = p.homeZ * 0.7;
          }
        }
        p.vx = 0;
        p.vz = 0;
        p.facing = -Math.PI / 2;
      });

      const starterForward =
        sim.userTeam.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
        sim.userTeam.find((p) => p.role === 'FWD') ||
        sim.userTeam[9] ||
        sim.userTeam[1];
      syncActivePlayer(starterForward);
      sim.matchPhase = 'PLAYING';
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.crossTargetId = null;
      sim.autoSwitchCheckTimer = 0;
      sim.vsaResetTimer = 0;
      sim.ball.owner = starterForward;
      sim.ball.x = starterForward.x + 0.9;
      sim.ball.y = 0.45;
      sim.ball.z = starterForward.z;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.curveZ = 0;
      sim.ball.pickupCooldown = 0.25;
      sim.vsaTurnIdleTimer = 0;
      setPhasePrompt(null);
      setHasPossession(true);
    };

    const queueVSATurnReset = (bannerText: string, delaySec = 0.85) => {
      if (modeRef.current !== 'vs_attack' || sim.vsaResetTimer > 0 || sim.goalResetTimer > 0) return;
      sim.vsaResetTimer = delaySec;
      sim.vsaTurnIdleTimer = 0;
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.crossTargetId = null;
      setChanceBanner(bannerText);
    };

    const setupChristmasSkillAttempt = (attemptNum: number) => {
      const challenge = christmasRef.current;
      if (!challenge || challenge.kind !== 'skill') return;
      const skillId = challenge.skillGameId ?? 'shoot_1v1';
      sim.matchPhase = 'PLAYING';
      sim.xmas.skillResetTimer = 0;
      sim.xmas.skillPassDone = false;
      sim.xmas.skillPassFailNotice = false;
      sim.xmas.skillShotFired = false;
      sim.xmas.skillWaveTimer = 0;
      sim.xmas.skillWallIds = [];
      sim.xmas.skillActiveUserIds = [];
      sim.xmas.skillActiveOppIds = [];
      sim.powerShotWindup.active = false;
      sim.powerTrailTimer = 0;
      sim.crossTargetId = null;
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.setPiece.active = false;

      // Park all players neatly at far touchline initially so skill drills are crystal clear
      sim.userTeam.forEach((p, idx) => {
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.pickupCooldown = 0;
        p.tackleTimer = 0;
        p.rouletteTimer = 0;
        p.skillMoveType = 'none';
        p.skillMoveTimer = 0;
        p.ankleBrokenTimer = 0;
        p.x = -46;
        p.z = -31 + idx * 0.4;
        p.facing = Math.PI / 2;
        p.rig.group.position.set(p.x, 0, p.z);
      });
      sim.oppTeam.forEach((p, idx) => {
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.pickupCooldown = 0;
        p.tackleTimer = 0;
        p.rouletteTimer = 0;
        p.skillMoveType = 'none';
        p.skillMoveTimer = 0;
        p.ankleBrokenTimer = 0;
        p.x = -46;
        p.z = 31 - idx * 0.4;
        p.facing = -Math.PI / 2;
        p.rig.group.position.set(p.x, 0, p.z);
      });

      const primaryFwd =
        sim.userTeam.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
        sim.userTeam.find((p) => p.role === 'FWD') ||
        sim.userTeam[9] ||
        sim.userTeam[1];
      const secondFwd =
        sim.userTeam.find((p) => p !== primaryFwd && p.role === 'FWD') ||
        sim.userTeam.find((p) => p !== primaryFwd && p.role !== 'GK') ||
        sim.userTeam[8] ||
        sim.userTeam[2];
      const oppGk = sim.oppTeam.find((p) => p.role === 'GK') || sim.oppTeam[0];

      if (oppGk) {
        oppGk.x = 50.2;
        oppGk.z = 0;
        oppGk.facing = -Math.PI / 2;
        oppGk.rig.group.position.set(oppGk.x, 0, oppGk.z);
        sim.xmas.skillActiveOppIds.push(oppGk.id);
      }

      if (skillId === 'shoot_1v1') {
        const startZ = (Math.random() - 0.5) * 10;
        primaryFwd.x = 28.8; // 22m from goal line (50.8)
        primaryFwd.z = startZ;
        primaryFwd.facing = Math.PI / 2;
        primaryFwd.rig.group.position.set(primaryFwd.x, 0, primaryFwd.z);
        sim.xmas.skillActiveUserIds = [primaryFwd.id];
        syncActivePlayer(primaryFwd);
        sim.ball.owner = primaryFwd;
        sim.ball.x = primaryFwd.x + 1.05;
        sim.ball.y = 0.45;
        sim.ball.z = primaryFwd.z;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.curveZ = 0;
        sim.ball.lastTouchIsUser = true;
        sim.ball.lastTouchName = primaryFwd.name;
        setHasPossession(true);
        setPhasePrompt({
          title: `1V1 VS KEEPER · ATTEMPT ${attemptNum}/${sim.xmas.skillMaxAttempts}`,
          subtitle: `Beat the keeper and score (${scoreRef.current.user}/${sim.xmas.skillTargetGoals} goals needed)`,
        });
      } else if (skillId === 'pass_2v1') {
        primaryFwd.x = 21.5;
        primaryFwd.z = -7.5;
        primaryFwd.facing = Math.PI / 2;
        primaryFwd.rig.group.position.set(primaryFwd.x, 0, primaryFwd.z);

        secondFwd.x = 22.5;
        secondFwd.z = 8.2;
        secondFwd.facing = Math.PI / 2;
        secondFwd.rig.group.position.set(secondFwd.x, 0, secondFwd.z);

        const oppDef =
          sim.oppTeam.find((p) => p.role === 'DEF' && p.positionLabel === 'CB') ||
          sim.oppTeam.find((p) => p.role === 'DEF') ||
          sim.oppTeam[2];
        if (oppDef) {
          oppDef.x = 34.5;
          oppDef.z = 0.5;
          oppDef.facing = -Math.PI / 2;
          oppDef.rig.group.position.set(oppDef.x, 0, oppDef.z);
          sim.xmas.skillActiveOppIds.push(oppDef.id);
        }

        sim.xmas.skillActiveUserIds = [primaryFwd.id, secondFwd.id];
        syncActivePlayer(primaryFwd);
        sim.ball.owner = primaryFwd;
        sim.ball.x = primaryFwd.x + 1.05;
        sim.ball.y = 0.45;
        sim.ball.z = primaryFwd.z;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.curveZ = 0;
        sim.ball.lastTouchIsUser = true;
        sim.ball.lastTouchName = primaryFwd.name;
        setHasPossession(true);
        setPhasePrompt({
          title: `2V1 PASSING · WAVE ${attemptNum}/${sim.xmas.skillMaxAttempts}`,
          subtitle: `Complete at least 1 pass before scoring (${scoreRef.current.user}/${sim.xmas.skillTargetGoals} needed)`,
        });
      } else {
        // 'free_kick': dead ball 19m–24m from goal over a 3-man wall
        const distFromGoal = 19 + Math.random() * 5;
        const spotX = 50.8 - distFromGoal;
        const spotZ = (Math.random() - 0.5) * 14;
        sim.xmas.fkSpotX = spotX;
        sim.xmas.fkSpotZ = spotZ;

        const toGoalX = 50.8 - spotX;
        const toGoalZ = -spotZ;
        const toGoalDist = Math.max(1, Math.hypot(toGoalX, toGoalZ));
        const ux = toGoalX / toGoalDist;
        const uz = toGoalZ / toGoalDist;
        const latX = -uz;
        const latZ = ux;

        primaryFwd.x = spotX - ux * 1.1;
        primaryFwd.z = spotZ - uz * 1.1;
        primaryFwd.facing = Math.atan2(ux, uz);
        primaryFwd.rig.group.position.set(primaryFwd.x, 0, primaryFwd.z);
        sim.xmas.skillActiveUserIds = [primaryFwd.id];

        // 3-man defensive wall 9.15m in front of ball
        const wallDefs = sim.oppTeam.filter((p) => p.role !== 'GK').slice(0, 3);
        const offsets = [-1.05, 0, 1.05];
        wallDefs.forEach((wd, wIdx) => {
          wd.x = spotX + ux * 9.15 + latX * offsets[wIdx];
          wd.z = spotZ + uz * 9.15 + latZ * offsets[wIdx];
          wd.facing = Math.atan2(-ux, -uz);
          wd.rig.group.position.set(wd.x, 0, wd.z);
          sim.xmas.skillWallIds.push(wd.id);
          sim.xmas.skillActiveOppIds.push(wd.id);
        });

        if (oppGk) {
          oppGk.z = THREE.MathUtils.clamp(-Math.sign(spotZ || 1) * 1.35, -2.2, 2.2);
          oppGk.rig.group.position.set(oppGk.x, 0, oppGk.z);
        }

        syncActivePlayer(primaryFwd);
        sim.ball.owner = primaryFwd;
        sim.ball.x = spotX;
        sim.ball.y = 0.45;
        sim.ball.z = spotZ;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.curveZ = 0;
        sim.ball.lastTouchIsUser = true;
        sim.ball.lastTouchName = primaryFwd.name;
        setHasPossession(true);
        setPhasePrompt({
          title: `FREE KICK · KICK ${attemptNum}/${sim.xmas.skillMaxAttempts}`,
          subtitle: `Aim with Joystick/WASD & Shoot/Finesse over the 3-man wall (${scoreRef.current.user}/${sim.xmas.skillTargetGoals} needed)`,
        });
      }
      ballMesh.position.set(sim.ball.x, Math.max(0, sim.ball.y - 0.45), sim.ball.z);
    };

    const queueChristmasSkillAdvance = (bannerText: string, delaySec = 0.95) => {
      if (sim.xmas.skillResetTimer > 0) return;
      sim.xmas.skillResetTimer = delaySec;
      setChanceBanner(bannerText);
    };

    const finishChristmasSkillDrill = () => {
      endedRef.current = true;
      const finalU = scoreRef.current.user;
      const won = finalU >= sim.xmas.skillTargetGoals;
      const finalO = Math.max(0, sim.xmas.skillMaxAttempts - finalU);
      setMatchResult({ userScore: finalU, oppScore: finalO, won });
      setMatchState('ended');
      callbacksRef.current.onFinishMatch(finalU, finalO, won);
    };

    const initialOnlineState = onlineConfig?.initialState;
    if (christmasRef.current?.kind === 'skill') {
      setupChristmasSkillAttempt(1);
    } else if (modeRef.current === 'vs_attack') {
      setupVSAChance();
    } else if (initialOnlineState) {
      // Hydrate live scoreboard, clock, halftime state, ball, and all 22 players when rejoining mid-match
      scoreRef.current = {
        user: initialOnlineState.score?.home ?? 0,
        opp: initialOnlineState.score?.away ?? 0,
      };
      setScore({ ...scoreRef.current });

      const initClock = initialOnlineState.clock ?? 0;
      matchTimeRef.current = initClock;
      setMatchTime(initClock);
      sim.halftimeTriggered = initClock >= 45;

      if (initialOnlineState.stoppage?.active) {
        sim.stoppage = {
          active: true,
          half: initialOnlineState.stoppage.baseMinute === 45 ? 1 : 2,
          baseMinute: initialOnlineState.stoppage.baseMinute,
          addedMinutes: initialOnlineState.stoppage.addedMinutes,
          extraElapsed: initialOnlineState.stoppage.extraMinute,
          inAdvantage: initialOnlineState.stoppage.inAdvantage,
          defendingHoldTimer: 0,
        };
        hudSyncRef.current.stoppage = initialOnlineState.stoppage;
        setStoppageHud(initialOnlineState.stoppage);
      }

      sim.userTeam.forEach((p, idx) => {
        const sp = initialOnlineState.homePlayers?.[idx];
        if (!sp) return;
        p.x = sp.x;
        p.z = sp.z;
        p.vx = sp.vx;
        p.vz = sp.vz;
        p.facing = sp.f;
        p.stamina = typeof sp.st === 'number' ? sp.st : p.stamina;
        p.rig.group.position.set(p.x, 0, p.z);
      });
      sim.oppTeam.forEach((p, idx) => {
        const sp = initialOnlineState.awayPlayers?.[idx];
        if (!sp) return;
        p.x = sp.x;
        p.z = sp.z;
        p.vx = sp.vx;
        p.vz = sp.vz;
        p.facing = sp.f;
        p.stamina = typeof sp.st === 'number' ? sp.st : p.stamina;
        p.rig.group.position.set(p.x, 0, p.z);
      });

      const ib = initialOnlineState.ball;
      if (ib) {
        sim.ball.x = ib.x;
        sim.ball.y = ib.y;
        sim.ball.z = ib.z;
        sim.ball.vx = ib.vx;
        sim.ball.vy = ib.vy;
        sim.ball.vz = ib.vz;
        const allRec = [...sim.userTeam, ...sim.oppTeam];
        sim.ball.owner = ib.ownerId ? allRec.find((pl) => pl.id === ib.ownerId) || null : null;
        ballMesh.position.set(sim.ball.x, Math.max(0, sim.ball.y - 0.45), sim.ball.z);
      }

      sim.controlledIndex = THREE.MathUtils.clamp(initialOnlineState.ctrlHomeIdx ?? 9, 0, sim.userTeam.length - 1);
      sim.awayControlledIndex = THREE.MathUtils.clamp(initialOnlineState.ctrlAwayIdx ?? 9, 0, sim.oppTeam.length - 1);
      sim.kickoffTeam = initialOnlineState.kickoffTeam ?? null;

      if (isOnlineHost) {
        if (initialOnlineState.matchPhase === 'HALFTIME') {
          startSecondHalfKickoff();
        } else if (initialOnlineState.matchPhase === 'KICKOFF_WAIT') {
          sim.matchPhase = 'KICKOFF_WAIT';
          sim.kickoffState = {
            isUserTeam: initialOnlineState.kickoffTeam !== 'away',
            timer: 1.0,
            isHalftime: initClock >= 45,
          };
        } else {
          sim.matchPhase = 'PLAYING';
        }
        syncActivePlayer(sim.userTeam[sim.controlledIndex]);
        setHasPossession(Boolean(sim.ball.owner?.isUser));
      } else {
        const initOwnerId = initialOnlineState.ballOwnerId ?? initialOnlineState.ball?.ownerId ?? null;
        const initAtCenter = initialOnlineState.ball
          ? Math.hypot(initialOnlineState.ball.x, initialOnlineState.ball.z) <= 9.5
          : false;
        const guestAttackingInit =
          initialOnlineState.ballOwnerTeam === 'away' ||
          (initialOnlineState.kickoffTeam === 'away' && initAtCenter) ||
          Boolean(initOwnerId?.startsWith('o_'));

        if (guestAttackingInit && initOwnerId?.startsWith('o_')) {
          const ownerIdx = sim.oppTeam.findIndex((pl) => pl.id === initOwnerId);
          if (ownerIdx >= 0 && sim.oppTeam[ownerIdx].role !== 'GK') {
            sim.awayControlledIndex = ownerIdx;
          }
        }
        const guestCtrl = sim.oppTeam[sim.awayControlledIndex];
        if (guestCtrl) {
          activePlayerIdRef.current = guestCtrl.id;
          setActivePlayerId(guestCtrl.id);
        }
        setHasPossession(guestAttackingInit);
      }
    } else {
      if (initialScenarioMeta && initialScenarioMeta.startMinute >= 45) {
        sim.halftimeTriggered = true;
      }
      setupKickoff(true, false);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize listener
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Keyboard listeners for desktop convenience
    const onKeyDown = (e: KeyboardEvent) => {
      if (preMatchOverlayActiveRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') sim.keys.up = true;
      if (k === 's' || k === 'arrowdown') sim.keys.down = true;
      if (k === 'a' || k === 'arrowleft') sim.keys.left = true;
      if (k === 'd' || k === 'arrowright') sim.keys.right = true;
      if (k === 'shift' || k === 'l') sim.sprintHeld = true;
      if (k === '1' && !e.repeat) triggerSkillMove('rainbow');
      if (k === '2' && !e.repeat) triggerSkillMove('elastico');
      if (k === '3' && !e.repeat) triggerSkillMove('roulette');
      if (k === 'j' && !e.repeat && !sim.passCharge.active) startPassCharge(false, false);
      if (k === 'k' && !e.repeat && !sim.passCharge.active) startPassCharge(true, false);
      if ((k === 'c' || k === 'q') && !e.repeat && !sim.passCharge.active) {
        startPassCharge(false, true);
      }
      if (k === 'e' && !e.repeat) handleSwitchDefender();
      if (k === ' ' && !e.repeat && !sim.shootTouch.active) {
        sim.shootTouch = {
          active: true,
          pointerId: null,
          startX: 0,
          startY: 0,
          charge: 0.3,
          modifier: 'normal',
        };
        setShotModAim('normal');
        setShootCharge(0.3);
      }
      if (k === 'z' && !e.repeat && !sim.shootTouch.active) {
        sim.shootTouch = {
          active: true,
          pointerId: null,
          startX: 0,
          startY: 0,
          charge: 0.48,
          modifier: 'finesse',
        };
        setShotModAim('finesse');
        setShootCharge(0.48);
      }
      if (k === 'v' && !e.repeat && !sim.shootTouch.active) {
        sim.shootTouch = {
          active: true,
          pointerId: null,
          startX: 0,
          startY: 0,
          charge: 0.45,
          modifier: 'chip',
        };
        setShotModAim('chip');
        setShootCharge(0.45);
      }
      if (k === 'x' && !e.repeat) {
        if (sim.matchPhase === 'GOAL_KICK_WAIT') {
          sim.shootTouch.charge = 0.85;
          releaseShoot('power');
        } else {
          startPowerShotWindup(0.88);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') sim.keys.up = false;
      if (k === 's' || k === 'arrowdown') sim.keys.down = false;
      if (k === 'a' || k === 'arrowleft') sim.keys.left = false;
      if (k === 'd' || k === 'arrowright') sim.keys.right = false;
      if (k === 'shift' || k === 'l') sim.sprintHeld = false;
      if (k === 'j' && sim.passCharge.active && !sim.passCharge.isThrough && !sim.passCharge.isCross) {
        releasePass();
      }
      if (k === 'k' && sim.passCharge.active && sim.passCharge.isThrough) {
        releasePass();
      }
      if ((k === 'c' || k === 'q') && sim.passCharge.active && sim.passCharge.isCross) {
        releasePass();
      }
      if (k === ' ' && sim.shootTouch.active) {
        releaseShoot(sim.shootTouch.modifier);
      }
      if (k === 'z' && sim.shootTouch.active && sim.shootTouch.modifier === 'finesse') {
        releaseShoot('finesse');
      }
      if (k === 'v' && sim.shootTouch.active && sim.shootTouch.modifier === 'chip') {
        releaseShoot('chip');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const pitchHalfLength = PITCH_LENGTH / 2 - 1.2; // 50.8

    const isAttackingAdvantageActive = (): boolean => {
      if (sim.goalResetTimer > 0) return true;

      if (sim.ball.owner) {
        // Possession inside attacking final third (User attacks +X, Opponent attacks -X)
        const inAttackingFinalThird = sim.ball.owner.isUser
          ? sim.ball.x > pitchHalfLength * 0.6
          : sim.ball.x < -pitchHalfLength * 0.6;
        if (inAttackingFinalThird) return true;

        // If defending team cleared past midfield, attack is definitely over
        if (Math.abs(sim.ball.x) < pitchHalfLength * 0.45) return false;

        // GK claimed/saved the ball: allow brief 0.35s save flash before whistle
        if (sim.ball.owner.role === 'GK') {
          return sim.stoppage.defendingHoldTimer < 0.35;
        }
        // Defending outfield player won the ball in own third: allow up to 0.65s to clear past midfield
        return sim.stoppage.defendingHoldTimer < 0.65;
      }

      // Free ball: keep playing while shot, cross, or corner is in flight toward goal
      if (sim.setPiece.active && sim.setPiece.type === 'CORNER') return true;
      if (sim.crossTargetId !== null) return true;
      if (sim.ball.vy > 0.25 && Math.abs(sim.ball.x) > pitchHalfLength * 0.25) return true;
      if (
        (sim.ball.vx > 8 && sim.ball.x > 0) ||
        (sim.ball.vx < -8 && sim.ball.x < 0)
      ) {
        return true;
      }
      if (Math.abs(sim.ball.x) > pitchHalfLength * 0.6) return true;
      return false;
    };

    const buildHostNetState = (seq: number): NetMatchState => {
      const b = sim.ball;
      const ownerId = b.owner?.id ?? null;
      const ballOwnerTeam: 'home' | 'away' | null = b.owner
        ? b.owner.isUser
          ? 'home'
          : 'away'
        : null;
      return {
        ball: {
          x: round1(b.x),
          y: round1(b.y),
          z: round1(b.z),
          vx: round1(b.vx),
          vy: round1(b.vy),
          vz: round1(b.vz),
          ownerId,
          powerTrail: sim.powerTrailTimer > 0,
        },
        homePlayers: sim.userTeam.map((p) => ({
          x: round1(p.x),
          z: round1(p.z),
          vx: round1(p.vx),
          vz: round1(p.vz),
          f: round1(p.facing),
          st: Math.round(p.stamina),
          sk: p.skillMoveType === 'rainbow' ? 1 : p.skillMoveType === 'elastico' ? 2 : p.skillMoveType === 'roulette' ? 3 : 0,
        })),
        awayPlayers: sim.oppTeam.map((p) => ({
          x: round1(p.x),
          z: round1(p.z),
          vx: round1(p.vx),
          vz: round1(p.vz),
          f: round1(p.facing),
          st: Math.round(p.stamina),
          sk: p.skillMoveType === 'rainbow' ? 1 : p.skillMoveType === 'elastico' ? 2 : p.skillMoveType === 'roulette' ? 3 : 0,
        })),
        score: { home: scoreRef.current.user, away: scoreRef.current.opp },
        clock: matchTimeRef.current,
        matchPhase: endedRef.current ? 'ENDED' : sim.matchPhase,
        ballOwnerId: ownerId,
        ballOwnerTeam,
        kickoffTeam: sim.kickoffTeam,
        ctrlHomeIdx: sim.controlledIndex,
        ctrlAwayIdx: sim.awayControlledIndex,
        stoppage: hudSyncRef.current.stoppage,
        goalBanner: hudSyncRef.current.goalBanner,
        banner: hudSyncRef.current.banner,
        phaseTitle: hudSyncRef.current.phaseTitle,
        phaseSubtitle: hudSyncRef.current.phaseSubtitle,
        seq,
      };
    };

    const finishHalfOrMatch = (half: 1 | 2) => {
      playWhistleSound();
      sim.stoppage.active = false;
      sim.stoppage.inAdvantage = false;
      sim.stoppage.defendingHoldTimer = 0;
      hudSyncRef.current.stoppage = null;
      setStoppageHud(null);

      if (half === 1 && !sim.xmas.isExtraTime) {
        sim.halftimeTriggered = true;
        sim.halfStoppageEvents = 0;
        matchTimeRef.current = 45;
        setMatchTime(45);
        sim.ball.owner = null;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.shootTouch.active = false;
        sim.passCharge.active = false;
        sim.powerShotWindup.active = false;
        sim.awayPowerShotWindup.active = false;
        sim.sprintHeld = false;
        sim.pressHeld = false;
        sim.joystick.active = false;
        setShootCharge(0);
        setShotModAim('normal');
        setPassChargeHud({ mode: null, charge: 0 });
        setJoystickVisual({ active: false, dx: 0, dy: 0 });

        if (isOnlineHost) {
          // Brief 1.4s halftime banner before resetting directly into 2nd Half PLAYING + kickoffTeam='away'
          sim.userTeam.forEach((p) => {
            p.stamina = Math.min(100, p.stamina + 10);
          });
          sim.oppTeam.forEach((p) => {
            p.stamina = Math.min(100, p.stamina + 10);
          });
          sim.matchPhase = 'HALFTIME';
          sim.halftimeTimer = 1.4;
          sim.kickoffTeam = 'away';
          hudSyncRef.current.banner = 'HALF TIME · 45:00';
          hudSyncRef.current.phaseTitle = 'HALF TIME';
          hudSyncRef.current.phaseSubtitle = '2nd Half starting...';
          setChanceBanner('HALF TIME · 45:00');
          setPhasePrompt({ title: 'HALF TIME', subtitle: '2nd Half starting...' });
          if (onlineConfig) {
            hostSyncSeq += 1;
            void publishHostState(onlineConfig.roomId, buildHostNetState(hostSyncSeq));
          }
          return;
        }

        sim.matchPhase = 'HALFTIME';
        pausedRef.current = true;
        setPhasePrompt(null);
        setChanceBanner(null);

        setHalftimePitch(
          sim.userTeam.map((p) => ({
            simId: p.id,
            slotLabel: p.positionLabel,
            role: p.role,
            name: p.name,
            position: p.positionLabel,
            ovr: p.ovr,
            pace: p.pace,
            shooting: p.shooting,
            passing: p.passing,
            stamina: Math.round(p.stamina),
            subbedIn: Boolean(p.isSubbedIn),
            playStyles: p.playStyles,
          }))
        );
        setHalftimeBench(resolveBench());
        setSubsRemaining(3);
        setSelectedPitchIdx(null);
        setSelectedBenchIdx(null);
        setMatchState('halftime');
      } else {
        const finalU = scoreRef.current.user;
        const finalO = scoreRef.current.opp;

        // Christmas Match Extra Time (90->105->120) & Penalty Shootout tie-breakers
        if (christmasRef.current?.kind === 'match' && finalU === finalO) {
          if (!sim.xmas.isExtraTime) {
            sim.xmas.isExtraTime = true;
            sim.xmas.etHalf = 1;
            setExtraTimeHud(true);
            matchTimeRef.current = 90;
            setMatchTime(90);
            sim.userTeam.forEach((p) => { p.stamina = Math.min(100, p.stamina + 15); });
            sim.oppTeam.forEach((p) => { p.stamina = Math.min(100, p.stamina + 15); });
            setChanceBanner("EXTRA TIME · 90'");
            window.setTimeout(() => setChanceBanner(null), 1600);
            setupKickoff(true, false);
            return;
          }
          if (sim.xmas.etHalf === 1) {
            sim.xmas.etHalf = 2;
            matchTimeRef.current = 105;
            setMatchTime(105);
            setChanceBanner("EXTRA TIME 2ND HALF · 105'");
            window.setTimeout(() => setChanceBanner(null), 1600);
            setupKickoff(false, true);
            return;
          }
          // Still tied after 120' -> Launch Interactive Penalty Shootout!
          matchTimeRef.current = 120;
          setMatchTime(120);
          pausedRef.current = true;
          setPenaltySubText(null);
          setPenaltyHud({
            active: true,
            round: 1,
            turn: 'user_kick',
            userHistory: [],
            oppHistory: [],
            userScore: 0,
            oppScore: 0,
            statusText: '120\' Draw! Aim your first penalty kick.',
          });
          return;
        }

        const endMinute = sim.xmas.isExtraTime ? 120 : 90;
        matchTimeRef.current = endMinute;
        setMatchTime(endMinute);
        endedRef.current = true;
        const won = finalU > finalO;
        setMatchResult({ userScore: finalU, oppScore: finalO, won });
        setMatchState('ended');
        if (isOnlineHost && onlineRef.current) {
          const rid = onlineRef.current.roomId;
          void publishHostState(rid, buildHostNetState(999999));
        }
        callbacksRef.current.onFinishMatch(finalU, finalO, won);
      }
    };

    // Match Clock Interval (freezes during KICKOFF_WAIT / GOAL_KICK_WAIT / HALFTIME / VSA Pre-Kickoff / Christmas Skill Drills)
    const clockInterval = window.setInterval(() => {
      if (isOnlineGuest || pausedRef.current || endedRef.current || preMatchOverlayActiveRef.current) return;
      if (christmasRef.current?.kind === 'skill') return;
      if (modeRef.current === 'vs_attack') {
        if (vsaPreKickoffActiveRef.current || vsaLocalFinishedRef.current) return;
        const nextTime = matchTimeRef.current - 1;
        if (nextTime <= 0) {
          matchTimeRef.current = 0;
          setMatchTime(0);
          vsaLocalFinishedRef.current = true;
          const vsaCfg = onlineVsaRef.current;
          if (vsaCfg) {
            pausedRef.current = true;
            setVsaWaitingForOpponent(true);
            void updateVsaProgress(
              vsaCfg.roomId,
              vsaCfg.role,
              scoreRef.current.user,
              vsaCfg.localUsername,
              { finished: true }
            );
            return;
          }
          endedRef.current = true;
          const finalU = scoreRef.current.user;
          const finalO = scoreRef.current.opp;
          const won = finalU > finalO;
          setMatchResult({ userScore: finalU, oppScore: finalO, won });
          setMatchState('ended');
          callbacksRef.current.onFinishMatch(finalU, finalO, won);
          return;
        }
        // Offline AI opponent live score simulation (Online VSA receives real opponent goals via Firebase)
        if (!onlineVsaRef.current && Math.random() < 0.085) {
          scoreRef.current.opp += 1;
          setScore({ ...scoreRef.current });
        }
        matchTimeRef.current = nextTime;
        setMatchTime(nextTime);
      } else {
        if (sim.matchPhase !== 'PLAYING' || sim.goalResetTimer > 0) return;

        // Stoppage Time (Added Time) & Attacking Play Advantage ticks
        if (sim.stoppage.active) {
          sim.stoppage.extraElapsed += 1;
          if (sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes) {
            if (isAttackingAdvantageActive()) {
              sim.stoppage.inAdvantage = true;
              const nextStop = {
                active: true,
                baseMinute: sim.stoppage.baseMinute,
                addedMinutes: sim.stoppage.addedMinutes,
                extraMinute: sim.stoppage.extraElapsed,
                inAdvantage: true,
              };
              hudSyncRef.current.stoppage = nextStop;
              setStoppageHud(nextStop);
            } else {
              finishHalfOrMatch(sim.stoppage.half);
            }
          } else {
            const nextStop = {
              active: true,
              baseMinute: sim.stoppage.baseMinute,
              addedMinutes: sim.stoppage.addedMinutes,
              extraMinute: sim.stoppage.extraElapsed,
              inAdvantage: false,
            };
            hudSyncRef.current.stoppage = nextStop;
            setStoppageHud(nextStop);
          }
          return;
        }

        const nextTime = matchTimeRef.current + 1;
        if (sim.xmas.isExtraTime) {
          if (sim.xmas.etHalf === 1 && nextTime >= 105) {
            matchTimeRef.current = 105;
            setMatchTime(105);
            finishHalfOrMatch(2);
            return;
          }
          if (sim.xmas.etHalf === 2 && nextTime >= 120) {
            matchTimeRef.current = 120;
            setMatchTime(120);
            finishHalfOrMatch(2);
            return;
          }
          matchTimeRef.current = nextTime;
          setMatchTime(nextTime);
          return;
        }
        if (nextTime === 45 && !sim.halftimeTriggered) {
          matchTimeRef.current = 45;
          setMatchTime(45);
          const addedMinutes = THREE.MathUtils.clamp(
            2 + Math.floor(sim.halfStoppageEvents / 3),
            2,
            4
          );
          sim.stoppage = {
            active: true,
            half: 1,
            baseMinute: 45,
            addedMinutes,
            extraElapsed: 0,
            inAdvantage: false,
            defendingHoldTimer: 0,
          };
          const nextStop = {
            active: true,
            baseMinute: 45 as const,
            addedMinutes,
            extraMinute: 0,
            inAdvantage: false,
          };
          hudSyncRef.current.stoppage = nextStop;
          setStoppageHud(nextStop);
          return;
        }
        if (nextTime >= 90) {
          matchTimeRef.current = 90;
          setMatchTime(90);
          const addedMinutes = THREE.MathUtils.clamp(
            2 + Math.floor(sim.halfStoppageEvents / 3),
            2,
            4
          );
          sim.stoppage = {
            active: true,
            half: 2,
            baseMinute: 90,
            addedMinutes,
            extraElapsed: 0,
            inAdvantage: false,
            defendingHoldTimer: 0,
          };
          const nextStop = {
            active: true,
            baseMinute: 90 as const,
            addedMinutes,
            extraMinute: 0,
            inAdvantage: false,
          };
          hudSyncRef.current.stoppage = nextStop;
          setStoppageHud(nextStop);
          return;
        }
        matchTimeRef.current = nextTime;
        setMatchTime(nextTime);
      }
    }, 1000);

    // Helpers inside simulation loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const triggerGoal = (isUserGoal: boolean) => {
      if (sim.goalResetTimer > 0 || sim.vsaResetTimer > 0 || sim.xmas.skillResetTimer > 0) return;

      if (christmasRef.current?.kind === 'skill') {
        const isPassWave = christmasRef.current.skillGameId === 'pass_2v1';
        if (isUserGoal && isPassWave && !sim.xmas.skillPassDone) {
          sim.xmas.skillPassFailNotice = true;
          queueChristmasSkillAdvance('MUST PASS FIRST!', 1.05);
          return;
        }
        if (isUserGoal) {
          scoreRef.current.user += 1;
          setScore({ ...scoreRef.current });
          setGoalBanner({ scorer: sim.ball.lastTouchName, isUser: true });
          sim.xmas.skillResetTimer = 1.05;
        } else {
          queueChristmasSkillAdvance('ATTEMPT MISSED!', 0.9);
        }
        return;
      }

      if (isUserGoal) {
        scoreRef.current.user += 1;
      } else {
        scoreRef.current.opp += 1;
      }
      setScore({ ...scoreRef.current });
      sim.goalConcedingUser = !isUserGoal; // Team that conceded kicks off next in H2H
      hudSyncRef.current.goalBanner = { scorer: sim.ball.lastTouchName, isHome: isUserGoal };

      if (modeRef.current === 'vs_attack') {
        // Lightweight Online VSA score sync (only on goal scored!) + fast 0.75s next chance reset
        if (isUserGoal && onlineVsaRef.current) {
          void updateVsaProgress(
            onlineVsaRef.current.roomId,
            onlineVsaRef.current.role,
            scoreRef.current.user,
            onlineVsaRef.current.localUsername,
            { isGoalEvent: true }
          );
        }
        setGoalBanner({ scorer: sim.ball.lastTouchName, isUser: isUserGoal });
        sim.goalResetTimer = 0.75;
      } else {
        sim.halfStoppageEvents += 1;
        setGoalBanner({ scorer: sim.ball.lastTouchName, isUser: isUserGoal });
        sim.goalResetTimer = 1.8;
      }
    };

    const triggerSetPiece = (
      type: 'THROW-IN' | 'GOAL KICK' | 'CORNER',
      isUserTeam: boolean,
      spotX: number,
      spotZ: number
    ) => {
      if (sim.setPiece.active || sim.goalResetTimer > 0) return;
      if (modeRef.current !== 'vs_attack') {
        sim.halfStoppageEvents += 1;
      }

      sim.ball.owner = null;
      sim.ball.x = spotX;
      sim.ball.y = 0.45;
      sim.ball.z = spotZ;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.ball.curveZ = 0;
      sim.ball.pickupCooldown = 0.15;
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;

      const awardingTeam = isUserTeam ? sim.userTeam : sim.oppTeam;
      const defendingTeam = isUserTeam ? sim.oppTeam : sim.userTeam;

      let taker: SimPlayer;
      if (type === 'GOAL KICK') {
        taker = awardingTeam.find((p) => p.role === 'GK') || awardingTeam[0];
      } else {
        const idx = findClosestIndex(awardingTeam, spotX, spotZ, -1, true);
        taker = awardingTeam[idx] || awardingTeam[1];
      }

      // Snap taker behind the spot facing inward toward play
      const inwardX = isUserTeam ? (type === 'CORNER' ? -1 : 1) : type === 'CORNER' ? 1 : -1;
      const inwardZ = spotZ > 0.5 ? -0.6 : spotZ < -0.5 ? 0.6 : 0;
      const inMag = Math.max(0.01, Math.hypot(inwardX, inwardZ));
      taker.x = THREE.MathUtils.clamp(
        spotX - (inwardX / inMag) * 0.9,
        -PITCH_LENGTH / 2 - 0.5,
        PITCH_LENGTH / 2 + 0.5
      );
      taker.z = THREE.MathUtils.clamp(
        spotZ - (inwardZ / inMag) * 0.9,
        -PITCH_WIDTH / 2 - 0.5,
        PITCH_WIDTH / 2 + 0.5
      );
      taker.vx = 0;
      taker.vz = 0;
      taker.facing = Math.atan2(inwardX, inwardZ);

      // Zero velocities and push opponents back at least 11 units from set-piece spot
      [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
        p.vx = 0;
        p.vz = 0;
        p.diveTimer = 0;
        p.gkHoldTimer = 0;
        p.gkReactTimer = 0;
        p.gkPendingDive = false;
        p.gkTrackedShotId = 0;
        p.pickupCooldown = 0;
      });
      defendingTeam.forEach((opp) => {
        if (opp.role === 'GK') return;
        const dx = opp.x - spotX;
        const dz = opp.z - spotZ;
        const d = Math.hypot(dx, dz);
        if (d < 11) {
          const pushX = d > 0.1 ? dx / d : isUserTeam ? 1 : -1;
          const pushZ = d > 0.1 ? dz / d : 0;
          opp.x = THREE.MathUtils.clamp(spotX + pushX * 11.5, -PITCH_LENGTH / 2 + 2, PITCH_LENGTH / 2 - 2);
          opp.z = THREE.MathUtils.clamp(spotZ + pushZ * 11.5, -PITCH_WIDTH / 2 + 2, PITCH_WIDTH / 2 - 2);
        }
      });

      if (isUserTeam && taker.role !== 'GK') {
        syncActivePlayer(taker);
      }
      setHasPossession(isUserTeam);
      setChanceBanner(type);

      sim.setPiece = {
        active: true,
        type,
        isUserTeam,
        spotX,
        spotZ,
        timer: 0.8,
        taker,
      };
    };

    const resumeSetPiece = () => {
      const sp = sim.setPiece;
      if (!sp.active) return;
      sp.active = false;
      setChanceBanner(null);

      const taker = sp.taker;
      if (!taker) return;

      // User outfield taker keeps ball to dribble/pass immediately
      if (sp.isUserTeam && taker.role !== 'GK' && !sim.passCharge.active && !sim.shootTouch.active) {
        sim.ball.owner = taker;
        sim.ball.pickupCooldown = 0.08;
        sim.ball.lastTouchIsUser = true;
        sim.ball.lastTouchName = taker.name;
        syncActivePlayer(taker);
        setHasPossession(true);
        return;
      }

      // User pressed Pass or Shoot early to trigger set-piece: attach ball so release handler fires cleanly
      if (sp.isUserTeam && taker.role !== 'GK' && (sim.passCharge.active || sim.shootTouch.active)) {
        sim.ball.owner = taker;
        sim.ball.pickupCooldown = 0.08;
        sim.ball.lastTouchIsUser = true;
        sim.ball.lastTouchName = taker.name;
        syncActivePlayer(taker);
        setHasPossession(true);
        return;
      }

      // Goal Kick or AI Throw-In/Corner: pass cleanly into open play to a teammate
      const team = sp.isUserTeam ? sim.userTeam : sim.oppTeam;
      const target =
        sp.type === 'CORNER'
          ? team.find((m) => m !== taker && m.role === 'FWD') ||
            team.find((m) => m !== taker && m.role !== 'GK') ||
            taker
          : team.find((m) => m !== taker && m.role === 'MID') ||
            team.find((m) => m !== taker && m.role !== 'GK') ||
            taker;

      const destX =
        sp.type === 'CORNER'
          ? (sp.isUserTeam ? 40 : -40)
          : target.x;
      const destZ = sp.type === 'CORNER' ? (Math.random() - 0.5) * 8 : target.z;
      const dx = destX - sim.ball.x;
      const dz = destZ - sim.ball.z;
      const dist = Math.max(1, Math.hypot(dx, dz));
      const speed = sp.type === 'GOAL KICK' ? 32 : sp.type === 'CORNER' ? 28 : 26;

      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.08;
      taker.pickupCooldown = 0.25;
      sim.ball.vx = (dx / dist) * speed;
      sim.ball.vz = (dz / dist) * speed;
      sim.ball.vy = sp.type === 'THROW-IN' ? 2.8 : 4.6;
      sim.ball.curveZ = 0;
      sim.ball.lastTouchIsUser = sp.isUserTeam;
      sim.ball.lastTouchName = taker.name;
      taker.rig.kickTimer = 0.25;

      if (sp.isUserTeam && target.role !== 'GK') {
        target.switchMomentumTimer = 0.2;
        syncActivePlayer(target);
        sim.passTargetLockTimer = 1.4;
        sim.lockedReceiverId = target.id;
      }
      setHasPossession(sp.isUserTeam);
    };

    let powerZoomBlend = 0;

    const updateBroadcastCamera = (dt: number, activePlayer?: SimPlayer) => {
      const alpha = 1 - Math.exp(-6 * dt);
      const zoomTarget = sim.powerShotWindup.active ? 1 : 0;
      powerZoomBlend +=
        (zoomTarget - powerZoomBlend) * Math.min(1, dt * (zoomTarget > powerZoomBlend ? 12 : 7));

      const windupShooter =
        sim.powerShotWindup.active && sim.powerShotWindup.shooterId
          ? sim.userTeam.find((p) => p.id === sim.powerShotWindup.shooterId) || activePlayer
          : activePlayer;

      // Blend ball (78%) and active controlled player (22%, clamped near ball so ball stays framed)
      const playerOffsetX = activePlayer
        ? THREE.MathUtils.clamp(activePlayer.x - sim.ball.x, -12, 12)
        : 0;
      const playerOffsetZ = activePlayer
        ? THREE.MathUtils.clamp(activePlayer.z - sim.ball.z, -8, 8)
        : 0;
      const baseFocusX = sim.ball.x + playerOffsetX * 0.22;
      const baseFocusZ = sim.ball.z + playerOffsetZ * 0.22;

      // Slight look-ahead offset toward the ball's velocity
      const lookAheadX = THREE.MathUtils.clamp(sim.ball.vx * 0.16, -6.5, 6.5);
      const lookAheadZ = THREE.MathUtils.clamp(sim.ball.vz * 0.12, -3.5, 3.5);
      const focusX = baseFocusX + lookAheadX;
      const focusZ = baseFocusZ + lookAheadZ;

      // Clamped stadium-safe bounds so camera never clips stands or floodlight perimeter
      const baseCamX = THREE.MathUtils.clamp(focusX * 0.78, -36, 36);
      const baseCamZ = THREE.MathUtils.clamp(focusZ * 0.48 + 34, 20, 46);
      const baseCamY = 25.5;

      const zoomCamX = windupShooter
        ? THREE.MathUtils.clamp(windupShooter.x * 0.88 - 2.5, -40, 40)
        : baseCamX;
      const zoomCamZ = windupShooter
        ? THREE.MathUtils.clamp(windupShooter.z * 0.55 + 19, 12, 34)
        : baseCamZ;
      const zoomCamY = 14.5;

      const desiredCamX = THREE.MathUtils.lerp(baseCamX, zoomCamX, powerZoomBlend);
      const desiredCamY = THREE.MathUtils.lerp(baseCamY, zoomCamY, powerZoomBlend);
      const desiredCamZ = THREE.MathUtils.lerp(baseCamZ, zoomCamZ, powerZoomBlend);

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, alpha);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, alpha);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, alpha);

      const targetFov = THREE.MathUtils.lerp(46, 35, powerZoomBlend);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      const baseLookX = THREE.MathUtils.clamp(focusX * 0.88, -42, 42);
      const baseLookZ = THREE.MathUtils.clamp(focusZ * 0.62, -20, 20);
      const zoomLookX = windupShooter ? windupShooter.x + 2.5 : baseLookX;
      const zoomLookZ = windupShooter ? windupShooter.z : baseLookZ;
      const desiredLookX = THREE.MathUtils.lerp(baseLookX, zoomLookX, powerZoomBlend);
      const desiredLookZ = THREE.MathUtils.lerp(baseLookZ, zoomLookZ, powerZoomBlend);
      _camTarget.x = THREE.MathUtils.lerp(_camTarget.x, desiredLookX, alpha);
      _camTarget.y = THREE.MathUtils.lerp(0.8, 1.1, powerZoomBlend);
      _camTarget.z = THREE.MathUtils.lerp(_camTarget.z, desiredLookZ, alpha);
      camera.lookAt(_camTarget);

      // Update live camera-relative XZ basis for screen-space joystick/WASD aiming & movement
      camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() > 1e-6) {
        _camForward.normalize();
        cameraBasisRef.current.fwdX = _camForward.x;
        cameraBasisRef.current.fwdZ = _camForward.z;
        cameraBasisRef.current.rightX = -_camForward.z;
        cameraBasisRef.current.rightZ = _camForward.x;
      }
    };

    const updateGoalKickCamera = (dt: number) => {
      const alpha = 1 - Math.exp(-6 * dt);
      const gkState = sim.goalKickState;
      const aimX = Math.sin(gkState.aimAngle);
      const aimZ = Math.cos(gkState.aimAngle);

      const desiredCamX = gkState.spotX - 11.5;
      const desiredCamY = 6.2;
      const desiredCamZ = THREE.MathUtils.clamp(gkState.spotZ * 0.92 - aimZ * 3.5, -24, 24);

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, alpha);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, alpha);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, alpha);

      const desiredLookX = gkState.spotX + aimX * 28;
      const desiredLookZ = THREE.MathUtils.clamp(gkState.spotZ + aimZ * 28, -28, 28);
      _camTarget.x = THREE.MathUtils.lerp(_camTarget.x, desiredLookX, alpha);
      _camTarget.y = 1.4;
      _camTarget.z = THREE.MathUtils.lerp(_camTarget.z, desiredLookZ, alpha);
      camera.lookAt(_camTarget);

      camera.getWorldDirection(_camForward);
      _camForward.y = 0;
      if (_camForward.lengthSq() > 1e-6) {
        _camForward.normalize();
        cameraBasisRef.current.fwdX = _camForward.x;
        cameraBasisRef.current.fwdZ = _camForward.z;
        cameraBasisRef.current.rightX = -_camForward.z;
        cameraBasisRef.current.rightZ = _camForward.x;
      }
    };

    let lastCooldownHud = 0;
    const stepChargeIndicators = (dt: number) => {
      if (sim.skillCooldown > 0) {
        sim.skillCooldown = Math.max(0, sim.skillCooldown - dt);
        const rounded = Math.ceil(sim.skillCooldown * 10) / 10;
        if (rounded !== lastCooldownHud) {
          lastCooldownHud = rounded;
          setSkillCooldownHud(rounded);
        }
      } else if (lastCooldownHud !== 0) {
        lastCooldownHud = 0;
        setSkillCooldownHud(0);
      }

      if (sim.shootTouch.active) {
        sim.shootTouch.charge = Math.min(1, sim.shootTouch.charge + dt * (0.7 / 0.6));
        setShootCharge(sim.shootTouch.charge);
      }
      if (sim.passCharge.active) {
        sim.passCharge.charge = Math.min(1, sim.passCharge.charge + dt * (0.7 / 0.6));
        setPassChargeHud({
          mode: sim.passCharge.isThrough
            ? 'through'
            : sim.passCharge.isCross
              ? 'cross'
              : 'pass',
          charge: sim.passCharge.charge,
        });
      }
    };

    const stepGuestClient = (rawDt: number) => {
      if (pausedRef.current || endedRef.current) return;
      const dt = Math.min(rawDt, 0.05);
      stepChargeIndicators(dt);

      const dir = getScreenDirectionalInput();
      const nowMs = performance.now();
      const gSend = guestSendStateRef.current;
      const curMx = dir.hasInput ? round1(dir.x) : 0;
      const curMz = dir.hasInput ? round1(dir.z) : 0;
      if (
        curMx !== gSend.lastMoveX ||
        curMz !== gSend.lastMoveZ ||
        sim.sprintHeld !== gSend.lastSprint ||
        sim.pressHeld !== gSend.lastPress ||
        (dir.hasInput && nowMs - gSend.lastSentAt > 65)
      ) {
        gSend.lastMoveX = curMx;
        gSend.lastMoveZ = curMz;
        gSend.lastSprint = sim.sprintHeld;
        gSend.lastPress = sim.pressHeld;
        gSend.lastSentAt = nowMs;
        if (onlineRef.current) {
          void sendGuestInput(onlineRef.current.roomId, {
            moveX: curMx,
            moveZ: curMz,
            sprint: sim.sprintHeld,
            press: sim.pressHeld,
            action: 'none',
            actionSeq: gSend.actionSeq,
            charge: 0.4,
            shotType: 'normal',
            skill: 'none',
            skillSeq: gSend.skillSeq,
            ts: Date.now(),
          });
        }
      }

      const target = netStateTargetRef.current;
      let ctrlIdx = target ? THREE.MathUtils.clamp(target.ctrlAwayIdx, 0, sim.oppTeam.length - 1) : sim.awayControlledIndex;
      if (target) {
        const targetOwnerId = target.ballOwnerId ?? target.ball?.ownerId ?? null;
        const ballAtCenter = Math.hypot(target.ball.x, target.ball.z) <= 9.5;
        if (
          (target.ballOwnerTeam === 'away' || (target.kickoffTeam === 'away' && ballAtCenter)) &&
          targetOwnerId?.startsWith('o_')
        ) {
          const ownerIdx = sim.oppTeam.findIndex((pl) => pl.id === targetOwnerId);
          if (ownerIdx >= 0 && sim.oppTeam[ownerIdx].role !== 'GK') {
            ctrlIdx = ownerIdx;
          }
        }
      }
      sim.awayControlledIndex = ctrlIdx;
      const ctrlGuest = sim.oppTeam[ctrlIdx];
      if (ctrlGuest && activePlayerIdRef.current !== ctrlGuest.id) {
        activePlayerIdRef.current = ctrlGuest.id;
        setActivePlayerId(ctrlGuest.id);
      }

      const blend = 1 - Math.exp(-16 * dt);
      const localCtrlBlend = 1 - Math.exp(-8 * dt);

      if (target) {
        // Interpolate Home players (11)
        sim.userTeam.forEach((p, i) => {
          const tp = target.homePlayers[i];
          if (!tp) return;
          if (Math.hypot(tp.x - p.x, tp.z - p.z) > 8) {
            p.x = tp.x;
            p.z = tp.z;
          } else {
            p.x = THREE.MathUtils.lerp(p.x, tp.x, blend);
            p.z = THREE.MathUtils.lerp(p.z, tp.z, blend);
          }
          p.vx = tp.vx;
          p.vz = tp.vz;
          p.facing = tp.f;
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, Math.hypot(tp.vx, tp.vz), p.facing, dt, false, tp.sk === 3);
        });

        // Guest controlled player: immediate local joystick prediction + smooth lerp reconciliation
        sim.oppTeam.forEach((p, i) => {
          const tp = target.awayPlayers[i];
          if (!tp) return;
          if (i === ctrlIdx) {
            if (Math.hypot(tp.x - p.x, tp.z - p.z) > 6) {
              p.x = tp.x;
              p.z = tp.z;
            } else {
              if (dir.hasInput && target.matchPhase === 'PLAYING') {
                const ovrScale = 0.9 + (p.ovr - 115) * 0.02;
                const paceScale = 0.92 + ((p.pace ?? 90) - 90) * 0.006;
                const stam = 0.78 + 0.22 * ((tp.st ?? 100) / 100);
                const spd = (sim.sprintHeld ? 1.38 : 1) * 11.2 * ovrScale * paceScale * stam;
                p.vx = dir.x * spd;
                p.vz = dir.z * spd;
                p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -PITCH_LENGTH / 2 - 1, PITCH_LENGTH / 2 + 1);
                p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -PITCH_WIDTH / 2 - 1, PITCH_WIDTH / 2 + 1);
                p.facing = Math.atan2(dir.x, dir.z);
              } else {
                p.vx = tp.vx;
                p.vz = tp.vz;
                p.facing = tp.f;
              }
              p.x = THREE.MathUtils.lerp(p.x, tp.x, localCtrlBlend);
              p.z = THREE.MathUtils.lerp(p.z, tp.z, localCtrlBlend);
            }
          } else {
            if (Math.hypot(tp.x - p.x, tp.z - p.z) > 8) {
              p.x = tp.x;
              p.z = tp.z;
            } else {
              p.x = THREE.MathUtils.lerp(p.x, tp.x, blend);
              p.z = THREE.MathUtils.lerp(p.z, tp.z, blend);
            }
            p.vx = tp.vx;
            p.vz = tp.vz;
            p.facing = tp.f;
          }
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, Math.hypot(p.vx, p.vz), p.facing, dt, i === ctrlIdx, tp.sk === 3);
        });

        // Smooth ball interpolation
        const tb = target.ball;
        if (Math.hypot(tb.x - sim.ball.x, tb.z - sim.ball.z) > 8) {
          sim.ball.x = tb.x;
          sim.ball.y = tb.y;
          sim.ball.z = tb.z;
        } else {
          sim.ball.x = THREE.MathUtils.lerp(sim.ball.x, tb.x, blend);
          sim.ball.y = THREE.MathUtils.lerp(sim.ball.y, tb.y, blend);
          sim.ball.z = THREE.MathUtils.lerp(sim.ball.z, tb.z, blend);
        }
        sim.ball.vx = tb.vx;
        sim.ball.vy = tb.vy;
        sim.ball.vz = tb.vz;
        ballMesh.position.set(sim.ball.x, Math.max(0, sim.ball.y - 0.45), sim.ball.z);
        const ballSphere = ballMesh.children[0];
        if (ballSphere) {
          ballSphere.rotation.z -= sim.ball.vx * dt * 0.8;
          ballSphere.rotation.x += sim.ball.vz * dt * 0.8;
        }
        powerAuraMesh.visible = Boolean(tb.powerTrail);
        if (tb.powerTrail) {
          powerAuraMesh.position.set(sim.ball.x, sim.ball.y, sim.ball.z);
          auraMat.opacity = 0.55;
        }
      }

      if (ctrlGuest) {
        const aim = getAimVector(ctrlGuest);
        aimArrow.update(true, ctrlGuest.x, ctrlGuest.z, aim.angle, 0.35, sim.shootTouch.active ? 'shoot' : sim.passCharge.active ? (sim.passCharge.isThrough ? 'through' : 'pass') : 'idle');
        targetRing.update(false, 0, 0, false, dt);
      }
      pressRing.update(false, 0, 0, simElapsed);
      runArrowA.update(false, 0, 0, 0, simElapsed);
      runArrowB.update(false, 0, 0, 0, simElapsed);
      updateBroadcastCamera(dt, ctrlGuest);
    };

    const smoothSteerAI = (
      p: SimPlayer,
      tx: number,
      tz: number,
      maxSpeed: number,
      ballX: number,
      ballZ: number,
      dt: number
    ) => {
      if (p.ankleBrokenTimer > 0) {
        const freezeDamp = Math.pow(0.002, dt);
        p.vx *= freezeDamp;
        p.vz *= freezeDamp;
        return;
      }
      const clampedTx = THREE.MathUtils.clamp(tx, -PITCH_LENGTH / 2 + 0.8, PITCH_LENGTH / 2 - 0.8);
      const clampedTz = THREE.MathUtils.clamp(tz, -PITCH_WIDTH / 2 + 0.8, PITCH_WIDTH / 2 - 0.8);
      const dx = clampedTx - p.x;
      const dz = clampedTz - p.z;
      const dist = Math.hypot(dx, dz);

      let desiredVx = 0;
      let desiredVz = 0;
      let targetFacing = Math.atan2(ballX - p.x, ballZ - p.z);

      if (dist > 0.35) {
        const arrivalFactor = dist < 2.2 ? dist / 2.2 : 1;
        const speed = maxSpeed * arrivalFactor;
        desiredVx = (dx / dist) * speed;
        desiredVz = (dz / dist) * speed;
        if (dist > 0.85) {
          targetFacing = Math.atan2(dx, dz);
        }
      }

      const steer = 1 - Math.exp(-11.5 * dt);
      p.vx += (desiredVx - p.vx) * steer;
      p.vz += (desiredVz - p.vz) * steer;

      let angleDiff = targetFacing - p.facing;
      if (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      if (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      p.facing += angleDiff * (1 - Math.exp(-12 * dt));
    };

    const computeTeamDefenseTargets = (
      defTeam: SimPlayer[],
      attTeam: SimPlayer[],
      atkDir: number, // +1 for User defending -50.2, -1 for Opp defending +50.2
      controlledIdx: number,
      isSecondManPress: boolean,
      outX: Float64Array,
      outZ: Float64Array,
      outSprint: Uint8Array,
      meta: typeof aiMetaOut,
      recordMeta: boolean
    ) => {
      const ballX = sim.ball.x;
      const ballZ = sim.ball.z;
      const ownGoalX = -atkDir * 50.2;
      const toGoalX = ownGoalX - ballX;
      const toGoalZ = -ballZ;
      const toGoalDist = Math.max(0.5, Math.hypot(toGoalX, toGoalZ));
      const gx = toGoalX / toGoalDist;
      const gz = toGoalZ / toGoalDist;

      // Dynamic offside-line / defensive block X shift along pitch axis
      const ballAtkX = ballX * atkDir; // -50 own goal -> +50 opp goal
      const backlineRefAtk = THREE.MathUtils.clamp(ballAtkX - 15.5, -42.5, 6);
      const midLineShiftAtk = THREE.MathUtils.clamp(ballAtkX * 0.56, -24, 24);
      const fwdLineShiftAtk = THREE.MathUtils.clamp(ballAtkX * 0.52, -16, 28);

      const isLoose = sim.ball.owner === null;
      const ballSpeed = Math.hypot(sim.ball.vx, sim.ball.vz);
      const predBallX = isLoose
        ? THREE.MathUtils.clamp(ballX + sim.ball.vx * 0.28, -PITCH_LENGTH / 2 + 1.0, PITCH_LENGTH / 2 - 1.0)
        : ballX;
      const predBallZ = isLoose
        ? THREE.MathUtils.clamp(ballZ + sim.ball.vz * 0.28, -PITCH_WIDTH / 2 + 1.0, PITCH_WIDTH / 2 - 1.0)
        : ballZ;

      // 1. Identify 1st Defender / Loose-Ball Chaser
      // When the ball is loose in free space, never cap range to 18.5m — commit the closest outfielder anywhere on the pitch
      const pressRange = isLoose ? Infinity : isSecondManPress ? 28 : 18.5;
      let firstDefIdx = -1;
      let firstDefDist = Infinity;
      for (let i = 0; i < defTeam.length; i++) {
        if (i === controlledIdx) continue;
        const p = defTeam[i];
        if (p.role === 'GK') continue;
        if (isLoose && p.pickupCooldown > 0) continue;
        const d = Math.hypot(p.x - predBallX, p.z - predBallZ);
        if (d <= pressRange && d < firstDefDist) {
          firstDefDist = d;
          firstDefIdx = i;
        }
      }

      // Fallback if everyone eligible had brief pickupCooldown or if opponent is in our half
      if (firstDefIdx === -1 && (isLoose || ballAtkX < 4)) {
        for (let i = 0; i < defTeam.length; i++) {
          if (i === controlledIdx) continue;
          const p = defTeam[i];
          if (p.role === 'GK') continue;
          const d = Math.hypot(p.x - predBallX, p.z - predBallZ);
          if (d < firstDefDist) {
            firstDefDist = d;
            firstDefIdx = i;
          }
        }
      }

      // For user team off-ball on a loose ball (without 2nd-man press), don't crowd if controlled player is already closer
      if (isLoose && !isSecondManPress && controlledIdx >= 0 && firstDefIdx >= 0) {
        const ctrlP = defTeam[controlledIdx];
        if (ctrlP && ctrlP.role !== 'GK' && ctrlP.ankleBrokenTimer <= 0) {
          const ctrlDist = Math.hypot(ctrlP.x - predBallX, ctrlP.z - predBallZ);
          if (ctrlDist <= firstDefDist + 2.5) {
            firstDefIdx = -1;
          }
        }
      }

      // 2. Identify 2nd Defender (next closest MID/DEF for passing-lane cut or backline cover)
      let secondDefIdx = -1;
      let secondDefScore = Infinity;
      for (let i = 0; i < defTeam.length; i++) {
        if (i === controlledIdx || i === firstDefIdx) continue;
        const p = defTeam[i];
        if (p.role === 'GK') continue;
        const d = Math.hypot(p.x - ballX, p.z - ballZ);
        const roleBias = p.role === 'MID' || p.role === 'DEF' ? 0 : 6;
        if (d + roleBias < secondDefScore) {
          secondDefScore = d + roleBias;
          secondDefIdx = i;
        }
      }

      // Find nearest dangerous open passing option on the attacking team for the 2nd Defender to cut off
      const carrier = sim.ball.owner;
      let passOpt: SimPlayer | null = null;
      let bestPassThreat = -Infinity;
      for (let j = 0; j < attTeam.length; j++) {
        const att = attTeam[j];
        if (att.role === 'GK' || att === carrier) continue;
        const dToBall = Math.hypot(att.x - ballX, att.z - ballZ);
        if (dToBall < 4 || dToBall > 28) continue;
        // Prefer attackers closer to our goal and not tightly marked by controlled player
        const advScore = -att.x * atkDir * 0.45 - dToBall * 0.25;
        if (advScore > bestPassThreat) {
          bestPassThreat = advScore;
          passOpt = att;
        }
      }

      if (recordMeta) {
        meta.pressIdx = isSecondManPress ? firstDefIdx : -1;
      }

      // 3. Assign tactical coordinates for each outfield defender
      for (let i = 0; i < defTeam.length; i++) {
        outSprint[i] = 0;
        const p = defTeam[i];
        if (p.role === 'GK' || i === controlledIdx) {
          outX[i] = p.x;
          outZ[i] = p.z;
          continue;
        }

        if (i === firstDefIdx) {
          if (isLoose) {
            // Loose ball in free space: sprint directly along predicted intercept trajectory
            const dNow = Math.hypot(p.x - ballX, p.z - ballZ);
            const leadT = THREE.MathUtils.clamp(dNow / Math.max(10.5, ballSpeed + 8.5), 0.05, 0.72);
            outX[i] = THREE.MathUtils.clamp(ballX + sim.ball.vx * leadT, -PITCH_LENGTH / 2 + 1.0, PITCH_LENGTH / 2 - 1.0);
            outZ[i] = THREE.MathUtils.clamp(ballZ + sim.ball.vz * leadT, -PITCH_WIDTH / 2 + 1.0, PITCH_WIDTH / 2 - 1.0);
            outSprint[i] = 1;
          } else {
            // 1st Defender vs ball carrier: Sprint toward goal-side containment (between ball and own goal)
            const containDist = firstDefDist < 2.6 ? 0.65 : 1.35;
            outX[i] = ballX + gx * containDist;
            outZ[i] = ballZ + gz * containDist;
            outSprint[i] = 1;
          }
          continue;
        }

        if (i === secondDefIdx) {
          if (passOpt) {
            // Cut the passing lane ~38% from dangerous receiver toward ball, slightly goal-side
            outX[i] = THREE.MathUtils.lerp(passOpt.x, ballX, 0.36) + gx * 1.1;
            outZ[i] = THREE.MathUtils.lerp(passOpt.z, ballZ, 0.36) + gz * 0.8;
          } else if (firstDefIdx >= 0) {
            // Cover space goal-side behind 1st Defender
            const fd = defTeam[firstDefIdx];
            outX[i] = fd.x + gx * 6.5;
            outZ[i] = THREE.MathUtils.lerp(fd.z + gz * 4.5, p.homeZ * 0.55 + ballZ * 0.45, 0.45);
          } else {
            outX[i] = backlineRefAtk * atkDir;
            outZ[i] = p.homeZ * 0.65 + ballZ * 0.35;
          }
          outSprint[i] = isSecondManPress ? 1 : 0;
          continue;
        }

        // Compact unit shift preserving formation role
        const compactZ = THREE.MathUtils.clamp(p.homeZ * 0.62 + ballZ * 0.38, -28, 28);
        if (p.role === 'DEF') {
          const homeOffset = (p.homeX * atkDir + 32) * 0.28;
          const lineAtkX = THREE.MathUtils.clamp(backlineRefAtk + homeOffset, -43.5, 10);
          outX[i] = lineAtkX * atkDir;
          outZ[i] = compactZ;
        } else if (p.role === 'MID') {
          const homeAtk = p.homeX * atkDir;
          const targetAtkX = THREE.MathUtils.clamp(homeAtk * 0.55 + midLineShiftAtk + (ballAtkX < -10 ? -6 : 0), -34, 24);
          outX[i] = targetAtkX * atkDir;
          outZ[i] = compactZ;
        } else {
          // Forwards stay higher as outlet while still dropping compactly with team shape
          const homeAtk = p.homeX * atkDir;
          const targetAtkX = THREE.MathUtils.clamp(homeAtk * 0.45 + fwdLineShiftAtk, -16, 30);
          outX[i] = targetAtkX * atkDir;
          outZ[i] = THREE.MathUtils.clamp(p.homeZ * 0.7 + ballZ * 0.3, -27, 27);
        }
      }
    };

    const computeTeamOffenseTargets = (
      attTeam: SimPlayer[],
      defTeam: SimPlayer[],
      atkDir: number, // +1 for User attacking +50.2, -1 for Opp attacking -50.2
      carrierIdx: number,
      outX: Float64Array,
      outZ: Float64Array,
      outSprint: Uint8Array,
      meta: typeof aiMetaOut,
      recordMeta: boolean
    ) => {
      const ballX = sim.ball.x;
      const ballZ = sim.ball.z;
      const carrier = attTeam[carrierIdx];
      const cx = carrier ? carrier.x : ballX;
      const cz = carrier ? carrier.z : ballZ;
      const carrierAtkX = cx * atkDir;
      const carrierFwd = carrier ? Math.sin(carrier.facing) * atkDir : 1;

      // Find deepest opponent outfield defender for accurate onside line
      let lastDefAtkX = 12;
      for (let d = 0; d < defTeam.length; d++) {
        const df = defTeam[d];
        if (df.role === 'GK') continue;
        const dfAtk = df.x * atkDir;
        if (dfAtk > lastDefAtkX) lastDefAtkX = dfAtk;
      }
      lastDefAtkX = THREE.MathUtils.clamp(lastDefAtkX, -18, 45.5);

      // Default formation-shifted coordinates + mark role groups
      const ballProgress = THREE.MathUtils.clamp(carrierAtkX, -42, 46);
      const isWideCross = carrierAtkX > 16 && Math.abs(cz) > 14;
      const isMidOrFinalThirdFacingFwd = carrierAtkX > -5 && carrierFwd > 0.08;

      let runner1Idx = -1;
      let runner2Idx = -1;
      let frontPostIdx = -1;
      let backPostIdx = -1;

      if (isWideCross) {
        // 1. Box Runs on Crosses: Central striker -> front post, far-side winger/attacker -> back post
        let bestFpScore = -Infinity;
        for (let i = 0; i < attTeam.length; i++) {
          if (i === carrierIdx) continue;
          const p = attTeam[i];
          if (p.role === 'GK') continue;
          const isCentral = Math.abs(p.homeZ) < 10 ? 8 : 0;
          const isSt = p.positionLabel === 'ST' || p.positionLabel === 'CF' ? 12 : p.role === 'FWD' ? 6 : 0;
          const sc = isSt + isCentral + p.x * atkDir * 0.2;
          if (sc > bestFpScore) {
            bestFpScore = sc;
            frontPostIdx = i;
          }
        }
        let bestBpScore = -Infinity;
        const crossSideSign = Math.sign(cz) || 1;
        for (let i = 0; i < attTeam.length; i++) {
          if (i === carrierIdx || i === frontPostIdx) continue;
          const p = attTeam[i];
          if (p.role === 'GK') continue;
          const oppFlank = Math.sign(p.homeZ) !== crossSideSign ? 10 : 0;
          const roleBoost = p.role === 'FWD' ? 10 : p.positionLabel === 'CAM' ? 7 : 0;
          const sc = oppFlank + roleBoost - Math.hypot(p.x - atkDir * 40, p.z + crossSideSign * 6) * 0.25;
          if (sc > bestBpScore) {
            bestBpScore = sc;
            backPostIdx = i;
          }
        }
        runner1Idx = frontPostIdx;
        runner2Idx = backPostIdx;
      } else if (isMidOrFinalThirdFacingFwd) {
        // 2. Forward Runs in Behind (ST, LW, RW, CAM): pick top 1-2 forwards/CAMs
        let best1 = -Infinity;
        let best2 = -Infinity;
        for (let i = 0; i < attTeam.length; i++) {
          if (i === carrierIdx) continue;
          const p = attTeam[i];
          if (p.role === 'GK') continue;
          const isAttacker =
            p.role === 'FWD' || p.positionLabel === 'CAM' || p.positionLabel === 'LM' || p.positionLabel === 'RM';
          if (!isAttacker) continue;
          const distToCarrier = Math.hypot(p.x - cx, p.z - cz);
          if (distToCarrier > 36) continue;
          const posPriority = p.role === 'FWD' ? 14 : p.positionLabel === 'CAM' ? 10 : 6;
          const forwardness = p.x * atkDir * 0.35;
          const score = posPriority + forwardness - Math.abs(distToCarrier - 16) * 0.22;
          if (score > best1) {
            best2 = best1;
            runner2Idx = runner1Idx;
            best1 = score;
            runner1Idx = i;
          } else if (score > best2) {
            best2 = score;
            runner2Idx = i;
          }
        }
      }

      if (recordMeta) {
        meta.runner1Idx = runner1Idx;
        meta.runner2Idx = runner2Idx;
      }

      // Loose-ball chaser when our team touched last (or AI pass/rebound) and ball has no owner
      let looseChaserIdx = -1;
      if (sim.ball.owner === null) {
        const predBallX = THREE.MathUtils.clamp(ballX + sim.ball.vx * 0.28, -PITCH_LENGTH / 2 + 1.0, PITCH_LENGTH / 2 - 1.0);
        const predBallZ = THREE.MathUtils.clamp(ballZ + sim.ball.vz * 0.28, -PITCH_WIDTH / 2 + 1.0, PITCH_WIDTH / 2 - 1.0);
        const shouldAssignUserLoose =
          recordMeta && !sim.lockedReceiverId && !sim.crossTargetId;
        const shouldAssignOppLoose = !recordMeta && carrierIdx === -1;

        if (shouldAssignOppLoose || shouldAssignUserLoose) {
          let bestLooseDist = Infinity;
          for (let i = 0; i < attTeam.length; i++) {
            if (i === carrierIdx) continue;
            const p = attTeam[i];
            if (p.role === 'GK' || p.pickupCooldown > 0) continue;
            const d = Math.hypot(p.x - predBallX, p.z - predBallZ);
            if (d < bestLooseDist) {
              bestLooseDist = d;
              looseChaserIdx = i;
            }
          }
          if (looseChaserIdx === -1 && shouldAssignOppLoose) {
            for (let i = 0; i < attTeam.length; i++) {
              if (i === carrierIdx) continue;
              const p = attTeam[i];
              if (p.role === 'GK') continue;
              const d = Math.hypot(p.x - predBallX, p.z - predBallZ);
              if (d < bestLooseDist) {
                bestLooseDist = d;
                looseChaserIdx = i;
              }
            }
          }
          if (shouldAssignUserLoose && looseChaserIdx >= 0 && carrier && carrier.role !== 'GK' && carrier.ankleBrokenTimer <= 0) {
            const ctrlDist = Math.hypot(carrier.x - predBallX, carrier.z - predBallZ);
            if (ctrlDist <= bestLooseDist + 2.5 && !sim.pressHeld) {
              looseChaserIdx = -1;
            }
          }
        }
      }

      // 3. Assign every off-ball attacking teammate's target position
      for (let i = 0; i < attTeam.length; i++) {
        outSprint[i] = 0;
        const p = attTeam[i];
        if (p.role === 'GK' || i === carrierIdx) {
          outX[i] = p.x;
          outZ[i] = p.z;
          continue;
        }

        if (i === looseChaserIdx) {
          const ballSpeed = Math.hypot(sim.ball.vx, sim.ball.vz);
          const dNow = Math.hypot(p.x - ballX, p.z - ballZ);
          const leadT = THREE.MathUtils.clamp(dNow / Math.max(10.5, ballSpeed + 8.5), 0.05, 0.72);
          outX[i] = THREE.MathUtils.clamp(ballX + sim.ball.vx * leadT, -PITCH_LENGTH / 2 + 1.0, PITCH_LENGTH / 2 - 1.0);
          outZ[i] = THREE.MathUtils.clamp(ballZ + sim.ball.vz * leadT, -PITCH_WIDTH / 2 + 1.0, PITCH_WIDTH / 2 - 1.0);
          outSprint[i] = 1;
          continue;
        }

        // Cross Box Runners
        if (i === frontPostIdx) {
          const crossSideSign = Math.sign(cz) || 1;
          outX[i] = atkDir * 41.2;
          outZ[i] = crossSideSign * 3.8;
          outSprint[i] = 1;
          if (recordMeta) {
            meta.runner1Idx = i;
            meta.runner1Angle = Math.atan2(outX[i] - p.x, outZ[i] - p.z);
          }
          continue;
        }
        if (i === backPostIdx) {
          const crossSideSign = Math.sign(cz) || 1;
          outX[i] = atkDir * 42.6;
          outZ[i] = -crossSideSign * 5.8;
          outSprint[i] = 1;
          if (recordMeta) {
            meta.runner2Idx = i;
            meta.runner2Angle = Math.atan2(outX[i] - p.x, outZ[i] - p.z);
          }
          continue;
        }

        // Triggered Forward Runs in Behind (diagonal into open channel, staying just onside)
        if (i === runner1Idx || i === runner2Idx) {
          const onsideTargetAtk = Math.min(44.5, Math.max(carrierAtkX + 14.5, lastDefAtkX - 0.55));
          const diagOffsetZ =
            Math.abs(p.homeZ) > 10
              ? -Math.sign(p.homeZ) * 4.2 // wingers cut diagonally inside toward half-space
              : p.aiRunSign * 5.2; // central forwards dart into inside channels
          const targetZ = THREE.MathUtils.clamp(p.homeZ * 0.78 + diagOffsetZ, -25, 25);
          outX[i] = onsideTargetAtk * atkDir;
          outZ[i] = targetZ;
          outSprint[i] = 1;
          if (recordMeta) {
            const ang = Math.atan2(outX[i] - p.x, outZ[i] - p.z);
            if (i === runner1Idx) meta.runner1Angle = ang;
            else meta.runner2Angle = ang;
          }
          continue;
        }

        // Support Angles & Triangle Passing (MID & Fullbacks) + Rest-Defense CBs
        const isFullback =
          p.positionLabel === 'LB' ||
          p.positionLabel === 'RB' ||
          p.positionLabel === 'LWB' ||
          p.positionLabel === 'RWB';

        let tx: number;
        let tz: number;

        if (p.role === 'MID' || isFullback) {
          // Position 6m–14m from ball carrier at a clean diagonal support triangle
          const homeAtk = p.homeX * atkDir;
          const desiredShiftAtk = isFullback
            ? THREE.MathUtils.clamp(ballProgress - 4 + (homeAtk + 24) * 0.25, -34, 34)
            : THREE.MathUtils.clamp(ballProgress + (homeAtk + 8) * 0.45, -30, 36);
          tx = desiredShiftAtk * atkDir;

          // Keep width for fullbacks/wide mids, open triangle offset for CMs/CDMs/CAMs
          const lateralSign = Math.abs(p.homeZ) > 3 ? Math.sign(p.homeZ) : p.aiRunSign;
          const baseWidth = isFullback ? 20 : Math.abs(p.homeZ) > 12 ? Math.abs(p.homeZ) : 9.5;
          tz = THREE.MathUtils.clamp(
            lateralSign * baseWidth * 0.65 + cz * 0.35,
            -29,
            29
          );

          // Pull/push distance into crisp 6m-14m triangle range for nearby support players
          const dxC = tx - cx;
          const dzC = tz - cz;
          const dC = Math.hypot(dxC, dzC);
          if (dC > 14 && Math.hypot(p.x - cx, p.z - cz) < 22) {
            const scale = 11.5 / dC;
            tx = cx + dxC * scale;
            tz = cz + dzC * scale;
          } else if (dC < 6 && dC > 0.1) {
            const scale = 7.5 / dC;
            tx = cx + dxC * scale;
            tz = cz + dzC * scale;
          }

          // Pass-lane occlusion check: don't hide directly behind a defender!
          const ldx = tx - cx;
          const ldz = tz - cz;
          const lLen = Math.hypot(ldx, ldz);
          if (lLen > 2) {
            const ux = ldx / lLen;
            const uz = ldz / lLen;
            for (let d = 0; d < defTeam.length; d++) {
              const df = defTeam[d];
              if (df.role === 'GK') continue;
              const proj = (df.x - cx) * ux + (df.z - cz) * uz;
              if (proj > 1.2 && proj < lLen - 0.8) {
                const perpX = -uz;
                const perpZ = ux;
                const signedPerp = (df.x - cx) * perpX + (df.z - cz) * perpZ;
                if (Math.abs(signedPerp) < 2.2) {
                  // Step laterally out of the defender's shadow toward pitch interior
                  const shiftDir = tz * perpZ >= 0 ? -1 : 1;
                  const side = Math.abs(signedPerp) > 0.2 ? -Math.sign(signedPerp) : shiftDir;
                  tx = THREE.MathUtils.clamp(tx + perpX * side * 4.5, -45, 45);
                  tz = THREE.MathUtils.clamp(tz + perpZ * side * 4.5, -29, 29);
                  break;
                }
              }
            }
          }
        } else if (p.role === 'FWD') {
          // Remaining forward not currently sprinting in behind: stay near onside pocket
          const pocketAtk = Math.min(43, Math.min(lastDefAtkX - 1.2, Math.max(ballProgress + 8, p.homeX * atkDir)));
          tx = pocketAtk * atkDir;
          tz = THREE.MathUtils.clamp(p.homeZ * 0.8 + cz * 0.2, -26, 26);
        } else {
          // Rest-defense center-backs hold ~18m behind the ball to guard against counters
          const cbAtk = THREE.MathUtils.clamp(ballProgress - 20 + (p.homeX * atkDir + 34) * 0.35, -42, 12);
          tx = cbAtk * atkDir;
          tz = THREE.MathUtils.clamp(p.homeZ * 0.65 + cz * 0.35, -20, 20);
        }

        outX[i] = tx;
        outZ[i] = tz;
      }
    };

    const stepSimulation = (rawDt: number) => {
      if (preMatchOverlayActiveRef.current) {
        const dt = Math.min(rawDt, 0.05);
        simElapsed += dt;
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        aimArrow.update(false, 0, 0, 0, 0.3, 'idle');
        targetRing.update(false, 0, 0, false, dt);
        [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, false, false);
        });
        ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
        const angle = simElapsed * 0.24;
        const desiredCamX = Math.sin(angle) * 16;
        const desiredCamY = 17.5;
        const desiredCamZ = 28 + Math.cos(angle) * 3.5;
        const camAlpha = 1 - Math.exp(-3 * dt);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, camAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, camAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, camAlpha);
        _camTarget.set(0, 0.8, 0);
        camera.lookAt(_camTarget);
        return;
      }
      if (isOnlineGuest) {
        stepGuestClient(rawDt);
        return;
      }
      if (pausedRef.current || endedRef.current) return;
      const dt = Math.min(rawDt, 0.05);
      simElapsed += dt;

      tricksterBurst.update(dt);
      bruiserWave.update(dt);
      calloutPool.update(dt);
      if (sim.matchPhase !== 'PLAYING' || sim.goalResetTimer > 0 || sim.vsaResetTimer > 0 || sim.setPiece.active) {
        speedLines.update(false, 0, 0, 0, simElapsed);
      }

      if (modeRef.current === 'vs_attack' && vsaPreKickoffActiveRef.current) {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        const koFocus =
          sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
          sim.userTeam[sim.controlledIndex];
        [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });
        ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
        updateBroadcastCamera(dt, koFocus);
        return;
      }

      // Halftime pause (offline Team Management overlay OR brief 1.4s online banner)
      if (sim.matchPhase === 'HALFTIME') {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        if (isOnlineHost && sim.halftimeTimer > 0) {
          sim.halftimeTimer -= dt;
          if (sim.halftimeTimer <= 0) {
            playWhistleSound();
            startSecondHalfKickoff();
            if (onlineConfig) {
              hostSyncSeq += 1;
              void publishHostState(onlineConfig.roomId, buildHostNetState(hostSyncSeq));
            }
          }
        }
        return;
      }

      // Clear brief kickoff banner / kickoffTeam marker once play progresses or ball leaves spot
      if (sim.matchPhase === 'PLAYING' && (sim.kickoffTeam !== null || sim.kickoffBannerTimer > 0)) {
        if (sim.kickoffBannerTimer > 0) {
          sim.kickoffBannerTimer = Math.max(0, sim.kickoffBannerTimer - dt);
        }
        const ballMovedFromSpot = Math.hypot(sim.ball.x, sim.ball.z) > 1.25 || sim.ball.owner === null;
        if (ballMovedFromSpot || sim.kickoffBannerTimer <= 0) {
          sim.kickoffTeam = null;
          if (
            hudSyncRef.current.phaseTitle === '2ND HALF · KICKOFF' ||
            hudSyncRef.current.phaseTitle === '2ND HALF KICKOFF'
          ) {
            hudSyncRef.current.phaseTitle = null;
            hudSyncRef.current.phaseSubtitle = null;
            setPhasePrompt(null);
          }
        }
      }

      // Active Out-of-Bounds Set-Piece Reset Window (~0.8s or early user pass/shoot input)
      if (sim.setPiece.active) {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        sim.setPiece.timer -= dt;
        const sp = sim.setPiece;
        sim.ball.x = sp.spotX;
        sim.ball.y = 0.45;
        sim.ball.z = sp.spotZ;
        ballMesh.position.set(sim.ball.x, 0, sim.ball.z);

        const allSpPlayers = [...sim.userTeam, ...sim.oppTeam];
        allSpPlayers.forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });

        const userTriggeredEarly = sp.isUserTeam && (sim.passCharge.active || sim.shootTouch.active);
        if (sp.timer <= 0 || userTriggeredEarly) {
          resumeSetPiece();
        }

        const spControlled =
          sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
          sim.userTeam[sim.controlledIndex];
        updateBroadcastCamera(dt, spControlled);
        return;
      }

      if (sim.xmas.skillResetTimer > 0) {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        sim.xmas.skillResetTimer -= dt;
        sim.ball.x += sim.ball.vx * dt * 0.35;
        sim.ball.y = Math.max(0.45, sim.ball.y - dt * 2.2);
        sim.ball.z += sim.ball.vz * dt * 0.35;
        ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
        [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });
        if (sim.xmas.skillResetTimer <= 0) {
          sim.xmas.skillResetTimer = 0;
          setGoalBanner(null);
          setChanceBanner(null);
          if (sim.xmas.skillAttempt >= sim.xmas.skillMaxAttempts) {
            finishChristmasSkillDrill();
          } else {
            sim.xmas.skillAttempt += 1;
            setSkillAttemptHud(sim.xmas.skillAttempt);
            setupChristmasSkillAttempt(sim.xmas.skillAttempt);
          }
        }
        return;
      }

      if (sim.vsaResetTimer > 0) {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        sim.vsaResetTimer -= dt;
        sim.ball.x += sim.ball.vx * dt * 0.4;
        sim.ball.y = Math.max(0.45, sim.ball.y - dt * 2.5);
        sim.ball.z += sim.ball.vz * dt * 0.4;
        ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
        [...sim.userTeam, ...sim.oppTeam].forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });
        if (sim.vsaResetTimer <= 0) {
          sim.vsaResetTimer = 0;
          setChanceBanner(null);
          setupVSAChance();
        }
        return;
      }

      if (sim.goalResetTimer > 0) {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        sim.goalResetTimer -= dt;
        // Let ball slow inside net during celebration
        sim.ball.x += sim.ball.vx * dt * 0.35;
        sim.ball.y = Math.max(0.45, sim.ball.y - dt * 2);
        sim.ball.z += sim.ball.vz * dt * 0.35;
        ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
        if (sim.goalResetTimer <= 0) {
          hudSyncRef.current.goalBanner = null;
          setGoalBanner(null);
          if (modeRef.current === 'vs_attack') {
            setupVSAChance();
          } else if (
            sim.stoppage.active &&
            sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes
          ) {
            finishHalfOrMatch(sim.stoppage.half);
          } else {
            setupKickoff(sim.goalConcedingUser, false);
          }
        }
        return;
      }

      // Manual Kickoff Wait State (Start, Halftime, After Goals in H2H)
      if (sim.matchPhase === 'KICKOFF_WAIT') {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        sim.ball.x = 0;
        sim.ball.y = 0.45;
        sim.ball.z = 0;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.owner = null;
        ballMesh.position.set(0, 0, 0);

        stepChargeIndicators(dt);

        const koControlled =
          sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
          sim.userTeam[sim.controlledIndex];

        if (sim.kickoffState.isUserTeam && koControlled) {
          const aim = getAimVector(koControlled);
          koControlled.facing = aim.angle;
          const koMode: AimMode = sim.passCharge.active
            ? sim.passCharge.isThrough
              ? 'through'
              : 'pass'
            : 'idle';
          const koCharge = sim.passCharge.active ? sim.passCharge.charge : 0.35;
          aimArrow.update(true, 0, 0, aim.angle, koCharge, koMode);
          const previewTgt = findBestPassTarget(
            koControlled,
            aim.x,
            aim.z,
            sim.passCharge.isThrough,
            koCharge
          );
          targetRing.update(
            Boolean(previewTgt),
            previewTgt ? previewTgt.x : 0,
            previewTgt ? previewTgt.z : 0,
            sim.passCharge.active,
            dt
          );
        } else {
          aimArrow.update(false, 0, 0, 0, 0.3, 'idle');
          targetRing.update(false, 0, 0, false, dt);
        }

        const allKoPlayers = [...sim.userTeam, ...sim.oppTeam];
        allKoPlayers.forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });

        if (!sim.kickoffState.isUserTeam) {
          const gi = guestInputRef.current;
          const guestPressedKickoff =
            isOnlineHost &&
            gi.actionSeq !== lastProcessedGuestSeqRef.current.actionSeq &&
            (gi.action === 'pass' || gi.action === 'through' || gi.action === 'cross' || gi.action === 'shoot');
          const guestMovedJoystick =
            isOnlineHost && Math.hypot(gi.moveX, gi.moveZ) > 0.12;

          if (!isOnlineHost) {
            sim.kickoffState.timer -= dt;
          }
          if (guestMovedJoystick && !guestPressedKickoff) {
            // Guest started dribbling on kickoff: unlock player movement immediately!
            playWhistleSound();
            const oppStriker =
              sim.oppTeam.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
              sim.oppTeam.find((p) => p.role === 'FWD') ||
              sim.oppTeam[9] ||
              sim.oppTeam[1];
            if (oppStriker) {
              const oppIdx = sim.oppTeam.indexOf(oppStriker);
              if (oppIdx >= 0) sim.awayControlledIndex = oppIdx;
              oppStriker.x = 1.05;
              oppStriker.z = 0;
              sim.ball.owner = oppStriker;
              sim.ball.lastTouchIsUser = false;
              sim.ball.lastTouchName = oppStriker.name;
            }
            sim.kickoffTeam = null;
            sim.matchPhase = 'PLAYING';
            hudSyncRef.current.phaseTitle = null;
            hudSyncRef.current.phaseSubtitle = null;
            setPhasePrompt(null);
            setHasPossession(false);
          } else if ((!isOnlineHost && sim.kickoffState.timer <= 0) || guestPressedKickoff) {
            if (guestPressedKickoff) {
              lastProcessedGuestSeqRef.current.actionSeq = gi.actionSeq;
            }
            playWhistleSound();
            const oppStriker =
              sim.oppTeam.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
              sim.oppTeam.find((p) => p.role === 'FWD') ||
              sim.oppTeam[9] ||
              sim.oppTeam[1];
            const oppMid =
              sim.oppTeam.find((p) => p.role === 'MID') ||
              sim.oppTeam.find((p) => p !== oppStriker && p.role !== 'GK') ||
              oppStriker;
            const dx = oppMid.x - sim.ball.x;
            const dz = oppMid.z - sim.ball.z;
            const d = Math.max(0.5, Math.hypot(dx, dz));
            sim.ball.owner = null;
            sim.ball.pickupCooldown = 0.08;
            if (oppStriker) {
              oppStriker.pickupCooldown = 0.3;
              oppStriker.facing = Math.atan2(dx, dz);
              oppStriker.rig.kickTimer = 0.25;
            }
            sim.ball.vx = (dx / d) * 26;
            sim.ball.vz = (dz / d) * 26;
            sim.ball.vy = 0.4;
            sim.ball.curveZ = 0;
            sim.ball.lastTouchIsUser = false;
            sim.ball.lastTouchName = oppStriker?.name || 'Striker';
            if (isOnlineHost && oppMid && oppMid.role !== 'GK') {
              const midIdx = sim.oppTeam.indexOf(oppMid);
              if (midIdx >= 0) sim.awayControlledIndex = midIdx;
              sim.awayPassTargetLockTimer = 1.4;
              sim.awayLockedReceiverId = oppMid.id;
            }
            sim.kickoffTeam = null;
            sim.matchPhase = 'PLAYING';
            hudSyncRef.current.phaseTitle = null;
            hudSyncRef.current.phaseSubtitle = null;
            setPhasePrompt(null);
            setHasPossession(false);
          }
        }

        updateBroadcastCamera(dt, koControlled);
        return;
      }

      // Manual Goal Kick Wait State
      if (sim.matchPhase === 'GOAL_KICK_WAIT') {
        pressRing.update(false, 0, 0, simElapsed);
        runArrowA.update(false, 0, 0, 0, simElapsed);
        runArrowB.update(false, 0, 0, 0, simElapsed);
        const gkState = sim.goalKickState;
        sim.ball.x = gkState.spotX;
        sim.ball.y = 0.45;
        sim.ball.z = gkState.spotZ;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.owner = null;
        ballMesh.position.set(sim.ball.x, 0, sim.ball.z);

        stepChargeIndicators(dt);

        const gkTeam = gkState.isUserTeam ? sim.userTeam : sim.oppTeam;
        const gk = gkTeam.find((p) => p.role === 'GK') || gkTeam[0];

        if (gkState.isUserTeam) {
          let steer = sim.joystick.active ? sim.joystick.dirX : 0;
          if (sim.keys.left) steer -= 1;
          if (sim.keys.right) steer += 1;
          steer = THREE.MathUtils.clamp(steer, -1, 1);

          if (Math.abs(steer) > 0.06) {
            gkState.aimAngle = THREE.MathUtils.clamp(
              gkState.aimAngle - steer * 1.45 * dt,
              Math.PI / 2 - 0.98,
              Math.PI / 2 + 0.98
            );
          }

          if (gk) {
            gk.x = gkState.spotX - Math.sin(gkState.aimAngle) * 1.15;
            gk.z = gkState.spotZ - Math.cos(gkState.aimAngle) * 1.15;
            gk.facing = gkState.aimAngle;
          }

          const aimDirX = Math.sin(gkState.aimAngle);
          const aimDirZ = Math.cos(gkState.aimAngle);
          const activeMode: AimMode = sim.shootTouch.active
            ? 'shoot'
            : sim.passCharge.active
              ? sim.passCharge.isThrough
                ? 'through'
                : 'pass'
              : 'idle';
          const activeCharge = sim.shootTouch.active
            ? sim.shootTouch.charge
            : sim.passCharge.active
              ? sim.passCharge.charge
              : 0.4;
          aimArrow.update(
            true,
            gkState.spotX,
            gkState.spotZ,
            gkState.aimAngle,
            activeCharge,
            activeMode
          );

          if (gk) {
            const previewTgt = findBestPassTarget(gk, aimDirX, aimDirZ, false, activeCharge);
            targetRing.update(
              Boolean(previewTgt),
              previewTgt ? previewTgt.x : 0,
              previewTgt ? previewTgt.z : 0,
              sim.passCharge.active,
              dt
            );
          }

          updateGoalKickCamera(dt);
        } else {
          aimArrow.update(false, 0, 0, 0, 0.3, 'idle');
          targetRing.update(false, 0, 0, false, dt);
          gkState.aiTimer -= dt;
          if (gkState.aiTimer <= 0) {
            const target =
              sim.oppTeam.find((p) => p.role === 'MID') ||
              sim.oppTeam.find((p) => p.role !== 'GK') ||
              gk;
            const dx = target.x - sim.ball.x;
            const dz = target.z - sim.ball.z;
            const d = Math.max(1, Math.hypot(dx, dz));
            sim.ball.owner = null;
            sim.ball.pickupCooldown = 0.08;
            if (gk) {
              gk.pickupCooldown = 0.35;
              gk.facing = Math.atan2(dx, dz);
              gk.rig.kickTimer = 0.28;
            }
            sim.ball.vx = (dx / d) * 32;
            sim.ball.vz = (dz / d) * 32;
            sim.ball.vy = 5.4;
            sim.ball.curveZ = 0;
            sim.ball.lastTouchIsUser = false;
            sim.ball.lastTouchName = gk?.name || 'Courtois';
            sim.matchPhase = 'PLAYING';
            hudSyncRef.current.phaseTitle = null;
            hudSyncRef.current.phaseSubtitle = null;
            setPhasePrompt(null);
            setHasPossession(false);
          }
          updateBroadcastCamera(dt);
        }

        const allGkPlayers = [...sim.userTeam, ...sim.oppTeam];
        allGkPlayers.forEach((p) => {
          p.rig.group.position.set(p.x, 0, p.z);
          animatePlayerRig(p.rig, 0, p.facing, dt, p.id === activePlayerIdRef.current, false);
        });
        return;
      }

      if (sim.ball.pickupCooldown > 0) {
        sim.ball.pickupCooldown = Math.max(0, sim.ball.pickupCooldown - dt);
      }
      if (sim.rainbowProtectTimer > 0) {
        sim.rainbowProtectTimer = Math.max(0, sim.rainbowProtectTimer - dt);
      }
      if (sim.powerTrailTimer > 0) {
        sim.powerTrailTimer = Math.max(0, sim.powerTrailTimer - dt);
      }
      sim.userTeam.forEach((p) => {
        if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
        if (p.skillDodgeTimer > 0) p.skillDodgeTimer = Math.max(0, p.skillDodgeTimer - dt);
        if (p.standTackleCooldown > 0) p.standTackleCooldown = Math.max(0, p.standTackleCooldown - dt);
        if (p.aiPassCooldown > 0) p.aiPassCooldown = Math.max(0, p.aiPassCooldown - dt);
        if (p.ankleBrokenTimer > 0) p.ankleBrokenTimer = Math.max(0, p.ankleBrokenTimer - dt);
        if (p.rapidBurstTimer > 0) p.rapidBurstTimer = Math.max(0, p.rapidBurstTimer - dt);
        if (p.bruiserCd > 0) p.bruiserCd = Math.max(0, p.bruiserCd - dt);
      });
      sim.oppTeam.forEach((p) => {
        if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
        if (p.skillDodgeTimer > 0) p.skillDodgeTimer = Math.max(0, p.skillDodgeTimer - dt);
        if (p.standTackleCooldown > 0) p.standTackleCooldown = Math.max(0, p.standTackleCooldown - dt);
        if (p.aiPassCooldown > 0) p.aiPassCooldown = Math.max(0, p.aiPassCooldown - dt);
        if (p.ankleBrokenTimer > 0) p.ankleBrokenTimer = Math.max(0, p.ankleBrokenTimer - dt);
        if (p.rapidBurstTimer > 0) p.rapidBurstTimer = Math.max(0, p.rapidBurstTimer - dt);
        if (p.bruiserCd > 0) p.bruiserCd = Math.max(0, p.bruiserCd - dt);
      });
      if (sim.autoSwitchCooldown > 0) {
        sim.autoSwitchCooldown = Math.max(0, sim.autoSwitchCooldown - dt);
      }
      if (sim.passTargetLockTimer > 0) {
        sim.passTargetLockTimer = Math.max(0, sim.passTargetLockTimer - dt);
        // Unlock early once the ball reaches the intended receiver or is intercepted by an opponent
        if (sim.ball.owner) {
          if (
            (sim.lockedReceiverId && sim.ball.owner.id === sim.lockedReceiverId) ||
            !sim.ball.owner.isUser
          ) {
            sim.passTargetLockTimer = 0;
            sim.lockedReceiverId = null;
          }
        }
        if (sim.passTargetLockTimer <= 0) {
          sim.lockedReceiverId = null;
        }
      }

      // Live active player lookup via mutable ref (never stale closure)
      let curControlled =
        sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
        sim.userTeam[sim.controlledIndex];
      const curIsGK = !curControlled || curControlled.role === 'GK';

      // While a pass is in flight and locked to the receiver, never auto-switch away
      const isPassLocked = sim.passTargetLockTimer > 0;
      const activeSkillId = christmasRef.current?.kind === 'skill' ? christmasRef.current.skillGameId : undefined;

      // Instant Defensive & Loose-Ball Switching: every 0.1s, 1.0-unit hysteresis,
      // pick closest outfield player to where the ball will be in 0.25s
      const oppHasBall = Boolean(sim.ball.owner && !sim.ball.owner.isUser);
      const isLooseBall = sim.ball.owner === null && !isPassLocked;
      if (!activeSkillId && !isPassLocked && (oppHasBall || isLooseBall)) {
        sim.autoSwitchCheckTimer -= dt;
        if (curIsGK || (sim.autoSwitchCheckTimer <= 0 && sim.autoSwitchCooldown <= 0)) {
          sim.autoSwitchCheckTimer = 0.1;
          const predX = sim.ball.x + sim.ball.vx * 0.25;
          const predZ = sim.ball.z + sim.ball.vz * 0.25;
          const closestIdx = findClosestIndex(sim.userTeam, predX, predZ, -1, true);
          const candidate = sim.userTeam[closestIdx];
          if (candidate && candidate.id !== activePlayerIdRef.current) {
            const curDist = curControlled
              ? Math.hypot(curControlled.x - predX, curControlled.z - predZ)
              : Infinity;
            const candDist = Math.hypot(candidate.x - predX, candidate.z - predZ);
            if (curIsGK || candDist + 1.0 <= curDist) {
              // Preserve momentum: mark short carry window so velocity is not snapped to zero
              candidate.switchMomentumTimer = 0.2;
              syncActivePlayer(candidate);
              curControlled = candidate;
            }
          }
        }
      } else if (!isPassLocked) {
        sim.autoSwitchCheckTimer = 0.08;
      }

      stepChargeIndicators(dt);

      // 1. Move Controlled User Player (camera-relative screen axes + PlayStyles + smooth receiver path momentum + stamina)
      const controlled = curControlled;
      if (controlled) {
        const screenInput = getScreenDirectionalInput();
        const ovrScale = 0.9 + (controlled.ovr - 115) * 0.02; // Higher OVR = faster sprint
        const paceScale = 0.92 + ((controlled.pace ?? 90) - 90) * 0.006;
        const dribbleScale = sim.ball.owner === controlled ? 1 + Math.max(0, (controlled.dribbling ?? 90) - 90) * 0.008 : 1;
        const staminaFactor = 0.78 + 0.22 * (controlled.stamina / 100);
        const baseSpeed = 11.2 * ovrScale * paceScale * dribbleScale * staminaFactor;
        const isSprinting = sim.sprintHeld || controlled.rouletteTimer > 0;
        const accelTier = getPlayStyleTier(controlled.playStyles, 'accelerator');
        const tricksterTier = getPlayStyleTier(controlled.playStyles, 'trickster');
        const activelySprinting =
          isSprinting &&
          screenInput.hasInput &&
          controlled.skillMoveTimer <= 0 &&
          controlled.tackleTimer <= 0 &&
          controlled.ankleBrokenTimer <= 0;

        if (!controlled.rapidWasSprinting && activelySprinting && accelTier !== 'none') {
          controlled.rapidBurstTimer = 1.5;
          calloutPool.trigger('rapid', controlled.x, controlled.z);
        }
        controlled.rapidWasSprinting = activelySprinting;

        const rapidSpeedMult =
          controlled.rapidBurstTimer > 0 && isSprinting && accelTier !== 'none'
            ? accelTier === 'gold'
              ? 1.24
              : 1.2
            : 1.0;
        const speed = (isSprinting ? baseSpeed * 1.38 : baseSpeed) * rapidSpeedMult;

        speedLines.update(
          activelySprinting && controlled.rapidBurstTimer > 0 && accelTier !== 'none',
          controlled.x,
          controlled.z,
          controlled.facing,
          simElapsed,
          accelTier === 'gold'
        );

        // Realistic stamina drain during active play
        const ctrlDrain = (isSprinting && screenInput.hasInput ? 1.85 : screenInput.hasInput ? 0.95 : 0.32) * dt;
        controlled.stamina = Math.max(15, controlled.stamina - ctrlDrain);

        if (controlled.switchMomentumTimer > 0) {
          controlled.switchMomentumTimer = Math.max(0, controlled.switchMomentumTimer - dt);
        }

        // Compute target point on incoming pass/cross path when actively receiving
        let pathAssistVx = 0;
        let pathAssistVz = 0;
        let hasPathAssist = false;
        let ballDistToReceiver = Infinity;
        if (sim.crossTargetId === controlled.id && sim.ball.owner === null) {
          ballDistToReceiver = Math.hypot(sim.crossDestX - controlled.x, sim.crossDestZ - controlled.z);
          const bx = sim.crossDestX - controlled.x;
          const bz = sim.crossDestZ - controlled.z;
          const bd = Math.hypot(bx, bz);
          if (bd > 0.35) {
            hasPathAssist = true;
            const guideSpeed = speed * 1.04;
            pathAssistVx = (bx / bd) * guideSpeed;
            pathAssistVz = (bz / bd) * guideSpeed;
          }
        } else if (isPassLocked && sim.lockedReceiverId === controlled.id && sim.ball.owner === null) {
          const bSpeed = Math.hypot(sim.ball.vx, sim.ball.vz);
          ballDistToReceiver = Math.hypot(sim.ball.x - controlled.x, sim.ball.z - controlled.z);
          let interceptX = sim.ball.x;
          let interceptZ = sim.ball.z;
          if (bSpeed > 1.5 && ballDistToReceiver > 2.2) {
            const ux = sim.ball.vx / bSpeed;
            const uz = sim.ball.vz / bSpeed;
            const proj = Math.max(
              0,
              (controlled.x - sim.ball.x) * ux + (controlled.z - sim.ball.z) * uz
            );
            interceptX = sim.ball.x + ux * proj;
            interceptZ = sim.ball.z + uz * proj;
          }
          const bx = interceptX - controlled.x;
          const bz = interceptZ - controlled.z;
          const bd = Math.hypot(bx, bz);
          if (bd > 0.2) {
            hasPathAssist = true;
            const guideSpeed = speed * 0.94;
            pathAssistVx = (bx / bd) * guideSpeed;
            pathAssistVz = (bz / bd) * guideSpeed;
          }
        }

        if (controlled.ankleBrokenTimer > 0) {
          const freezeDamp = Math.pow(0.002, dt);
          controlled.vx *= freezeDamp;
          controlled.vz *= freezeDamp;
        } else if (controlled.skillMoveTimer > 0) {
          controlled.skillMoveTimer = Math.max(0, controlled.skillMoveTimer - dt);
          const progress =
            controlled.skillMoveDuration > 0
              ? 1 - controlled.skillMoveTimer / controlled.skillMoveDuration
              : 1;
          const fwdX = controlled.skillDirX;
          const fwdZ = controlled.skillDirZ;
          const latX = -fwdZ;
          const latZ = fwdX;
          const trickBoost =
            tricksterTier === 'gold' ? 1.28 : tricksterTier === 'silver' ? 1.18 : 1.0;

          if (controlled.skillMoveType === 'rainbow') {
            // Player sprints forward under the rainbow flick arc (explosive burst for Trickster)
            const burst = baseSpeed * 1.48 * trickBoost;
            controlled.vx = fwdX * burst;
            controlled.vz = fwdZ * burst;
            controlled.facing = Math.atan2(fwdX, fwdZ);
          } else if (controlled.skillMoveType === 'elastico') {
            // Quick lateral left-right snap burst (sharper cut + exit burst for Trickster)
            const snapPhase = progress < 0.42 ? 1 : -1;
            const latBase = progress < 0.42 ? 15.5 : 17.5;
            const latSpeed = snapPhase * controlled.skillSide * latBase * trickBoost;
            const fwdSpeed = (progress < 0.42 ? baseSpeed * 0.85 : baseSpeed * 1.52) * trickBoost;
            controlled.vx = fwdX * fwdSpeed + latX * latSpeed;
            controlled.vz = fwdZ * fwdSpeed + latZ * latSpeed;
            controlled.facing = Math.atan2(fwdX, fwdZ);
          } else if (controlled.skillMoveType === 'roulette') {
            // Curve tightly past defender while spinning 360 degrees
            const arcSide = Math.sin(progress * Math.PI) * controlled.skillSide * 8.5 * trickBoost;
            const fwdSpeed = baseSpeed * 1.32 * trickBoost;
            controlled.vx = fwdX * fwdSpeed + latX * arcSide;
            controlled.vz = fwdZ * fwdSpeed + latZ * arcSide;
          }

          if (controlled.skillMoveTimer <= 0) {
            controlled.skillMoveType = 'none';
          }
        } else if (controlled.tackleTimer > 0) {
          controlled.tackleTimer -= dt;
        } else if (sim.powerShotWindup.active && sim.powerShotWindup.shooterId === controlled.id) {
          // Planted 0.35s Power Shot wind-up stance
          controlled.vx *= Math.pow(0.02, dt);
          controlled.vz *= Math.pow(0.02, dt);
          if (screenInput.hasInput) {
            controlled.facing = Math.atan2(screenInput.x, screenInput.z);
          } else {
            controlled.facing = Math.atan2(PITCH_LENGTH / 2 - 1 - controlled.x, -controlled.z);
          }
        } else if (activeSkillId === 'free_kick') {
          // Dead-ball kicker pivots on the spot to aim without walking off the tee
          controlled.vx = 0;
          controlled.vz = 0;
          if (screenInput.hasInput) {
            controlled.facing = Math.atan2(screenInput.x, screenInput.z);
          }
        } else if (screenInput.hasInput) {
          const baseBlend = controlled.switchMomentumTimer > 0 ? 14 : 28;
          const blendRate =
            controlled.rapidBurstTimer > 0 && isSprinting && accelTier !== 'none'
              ? baseBlend * 1.48
              : baseBlend;
          const t = Math.min(1, blendRate * dt);
          let targetVx = screenInput.x * speed;
          let targetVz = screenInput.z * speed;

          if (hasPathAssist) {
            const assistWeight = ballDistToReceiver < 4.0 ? 0.5 : 0.32;
            targetVx = targetVx * (1 - assistWeight) + pathAssistVx * assistWeight;
            targetVz = targetVz * (1 - assistWeight) + pathAssistVz * assistWeight;
          }

          controlled.vx += (targetVx - controlled.vx) * t;
          controlled.vz += (targetVz - controlled.vz) * t;
          controlled.facing = Math.atan2(screenInput.x, screenInput.z);
        } else if (hasPathAssist) {
          // Keep idle receiver moving smoothly toward the incoming ball's path
          const t = Math.min(1, 16 * dt);
          controlled.vx += (pathAssistVx - controlled.vx) * t;
          controlled.vz += (pathAssistVz - controlled.vz) * t;
          if (Math.hypot(controlled.vx, controlled.vz) > 0.3) {
            controlled.facing = Math.atan2(controlled.vx, controlled.vz);
          }
        } else {
          // Milder deceleration while carrying post-switch momentum
          const damp = controlled.switchMomentumTimer > 0 ? Math.pow(0.08, dt) : Math.pow(0.001, dt);
          controlled.vx *= damp;
          controlled.vz *= damp;
        }

        if (controlled.rouletteTimer > 0) {
          controlled.rouletteTimer = Math.max(0, controlled.rouletteTimer - dt);
        }

        // Step active 0.35s Power Shot zoom wind-up
        if (sim.powerShotWindup.active) {
          const windupShooter = sim.userTeam.find((p) => p.id === sim.powerShotWindup.shooterId);
          const windupDist = windupShooter
            ? Math.hypot(windupShooter.x - sim.ball.x, windupShooter.z - sim.ball.z)
            : Infinity;
          const validWindup =
            windupShooter &&
            sim.matchPhase === 'PLAYING' &&
            (sim.ball.owner === windupShooter ||
              (sim.ball.owner === null && windupDist < 4.5));

          if (!validWindup) {
            sim.powerShotWindup.active = false;
            sim.shootTouch.active = false;
            setShootCharge(0);
            setShotModAim('normal');
          } else {
            sim.powerShotWindup.timer -= dt;
            if (sim.powerShotWindup.timer <= 0) {
              const finalCharge = sim.powerShotWindup.charge;
              const isAir = sim.powerShotWindup.isAirborne;
              sim.powerShotWindup.active = false;
              sim.shootTouch.active = false;
              sim.shootTouch.pointerId = null;
              setShootCharge(0);
              setShotModAim('normal');
              executeShot(windupShooter, finalCharge, 'power', isAir);
            }
          }
        }
      }

      // Active Goalkeeper AI: Goal-line tracking, 1v1 box rush & smother, and diving save prediction
      const updateGoalkeeperAI = (gk: SimPlayer, isUserGK: boolean) => {
        const goalLineX = isUserGK ? -50.2 : 50.2;
        const forwardSign = isUserGK ? 1 : -1;
        gk.facing = isUserGK ? Math.PI / 2 : -Math.PI / 2;

        // 1. If GK caught/claimed the ball -> hold briefly, then pass out to a teammate
        if (sim.ball.owner === gk) {
          gk.gkReactTimer = 0;
          gk.gkPendingDive = false;
          gk.gkTrackedShotId = 0;
          gk.gkHoldTimer -= dt;
          gk.vx = (goalLineX + forwardSign * 1.5 - gk.x) * 4;
          gk.vz = (0 - gk.z) * 4;
          if (!isUserGK && modeRef.current === 'vs_attack') {
            sim.ball.owner = null;
            sim.ball.vx = -14;
            queueVSATurnReset('SAVED BY KEEPER!', 0.85);
            return;
          }
          if (gk.gkHoldTimer <= 0) {
            const team = isUserGK ? sim.userTeam : sim.oppTeam;
            const target = team.find((t) => t.role === 'MID') || team.find((t) => t.role !== 'GK') || gk;
            const dx = target.x - gk.x;
            const dz = target.z - gk.z;
            const dist = Math.max(1, Math.hypot(dx, dz));
            sim.ball.owner = null;
            sim.ball.pickupCooldown = 0.08;
            gk.pickupCooldown = 0.35;
            sim.ball.vx = (dx / dist) * 28;
            sim.ball.vz = (dz / dist) * 28;
            sim.ball.vy = 3.8;
            sim.ball.curveZ = 0;
            sim.ball.lastTouchIsUser = isUserGK;
            sim.ball.lastTouchName = gk.name;
            gk.rig.kickTimer = 0.25;
            if (isUserGK && target.role !== 'GK') {
              target.switchMomentumTimer = 0.2;
              syncActivePlayer(target);
              sim.passTargetLockTimer = 1.6;
              sim.lockedReceiverId = target.id;
              sim.autoSwitchCooldown = 0.35;
            } else if (!isUserGK && isOnlineHost && target.role !== 'GK') {
              const tIdx = sim.oppTeam.indexOf(target);
              if (tIdx >= 0) sim.awayControlledIndex = tIdx;
              sim.awayPassTargetLockTimer = 1.6;
              sim.awayLockedReceiverId = target.id;
              sim.awayAutoSwitchCooldown = 0.35;
            }
            setHasPossession(isUserGK);
          }
          return;
        }

        if (sim.ball.owner !== null) {
          gk.gkReactTimer = 0;
          gk.gkPendingDive = false;
          gk.gkTrackedShotId = 0;
        }

        // 2. Active 3D Diving Save Physics (30% reduced dive speed cap so corners beat the keeper cleanly)
        if (gk.diveTimer > 0) {
          gk.diveTimer = Math.max(0, gk.diveTimer - dt);
          const diveElapsed = Math.max(0, gk.diveDuration - gk.diveTimer);
          const diveRamp = Math.min(1, diveElapsed / 0.14);
          const maxDiveLateral = 6.2 * diveRamp;
          gk.vx = (goalLineX + forwardSign * 0.4 - gk.x) * 4.2;
          gk.vz = THREE.MathUtils.clamp((gk.diveTargetZ - gk.z) * 5.6, -maxDiveLateral, maxDiveLateral);
          return;
        }

        // 3. Diving Save Prediction with realistic 0.18s–0.25s human reaction delay
        const ballSpeed = Math.hypot(sim.ball.vx, sim.ball.vz);
        const isIncomingShot =
          sim.ball.owner === null &&
          ballSpeed > 14 &&
          (isUserGK
            ? sim.ball.vx < -8 && sim.ball.x < 18
            : sim.ball.vx > 8 && sim.ball.x > -18);

        if (isIncomingShot) {
          const tCross = (goalLineX - sim.ball.x) / sim.ball.vx;
          if (tCross > 0.01 && tCross < 1.35) {
            const activeShotKey = sim.ball.shotId || -1;
            if (!gk.gkPendingDive && gk.gkTrackedShotId !== activeShotKey) {
              gk.gkTrackedShotId = activeShotKey;
              gk.gkPendingDive = true;
              const ovrReactionBonus = THREE.MathUtils.clamp((gk.ovr - 110) * 0.002, 0, 0.025);
              gk.gkReactTimer = THREE.MathUtils.clamp(
                0.24 - ovrReactionBonus - Math.random() * 0.035,
                0.18,
                0.25
              );
            }

            if (gk.gkPendingDive && gk.gkReactTimer > 0) {
              gk.gkReactTimer = Math.max(0, gk.gkReactTimer - dt);
              // Hold balanced stance during human reaction beat instead of frame-1 teleporting
              gk.vx *= Math.pow(0.06, dt);
              gk.vz *= Math.pow(0.06, dt);
              if (gk.gkReactTimer > 0) {
                return;
              }
            }

            if (gk.gkPendingDive) {
              gk.gkPendingDive = false;
              // Keeper misreads part of late curve spin (62% read) so Finesse Expert shots bend past fingertips
              const predZ =
                sim.ball.z + sim.ball.vz * tCross + 0.5 * (sim.ball.curveZ * 0.62) * tCross * tCross;
              const predY = Math.max(
                0.45,
                sim.ball.y + sim.ball.vy * tCross - 0.5 * (18 + sim.ball.dipAccel * 0.5) * tCross * tCross
              );
              if (Math.abs(predZ) <= GOAL_HALF_WIDTH + 1.4) {
                const targetZ = THREE.MathUtils.clamp(
                  predZ,
                  -GOAL_HALF_WIDTH + 0.3,
                  GOAL_HALF_WIDTH - 0.3
                );
                const dz = targetZ - gk.z;
                if (Math.abs(dz) > 0.28 || predY > 1.05 || ballSpeed > 18) {
                  gk.diveDuration = 0.72;
                  gk.diveTimer = 0.72;
                  gk.diveDir = dz >= 0 ? 1 : -1;
                  gk.diveTargetZ = targetZ;
                  gk.diveHeight = THREE.MathUtils.clamp(predY - 0.65, 0.25, 1.85);
                  return;
                }
              }
            }
          }
        } else {
          gk.gkPendingDive = false;
          gk.gkReactTimer = 0;
        }

        // 4. 1v1 Rush: reduced rush speed (8.2 vs 11.4) so Trickster moves & angled finishes beat rushing GK
        const boxDepth = Math.abs(sim.ball.x - goalLineX);
        const distToBall = Math.hypot(gk.x - sim.ball.x, gk.z - sim.ball.z);
        const oppAttackingBox =
          boxDepth < 16 &&
          Math.abs(sim.ball.z) < 16 &&
          distToBall < 10 &&
          (!sim.ball.owner || sim.ball.owner.isUser !== isUserGK);

        if (oppAttackingBox) {
          const teamDefenders = isUserGK ? sim.userTeam : sim.oppTeam;
          const blockerBetween = teamDefenders.some(
            (d) =>
              d.role !== 'GK' &&
              Math.hypot(d.x - sim.ball.x, d.z - sim.ball.z) < 2.2 &&
              (isUserGK ? d.x > sim.ball.x - 1.5 : d.x < sim.ball.x + 1.5)
          );
          if (!blockerBetween) {
            const dx = sim.ball.x - gk.x;
            const dz = sim.ball.z - gk.z;
            const d = Math.max(0.1, Math.hypot(dx, dz));
            gk.vx = (dx / d) * 8.2;
            gk.vz = (dz / d) * 8.2;
            gk.facing = Math.atan2(dx, dz);

            const carrierDodging = Boolean(
              sim.ball.owner && (sim.ball.owner.skillDodgeTimer > 0 || sim.ball.owner.skillMoveTimer > 0)
            );
            // Tightened smother radius (~1.05m) and bypassed when attacker executes a skill move
            if (!carrierDodging && d < 1.05 && sim.ball.y < 1.95 && gk.pickupCooldown <= 0) {
              sim.ball.owner = gk;
              gk.gkHoldTimer = 0.8;
              sim.ball.pickupCooldown = 0.3;
              sim.ball.lastTouchIsUser = isUserGK;
              sim.ball.lastTouchName = gk.name;
              sim.ball.curveZ = 0;
              setHasPossession(isUserGK);
              setChanceBanner('GK CLAIM!');
              window.setTimeout(() => setChanceBanner(null), 900);
            }
            return;
          }
        }

        // 5. Goal-line Positioning: lateral shuffle speed capped 30% lower (7.35 m/s)
        const patrolX = goalLineX + forwardSign * 0.65;
        const desiredZ = THREE.MathUtils.clamp(
          sim.ball.z * 0.58,
          -GOAL_HALF_WIDTH + 0.5,
          GOAL_HALF_WIDTH - 0.5
        );
        gk.vx = (patrolX - gk.x) * 3.4;
        gk.vz = THREE.MathUtils.clamp((desiredZ - gk.z) * 4.0, -7.35, 7.35);
      };

      // 2. Tactical Teammate AI (User Team off-ball: runs in behind, triangles, box runs, 1st/2nd def & 2nd-man press)
      const userHasBall = sim.ball.owner ? sim.ball.owner.isUser : sim.ball.lastTouchIsUser;
      const activeUserIdx = sim.userTeam.findIndex((p) => p.id === activePlayerIdRef.current);
      const ctrlIdxResolved = activeUserIdx >= 0 ? activeUserIdx : sim.controlledIndex;

      aiMetaOut.pressIdx = -1;
      aiMetaOut.runner1Idx = -1;
      aiMetaOut.runner2Idx = -1;

      if (userHasBall) {
        const carrierIdx = sim.ball.owner && sim.ball.owner.isUser
          ? sim.userTeam.indexOf(sim.ball.owner)
          : ctrlIdxResolved;
        computeTeamOffenseTargets(
          sim.userTeam,
          sim.oppTeam,
          1,
          carrierIdx,
          userAiTargetsX,
          userAiTargetsZ,
          userAiSprint,
          aiMetaOut,
          true
        );
      } else {
        computeTeamDefenseTargets(
          sim.userTeam,
          sim.oppTeam,
          1,
          ctrlIdxResolved,
          sim.pressHeld,
          userAiTargetsX,
          userAiTargetsZ,
          userAiSprint,
          aiMetaOut,
          true
        );
      }

      for (let idx = 0; idx < sim.userTeam.length; idx++) {
        const p = sim.userTeam[idx];
        if (activeSkillId) {
          if (idx === ctrlIdxResolved) continue;
          if (sim.xmas.skillActiveUserIds.includes(p.id) && activeSkillId === 'pass_2v1') {
            // Second attacker makes clean forward support run parallel to the carrier
            const carrier = sim.userTeam[ctrlIdxResolved];
            const runX = THREE.MathUtils.clamp((carrier ? carrier.x : 25) + 4.5, 18, 43.5);
            const runZ = carrier && carrier.z >= 0 ? -7.5 : 7.5;
            smoothSteerAI(p, runX, runZ, 10.6, sim.ball.x, sim.ball.z, dt);
          } else {
            p.vx = 0;
            p.vz = 0;
          }
          continue;
        }
        if (p.role === 'GK') {
          updateGoalkeeperAI(p, true);
          continue;
        }
        if (idx === ctrlIdxResolved) continue;

        const staminaFactor = 0.82 + 0.18 * (p.stamina / 100);
        const paceBoost = 0.94 + ((p.pace ?? 90) - 90) * 0.004;
        const isSprintingRole = userAiSprint[idx] === 1;
        const aiSpeed = (isSprintingRole ? 11.4 : 8.9) * paceBoost * staminaFactor;
        const moveRatio = Math.min(1.2, Math.hypot(p.vx, p.vz) / 10);
        p.stamina = Math.max(15, p.stamina - (0.38 + moveRatio * (isSprintingRole ? 0.85 : 0.6)) * dt);

        smoothSteerAI(p, userAiTargetsX[idx], userAiTargetsZ[idx], aiSpeed, sim.ball.x, sim.ball.z, dt);
      }

      // Update subtle 3D off-ball tactical indicators (Press Ring + Run Arrows)
      if (!userHasBall && sim.pressHeld && aiMetaOut.pressIdx >= 0) {
        const pressMate = sim.userTeam[aiMetaOut.pressIdx];
        if (pressMate && pressMate.role !== 'GK') {
          pressRing.update(true, pressMate.x, pressMate.z, simElapsed);
        } else {
          pressRing.update(false, 0, 0, simElapsed);
        }
      } else {
        pressRing.update(false, 0, 0, simElapsed);
      }

      if (userHasBall && aiMetaOut.runner1Idx >= 0 && aiMetaOut.runner1Idx !== ctrlIdxResolved) {
        const r1 = sim.userTeam[aiMetaOut.runner1Idx];
        if (r1 && r1.role !== 'GK') {
          runArrowA.update(true, r1.x, r1.z, aiMetaOut.runner1Angle, simElapsed, 0);
        } else {
          runArrowA.update(false, 0, 0, 0, simElapsed);
        }
      } else {
        runArrowA.update(false, 0, 0, 0, simElapsed);
      }

      if (userHasBall && aiMetaOut.runner2Idx >= 0 && aiMetaOut.runner2Idx !== ctrlIdxResolved && aiMetaOut.runner2Idx !== aiMetaOut.runner1Idx) {
        const r2 = sim.userTeam[aiMetaOut.runner2Idx];
        if (r2 && r2.role !== 'GK') {
          runArrowB.update(true, r2.x, r2.z, aiMetaOut.runner2Angle, simElapsed, 1.8);
        } else {
          runArrowB.update(false, 0, 0, 0, simElapsed);
        }
      } else {
        runArrowB.update(false, 0, 0, 0, simElapsed);
      }

      // 3. Smart Opponent AI OR Online Guest Controller (on Host)
      if (sim.awaySkillCooldown > 0) {
        sim.awaySkillCooldown = Math.max(0, sim.awaySkillCooldown - dt);
      }
      if (sim.awayAutoSwitchCooldown > 0) {
        sim.awayAutoSwitchCooldown = Math.max(0, sim.awayAutoSwitchCooldown - dt);
      }
      if (sim.awayPassTargetLockTimer > 0) {
        sim.awayPassTargetLockTimer = Math.max(0, sim.awayPassTargetLockTimer - dt);
        if (sim.ball.owner) {
          if (
            (sim.awayLockedReceiverId && sim.ball.owner.id === sim.awayLockedReceiverId) ||
            sim.ball.owner.isUser
          ) {
            sim.awayPassTargetLockTimer = 0;
            sim.awayLockedReceiverId = null;
          }
        }
        if (sim.awayPassTargetLockTimer <= 0) sim.awayLockedReceiverId = null;
      }

      if (isOnlineHost) {
        const gi = guestInputRef.current;

        // Auto-switch Away defender when Home has possession or ball is loose
        const homeHasBall = Boolean(sim.ball.owner && sim.ball.owner.isUser);
        const isAwayLoose = sim.ball.owner === null && sim.awayPassTargetLockTimer <= 0;
        let awayCtrl = sim.oppTeam[sim.awayControlledIndex];
        const awayCtrlGK = !awayCtrl || awayCtrl.role === 'GK';
        if (sim.awayPassTargetLockTimer <= 0 && (homeHasBall || isAwayLoose)) {
          sim.awayAutoSwitchCheckTimer -= dt;
          if (awayCtrlGK || (sim.awayAutoSwitchCheckTimer <= 0 && sim.awayAutoSwitchCooldown <= 0)) {
            sim.awayAutoSwitchCheckTimer = 0.1;
            const predX = sim.ball.x + sim.ball.vx * 0.25;
            const predZ = sim.ball.z + sim.ball.vz * 0.25;
            const closestIdx = findClosestIndex(sim.oppTeam, predX, predZ, -1, true);
            const cand = sim.oppTeam[closestIdx];
            if (cand && closestIdx !== sim.awayControlledIndex) {
              const curD = awayCtrl ? Math.hypot(awayCtrl.x - predX, awayCtrl.z - predZ) : Infinity;
              const candD = Math.hypot(cand.x - predX, cand.z - predZ);
              if (awayCtrlGK || candD + 1.0 <= curD) {
                cand.switchMomentumTimer = 0.2;
                sim.awayControlledIndex = closestIdx;
                awayCtrl = cand;
              }
            }
          }
        }

        // Process discrete Guest skill move
        if (gi.skillSeq !== lastProcessedGuestSeqRef.current.skillSeq) {
          lastProcessedGuestSeqRef.current.skillSeq = gi.skillSeq;
          if (gi.skill !== 'none' && sim.awaySkillCooldown <= 0 && awayCtrl && awayCtrl.role !== 'GK') {
            const distB = Math.hypot(awayCtrl.x - sim.ball.x, awayCtrl.z - sim.ball.z);
            if (sim.ball.owner === awayCtrl || (sim.ball.owner === null && distB < 2.2 && sim.ball.pickupCooldown <= 0)) {
              sim.ball.owner = awayCtrl;
              const hasMove = Math.hypot(gi.moveX, gi.moveZ) > 0.1;
              const dx = hasMove ? gi.moveX : Math.sin(awayCtrl.facing);
              const dz = hasMove ? gi.moveZ : Math.cos(awayCtrl.facing);
              const dm = Math.max(0.01, Math.hypot(dx, dz));
              const fx = dx / dm;
              const fz = dz / dm;
              const gTrickTier = getPlayStyleTier(awayCtrl.playStyles, 'trickster');
              const durScale = gTrickTier === 'gold' ? 0.55 : gTrickTier === 'silver' ? 0.65 : 1.0;
              sim.awaySkillCooldown = gTrickTier === 'gold' ? 0.525 : gTrickTier === 'silver' ? 0.75 : 1.5;
              awayCtrl.skillMoveType = gi.skill;
              awayCtrl.skillDirX = fx;
              awayCtrl.skillDirZ = fz;
              awayCtrl.skillSide = 1;
              awayCtrl.facing = Math.atan2(fx, fz);

              if (gTrickTier !== 'none') {
                tricksterBurst.trigger(awayCtrl.x, awayCtrl.z, gTrickTier === 'gold');
                calloutPool.trigger(
                  gTrickTier === 'gold' ? 'trickster_gold' : 'trickster_silver',
                  awayCtrl.x,
                  awayCtrl.z
                );
                for (const uDef of sim.userTeam) {
                  if (uDef.role === 'GK') continue;
                  if (Math.hypot(uDef.x - awayCtrl.x, uDef.z - awayCtrl.z) <= 2.4) {
                    uDef.ankleBrokenTimer = 0.45;
                  }
                }
              }

              if (gi.skill === 'rainbow') {
                const dur = 0.54 * durScale;
                awayCtrl.skillMoveDuration = dur;
                awayCtrl.skillMoveTimer = dur;
                awayCtrl.skillDodgeTimer = 0.72 * durScale;
                sim.rainbowProtectTimer = 0.5;
                sim.ball.owner = null;
                sim.ball.pickupCooldown = 0.1;
                awayCtrl.pickupCooldown = 0.34 * durScale;
                sim.ball.vx = fx * 14.5;
                sim.ball.vz = fz * 14.5;
                sim.ball.vy = 8.8;
                sim.ball.curveZ = 0;
                sim.ball.dipAccel = 0;
                sim.ball.lastTouchIsUser = false;
                sim.ball.lastTouchName = awayCtrl.name;
                sim.awayLockedReceiverId = awayCtrl.id;
                sim.awayPassTargetLockTimer = 0.72;
                awayCtrl.rig.kickTimer = 0.25;
              } else if (gi.skill === 'elastico') {
                const dur = 0.44 * durScale;
                const boost = gTrickTier === 'gold' ? 1.28 : gTrickTier === 'silver' ? 1.18 : 1.0;
                awayCtrl.skillMoveDuration = dur;
                awayCtrl.skillMoveTimer = dur;
                awayCtrl.skillDodgeTimer = 0.65 * durScale;
                awayCtrl.vx = (fx * 8 - fz * 15) * boost;
                awayCtrl.vz = (fz * 8 + fx * 15) * boost;
              } else {
                const dur = 0.55 * durScale;
                awayCtrl.skillMoveDuration = dur;
                awayCtrl.skillMoveTimer = dur;
                awayCtrl.rouletteTimer = dur;
                awayCtrl.skillDodgeTimer = 0.7 * durScale;
              }
            }
          }
        }

        // Process discrete Guest actions (pass/through/cross/shoot/switch/tackle)
        if (gi.actionSeq !== lastProcessedGuestSeqRef.current.actionSeq) {
          lastProcessedGuestSeqRef.current.actionSeq = gi.actionSeq;
          if (gi.action === 'switch') {
            const predX = sim.ball.x + sim.ball.vx * 0.25;
            const predZ = sim.ball.z + sim.ball.vz * 0.25;
            const nextIdx = findClosestIndex(sim.oppTeam, predX, predZ, sim.awayControlledIndex, true);
            if (sim.oppTeam[nextIdx]) {
              sim.oppTeam[nextIdx].switchMomentumTimer = 0.2;
              sim.awayControlledIndex = nextIdx;
              awayCtrl = sim.oppTeam[nextIdx];
              sim.awayAutoSwitchCooldown = 0.55;
            }
          } else if (gi.action === 'tackle' && awayCtrl) {
            awayCtrl.tackleTimer = 0.35;
            const dx = sim.ball.x - awayCtrl.x;
            const dz = sim.ball.z - awayCtrl.z;
            const d = Math.max(0.5, Math.hypot(dx, dz));
            awayCtrl.vx = (dx / d) * 20;
            awayCtrl.vz = (dz / d) * 20;
            awayCtrl.facing = Math.atan2(dx, dz);
          } else if ((gi.action === 'pass' || gi.action === 'through' || gi.action === 'cross') && awayCtrl) {
            const canOneTouch = sim.ball.owner === null && Math.hypot(awayCtrl.x - sim.ball.x, awayCtrl.z - sim.ball.z) < 2.6;
            if (sim.ball.owner === awayCtrl || canOneTouch) {
              const hasMove = Math.hypot(gi.moveX, gi.moveZ) > 0.1;
              const aimX = hasMove ? gi.moveX : Math.sin(awayCtrl.facing);
              const aimZ = hasMove ? gi.moveZ : Math.cos(awayCtrl.facing);
              const isThrough = gi.action === 'through';
              const isCross = gi.action === 'cross';
              const ch = THREE.MathUtils.clamp(gi.charge, 0.3, 1);
              const normCh = (ch - 0.3) / 0.7;

              // Find best Away teammate in cone
              let bestTgt: SimPlayer | null = null;
              let bestSc = -Infinity;
              const idealD = isThrough ? 15 + normCh * 25 : isCross ? 24 : 10 + normCh * 24;
              sim.oppTeam.forEach((m) => {
                if (m === awayCtrl || m.role === 'GK') return;
                const dx = m.x - awayCtrl!.x;
                const dz = m.z - awayCtrl!.z;
                const dist = Math.hypot(dx, dz);
                if (dist < 0.75) return;
                const dot = (dx / dist) * aimX + (dz / dist) * aimZ;
                if (!isCross && dot < 0.34) return;
                const sc = dot * 14 - Math.abs(dist - idealD) * 0.08 + (isCross && m.role === 'FWD' ? 10 : 0);
                if (sc > bestSc) {
                  bestSc = sc;
                  bestTgt = m;
                }
              });

              let passSpd = isCross ? 30 : THREE.MathUtils.lerp(isThrough ? 30 : 27, isThrough ? 54 : 48, normCh);
              const gIncTier = isThrough ? getPlayStyleTier(awayCtrl.playStyles, 'incisive_pass') : 'none';
              if (gIncTier !== 'none') {
                passSpd *= gIncTier === 'gold' ? 1.28 : 1.22;
              }
              let dirX = aimX;
              let dirZ = aimZ;
              if (bestTgt) {
                const targetP = bestTgt as SimPlayer;
                const leadMul = gIncTier !== 'none' ? 0.65 : 0.25;
                const dx = targetP.x + targetP.vx * leadMul - sim.ball.x;
                const dz = targetP.z + targetP.vz * leadMul - sim.ball.z;
                const dd = Math.max(0.5, Math.hypot(dx, dz));
                dirX = dx / dd;
                dirZ = dz / dd;
              }
              sim.ball.owner = null;
              sim.ball.pickupCooldown = 0.05;
              awayCtrl.pickupCooldown = 0.35;
              sim.ball.vx = dirX * passSpd;
              sim.ball.vz = dirZ * passSpd;
              sim.ball.vy = isCross ? 9.0 + normCh * 3.5 : isThrough ? 2.0 + normCh * 2.0 : 0.35;
              sim.ball.curveZ = 0;
              sim.ball.dipAccel = 0;
              if (gIncTier !== 'none') {
                sim.ball.trailMode = 'cyan';
                sim.powerTrailTimer = 1.15;
                calloutPool.trigger('incisive', awayCtrl.x, awayCtrl.z);
              } else {
                sim.ball.trailMode = 'fire';
              }
              sim.ball.lastTouchIsUser = false;
              sim.ball.lastTouchName = awayCtrl.name;
              awayCtrl.facing = Math.atan2(dirX, dirZ);
              awayCtrl.rig.kickTimer = 0.25;
              if (bestTgt) {
                const tgtIdx = sim.oppTeam.indexOf(bestTgt);
                if (tgtIdx >= 0) sim.awayControlledIndex = tgtIdx;
                sim.awayPassTargetLockTimer = 1.6;
                sim.awayLockedReceiverId = (bestTgt as SimPlayer).id;
              }
            }
          } else if (gi.action === 'shoot' && awayCtrl) {
            const distB = Math.hypot(awayCtrl.x - sim.ball.x, awayCtrl.z - sim.ball.z);
            const isAir = sim.ball.owner === null && sim.ball.y > 0.8 && sim.ball.y <= 3.3 && distB < 4.5;
            if (sim.ball.owner === awayCtrl || isAir) {
              const ch = THREE.MathUtils.clamp(gi.charge, 0.3, 1);
              const ovrF = 0.92 + (awayCtrl.ovr - 115) * 0.025;
              const shootF = 0.94 + ((awayCtrl.shooting ?? 90) - 90) * 0.005;
              const baseP = (24 + ch * 19) * ovrF * shootF;
              const targetX = -PITCH_LENGTH / 2 + 1;
              let cornerZ = Math.abs(gi.moveZ) > 0.12
                ? THREE.MathUtils.clamp(awayCtrl.z + gi.moveZ * 14, -GOAL_HALF_WIDTH * 0.82, GOAL_HALF_WIDTH * 0.82)
                : awayCtrl.z > 0 ? -GOAL_HALF_WIDTH * 0.58 : GOAL_HALF_WIDTH * 0.58;
              let pwr = gi.shotType === 'power' ? baseP * 1.6 : baseP;
              let vy = gi.shotType === 'power' ? 1.1 : gi.shotType === 'chip' ? 10.5 : 2.8 + ch * 3.5;
              let curveZ = 0;
              let dipAccel = 0;
              const gPsTier = getPlayStyleTier(awayCtrl.playStyles, 'power_shot');
              if (gi.shotType === 'power') {
                sim.ball.trailMode = 'fire';
                sim.powerTrailTimer = 1.35;
              } else if (gi.shotType === 'finesse') {
                const farSign = awayCtrl.z >= 0 ? -1 : 1;
                const gFinTier = getPlayStyleTier(awayCtrl.playStyles, 'finesse_expert');
                const finCurveBoost = gFinTier === 'gold' ? 1.45 : gFinTier === 'silver' ? 1.28 : 1.0;
                const finPowerMult = gFinTier === 'gold' ? 1.04 : gFinTier === 'silver' ? 1.0 : 0.96;
                curveZ = farSign * (19 + ch * 9) * finCurveBoost;
                cornerZ = farSign * GOAL_HALF_WIDTH * (gFinTier !== 'none' ? 0.52 : 0.6);
                pwr *= finPowerMult;
                if (gFinTier !== 'none') {
                  calloutPool.trigger('finesse_expert', awayCtrl.x, awayCtrl.z);
                }
              } else if (gi.shotType === 'chip') {
                pwr = Math.max(13, baseP * 0.52);
              }
              if (gPsTier !== 'none' && (ch >= 0.75 || gi.shotType === 'power') && gi.shotType !== 'chip') {
                pwr *= gPsTier === 'gold' ? 1.34 : 1.28;
                vy = Math.max(vy, 3.6 + ch * 1.3);
                dipAccel = gPsTier === 'gold' ? 14.5 : 12.0;
                sim.ball.trailMode = 'fire';
                sim.powerTrailTimer = 1.45;
                calloutPool.trigger('power_shot', awayCtrl.x, awayCtrl.z);
              }
              const dx = targetX - sim.ball.x;
              const dz = cornerZ - sim.ball.z;
              const dist = Math.max(1, Math.hypot(dx, dz));
              sim.ball.owner = null;
              sim.ball.pickupCooldown = 0.3;
              awayCtrl.pickupCooldown = 0.3;
              sim.ball.vx = (dx / dist) * pwr;
              sim.ball.vz = (dz / dist) * pwr;
              sim.ball.vy = vy;
              sim.ball.curveZ = curveZ;
              sim.ball.dipAccel = dipAccel;
              sim.ball.shotId += 1;
              sim.ball.shotModifier = gi.shotType;
              sim.ball.shotIsVolley = isAir;
              sim.ball.shotOriginX = sim.ball.x;
              sim.ball.shotHasFinesseExpert =
                gi.shotType === 'finesse' && getPlayStyleTier(awayCtrl.playStyles, 'finesse_expert') !== 'none';
              sim.ball.shotHasPowerShot =
                gPsTier !== 'none' && (ch >= 0.75 || gi.shotType === 'power') && gi.shotType !== 'chip';
              sim.ball.lastTouchIsUser = false;
              sim.ball.lastTouchName = awayCtrl.name;
              awayCtrl.facing = Math.atan2(dx, dz);
              awayCtrl.rig.kickTimer = 0.3;
              setHasPossession(false);
            }
          }
        }

        // Update all 11 Away players (online Host)
        const awayHasBall = sim.ball.owner ? !sim.ball.owner.isUser : !sim.ball.lastTouchIsUser;
        if (awayHasBall) {
          const oppCarrierIdx =
            sim.ball.owner && !sim.ball.owner.isUser
              ? sim.oppTeam.indexOf(sim.ball.owner)
              : sim.awayControlledIndex;
          computeTeamOffenseTargets(
            sim.oppTeam,
            sim.userTeam,
            -1,
            oppCarrierIdx,
            oppAiTargetsX,
            oppAiTargetsZ,
            oppAiSprint,
            aiMetaOut,
            false
          );
        } else {
          computeTeamDefenseTargets(
            sim.oppTeam,
            sim.userTeam,
            -1,
            sim.awayControlledIndex,
            gi.press,
            oppAiTargetsX,
            oppAiTargetsZ,
            oppAiSprint,
            aiMetaOut,
            false
          );
        }

        sim.oppTeam.forEach((opp, idx) => {
          if (opp.role === 'GK') {
            updateGoalkeeperAI(opp, false);
            opp.stamina = Math.max(40, opp.stamina - 0.14 * dt);
            return;
          }

          const stamF = 0.8 + 0.2 * (opp.stamina / 100);
          if (opp.switchMomentumTimer > 0) opp.switchMomentumTimer = Math.max(0, opp.switchMomentumTimer - dt);
          if (opp.rouletteTimer > 0) opp.rouletteTimer = Math.max(0, opp.rouletteTimer - dt);

          if (idx === sim.awayControlledIndex) {
            const ovrS = 0.9 + (opp.ovr - 115) * 0.02;
            const paceS = 0.92 + ((opp.pace ?? 90) - 90) * 0.006;
            const baseSpd = 11.2 * ovrS * paceS * stamF;
            const spd = gi.sprint || opp.rouletteTimer > 0 ? baseSpd * 1.38 : baseSpd;
            const hasIn = Math.hypot(gi.moveX, gi.moveZ) > 0.05;
            opp.stamina = Math.max(15, opp.stamina - (hasIn ? 1.1 : 0.3) * dt);

            if (opp.ankleBrokenTimer > 0) {
              const freezeDamp = Math.pow(0.002, dt);
              opp.vx *= freezeDamp;
              opp.vz *= freezeDamp;
            } else if (opp.skillMoveTimer > 0) {
              opp.skillMoveTimer = Math.max(0, opp.skillMoveTimer - dt);
              const gTrickTier = getPlayStyleTier(opp.playStyles, 'trickster');
              const gBoost = gTrickTier === 'gold' ? 1.28 : gTrickTier === 'silver' ? 1.18 : 1.0;
              opp.vx = opp.skillDirX * baseSpd * 1.4 * gBoost;
              opp.vz = opp.skillDirZ * baseSpd * 1.4 * gBoost;
              if (opp.skillMoveTimer <= 0) opp.skillMoveType = 'none';
            } else if (opp.tackleTimer > 0) {
              opp.tackleTimer -= dt;
            } else if (hasIn) {
              const mag = Math.min(1, Math.hypot(gi.moveX, gi.moveZ));
              const nx = gi.moveX / Math.max(0.01, Math.hypot(gi.moveX, gi.moveZ));
              const nz = gi.moveZ / Math.max(0.01, Math.hypot(gi.moveX, gi.moveZ));
              const t = Math.min(1, 22 * dt);
              opp.vx += (nx * spd * mag - opp.vx) * t;
              opp.vz += (nz * spd * mag - opp.vz) * t;
              opp.facing = Math.atan2(nx, nz);
            } else {
              opp.vx *= Math.pow(0.005, dt);
              opp.vz *= Math.pow(0.005, dt);
            }
            return;
          }

          const sprintRole = oppAiSprint[idx] === 1;
          const aiSpd = (sprintRole ? 11.2 : 8.9) * stamF;
          opp.stamina = Math.max(15, opp.stamina - (sprintRole ? 0.65 : 0.42) * dt);
          smoothSteerAI(opp, oppAiTargetsX[idx], oppAiTargetsZ[idx], aiSpd, sim.ball.x, sim.ball.z, dt);
        });
      } else {
        // Offline Opponent AI: Tactical pressing, compact defensive line, and attacking runs/triangles
        const oppHasBall = sim.ball.owner ? !sim.ball.owner.isUser : !sim.ball.lastTouchIsUser;
        const oppCarrierIdx = sim.ball.owner && !sim.ball.owner.isUser ? sim.oppTeam.indexOf(sim.ball.owner) : -1;

        if (oppHasBall) {
          computeTeamOffenseTargets(
            sim.oppTeam,
            sim.userTeam,
            -1,
            oppCarrierIdx,
            oppAiTargetsX,
            oppAiTargetsZ,
            oppAiSprint,
            aiMetaOut,
            false
          );
        } else {
          computeTeamDefenseTargets(
            sim.oppTeam,
            sim.userTeam,
            -1,
            -1,
            false,
            oppAiTargetsX,
            oppAiTargetsZ,
            oppAiSprint,
            aiMetaOut,
            false
          );
        }

        for (let idx = 0; idx < sim.oppTeam.length; idx++) {
          const opp = sim.oppTeam[idx];
          if (activeSkillId) {
            if (!sim.xmas.skillActiveOppIds.includes(opp.id)) {
              opp.vx = 0;
              opp.vz = 0;
              continue;
            }
            if (opp.role === 'GK') {
              updateGoalkeeperAI(opp, false);
              continue;
            }
            if (activeSkillId === 'free_kick' && sim.xmas.skillWallIds.includes(opp.id)) {
              opp.vx = 0;
              opp.vz = 0;
              continue;
            }
            if (sim.ball.owner === opp) {
              sim.ball.owner = null;
              sim.ball.vx = -18;
              queueChristmasSkillAdvance('INTERCEPTED BY DEFENDER!', 0.9);
              continue;
            }
            // Active 2v1 defender closes down cleanly on goal-side
            const gX = 50.2 - sim.ball.x;
            const gZ = -sim.ball.z;
            const gD = Math.max(1, Math.hypot(gX, gZ));
            const containX = sim.ball.x + (gX / gD) * 1.4;
            const containZ = sim.ball.z + (gZ / gD) * 1.4;
            smoothSteerAI(opp, containX, containZ, 9.6, sim.ball.x, sim.ball.z, dt);
            continue;
          }
          if (opp.role === 'GK') {
            updateGoalkeeperAI(opp, false);
            opp.stamina = Math.max(40, opp.stamina - 0.14 * dt);
            continue;
          }

          const oppStaminaFactor = 0.8 + 0.2 * (opp.stamina / 100);
          const oppMoveRatio = Math.min(1.2, Math.hypot(opp.vx, opp.vz) / 10);
          opp.stamina = Math.max(15, opp.stamina - (0.45 + oppMoveRatio * 0.75) * dt);

          // Opponent ball carrier -> shoot in range, pass to open runner/triangle under pressure, or dribble toward goal
          if (sim.ball.owner === opp) {
            if (modeRef.current === 'vs_attack') {
              sim.ball.owner = null;
              sim.ball.vx = -22;
              sim.ball.vz = (Math.random() - 0.5) * 14;
              queueVSATurnReset('CLEARED BY DEFENDER!', 0.85);
              continue;
            }

            // Shoot when in dangerous range of user goal (-50)
            if (opp.x < -25 && Math.random() < dt * 1.9) {
              const aimCornerZ = opp.z >= 0 ? -GOAL_HALF_WIDTH * 0.55 : GOAL_HALF_WIDTH * 0.55;
              const sdx = -50 - sim.ball.x;
              const sdz = aimCornerZ - sim.ball.z;
              const sd = Math.max(1, Math.hypot(sdx, sdz));
              sim.ball.owner = null;
              sim.ball.pickupCooldown = 0.3;
              opp.pickupCooldown = 0.35;
              sim.ball.vx = (sdx / sd) * 30;
              sim.ball.vy = 3.9;
              sim.ball.vz = (sdz / sd) * 30;
              sim.ball.curveZ = 0;
              sim.ball.dipAccel = 0;
              sim.ball.shotId += 1;
              sim.ball.shotModifier = 'normal';
              sim.ball.shotIsVolley = false;
              sim.ball.shotOriginX = sim.ball.x;
              sim.ball.shotHasFinesseExpert = false;
              sim.ball.shotHasPowerShot = false;
              sim.ball.lastTouchIsUser = false;
              sim.ball.lastTouchName = opp.name;
              opp.facing = Math.atan2(sdx, sdz);
              opp.rig.kickTimer = 0.25;
              continue;
            }

            // Check nearest user defender closing in to decide whether to pass to an open teammate
            let nearestUserDist = Infinity;
            for (let u = 0; u < sim.userTeam.length; u++) {
              const ud = Math.hypot(sim.userTeam[u].x - opp.x, sim.userTeam[u].z - opp.z);
              if (ud < nearestUserDist) nearestUserDist = ud;
            }

            if (opp.aiPassCooldown <= 0 && (nearestUserDist < 5.0 || Math.random() < dt * 0.75)) {
              let bestMate: SimPlayer | null = null;
              let bestMateScore = -Infinity;
              for (let m = 0; m < sim.oppTeam.length; m++) {
                const mate = sim.oppTeam[m];
                if (mate === opp || mate.role === 'GK') continue;
                const mdx = mate.x - opp.x;
                const mdz = mate.z - opp.z;
                const md = Math.hypot(mdx, mdz);
                if (md < 6 || md > 32) continue;
                // Prefer progressive passes or clean outlets
                const prog = -mdx * 0.65;
                const openSpaceBonus = mate.x < opp.x - 4 ? 8 : 0;
                const score = prog + openSpaceBonus - Math.abs(md - 15) * 0.2;
                if (score > bestMateScore) {
                  bestMateScore = score;
                  bestMate = mate;
                }
              }

              if (bestMate && (nearestUserDist < 5.0 || bestMate.x < opp.x - 6)) {
                const leadX = bestMate.x + bestMate.vx * 0.28;
                const leadZ = bestMate.z + bestMate.vz * 0.28;
                const pdx = leadX - sim.ball.x;
                const pdz = leadZ - sim.ball.z;
                const pd = Math.max(1, Math.hypot(pdx, pdz));
                const pSpeed = THREE.MathUtils.clamp(22 + pd * 0.55, 25, 39);
                sim.ball.owner = null;
                sim.ball.pickupCooldown = 0.06;
                opp.pickupCooldown = 0.35;
                opp.aiPassCooldown = 1.25;
                sim.ball.vx = (pdx / pd) * pSpeed;
                sim.ball.vz = (pdz / pd) * pSpeed;
                sim.ball.vy = pd > 20 ? 2.4 : 0.45;
                sim.ball.curveZ = 0;
                sim.ball.lastTouchIsUser = false;
                sim.ball.lastTouchName = opp.name;
                opp.facing = Math.atan2(pdx, pdz);
                opp.rig.kickTimer = 0.25;
                continue;
              }
            }

            const goalDx = -50 - opp.x;
            const goalDz = 0 - opp.z * 0.55;
            const gDist = Math.max(0.5, Math.hypot(goalDx, goalDz));
            const oppCarrySpeed = 10.6 * oppStaminaFactor;
            opp.vx = (goalDx / gDist) * oppCarrySpeed;
            opp.vz = (goalDz / gDist) * oppCarrySpeed;
            opp.facing = Math.atan2(goalDx, goalDz);
            continue;
          }

          const isSprint = oppAiSprint[idx] === 1;
          const oppSpeed = (isSprint ? 10.6 : 8.6) * oppStaminaFactor;
          smoothSteerAI(opp, oppAiTargetsX[idx], oppAiTargetsZ[idx], oppSpeed, sim.ball.x, sim.ball.z, dt);
        }
      }

      // 3b. Bruiser Physical Duel & Knockback Check (shoulder-to-shoulder / shielding / slide tackle)
      for (let ui = 0; ui < sim.userTeam.length; ui++) {
        const up = sim.userTeam[ui];
        if (up.role === 'GK') continue;
        for (let oi = 0; oi < sim.oppTeam.length; oi++) {
          const op = sim.oppTeam[oi];
          if (op.role === 'GK') continue;
          const dx = op.x - up.x;
          const dz = op.z - up.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.05 || d > 2.05) continue;

          const uBrTier = getPlayStyleTier(up.playStyles, 'bruiser');
          const uRange = up.tackleTimer > 0 ? 2.0 : 1.65;
          if (
            uBrTier !== 'none' &&
            up.bruiserCd <= 0 &&
            d <= uRange &&
            (sim.ball.owner === up || sim.ball.owner === op || up.tackleTimer > 0)
          ) {
            const imp = 11.5 * (uBrTier === 'gold' ? 1.42 : 1.35);
            op.vx += (dx / d) * imp;
            op.vz += (dz / d) * imp;
            op.switchMomentumTimer = 0.25;
            if (sim.ball.owner === op) {
              sim.ball.owner = null;
              op.pickupCooldown = 0.42;
            }
            up.bruiserCd = 0.85;
            bruiserWave.trigger((up.x + op.x) * 0.5, (up.z + op.z) * 0.5, uBrTier === 'gold');
            calloutPool.trigger('bruiser', up.x, up.z);
          }

          const oBrTier = getPlayStyleTier(op.playStyles, 'bruiser');
          const oRange = op.tackleTimer > 0 ? 2.0 : 1.65;
          if (
            oBrTier !== 'none' &&
            op.bruiserCd <= 0 &&
            d <= oRange &&
            (sim.ball.owner === op || sim.ball.owner === up || op.tackleTimer > 0)
          ) {
            const imp = 11.5 * (oBrTier === 'gold' ? 1.42 : 1.35);
            up.vx -= (dx / d) * imp;
            up.vz -= (dz / d) * imp;
            up.switchMomentumTimer = 0.25;
            if (sim.ball.owner === up) {
              sim.ball.owner = null;
              up.pickupCooldown = 0.42;
            }
            op.bruiserCd = 0.85;
            bruiserWave.trigger((up.x + op.x) * 0.5, (up.z + op.z) * 0.5, oBrTier === 'gold');
            calloutPool.trigger('bruiser', op.x, op.z);
          }
        }
      }

      // 4. Integrate Player Positions & Animate Articulated 3D Rigs (including 3D GK Dive)
      const allPlayers = [...sim.userTeam, ...sim.oppTeam];
      allPlayers.forEach((p) => {
        p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -PITCH_LENGTH / 2 - 1, PITCH_LENGTH / 2 + 1);
        p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -PITCH_WIDTH / 2 - 1, PITCH_WIDTH / 2 + 1);
        p.rig.group.position.set(p.x, 0, p.z);

        const speed = Math.hypot(p.vx, p.vz);
        const isCtrl = p.id === activePlayerIdRef.current;
        const divePose =
          p.role === 'GK' && p.diveTimer > 0
            ? {
                active: true,
                progress: 1 - p.diveTimer / p.diveDuration,
                dirZ: p.diveDir,
                heightY: p.diveHeight,
              }
            : undefined;
        animatePlayerRig(p.rig, speed, p.facing, dt, isCtrl, p.rouletteTimer > 0, divePose);

        // Exact 360-degree mesh spin during Roulette skill move
        if (p.skillMoveType === 'roulette' && p.skillMoveTimer > 0 && p.skillMoveDuration > 0) {
          const prog = 1 - p.skillMoveTimer / p.skillMoveDuration;
          p.rig.bodyGroup.rotation.y = p.facing + prog * Math.PI * 2 * p.skillSide;
        }

        // Cocked back leg pose during 0.35s Power Shot wind-up
        if (sim.powerShotWindup.active && sim.powerShotWindup.shooterId === p.id) {
          const wProg = 1 - Math.max(0, sim.powerShotWindup.timer) / sim.powerShotWindup.duration;
          p.rig.rightLegPivot.rotation.x = 0.85 * wProg;
          p.rig.leftArmPivot.rotation.z = -0.35 * wProg;
          p.rig.rightArmPivot.rotation.z = 0.35 * wProg;
        }
      });

      // 4b. Update 3D Directional Aim Arrow & Target Teammate Ring
      if (controlled) {
        const aim = getAimVector(controlled);
        const activeAimMode: AimMode = sim.shootTouch.active
          ? 'shoot'
          : sim.passCharge.active
            ? sim.passCharge.isThrough
              ? 'through'
              : 'pass'
            : 'idle';
        const activeCharge = sim.shootTouch.active
          ? sim.shootTouch.charge
          : sim.passCharge.active
            ? sim.passCharge.charge
            : 0.3;

        aimArrow.update(true, controlled.x, controlled.z, aim.angle, activeCharge, activeAimMode);

        const canAimPass =
          !sim.shootTouch.active &&
          (sim.passCharge.active ||
            sim.ball.owner === controlled ||
            (sim.ball.owner === null &&
              Math.hypot(controlled.x - sim.ball.x, controlled.z - sim.ball.z) < 2.8));

        if (canAimPass) {
          const previewThrough = sim.passCharge.active ? sim.passCharge.isThrough : false;
          const previewCharge = sim.passCharge.active ? sim.passCharge.charge : 0.3;
          const targetMate = findBestPassTarget(
            controlled,
            aim.x,
            aim.z,
            previewThrough,
            previewCharge
          );
          targetRing.update(
            Boolean(targetMate),
            targetMate ? targetMate.x : 0,
            targetMate ? targetMate.z : 0,
            sim.passCharge.active,
            dt
          );
        } else {
          targetRing.update(false, 0, 0, false, dt);
        }
      } else {
        aimArrow.update(false, 0, 0, 0, 0.3, 'idle');
        targetRing.update(false, 0, 0, false, dt);
      }

      // 5. Ball Physics & Possession
      if (sim.ball.owner) {
        const o = sim.ball.owner;
        if (o.skillMoveType === 'roulette' && o.skillMoveTimer > 0 && o.skillMoveDuration > 0) {
          // Tight circular ball orbit around player/defender during 360° Roulette spin
          const prog = 1 - o.skillMoveTimer / o.skillMoveDuration;
          const orbitAngle = o.facing + prog * Math.PI * 2 * o.skillSide;
          const orbitRadius = 1.18;
          sim.ball.x = o.x + Math.sin(orbitAngle) * orbitRadius;
          sim.ball.z = o.z + Math.cos(orbitAngle) * orbitRadius;
          sim.ball.y = 0.45;
        } else if (o.skillMoveType === 'elastico' && o.skillMoveTimer > 0 && o.skillMoveDuration > 0) {
          // Quick lateral left-right ball whip across the boots
          const prog = 1 - o.skillMoveTimer / o.skillMoveDuration;
          const fwdX = Math.sin(o.facing);
          const fwdZ = Math.cos(o.facing);
          const latX = -fwdZ;
          const latZ = fwdX;
          const whip = Math.sin(prog * Math.PI * 2) * o.skillSide * 0.78;
          sim.ball.x = o.x + fwdX * 1.05 + latX * whip;
          sim.ball.z = o.z + fwdZ * 1.05 + latZ * whip;
          sim.ball.y = 0.45;
        } else {
          // Tighter high-speed knock-on dribble control for Accelerator / Rapid sprinters
          const dribbleDist = o.rapidBurstTimer > 0 ? 0.94 : 1.05;
          sim.ball.x = o.x + Math.sin(o.facing) * dribbleDist;
          sim.ball.z = o.z + Math.cos(o.facing) * dribbleDist;
          sim.ball.y = 0.45;
        }
        sim.ball.vx = o.vx;
        sim.ball.vz = o.vz;
        sim.ball.vy = 0;

        // Check if defender tackles/steals from ball carrier (clean standing tackle within 1.6m, expanded cone for Anticipate, skipped during skill dodge!)
        const opponents = o.isUser ? sim.oppTeam : sim.userTeam;
        if (sim.ball.pickupCooldown <= 0 && o.rouletteTimer <= 0 && o.skillDodgeTimer <= 0) {
          for (const def of opponents) {
            if (def.standTackleCooldown > 0 || def.ankleBrokenTimer > 0) continue;
            const toBallX = sim.ball.x - def.x;
            const toBallZ = sim.ball.z - def.z;
            const d = Math.hypot(toBallX, toBallZ);
            const antTier = def.role !== 'GK' ? getPlayStyleTier(def.playStyles, 'anticipate') : 'none';
            const inFrontCone =
              d < 0.1 ||
              ((toBallX / d) * Math.sin(def.facing) + (toBallZ / d) * Math.cos(def.facing)) >= 0.34;
            const tackleReach =
              def.role === 'GK'
                ? 1.15
                : antTier !== 'none' && inFrontCone
                  ? 1.6 * (antTier === 'gold' ? 1.38 : 1.3)
                  : 1.6;
            if (d <= tackleReach) {
              def.facing = Math.atan2(toBallX, toBallZ);
              def.rig.kickTimer = 0.22;
              def.standTackleCooldown = 0.65;
              if (!def.isUser && (modeRef.current === 'vs_attack' || activeSkillId)) {
                sim.ball.owner = null;
                sim.ball.pickupCooldown = 0.4;
                sim.ball.vx = -20;
                sim.ball.vz = (Math.random() - 0.5) * 10;
                if (activeSkillId) {
                  queueChristmasSkillAdvance(def.role === 'GK' ? 'SAVED BY KEEPER!' : 'TACKLED!', 0.85);
                } else {
                  queueVSATurnReset(def.role === 'GK' ? 'SAVED BY KEEPER!' : 'TACKLED BY DEFENDER!', 0.85);
                }
                break;
              }
              sim.ball.owner = def;
              sim.ball.dipAccel = 0;
              sim.ball.pickupCooldown = 0.35;
              if (antTier !== 'none') {
                // Anticipate keeps the ball cleanly glued to the defender's feet on steal
                def.pickupCooldown = 0;
                sim.ball.x = def.x + Math.sin(def.facing) * 1.02;
                sim.ball.z = def.z + Math.cos(def.facing) * 1.02;
                sim.ball.vx = def.vx;
                sim.ball.vz = def.vz;
                calloutPool.trigger('anticipate', def.x, def.z);
              }
              sim.ball.lastTouchIsUser = def.isUser;
              sim.ball.lastTouchName = def.name;
              if (def.isUser && def.role !== 'GK') {
                def.switchMomentumTimer = 0.15;
                syncActivePlayer(def);
                sim.autoSwitchCooldown = 0.35;
                sim.passTargetLockTimer = 0;
                sim.lockedReceiverId = null;
              } else if (!def.isUser && isOnlineHost && def.role !== 'GK') {
                const dIdx = sim.oppTeam.indexOf(def);
                if (dIdx >= 0) sim.awayControlledIndex = dIdx;
                sim.awayAutoSwitchCooldown = 0.35;
                sim.awayPassTargetLockTimer = 0;
                sim.awayLockedReceiverId = null;
              }
              setHasPossession(def.isUser);
              break;
            }
          }
        }
      } else {
        // Free ball flight with swept pickup check so fast passes never tunnel past the receiver
        const prevBallX = sim.ball.x;
        const prevBallZ = sim.ball.z;
        sim.ball.x += sim.ball.vx * dt;
        sim.ball.z += sim.ball.vz * dt;
        sim.ball.vz += sim.ball.curveZ * dt; // Finesse / Incisive curve spin!
        sim.ball.y += sim.ball.vy * dt;

        if (sim.ball.y > 0.45) {
          sim.ball.vy -= (18 + sim.ball.dipAccel) * dt;
        }
        if (sim.ball.y <= 0.45) {
          sim.ball.y = 0.45;
          sim.ball.dipAccel = 0;
          if (sim.ball.vy < -1.5) {
            sim.ball.vy *= -0.45;
          } else {
            sim.ball.vy = 0;
          }
          sim.ball.vx *= Math.pow(0.48, dt);
          sim.ball.vz *= Math.pow(0.48, dt);
          sim.ball.curveZ *= Math.pow(0.25, dt);
        }

        // Prioritize locked target receiver first, then remaining players
        const pickupOrder = sim.lockedReceiverId
          ? [
              ...allPlayers.filter((pl) => pl.id === sim.lockedReceiverId),
              ...allPlayers.filter((pl) => pl.id !== sim.lockedReceiverId),
            ]
          : allPlayers;

        const segDx = sim.ball.x - prevBallX;
        const segDz = sim.ball.z - prevBallZ;
        const segLenSq = segDx * segDx + segDz * segDz;

        // Check loose ball pickup or GK diving save (Catch vs Parry)
        if (sim.ball.pickupCooldown <= 0) {
          for (const p of pickupOrder) {
            if (p.pickupCooldown > 0 || p.ankleBrokenTimer > 0) continue;
            const isGK = p.role === 'GK';
            // Rainbow Flick protection: defenders cannot steal the ball midair over their heads
            if (sim.rainbowProtectTimer > 0 && !p.isUser && !isGK && sim.ball.y > 1.1) {
              continue;
            }
            // Keep high crosses airborne until y <= 0.85 so striker can execute a header/volley
            if (sim.crossTargetId && !isGK && p.isUser && sim.ball.y > 0.85) {
              continue;
            }
            const isLockedTarget = p.id === sim.lockedReceiverId;
            const antTier = !isGK && sim.ball.lastTouchIsUser !== p.isUser
              ? getPlayStyleTier(p.playStyles, 'anticipate')
              : 'none';
            const reach = isGK
              ? (p.diveTimer > 0 ? 1.15 : 1.02)
              : isLockedTarget
                ? 1.1
                : antTier !== 'none'
                  ? 1.45 * (antTier === 'gold' ? 1.38 : 1.3)
                  : 1.45;
            const maxReachY = isGK ? (p.diveTimer > 0 ? 2.25 : 1.95) : 2.4;

            const segT =
              segLenSq > 1e-6
                ? THREE.MathUtils.clamp(
                    ((p.x - prevBallX) * segDx + (p.z - prevBallZ) * segDz) / segLenSq,
                    0,
                    1
                  )
                : 1;
            const closestBx = prevBallX + segDx * segT;
            const closestBz = prevBallZ + segDz * segT;
            const d = Math.hypot(p.x - closestBx, p.z - closestBz);

            const gkInReach = isGK
              ? d <= reach &&
                sim.ball.y <= maxReachY &&
                (sim.ball.y <= 1.35 ||
                  (d / reach) * (d / reach) + ((sim.ball.y - 1.15) / 1.15) * ((sim.ball.y - 1.15) / 1.15) <= 1.15)
              : d <= reach && sim.ball.y <= maxReachY;

            if (gkInReach) {
              sim.crossTargetId = null;
              sim.ball.dipAccel = 0;
              if (isGK) {
                const shotSpeed = Math.hypot(sim.ball.vx, sim.ball.vz);
                const forwardOut = p.isUser ? 1 : -1;
                const defendedGoalX = p.isUser ? -50.2 : 50.2;
                const shotDistFromGoal = Math.abs(defendedGoalX - sim.ball.shotOriginX);
                const isHighVelocityOrTough =
                  shotSpeed > 21 ||
                  sim.ball.shotModifier === 'power' ||
                  sim.ball.shotModifier === 'finesse' ||
                  sim.ball.shotHasPowerShot ||
                  sim.ball.shotHasFinesseExpert ||
                  (sim.ball.shotIsVolley && shotDistFromGoal < 24) ||
                  p.diveTimer > 0;
                const shouldParry = isHighVelocityOrTough
                  ? Math.random() < 0.72
                  : Math.random() < 0.35;

                // Parry / deflect high-velocity, Finesse Expert, Power Shot, or close-range volleys (60%+ of saves)
                if (shouldParry) {
                  sim.ball.owner = null;
                  sim.ball.pickupCooldown = 0.16;
                  p.pickupCooldown = 0.55;
                  sim.ball.curveZ = 0;
                  sim.powerTrailTimer = 0;
                  sim.ball.shotModifier = 'normal';
                  sim.ball.shotIsVolley = false;
                  sim.ball.shotHasFinesseExpert = false;
                  sim.ball.shotHasPowerShot = false;
                  sim.ball.lastTouchIsUser = p.isUser;
                  sim.ball.lastTouchName = p.name;

                  if (!p.isUser && (modeRef.current === 'vs_attack' || activeSkillId)) {
                    sim.ball.vx = forwardOut * 10.5;
                    sim.ball.vz = (sim.ball.z >= 0 ? 1 : -1) * (6.5 + Math.random() * 4.5);
                    sim.ball.vy = 2.6;
                    if (activeSkillId) {
                      queueChristmasSkillAdvance('GK PARRY!', 0.85);
                    } else {
                      queueVSATurnReset('GK PARRY!', 0.85);
                    }
                  } else {
                    const deflectWideForCorner =
                      (p.diveTimer > 0 || Math.abs(sim.ball.z) > 1.8) &&
                      Math.abs(sim.ball.z) > 1.4 &&
                      Math.random() < 0.45;
                    if (deflectWideForCorner) {
                      const endlineLimit = PITCH_LENGTH / 2 - 1.2;
                      const distToEndline = Math.max(0.45, endlineLimit - Math.abs(sim.ball.x));
                      const backSpeed = Math.min(2.4, distToEndline / 0.55);
                      const cornerSign = sim.ball.z >= 0 ? 1 : -1;
                      const latNeeded = Math.max(1.6, GOAL_HALF_WIDTH + 1.1 - Math.abs(sim.ball.z));
                      const tEnd = distToEndline / Math.max(0.5, backSpeed);
                      sim.ball.vx = -forwardOut * backSpeed;
                      sim.ball.vz = cornerSign * THREE.MathUtils.clamp((latNeeded / tEnd) * 1.18, 9.5, 16.0);
                      sim.ball.vy = 2.4 + Math.random() * 1.4;
                    } else {
                      // Live rebound into the box for attackers to pounce!
                      sim.ball.vx = forwardOut * (6.2 + Math.random() * 4.8);
                      sim.ball.vz = (sim.ball.z >= 0 ? 1 : -1) * (3.8 + Math.random() * 5.0);
                      sim.ball.vy = 2.1 + Math.random() * 1.5;
                    }
                    setChanceBanner('GK PARRY!');
                    window.setTimeout(() => setChanceBanner(null), 950);
                  }
                  break;
                }

                // Catch the shot -> hold 1 second then distribute (or reset VSA / Skill Game)
                sim.ball.shotModifier = 'normal';
                sim.ball.shotIsVolley = false;
                sim.ball.shotHasFinesseExpert = false;
                sim.ball.shotHasPowerShot = false;
                if (!p.isUser && (modeRef.current === 'vs_attack' || activeSkillId)) {
                  sim.ball.owner = null;
                  sim.ball.vx = -12;
                  sim.ball.vy = 1.5;
                  sim.ball.pickupCooldown = 0.35;
                  if (activeSkillId) {
                    queueChristmasSkillAdvance('SAVED BY KEEPER!', 0.85);
                  } else {
                    queueVSATurnReset('SAVED BY KEEPER!', 0.85);
                  }
                  break;
                }
                sim.ball.owner = p;
                p.gkHoldTimer = 1.0;
                sim.ball.pickupCooldown = 0.35;
                sim.ball.lastTouchIsUser = p.isUser;
                sim.ball.lastTouchName = p.name;
                sim.ball.curveZ = 0;
                setHasPossession(p.isUser);
                setChanceBanner('SAVED BY KEEPER!');
                window.setTimeout(() => setChanceBanner(null), 950);
                break;
              }

              if (!p.isUser && (modeRef.current === 'vs_attack' || activeSkillId)) {
                sim.ball.owner = null;
                sim.ball.pickupCooldown = 0.35;
                sim.ball.vx = -22;
                sim.ball.vz = (Math.random() - 0.5) * 12;
                if (activeSkillId) {
                  queueChristmasSkillAdvance(
                    activeSkillId === 'free_kick' ? 'BLOCKED BY WALL!' : 'CLEARED BY DEFENDER!',
                    0.85
                  );
                } else {
                  queueVSATurnReset('CLEARED BY DEFENDER!', 0.85);
                }
                break;
              }

              if (antTier !== 'none') {
                calloutPool.trigger('anticipate', p.x, p.z);
              }

              // Snap the ball cleanly to the receiver's feet
              sim.ball.owner = p;
              sim.ball.x = p.x + Math.sin(p.facing) * 1.05;
              sim.ball.z = p.z + Math.cos(p.facing) * 1.05;
              sim.ball.y = 0.45;
              sim.ball.vx = p.vx;
              sim.ball.vz = p.vz;
              sim.ball.vy = 0;
              sim.ball.curveZ = 0;
              sim.ball.lastTouchIsUser = p.isUser;
              sim.ball.lastTouchName = p.name;
              if (p.isUser && p.role !== 'GK') {
                p.switchMomentumTimer = 0.15;
                syncActivePlayer(p);
                sim.passTargetLockTimer = 0;
                sim.lockedReceiverId = null;
              } else if (!p.isUser && isOnlineHost && p.role !== 'GK') {
                const pIdx = sim.oppTeam.indexOf(p);
                if (pIdx >= 0) sim.awayControlledIndex = pIdx;
                sim.awayPassTargetLockTimer = 0;
                sim.awayLockedReceiverId = null;
              }
              setHasPossession(p.isUser);
              break;
            }
          }
        }
      }

      // 6. Goal Detection & Out-of-Bounds Rules (Sideline Throw-In, Endline Goal Kick / Corner)
      const halfLen = PITCH_LENGTH / 2 - 1.2; // 50.8
      const halfWid = PITCH_WIDTH / 2;        // 34

      // Right Endline (Opponent defends right goal, User attacks right goal)
      if (sim.ball.x >= halfLen) {
        if (Math.abs(sim.ball.z) <= GOAL_HALF_WIDTH && sim.ball.y <= GOAL_HEIGHT) {
          triggerGoal(true);
        } else if (activeSkillId) {
          queueChristmasSkillAdvance('OFF TARGET!', 0.85);
        } else if (modeRef.current === 'vs_attack') {
          queueVSATurnReset('OFF TARGET!', 0.75);
        } else if (
          sim.stoppage.active &&
          sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes
        ) {
          // Shot missed out of bounds after added time elapsed -> blow whistle
          finishHalfOrMatch(sim.stoppage.half);
          return;
        } else {
          if (sim.ball.lastTouchIsUser) {
            // Attacking team touched last -> Opponent Goal Kick from 6-yard box corner
            sim.halfStoppageEvents += 1;
            setupGoalKick(false, sim.ball.z);
          } else {
            // Defending team touched last -> User Corner Kick at nearest corner
            const cornerZ = sim.ball.z >= 0 ? halfWid - 0.8 : -(halfWid - 0.8);
            triggerSetPiece('CORNER', true, halfLen - 0.8, cornerZ);
          }
        }
      }

      // Left Endline (User defends left goal, Opponent attacks left goal)
      if (sim.ball.x <= -halfLen) {
        if (Math.abs(sim.ball.z) <= GOAL_HALF_WIDTH && sim.ball.y <= GOAL_HEIGHT) {
          triggerGoal(false);
        } else if (activeSkillId) {
          queueChristmasSkillAdvance('OUT OF BOUNDS!', 0.85);
        } else if (modeRef.current === 'vs_attack') {
          queueVSATurnReset('OUT OF BOUNDS!', 0.75);
        } else if (
          sim.stoppage.active &&
          sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes
        ) {
          // Shot missed out of bounds after added time elapsed -> blow whistle
          finishHalfOrMatch(sim.stoppage.half);
          return;
        } else {
          if (!sim.ball.lastTouchIsUser) {
            // Attacking team touched last -> User Manual Goal Kick from 6-yard box corner
            sim.halfStoppageEvents += 1;
            setupGoalKick(true, sim.ball.z);
          } else {
            // Defending team touched last -> Opponent Corner Kick at nearest corner
            const cornerZ = sim.ball.z >= 0 ? halfWid - 0.8 : -(halfWid - 0.8);
            triggerSetPiece('CORNER', false, -halfLen + 0.8, cornerZ);
          }
        }
      }

      // Sidelines (Touchlines along Z = ±halfWid)
      if (Math.abs(sim.ball.z) >= halfWid) {
        if (activeSkillId) {
          queueChristmasSkillAdvance('OUT OF BOUNDS!', 0.85);
        } else if (modeRef.current === 'vs_attack') {
          queueVSATurnReset('OUT OF BOUNDS!', 0.75);
        } else if (
          sim.stoppage.active &&
          sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes
        ) {
          finishHalfOrMatch(sim.stoppage.half);
          return;
        } else {
          const spotX = THREE.MathUtils.clamp(sim.ball.x, -halfLen + 2, halfLen - 2);
          const spotZ = Math.sign(sim.ball.z) * (halfWid - 0.5);
          // Throw-In awarded to team opposite lastTouchIsUser
          triggerSetPiece('THROW-IN', !sim.ball.lastTouchIsUser, spotX, spotZ);
        }
      }

      // Free-kick dead-ball miss fallback if ball stops slowly in play after being kicked
      if (
        activeSkillId === 'free_kick' &&
        sim.xmas.skillShotFired &&
        sim.ball.owner === null &&
        sim.xmas.skillResetTimer <= 0 &&
        Math.hypot(sim.ball.vx, sim.ball.vz) < 1.2 &&
        sim.ball.y <= 0.6
      ) {
        queueChristmasSkillAdvance('KICK MISSED!', 0.8);
      }

      // Stoppage Time Advantage resolution check in real time (whistle on save or clearance past midfield)
      if (
        !activeSkillId &&
        modeRef.current !== 'vs_attack' &&
        sim.stoppage.active &&
        sim.stoppage.extraElapsed >= sim.stoppage.addedMinutes &&
        sim.goalResetTimer <= 0
      ) {
        if (sim.ball.owner) {
          const inAttThird = sim.ball.owner.isUser
            ? sim.ball.x > halfLen * 0.6
            : sim.ball.x < -halfLen * 0.6;
          if (inAttThird) {
            sim.stoppage.defendingHoldTimer = 0;
          } else {
            sim.stoppage.defendingHoldTimer += dt;
          }
        } else {
          sim.stoppage.defendingHoldTimer = 0;
        }

        if (!isAttackingAdvantageActive()) {
          finishHalfOrMatch(sim.stoppage.half);
          return;
        } else if (!sim.stoppage.inAdvantage) {
          sim.stoppage.inAdvantage = true;
          setStoppageHud({
            active: true,
            baseMinute: sim.stoppage.baseMinute,
            addedMinutes: sim.stoppage.addedMinutes,
            extraMinute: sim.stoppage.extraElapsed,
            inAdvantage: true,
          });
        }
      }

      // VSA safety: if turn drags past 12s or ball goes behind midfield
      if (modeRef.current === 'vs_attack' && sim.vsaResetTimer <= 0 && sim.goalResetTimer <= 0) {
        sim.vsaTurnIdleTimer += dt;
        if (sim.vsaTurnIdleTimer > 12 || sim.ball.x < -16) {
          queueVSATurnReset('NEXT CHANCE!', 0.65);
        }
      }

      // Sync ball mesh position & spin
      ballMesh.position.set(sim.ball.x, sim.ball.y - 0.45, sim.ball.z);
      const ballMeshSphere = ballMesh.children[0];
      if (ballMeshSphere) {
        ballMeshSphere.rotation.z -= sim.ball.vx * dt * 0.8;
        ballMeshSphere.rotation.x += sim.ball.vz * dt * 0.8;
      }

      // Sync Power Shot / Incisive Pass Glowing Trail (zero per-frame allocations)
      if (sim.powerTrailTimer > 0 && sim.ball.owner === null) {
        if (sim.ball.trailMode !== activeTrailMode) {
          activeTrailMode = sim.ball.trailMode;
          auraMat.color.setHex(activeTrailMode === 'cyan' ? 0x67e8f9 : 0xfef08a);
          const palette = activeTrailMode === 'cyan' ? cyanTrailColors : fireTrailColors;
          for (let i = 0; i < POWER_TRAIL_COUNT; i++) {
            trailMats[i].color.copy(palette[i]);
          }
        }
        if (lastTrailTimer <= 0) {
          for (let i = 0; i < POWER_TRAIL_COUNT; i++) {
            trailHistory[i].x = sim.ball.x;
            trailHistory[i].y = sim.ball.y;
            trailHistory[i].z = sim.ball.z;
          }
        } else {
          for (let i = POWER_TRAIL_COUNT - 1; i > 0; i--) {
            trailHistory[i].x = trailHistory[i - 1].x;
            trailHistory[i].y = trailHistory[i - 1].y;
            trailHistory[i].z = trailHistory[i - 1].z;
          }
          trailHistory[0].x = sim.ball.x;
          trailHistory[0].y = sim.ball.y;
          trailHistory[0].z = sim.ball.z;
        }
        const fade = Math.min(1, sim.powerTrailTimer / 0.35);
        powerAuraMesh.visible = true;
        powerAuraMesh.position.set(sim.ball.x, sim.ball.y, sim.ball.z);
        auraMat.opacity = (activeTrailMode === 'cyan' ? 0.42 : 0.55) * fade;

        powerTrailGroup.visible = true;
        for (let i = 0; i < POWER_TRAIL_COUNT; i++) {
          const frac = 1 - i / POWER_TRAIL_COUNT;
          const pt = trailHistory[i];
          trailMeshes[i].position.set(pt.x, pt.y, pt.z);
          const sizeScalar = activeTrailMode === 'cyan' ? frac * 0.85 : frac * 1.05;
          trailMeshes[i].scale.setScalar(Math.max(0.18, sizeScalar));
          trailMats[i].opacity = 0.72 * frac * fade;
        }
      } else {
        sim.powerTrailTimer = 0;
        powerAuraMesh.visible = false;
        powerTrailGroup.visible = false;
      }
      lastTrailTimer = sim.powerTrailTimer;

      // 7. Smooth Tele Broadcast Camera Tracking (ball + active player + velocity look-ahead)
      updateBroadcastCamera(dt, controlled);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      stepSimulation(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let hostSyncSeq = onlineConfig?.initialState?.seq ?? 0;
    pushImmediateHostSyncRef.current = () => {
      if (!isOnlineHost || !onlineConfig || disposed || endedRef.current) return;
      hostSyncSeq += 1;
      void publishHostState(onlineConfig.roomId, buildHostNetState(hostSyncSeq));
    };

    if (isOnlineHost && onlineConfig) {
      pushImmediateHostSyncRef.current();
    }

    const hostBroadcastInterval = isOnlineHost && onlineConfig
      ? window.setInterval(() => {
          if (disposed || pausedRef.current || endedRef.current || preMatchOverlayActiveRef.current) return;
          hostSyncSeq += 1;
          void publishHostState(onlineConfig.roomId, buildHostNetState(hostSyncSeq));
        }, 75)
      : null;

    let unsubGuestInput: (() => void) | null = null;
    let guestInitSeqSynced = false;
    if (isOnlineHost && onlineConfig) {
      unsubGuestInput = subscribeGuestInput(onlineConfig.roomId, (gi) => {
        if (gi) {
          if (!guestInitSeqSynced) {
            guestInitSeqSynced = true;
            if (onlineConfig.initialState || Date.now() - (gi.ts || 0) > 2000) {
              lastProcessedGuestSeqRef.current = {
                actionSeq: gi.actionSeq,
                skillSeq: gi.skillSeq,
              };
            }
          }
          guestInputRef.current = gi;
        }
      });
    }

    let unsubHostState: (() => void) | null = null;
    if (isOnlineGuest && onlineConfig) {
      unsubHostState = subscribeHostState(onlineConfig.roomId, (st) => {
        if (!st) return;
        netStateTargetRef.current = st;
        scoreRef.current = { user: st.score.home, opp: st.score.away };
        setScore({ user: st.score.home, opp: st.score.away });
        matchTimeRef.current = st.clock;
        setMatchTime(st.clock);
        setStoppageHud(st.stoppage ?? null);
        setGoalBanner(st.goalBanner ? { scorer: st.goalBanner.scorer, isUser: st.goalBanner.isHome } : null);
        setChanceBanner(st.banner ?? null);
        if (!st.phaseTitle) {
          setPhasePrompt(null);
        } else if (st.phaseTitle === 'OPPONENT KICKOFF' || st.phaseTitle === '2ND HALF · OPPONENT KICKOFF') {
          setPhasePrompt({
            title: st.phaseTitle === '2ND HALF · OPPONENT KICKOFF' ? '2ND HALF · YOUR KICKOFF' : 'YOUR KICKOFF',
            subtitle: 'Press Pass or Dribble to kick off',
          });
        } else if (st.phaseTitle === '2ND HALF · KICKOFF') {
          setPhasePrompt({
            title: '2ND HALF · YOUR KICKOFF',
            subtitle: 'Pass or dribble immediately!',
          });
        } else if (st.phaseTitle === 'PRESS PASS TO KICK OFF' || st.phaseTitle === '2ND HALF KICKOFF') {
          setPhasePrompt({
            title: st.phaseTitle === '2ND HALF KICKOFF' ? '2ND HALF · OPPONENT KICKOFF' : 'OPPONENT KICKOFF',
            subtitle: 'Defend the restart',
          });
        } else if (st.phaseTitle === 'GOAL KICK') {
          setPhasePrompt({
            title: 'OPPONENT GOAL KICK',
            subtitle: 'Defending restart...',
          });
        } else {
          setPhasePrompt({ title: st.phaseTitle, subtitle: st.phaseSubtitle || undefined });
        }

        const syncedOwnerId = st.ballOwnerId ?? st.ball?.ownerId ?? null;
        const ballAtCenter = Math.hypot(st.ball.x, st.ball.z) <= 9.5;
        const isAttacking =
          st.ballOwnerTeam === 'away' ||
          (st.kickoffTeam === 'away' && ballAtCenter) ||
          Boolean(syncedOwnerId?.startsWith('o_'));

        let resolvedCtrlIdx = THREE.MathUtils.clamp(st.ctrlAwayIdx ?? 9, 0, sim.oppTeam.length - 1);
        if (isAttacking && syncedOwnerId?.startsWith('o_')) {
          const ownerIdx = sim.oppTeam.findIndex((pl) => pl.id === syncedOwnerId);
          if (ownerIdx >= 0 && sim.oppTeam[ownerIdx].role !== 'GK') {
            resolvedCtrlIdx = ownerIdx;
          }
        }
        sim.awayControlledIndex = resolvedCtrlIdx;
        const resolvedCtrl = sim.oppTeam[resolvedCtrlIdx];
        if (resolvedCtrl && activePlayerIdRef.current !== resolvedCtrl.id) {
          activePlayerIdRef.current = resolvedCtrl.id;
          setActivePlayerId(resolvedCtrl.id);
        }
        setHasPossession(isAttacking);

        if (st.matchPhase === 'ENDED' && !endedRef.current) {
          endedRef.current = true;
          const guestGoals = st.score.away;
          const homeGoals = st.score.home;
          const won = guestGoals > homeGoals;
          setMatchResult({ userScore: guestGoals, oppScore: homeGoals, won });
          setMatchState('ended');
          callbacksRef.current.onFinishMatch(guestGoals, homeGoals, won);
        }
      });
    }

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      pushImmediateHostSyncRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(clockInterval);
      if (hostBroadcastInterval !== null) clearInterval(hostBroadcastInterval);
      unsubGuestInput?.();
      unsubHostState?.();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      sim.userTeam.forEach((p) => p.rig.dispose());
      sim.oppTeam.forEach((p) => p.rig.dispose());
      trailGeo.dispose();
      auraGeo.dispose();
      auraMat.dispose();
      trailMats.forEach((m) => m.dispose());
      aimArrow.dispose();
      targetRing.dispose();
      pressRing.dispose();
      runArrowA.dispose();
      runArrowB.dispose();
      playStyleFxRef.current = {};
      tricksterBurst.dispose();
      bruiserWave.dispose();
      speedLines.dispose();
      calloutPool.dispose();
      stadium.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Online H2H Presence, Disconnect Detection & 15s Reconnect Grace Countdown
  useEffect(() => {
    if (!onlineConfig) return;
    const cancelPresence = attachRoomPresence(onlineConfig.roomId, onlineConfig.role);
    prevOppConnectedRef.current = null;

    const unsubRoom = subscribeMatchRoom(onlineConfig.roomId, (room) => {
      if (endedRef.current) return;
      const oppConnected = room
        ? onlineConfig.role === 'host'
          ? Boolean(room.awayConnected)
          : Boolean(room.homeConnected)
        : false;

      if (!oppConnected) {
        if (!disconnectPausedRef.current) {
          disconnectPausedRef.current = true;
          pausedRef.current = true;
          setReconnectCountdown(15);
        }
      } else {
        if (disconnectPausedRef.current) {
          disconnectPausedRef.current = false;
          pausedRef.current = manualPauseRef.current;
          setReconnectCountdown(null);
        }
        // Opponent connected / rejoined: Host immediately pushes full live state snapshot (<100ms)
        if (onlineConfig.role === 'host' && prevOppConnectedRef.current !== true) {
          pushImmediateHostSyncRef.current?.();
        }
      }
      prevOppConnectedRef.current = oppConnected;
    });

    return () => {
      cancelPresence();
      unsubRoom();
    };
  }, [onlineConfig]);

  // VSA Pre-Kickoff 3-second Matchup & Chance Odds Countdown
  useEffect(() => {
    if (mode !== 'vs_attack' || vsaPreKickoffSec <= 0) {
      if (mode !== 'vs_attack' || vsaPreKickoffSec <= 0) {
        vsaPreKickoffActiveRef.current = false;
      }
      return;
    }
    if (reconnectCountdown !== null) return;
    const t = window.setTimeout(() => {
      const next = vsaPreKickoffSec - 1;
      setVsaPreKickoffSec(next);
      if (next <= 0) {
        vsaPreKickoffActiveRef.current = false;
        playWhistleSound();
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [mode, vsaPreKickoffSec, reconnectCountdown]);

  // Online VSA Room Sync (vsa_matches/{roomId}): live opponent score, goal toast, both-finished check, & 15s disconnect guard
  useEffect(() => {
    if (!onlineVsaConfig) return;
    const cancelVsaPresence = attachVsaRoomPresence(onlineVsaConfig.roomId, onlineVsaConfig.role);
    vsaLastEventTsRef.current = 0;
    let oppFlashTimer: number | null = null;

    const unsubVsa = subscribeVsaRoom(onlineVsaConfig.roomId, (room) => {
      if (!room || endedRef.current) return;

      const myScoreFromRoom =
        onlineVsaConfig.role === 'host' ? room.homeScore ?? 0 : room.awayScore ?? 0;
      const oppScoreFromRoom =
        onlineVsaConfig.role === 'host' ? room.awayScore ?? 0 : room.homeScore ?? 0;

      if (scoreRef.current.opp !== oppScoreFromRoom) {
        scoreRef.current.opp = oppScoreFromRoom;
        setScore({ user: scoreRef.current.user, opp: oppScoreFromRoom });
      }

      const myVsaTeam = onlineVsaConfig.role === 'host' ? 'home' : 'away';
      if (
        room.lastEvent &&
        room.lastEvent.team !== myVsaTeam &&
        room.lastEvent.ts > vsaLastEventTsRef.current
      ) {
        vsaLastEventTsRef.current = room.lastEvent.ts;
        setVsaOppGoalFlash(`${onlineVsaConfig.opponentUsername} scored!`);
        if (oppFlashTimer) window.clearTimeout(oppFlashTimer);
        oppFlashTimer = window.setTimeout(() => {
          setVsaOppGoalFlash(null);
        }, 1800);
      }

      if (room.homeFinished && room.awayFinished) {
        const finalU = Math.max(scoreRef.current.user, myScoreFromRoom);
        const finalO = oppScoreFromRoom;
        const won = finalU > finalO;
        endedRef.current = true;
        disconnectPausedRef.current = false;
        pausedRef.current = false;
        setReconnectCountdown(null);
        setVsaWaitingForOpponent(false);
        setMatchResult({ userScore: finalU, oppScore: finalO, won });
        setMatchState('ended');
        callbacksRef.current.onFinishMatch(finalU, finalO, won);
        return;
      }

      const oppConnected =
        onlineVsaConfig.role === 'host'
          ? Boolean(room.awayConnected)
          : Boolean(room.homeConnected);

      if (!oppConnected) {
        if (!disconnectPausedRef.current) {
          disconnectPausedRef.current = true;
          pausedRef.current = true;
          setReconnectCountdown(15);
        }
      } else if (disconnectPausedRef.current) {
        disconnectPausedRef.current = false;
        pausedRef.current = vsaLocalFinishedRef.current || manualPauseRef.current;
        setReconnectCountdown(null);
      }
    });

    return () => {
      cancelVsaPresence();
      unsubVsa();
      if (oppFlashTimer) window.clearTimeout(oppFlashTimer);
    };
  }, [onlineVsaConfig]);

  useEffect(() => {
    if (reconnectCountdown === null || (!onlineConfig && !onlineVsaConfig) || endedRef.current) {
      return;
    }

    if (reconnectCountdown <= 0) {
      if (onlineVsaConfig) {
        const myScore = scoreRef.current.user;
        const oppScore = scoreRef.current.opp;
        const keepHigherLead = myScore > oppScore && myScore >= 3;
        const finalUser = keepHigherLead ? myScore : 3;
        const finalOpp = keepHigherLead ? oppScore : 0;

        endedRef.current = true;
        disconnectPausedRef.current = false;
        pausedRef.current = false;
        setVsaWaitingForOpponent(false);
        setReconnectCountdown(null);
        setForfeitVictory(true);
        setMatchResult({ userScore: finalUser, oppScore: finalOpp, won: true });
        setMatchState('ended');
        callbacksRef.current.onFinishMatch(finalUser, finalOpp, true);
        void wipeVsaRoom(onlineVsaConfig.roomId);
        return;
      }

      if (onlineConfig) {
        const myScore = onlineConfig.role === 'host' ? scoreRef.current.user : scoreRef.current.opp;
        const oppScore = onlineConfig.role === 'host' ? scoreRef.current.opp : scoreRef.current.user;
        const keepHigherLead = myScore > oppScore && myScore >= 3;
        const finalUser = keepHigherLead ? myScore : 3;
        const finalOpp = keepHigherLead ? oppScore : 0;

        endedRef.current = true;
        disconnectPausedRef.current = false;
        pausedRef.current = false;
        setReconnectCountdown(null);
        setForfeitVictory(true);
        setMatchResult({ userScore: finalUser, oppScore: finalOpp, won: true });
        setMatchState('ended');
        callbacksRef.current.onFinishMatch(finalUser, finalOpp, true);
        void wipeMatchRoom(onlineConfig.roomId);
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setReconnectCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [reconnectCountdown, onlineConfig, onlineVsaConfig]);

  // Remove online match/VSA room from Firebase RTDB right after the post-match summary screen loads
  useEffect(() => {
    if (matchState !== 'ended') return;
    const vsaRoomId = onlineVsaConfig?.roomId;
    const h2hRoomId = onlineConfig?.roomId;
    if (!vsaRoomId && !h2hRoomId) return;

    const cleanupTimer = window.setTimeout(() => {
      if (vsaRoomId) void wipeVsaRoom(vsaRoomId);
      if (h2hRoomId) void wipeMatchRoom(h2hRoomId);
    }, 350);

    return () => window.clearTimeout(cleanupTimer);
  }, [matchState, onlineConfig, onlineVsaConfig]);

  function findClosestIndex(
    team: SimPlayer[],
    bx: number,
    bz: number,
    excludeIdx: number,
    excludeGK = false
  ): number {
    let best = -1;
    let bestDist = Infinity;
    team.forEach((p, idx) => {
      if (idx === excludeIdx) return;
      if (excludeGK && p.role === 'GK') return;
      const d = Math.hypot(p.x - bx, p.z - bz);
      if (d < bestDist) {
        bestDist = d;
        best = idx;
      }
    });
    if (best === -1) {
      const fallback = team.findIndex((p) => !excludeGK || p.role !== 'GK');
      return fallback >= 0 ? fallback : 1;
    }
    return best;
  }

  // Action Handlers (Offense & Defense)
  const startPassCharge = (
    isThrough: boolean,
    isCross = false,
    pointerId: number | null = null,
    startY = 0
  ) => {
    const sim = simRef.current;
    sim.passCharge = {
      active: true,
      isThrough,
      isCross,
      pointerId,
      startY,
      charge: 0.3,
    };
    setIsCrossAim(isCross);
    setPassChargeHud({
      mode: isThrough ? 'through' : isCross ? 'cross' : 'pass',
      charge: 0.3,
    });
  };

  const executeLoftedCross = (
    passer: SimPlayer,
    charge: number,
    customAim?: { x: number; z: number }
  ) => {
    const sim = simRef.current;
    const normCharge = THREE.MathUtils.clamp((charge - 0.3) / 0.7, 0, 1);

    // Pick striker/forward making a central run into the penalty box (exclude passer & GK)
    let tgt: SimPlayer | null = null;
    let bestScore = -Infinity;
    sim.userTeam.forEach((mate) => {
      if (mate === passer || mate.role === 'GK') return;
      const roleBonus = mate.role === 'FWD' ? 18 : mate.role === 'MID' ? 6 : 0;
      const boxBonus = mate.x * 0.45 - Math.abs(mate.z) * 0.35;
      const distBonus = Math.hypot(mate.x - passer.x, mate.z - passer.z) > 3 ? 4 : -10;
      const sc = roleBonus + boxBonus + distBonus;
      if (sc > bestScore) {
        bestScore = sc;
        tgt = mate;
      }
    });

    const vy = 9.0 + normCharge * 4.2;
    const disc = Math.max(1, vy * vy - 36);
    const flightTime = (vy + Math.sqrt(disc)) / 18;

    let destX = passer.x + (customAim ? customAim.x * 24 : 22);
    let destZ = passer.z + (customAim ? customAim.z * 24 : 0);

    if (tgt) {
      const targetPlayer = tgt as SimPlayer;
      const inAttackingHalf = passer.x > 6;
      const rawLeadX = targetPlayer.x + targetPlayer.vx * flightTime * 0.6 + (inAttackingHalf ? 3.5 : 5);
      destX = inAttackingHalf
        ? THREE.MathUtils.clamp(Math.max(rawLeadX, 37), 24, PITCH_LENGTH / 2 - 2.6)
        : THREE.MathUtils.clamp(rawLeadX, -PITCH_LENGTH / 2 + 2, PITCH_LENGTH / 2 - 2.6);
      destZ =
        passer.x > 14 && Math.abs(passer.z) > 8
          ? THREE.MathUtils.clamp(targetPlayer.z * 0.35, -5.5, 5.5)
          : THREE.MathUtils.clamp(
              targetPlayer.z + targetPlayer.vz * flightTime * 0.6,
              -PITCH_WIDTH / 2 + 2,
              PITCH_WIDTH / 2 - 2
            );
    }

    const dx = destX - sim.ball.x;
    const dz = destZ - sim.ball.z;
    const horizDist = Math.max(1, Math.hypot(dx, dz));
    const speed = horizDist / Math.max(0.45, flightTime);

    sim.ball.owner = null;
    sim.ball.pickupCooldown = 0.08;
    passer.pickupCooldown = 0.35;
    sim.ball.vx = (dx / horizDist) * speed;
    sim.ball.vz = (dz / horizDist) * speed;
    sim.ball.vy = vy;
    sim.ball.curveZ = 0;
    sim.ball.dipAccel = 0;
    sim.ball.trailMode = 'fire';
    sim.ball.lastTouchIsUser = true;
    sim.ball.lastTouchName = passer.name;
    passer.facing = Math.atan2(dx, dz);
    passer.rig.kickTimer = 0.3;

    if (tgt) {
      const targetPlayer = tgt as SimPlayer;
      targetPlayer.switchMomentumTimer = 0.25;
      syncActivePlayer(targetPlayer);
      sim.crossTargetId = targetPlayer.id;
      sim.crossDestX = destX;
      sim.crossDestZ = destZ;
      sim.lockedReceiverId = targetPlayer.id;
      sim.passTargetLockTimer = flightTime + 0.55;
      sim.autoSwitchCooldown = 0.4;
    }
  };

  const releasePass = () => {
    const sim = simRef.current;
    const { active, isThrough, isCross, charge } = sim.passCharge;
    sim.passCharge = {
      active: false,
      isThrough: false,
      isCross: false,
      pointerId: null,
      startY: 0,
      charge: 0.3,
    };
    setIsCrossAim(false);
    setPassChargeHud({ mode: null, charge: 0 });
    if (!active) return;

    if (isOnlineGuest) {
      emitGuestAction({
        action: isCross ? 'cross' : isThrough ? 'through' : 'pass',
        charge,
        triggerAction: true,
      });
      return;
    }

    const normCharge = THREE.MathUtils.clamp((charge - 0.3) / 0.7, 0, 1);

    // 1. Handle Manual Kickoff Wait State (User kicks off on Pass / Cross / Through)
    if (sim.matchPhase === 'KICKOFF_WAIT') {
      if (!sim.kickoffState.isUserTeam) return;
      const kicker =
        sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
        sim.userTeam.find((p) => p.positionLabel === 'ST' || p.positionLabel === 'CF') ||
        sim.userTeam.find((p) => p.role === 'FWD') ||
        sim.userTeam[9] ||
        sim.userTeam[1];
      if (!kicker) return;

      playWhistleSound();
      const aim = getAimVector(kicker);
      let tgt = findBestPassTarget(kicker, aim.x, aim.z, isThrough, charge);
      if (!tgt) {
        // Fallback cleanly to closest midfielder/teammate so kickoff always works
        tgt =
          sim.userTeam.find((m) => m !== kicker && m.role === 'MID') ||
          sim.userTeam.find((m) => m !== kicker && m.role !== 'GK') ||
          null;
      }

      const passSpeed = isCross ? 28 : 26 + normCharge * 12;
      let dirX = aim.x;
      let dirZ = aim.z;
      if (tgt) {
        const dx = tgt.x - sim.ball.x;
        const dz = tgt.z - sim.ball.z;
        const d = Math.max(0.5, Math.hypot(dx, dz));
        dirX = dx / d;
        dirZ = dz / d;
      }

      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.06;
      kicker.pickupCooldown = 0.35;
      sim.ball.vx = dirX * passSpeed;
      sim.ball.vz = dirZ * passSpeed;
      sim.ball.vy = isCross ? 7.5 : 0.4;
      sim.ball.curveZ = 0;
      sim.ball.lastTouchIsUser = true;
      sim.ball.lastTouchName = kicker.name;
      kicker.facing = Math.atan2(dirX, dirZ);
      kicker.rig.kickTimer = 0.28;
      sim.matchPhase = 'PLAYING';
      hudSyncRef.current.phaseTitle = null;
      hudSyncRef.current.phaseSubtitle = null;
      setPhasePrompt(null);

      if (tgt && tgt.role !== 'GK') {
        tgt.switchMomentumTimer = 0.25;
        syncActivePlayer(tgt);
        sim.passTargetLockTimer = 1.6;
        sim.lockedReceiverId = tgt.id;
        sim.autoSwitchCooldown = 0.35;
      }
      return;
    }

    // 2. Handle Manual Goal Kick Wait State (Pass = ground pass to defender; Cross = lofted wing cross)
    if (sim.matchPhase === 'GOAL_KICK_WAIT') {
      if (!sim.goalKickState.isUserTeam) return;
      const gk = sim.userTeam.find((p) => p.role === 'GK') || sim.userTeam[0];
      if (!gk) return;

      const aimAngle = sim.goalKickState.aimAngle;
      const aimX = Math.sin(aimAngle);
      const aimZ = Math.cos(aimAngle);
      const tgt = findBestPassTarget(gk, aimX, aimZ, isThrough, charge);

      const passSpeed = isCross
        ? 30 + normCharge * 8
        : isThrough
          ? 34 + normCharge * 10
          : 29 + normCharge * 10;

      let dirX = aimX;
      let dirZ = aimZ;
      if (tgt) {
        const dx = tgt.x - sim.ball.x;
        const dz = tgt.z - sim.ball.z;
        const d = Math.max(0.5, Math.hypot(dx, dz));
        dirX = dx / d;
        dirZ = dz / d;
      }

      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.08;
      gk.pickupCooldown = 0.35;
      sim.ball.vx = dirX * passSpeed;
      sim.ball.vz = dirZ * passSpeed;
      sim.ball.vy = isCross ? 10.5 + normCharge * 3.0 : isThrough ? 4.2 : 1.4;
      sim.ball.curveZ = 0;
      sim.ball.dipAccel = 0;
      sim.ball.trailMode = 'fire';
      sim.ball.lastTouchIsUser = true;
      sim.ball.lastTouchName = gk.name;
      gk.facing = aimAngle;
      gk.rig.kickTimer = 0.3;
      sim.matchPhase = 'PLAYING';
      hudSyncRef.current.phaseTitle = null;
      hudSyncRef.current.phaseSubtitle = null;
      setPhasePrompt(null);

      if (tgt && tgt.role !== 'GK') {
        tgt.switchMomentumTimer = 0.25;
        syncActivePlayer(tgt);
        sim.passTargetLockTimer = 1.8;
        sim.lockedReceiverId = tgt.id;
        sim.autoSwitchCooldown = 0.35;
      }
      return;
    }

    const passer =
      sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
      sim.userTeam[sim.controlledIndex];
    if (!passer) return;

    // If user tapped Pass quickly during their own outfield set-piece, immediately take it
    if (
      sim.setPiece.active &&
      sim.setPiece.isUserTeam &&
      sim.setPiece.taker &&
      sim.setPiece.taker.role !== 'GK'
    ) {
      sim.ball.owner = sim.setPiece.taker;
      sim.setPiece.active = false;
      setChanceBanner(null);
      setHasPossession(true);
    }

    const canOneTouch =
      sim.ball.owner === null &&
      Math.hypot(passer.x - sim.ball.x, passer.z - sim.ball.z) < 2.6;
    if (sim.ball.owner !== passer && !canOneTouch) return;

    const aim = getAimVector(passer);

    if (isCross) {
      if (christmasRef.current?.kind === 'skill' && christmasRef.current.skillGameId === 'pass_2v1') {
        sim.xmas.skillPassDone = true;
      }
      executeLoftedCross(passer, charge, { x: aim.x, z: aim.z });
      return;
    }

    const tgt = findBestPassTarget(passer, aim.x, aim.z, isThrough, charge);

    // Tap = crisp short ground pass, hold = driven/long pass (scales with passer passing stat + Incisive Pass PlayStyle)
    const passingFactor = 0.94 + ((passer.passing ?? 88) - 88) * 0.004;
    const minPassSpeed = (isThrough ? 30 : 27) * passingFactor;
    const maxPassSpeed = (isThrough ? 56 : 50) * passingFactor;
    let passSpeed = THREE.MathUtils.lerp(minPassSpeed, maxPassSpeed, normCharge);
    const incTier = isThrough ? getPlayStyleTier(passer.playStyles, 'incisive_pass') : 'none';
    if (incTier !== 'none') {
      passSpeed *= incTier === 'gold' ? 1.28 : 1.22;
    }

    let dirX = aim.x;
    let dirZ = aim.z;
    let incisiveCurveZ = 0;
    if (tgt) {
      const targetDist = Math.hypot(tgt.x - sim.ball.x, tgt.z - sim.ball.z);
      const travelTime = targetDist / passSpeed;
      const leadScale = incTier !== 'none' ? 0.85 : 0.6;
      let leadX = tgt.x + tgt.vx * travelTime * leadScale;
      let leadZ = tgt.z + tgt.vz * travelTime * leadScale;
      if (isThrough) {
        const throughSpace = (3.5 + normCharge * 7.0) * (incTier === 'gold' ? 1.45 : incTier === 'silver' ? 1.35 : 1.0);
        leadX += aim.x * throughSpace;
        leadZ += aim.z * throughSpace * 0.7;
      }
      leadX = THREE.MathUtils.clamp(leadX, -PITCH_LENGTH / 2 + 1.5, PITCH_LENGTH / 2 - 1.5);
      leadZ = THREE.MathUtils.clamp(leadZ, -PITCH_WIDTH / 2 + 1.5, PITCH_WIDTH / 2 - 1.5);

      // Incisive Pass: subtle curve bending away from the closest defender blocking the pass lane
      if (incTier !== 'none') {
        const ldx = leadX - sim.ball.x;
        const ldz = leadZ - sim.ball.z;
        const lLen = Math.max(1, Math.hypot(ldx, ldz));
        const lux = ldx / lLen;
        const luz = ldz / lLen;
        let blockingDef: SimPlayer | null = null;
        let minLaneOffset = 5.5;
        for (const def of sim.oppTeam) {
          if (def.role === 'GK') continue;
          const proj = (def.x - sim.ball.x) * lux + (def.z - sim.ball.z) * luz;
          if (proj < 2.0 || proj > lLen * 0.92) continue;
          const perp = Math.abs((def.x - sim.ball.x) * -luz + (def.z - sim.ball.z) * lux);
          if (perp < minLaneOffset) {
            minLaneOffset = perp;
            blockingDef = def;
          }
        }
        if (blockingDef) {
          const awaySign = blockingDef.z <= (sim.ball.z + leadZ) * 0.5 ? 1 : -1;
          incisiveCurveZ = awaySign * (incTier === 'gold' ? 11.5 : 9.0);
          leadZ = THREE.MathUtils.clamp(leadZ - awaySign * 1.45, -PITCH_WIDTH / 2 + 1.5, PITCH_WIDTH / 2 - 1.5);
        }
      }

      const dx = leadX - sim.ball.x;
      const dz = leadZ - sim.ball.z;
      const dist = Math.max(0.5, Math.hypot(dx, dz));
      dirX = dx / dist;
      dirZ = dz / dist;
    }

    // Zero self-re-catch: immediately clear ball.owner and apply 0.35s passer pickup cooldown
    sim.ball.owner = null;
    sim.ball.pickupCooldown = 0.04;
    passer.pickupCooldown = 0.35;
    sim.crossTargetId = null;
    sim.ball.vx = dirX * passSpeed;
    sim.ball.vz = dirZ * passSpeed;
    sim.ball.vy = tgt
      ? (isThrough ? 2.0 + normCharge * 2.2 : 0.3 + normCharge * 0.6)
      : (isThrough ? 1.4 + normCharge * 1.4 : 0.18);
    sim.ball.curveZ = incisiveCurveZ;
    sim.ball.dipAccel = 0;
    if (incTier !== 'none') {
      sim.ball.trailMode = 'cyan';
      sim.powerTrailTimer = 1.15;
      playStyleFxRef.current.triggerCallout?.('incisive', passer.x, passer.z);
    } else {
      sim.ball.trailMode = 'fire';
    }
    sim.ball.lastTouchIsUser = true;
    sim.ball.lastTouchName = passer.name;
    passer.facing = Math.atan2(dirX, dirZ);
    passer.rig.kickTimer = 0.25;

    // Immediately transfer active control to target receiver if one was locked inside the cone
    if (tgt && tgt.role !== 'GK') {
      if (christmasRef.current?.kind === 'skill' && christmasRef.current.skillGameId === 'pass_2v1') {
        sim.xmas.skillPassDone = true;
        setChanceBanner('PASS COMPLETED! SHOOT!');
        window.setTimeout(() => setChanceBanner(null), 900);
      }
      tgt.switchMomentumTimer = 0.25;
      syncActivePlayer(tgt);
      sim.passTargetLockTimer = 1.8;
      sim.lockedReceiverId = tgt.id;
      sim.autoSwitchCooldown = 0.35;
    } else {
      // Free pass along aim vector: do not snap control to a random player behind passer
      sim.passTargetLockTimer = 0;
      sim.lockedReceiverId = null;
      sim.autoSwitchCooldown = 0.18;
    }
  };

  const triggerSkillMove = (type: 'rainbow' | 'elastico' | 'roulette') => {
    const sim = simRef.current;
    if (pausedRef.current || endedRef.current) return;
    if (isOnlineGuest) {
      if (sim.skillCooldown <= 0) {
        const guestActor = sim.oppTeam[sim.awayControlledIndex];
        const gTrick = getPlayStyleTier(guestActor?.playStyles, 'trickster');
        const cd = gTrick === 'gold' ? 0.525 : gTrick === 'silver' ? 0.75 : 1.5;
        sim.skillCooldown = cd;
        sim.skillCooldownMax = cd;
        skillCooldownMaxRef.current = cd;
        emitGuestAction({ skill: type, triggerSkill: true });
      }
      return;
    }
    if (sim.matchPhase !== 'PLAYING') return;
    if (sim.skillCooldown > 0) return;

    const p =
      sim.userTeam.find((pl) => pl.id === activePlayerIdRef.current) ||
      sim.userTeam[sim.controlledIndex];
    if (!p || p.role === 'GK') return;

    const distToBall = Math.hypot(p.x - sim.ball.x, p.z - sim.ball.z);
    if (sim.ball.owner !== p) {
      if (sim.ball.owner === null && distToBall < 2.2 && sim.ball.pickupCooldown <= 0) {
        sim.ball.owner = p;
      } else {
        return;
      }
    }

    const aim = getAimVector(p);
    const dirX = aim.x;
    const dirZ = aim.z;
    const latX = -dirZ;
    const latZ = dirX;

    // Locate nearest oncoming opponent defender to pick the optimal evasion side
    let nearestDef: SimPlayer | null = null;
    let nearestDist = Infinity;
    for (const def of sim.oppTeam) {
      if (def.role === 'GK') continue;
      const d = Math.hypot(def.x - p.x, def.z - p.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestDef = def;
      }
    }

    let openSide = 1;
    if (nearestDef) {
      const defLatDot = (nearestDef.x - p.x) * latX + (nearestDef.z - p.z) * latZ;
      // Pick side so final cut/orbit goes away from defender
      openSide = defLatDot >= 0 ? 1 : -1;
    }

    const tricksterTier = getPlayStyleTier(p.playStyles, 'trickster');
    const durScale = tricksterTier === 'gold' ? 0.55 : tricksterTier === 'silver' ? 0.65 : 1.0;
    const skillCd = tricksterTier === 'gold' ? 0.525 : tricksterTier === 'silver' ? 0.75 : 1.5;

    sim.skillCooldown = skillCd;
    sim.skillCooldownMax = skillCd;
    skillCooldownMaxRef.current = skillCd;
    p.skillMoveType = type;
    p.skillDirX = dirX;
    p.skillDirZ = dirZ;
    p.skillSide = openSide;
    p.facing = Math.atan2(dirX, dirZ);

    if (tricksterTier !== 'none') {
      playStyleFxRef.current.triggerTrickster?.(p.x, p.z, tricksterTier === 'gold');
      playStyleFxRef.current.triggerCallout?.(
        tricksterTier === 'gold' ? 'trickster_gold' : 'trickster_silver',
        p.x,
        p.z
      );
      for (const def of sim.oppTeam) {
        if (def.role === 'GK') continue;
        if (Math.hypot(def.x - p.x, def.z - p.z) <= 2.4) {
          def.ankleBrokenTimer = 0.45;
        }
      }
    }

    if (type === 'rainbow') {
      const dur = 0.54 * durScale;
      p.skillMoveDuration = dur;
      p.skillMoveTimer = dur;
      p.skillDodgeTimer = 0.72 * durScale;
      sim.rainbowProtectTimer = 0.5;
      // Flick ball upward in a high vy arc over the nearest defender while sprinting forward
      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.1;
      p.pickupCooldown = 0.34 * durScale;
      sim.ball.vx = dirX * 14.5;
      sim.ball.vz = dirZ * 14.5;
      sim.ball.vy = 8.8;
      sim.ball.curveZ = 0;
      sim.ball.dipAccel = 0;
      sim.ball.lastTouchIsUser = true;
      sim.ball.lastTouchName = p.name;
      sim.lockedReceiverId = p.id;
      sim.passTargetLockTimer = 0.72;
      p.rig.kickTimer = 0.25;
      setChanceBanner('RAINBOW FLICK!');
      window.setTimeout(() => setChanceBanner(null), 850);
    } else if (type === 'elastico') {
      const dur = 0.44 * durScale;
      const burst = tricksterTier === 'gold' ? 1.28 : tricksterTier === 'silver' ? 1.18 : 1.0;
      p.skillMoveDuration = dur;
      p.skillMoveTimer = dur;
      p.skillDodgeTimer = 0.65 * durScale;
      p.vx = (dirX * 8 + latX * openSide * 15) * burst;
      p.vz = (dirZ * 8 + latZ * openSide * 15) * burst;
      setChanceBanner('ELASTICO!');
      window.setTimeout(() => setChanceBanner(null), 850);
    } else {
      // Roulette: 360° mesh spin with tight circular ball orbit around defender
      const dur = 0.55 * durScale;
      p.skillMoveDuration = dur;
      p.skillMoveTimer = dur;
      p.rouletteTimer = dur;
      p.skillDodgeTimer = 0.7 * durScale;
      setChanceBanner('ROULETTE!');
      window.setTimeout(() => setChanceBanner(null), 850);
    }
  };

  const executeShot = (
    shooter: SimPlayer,
    charge: number,
    modifier: 'normal' | 'finesse' | 'power' | 'chip',
    isAirborneOverride?: boolean
  ) => {
    const sim = simRef.current;
    const distToBall = Math.hypot(shooter.x - sim.ball.x, shooter.z - sim.ball.z);
    const isAirborneFinish =
      isAirborneOverride ??
      (sim.ball.owner === null &&
        sim.ball.y > 0.8 &&
        sim.ball.y <= 3.3 &&
        distToBall < 4.5);

    if (sim.ball.owner !== shooter && !isAirborneFinish) return;

    const isHeader = isAirborneFinish && sim.ball.y > 1.35;
    const aim = getAimVector(shooter);
    const ovrFactor = 0.92 + (shooter.ovr - 115) * 0.025;
    const shootingFactor = 0.94 + ((shooter.shooting ?? 90) - 90) * 0.005;
    const basePower = (24 + charge * 19) * ovrFactor * shootingFactor;
    const targetX = PITCH_LENGTH / 2 - 1;

    let cornerZ =
      Math.abs(aim.z) > 0.12
        ? THREE.MathUtils.clamp(shooter.z + aim.z * 14, -GOAL_HALF_WIDTH * 0.82, GOAL_HALF_WIDTH * 0.82)
        : shooter.z > 0
          ? -GOAL_HALF_WIDTH * 0.58
          : GOAL_HALF_WIDTH * 0.58;

    let power = isAirborneFinish ? basePower * 1.1 : basePower;
    let vy = isAirborneFinish
      ? (isHeader ? 1.5 + charge * 2.0 : 2.6 + charge * 2.8)
      : 2.6 + charge * 3.8;
    let curveZ = 0;
    let dipAccel = 0;

    if (modifier === 'finesse') {
      // Continuous lateral Magnus curve bending toward the far post (boosted by Finesse Expert PlayStyle)
      const finesseTier = getPlayStyleTier(shooter.playStyles, 'finesse_expert');
      const finesseCurveBoost = finesseTier === 'gold' ? 1.45 : finesseTier === 'silver' ? 1.28 : 1.0;
      const finesseSpeedMult = finesseTier === 'gold' ? 1.04 : finesseTier === 'silver' ? 1.0 : 0.96;
      const farPostSign = shooter.z >= 0 ? -1 : 1;
      const farPostZ = farPostSign * GOAL_HALF_WIDTH * (finesseTier !== 'none' ? 0.84 : 0.8);
      const distToGoal = Math.max(4, Math.hypot(targetX - sim.ball.x, farPostZ - sim.ball.z));
      const finesseCurve = farPostSign * (19 + charge * 9) * finesseCurveBoost;
      const estFlightT = distToGoal / Math.max(18, power * 0.95);
      // Pre-aim slightly inside/wide so continuous Magnus acceleration curls inside the far post
      cornerZ = THREE.MathUtils.clamp(
        farPostZ - 0.5 * finesseCurve * estFlightT * estFlightT * 0.72,
        -GOAL_HALF_WIDTH * 1.75,
        GOAL_HALF_WIDTH * 1.75
      );
      curveZ = finesseCurve;
      power *= finesseSpeedMult;
      vy = isAirborneFinish ? vy : (finesseTier !== 'none' ? 3.45 : 3.2) + charge * 3.4;
      if (finesseTier !== 'none') {
        playStyleFxRef.current.triggerCallout?.('finesse_expert', shooter.x, shooter.z);
        setChanceBanner(finesseTier === 'gold' ? 'FINESSE EXPERT+!' : 'FINESSE EXPERT!');
      } else {
        setChanceBanner('FINESSE SHOT!');
      }
      window.setTimeout(() => setChanceBanner(null), 900);
    } else if (modifier === 'power') {
      // 1.6x high-velocity flat shot with glowing trail
      power = basePower * 1.6;
      vy = 0.95 + charge * 1.15;
      sim.ball.trailMode = 'fire';
      sim.powerTrailTimer = 1.35;
      setChanceBanner('POWER SHOT!');
      window.setTimeout(() => setChanceBanner(null), 950);
    } else if (modifier === 'chip') {
      // High vertical lob arc with reduced forward speed to loop over a rushing GK
      const dxGoal = targetX - sim.ball.x;
      const dzGoal = cornerZ - sim.ball.z;
      const distGoal = Math.max(4, Math.hypot(dxGoal, dzGoal));
      const chipSpeed = THREE.MathUtils.clamp(basePower * 0.48, 12.5, 22.5);
      const flightT = THREE.MathUtils.clamp(distGoal / chipSpeed, 0.72, 1.32);
      power = distGoal / flightT;
      // Solve y(flightT) = 1.8m (safely under 3.2m crossbar) with gravity 18 while peaking ~3m over GK
      vy = THREE.MathUtils.clamp(1.35 / flightT + 9 * flightT, 8.8, 13.6);
      setChanceBanner('CHIP SHOT!');
      window.setTimeout(() => setChanceBanner(null), 900);
    } else if (isAirborneFinish) {
      setChanceBanner(isHeader ? 'HEADER!' : 'VOLLEY!');
      window.setTimeout(() => setChanceBanner(null), 900);
    }

    // Power Shot PlayStyle (+28% / +34% velocity dipped rocket with fiery gold/orange ball trail when charge >= 75%)
    const psTier = getPlayStyleTier(shooter.playStyles, 'power_shot');
    if (psTier !== 'none' && (charge >= 0.75 || modifier === 'power') && modifier !== 'chip') {
      power *= psTier === 'gold' ? 1.34 : 1.28;
      vy = Math.max(vy, 3.6 + charge * 1.35);
      dipAccel = psTier === 'gold' ? 14.5 : 12.0;
      sim.ball.trailMode = 'fire';
      sim.powerTrailTimer = 1.45;
      playStyleFxRef.current.triggerCallout?.('power_shot', shooter.x, shooter.z);
    }

    const dx = targetX - sim.ball.x;
    const dz = cornerZ - sim.ball.z;
    const dist = Math.max(1, Math.hypot(dx, dz));

    sim.ball.owner = null;
    sim.ball.pickupCooldown = 0.3;
    shooter.pickupCooldown = 0.3;
    sim.crossTargetId = null;
    sim.passTargetLockTimer = 0;
    sim.lockedReceiverId = null;
    sim.ball.vx = (dx / dist) * power;
    sim.ball.vz = (dz / dist) * power;
    sim.ball.vy = vy;
    sim.ball.curveZ = curveZ;
    sim.ball.dipAccel = dipAccel;
    sim.ball.shotId += 1;
    sim.ball.shotModifier = modifier;
    sim.ball.shotIsVolley = isAirborneFinish;
    sim.ball.shotOriginX = sim.ball.x;
    sim.ball.shotHasFinesseExpert =
      modifier === 'finesse' && getPlayStyleTier(shooter.playStyles, 'finesse_expert') !== 'none';
    sim.ball.shotHasPowerShot =
      psTier !== 'none' && (charge >= 0.75 || modifier === 'power') && modifier !== 'chip';
    sim.ball.lastTouchIsUser = true;
    sim.ball.lastTouchName = shooter.name;
    shooter.facing = Math.atan2(dx, dz);
    shooter.rig.kickTimer = 0.3;
    setHasPossession(false);
    if (christmasRef.current?.kind === 'skill') {
      sim.xmas.skillShotFired = true;
    }
  };

  const startPowerShotWindup = (charge: number): boolean => {
    const sim = simRef.current;
    if (pausedRef.current || endedRef.current || sim.matchPhase !== 'PLAYING') return false;
    if (sim.powerShotWindup.active) return true;

    if (
      sim.setPiece.active &&
      sim.setPiece.isUserTeam &&
      sim.setPiece.taker &&
      sim.setPiece.taker.role !== 'GK'
    ) {
      sim.ball.owner = sim.setPiece.taker;
      sim.setPiece.active = false;
      setChanceBanner(null);
      setHasPossession(true);
    }

    const shooter =
      sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
      sim.userTeam[sim.controlledIndex];
    if (!shooter) return false;

    const distToBall = Math.hypot(shooter.x - sim.ball.x, shooter.z - sim.ball.z);
    const isAirborneFinish =
      sim.ball.owner === null &&
      sim.ball.y > 0.8 &&
      sim.ball.y <= 3.3 &&
      distToBall < 4.5;

    if (sim.ball.owner !== shooter && !isAirborneFinish) return false;

    sim.powerShotWindup = {
      active: true,
      timer: 0.35,
      duration: 0.35,
      shooterId: shooter.id,
      charge: Math.max(charge, 0.85),
      isAirborne: isAirborneFinish,
    };
    setShotModAim('power');
    setChanceBanner('POWER WIND-UP!');
    window.setTimeout(() => setChanceBanner(null), 500);
    return true;
  };

  const releaseShoot = (modifierInput: boolean | 'normal' | 'finesse' | 'power' | 'chip' = 'normal') => {
    const sim = simRef.current;
    const modifier: 'normal' | 'finesse' | 'power' | 'chip' =
      typeof modifierInput === 'boolean' ? (modifierInput ? 'finesse' : 'normal') : modifierInput;

    const shooter =
      sim.userTeam.find((p) => p.id === activePlayerIdRef.current) ||
      sim.userTeam[sim.controlledIndex];
    const charge = sim.shootTouch.charge;
    sim.shootTouch.active = false;
    sim.shootTouch.pointerId = null;
    setShootCharge(0);
    setShotModAim('normal');

    // If 0.35s Power Shot zoom wind-up is already running, let it finish and auto-fire!
    if (sim.powerShotWindup.active) {
      return;
    }

    if (isOnlineGuest) {
      emitGuestAction({
        action: 'shoot',
        charge: Math.max(charge, modifier === 'power' ? 0.85 : 0.3),
        shotType: modifier,
        triggerAction: true,
      });
      return;
    }

    // Goal Kick long clearance when Shoot is pressed during GOAL_KICK_WAIT
    if (sim.matchPhase === 'GOAL_KICK_WAIT') {
      if (!sim.goalKickState.isUserTeam) return;
      const gk = sim.userTeam.find((p) => p.role === 'GK') || sim.userTeam[0];
      if (!gk) return;
      const aimAngle = sim.goalKickState.aimAngle;
      const dirX = Math.sin(aimAngle);
      const dirZ = Math.cos(aimAngle);
      const clearSpeed = 37 + charge * 11;

      sim.ball.owner = null;
      sim.ball.pickupCooldown = 0.08;
      gk.pickupCooldown = 0.35;
      sim.ball.vx = dirX * clearSpeed;
      sim.ball.vz = dirZ * clearSpeed;
      sim.ball.vy = 11.2 + charge * 3.8;
      sim.ball.curveZ = 0;
      sim.ball.lastTouchIsUser = true;
      sim.ball.lastTouchName = gk.name;
      gk.facing = aimAngle;
      gk.rig.kickTimer = 0.32;
      sim.matchPhase = 'PLAYING';
      sim.autoSwitchCooldown = 0.25;
      hudSyncRef.current.phaseTitle = null;
      hudSyncRef.current.phaseSubtitle = null;
      setPhasePrompt(null);
      return;
    }

    if (sim.matchPhase === 'KICKOFF_WAIT') return;

    if (
      sim.setPiece.active &&
      sim.setPiece.isUserTeam &&
      sim.setPiece.taker &&
      sim.setPiece.taker.role !== 'GK'
    ) {
      sim.ball.owner = sim.setPiece.taker;
      sim.setPiece.active = false;
      setChanceBanner(null);
      setHasPossession(true);
    }

    if (!shooter) return;

    // Power Shot if triggered via Swipe Right or X key
    if (modifier === 'power') {
      startPowerShotWindup(Math.max(charge, 0.85));
      return;
    }

    executeShot(shooter, charge, modifier);
  };

  const handleSprintTap = () => {
    const sim = simRef.current;
    const now = performance.now();
    sim.sprintHeld = true;
    if (now - sim.lastSprintTap < 300) {
      // Double-tap triggers Roulette Skill Move (subject to 1.5s cooldown)
      triggerSkillMove('roulette');
    }
    sim.lastSprintTap = now;
  };

  const handleSwitchDefender = () => {
    if (isOnlineGuest) {
      emitGuestAction({ action: 'switch', triggerAction: true });
      return;
    }
    const sim = simRef.current;
    const curIdx = sim.userTeam.findIndex((p) => p.id === activePlayerIdRef.current);
    const predX = sim.ball.x + sim.ball.vx * 0.25;
    const predZ = sim.ball.z + sim.ball.vz * 0.25;
    const closestIdx = findClosestIndex(
      sim.userTeam,
      predX,
      predZ,
      curIdx >= 0 ? curIdx : sim.controlledIndex,
      true
    );
    const candidate = sim.userTeam[closestIdx];
    if (candidate) {
      candidate.switchMomentumTimer = 0.2;
      syncActivePlayer(candidate);
    }
    sim.autoSwitchCooldown = 0.55;
    sim.passTargetLockTimer = 0;
    sim.lockedReceiverId = null;
  };

  const handleSlideTackle = () => {
    if (isOnlineGuest) {
      emitGuestAction({ action: 'tackle', triggerAction: true });
      return;
    }
    const sim = simRef.current;
    const p =
      sim.userTeam.find((pl) => pl.id === activePlayerIdRef.current) ||
      sim.userTeam[sim.controlledIndex];
    if (!p) return;
    p.tackleTimer = 0.35;
    const dx = sim.ball.x - p.x;
    const dz = sim.ball.z - p.z;
    const d = Math.max(0.5, Math.hypot(dx, dz));
    p.vx = (dx / d) * 20;
    p.vz = (dz / d) * 20;
    p.facing = Math.atan2(dx, dz);
  };

  // Multi-touch Virtual Joystick Handlers
  const onJoystickStart = (e: React.TouchEvent | React.MouseEvent) => {
    const sim = simRef.current;
    if ('changedTouches' in e) {
      const t = e.changedTouches[0];
      sim.joystick.active = true;
      sim.joystick.touchId = t.identifier;
      sim.joystick.startX = t.clientX;
      sim.joystick.startY = t.clientY;
    } else {
      sim.joystick.active = true;
      sim.joystick.startX = e.clientX;
      sim.joystick.startY = e.clientY;
    }
    setJoystickVisual({ active: true, dx: 0, dy: 0 });
  };

  const onJoystickMove = (e: React.TouchEvent | React.MouseEvent) => {
    const sim = simRef.current;
    if (!sim.joystick.active) return;

    let clientX = 0;
    let clientY = 0;
    if ('touches' in e) {
      let found: React.Touch | undefined;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === sim.joystick.touchId) {
          found = e.touches[i];
          break;
        }
      }
      if (!found) return;
      clientX = found.clientX;
      clientY = found.clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const rawDx = clientX - sim.joystick.startX;
    const rawDy = clientY - sim.joystick.startY;
    const maxR = 46;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(maxR, dist);
    const angle = Math.atan2(rawDy, rawDx);

    const dx = Math.cos(angle) * clamped;
    const dy = Math.sin(angle) * clamped;

    sim.joystick.dirX = dist > 4 ? Math.cos(angle) : 0;
    sim.joystick.dirZ = dist > 4 ? Math.sin(angle) : 0;
    sim.joystick.power = clamped / maxR;
    setJoystickVisual({ active: true, dx, dy });
  };

  const onJoystickEnd = (e: React.TouchEvent | React.MouseEvent) => {
    const sim = simRef.current;
    if ('changedTouches' in e) {
      let endedOurs = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === sim.joystick.touchId) {
          endedOurs = true;
          break;
        }
      }
      if (!endedOurs) return;
    }
    sim.joystick.active = false;
    sim.joystick.touchId = null;
    sim.joystick.dirX = 0;
    sim.joystick.dirZ = 0;
    sim.joystick.power = 0;
    setJoystickVisual({ active: false, dx: 0, dy: 0 });
  };

  const performHalftimeSwap = (pitchIdx: number, benchIdx: number) => {
    if (subsRemaining <= 0) return;
    const pitchPlayer = halftimePitch[pitchIdx];
    const benchPlayer = halftimeBench[benchIdx];
    if (!pitchPlayer || !benchPlayer || benchPlayer.subbedOff) return;

    const nextPitch = [...halftimePitch];
    const nextBench = [...halftimeBench];

    nextPitch[pitchIdx] = {
      ...pitchPlayer,
      name: benchPlayer.name,
      position: benchPlayer.position,
      ovr: benchPlayer.ovr,
      pace: benchPlayer.pace,
      shooting: benchPlayer.shooting,
      passing: benchPlayer.passing,
      stamina: 100,
      subbedIn: true,
      playStyles: benchPlayer.playStyles,
    };

    nextBench[benchIdx] = {
      key: `suboff_${pitchPlayer.simId}_${Date.now()}`,
      name: pitchPlayer.name,
      position: pitchPlayer.position,
      role: pitchPlayer.role,
      ovr: pitchPlayer.ovr,
      pace: pitchPlayer.pace,
      shooting: pitchPlayer.shooting,
      passing: pitchPlayer.passing,
      stamina: pitchPlayer.stamina,
      subbedOff: true,
      playStyles: pitchPlayer.playStyles,
    };

    setHalftimePitch(nextPitch);
    setHalftimeBench(nextBench);
    setSubsRemaining((prev) => Math.max(0, prev - 1));
    setSelectedPitchIdx(null);
    setSelectedBenchIdx(null);
  };

  const handleSelectPitchInHalftime = (idx: number) => {
    if (subsRemaining <= 0) {
      setSelectedPitchIdx(null);
      return;
    }
    if (selectedBenchIdx !== null) {
      performHalftimeSwap(idx, selectedBenchIdx);
    } else {
      setSelectedPitchIdx((prev) => (prev === idx ? null : idx));
    }
  };

  const handleSelectBenchInHalftime = (bIdx: number) => {
    const benchPlayer = halftimeBench[bIdx];
    if (!benchPlayer || benchPlayer.subbedOff || subsRemaining <= 0) return;
    if (selectedPitchIdx !== null) {
      performHalftimeSwap(selectedPitchIdx, bIdx);
    } else {
      setSelectedBenchIdx((prev) => (prev === bIdx ? null : bIdx));
    }
  };

  const handleStartSecondHalf = () => {
    const sim = simRef.current;

    // 1. Apply user's halftime substitutions & stats to 3D pitch players
    halftimePitch.forEach((slotData, i) => {
      const p = sim.userTeam[i];
      if (!p) return;
      const changed = p.name !== slotData.name || p.ovr !== slotData.ovr || slotData.subbedIn;
      p.name = slotData.name;
      p.ovr = slotData.ovr;
      p.pace = slotData.pace;
      p.shooting = slotData.shooting;
      p.passing = slotData.passing;
      p.playStyles = slotData.playStyles ?? getPlayerPlayStyles({ shortName: slotData.name, position: slotData.position, role: slotData.role, ovr: slotData.ovr, pace: slotData.pace, shooting: slotData.shooting, passing: slotData.passing });
      p.stamina = slotData.subbedIn ? 100 : Math.min(100, p.stamina + 8);
      p.isSubbedIn = slotData.subbedIn;
      p.ankleBrokenTimer = 0;
      p.rapidBurstTimer = 0;
      p.rapidWasSprinting = false;
      p.bruiserCd = 0;
      if (changed) {
        updatePlayerRigNameTag(p.rig, p.name, p.ovr, true, p.role === 'GK');
      }
    });

    // 2. AI Opponent automatically substitutes 2 of its lowest-stamina outfield players
    const aiBenchPool: Array<{
      role: SimPlayer['role'];
      name: string;
      ovr: number;
      pace: number;
      shooting: number;
      passing: number;
    }> = [
      { role: 'FWD', name: 'Yamal', ovr: 121, pace: 96, shooting: 88, passing: 92 },
      { role: 'MID', name: 'Wirtz', ovr: 121, pace: 91, shooting: 89, passing: 95 },
      { role: 'MID', name: 'Valverde', ovr: 120, pace: 96, shooting: 89, passing: 90 },
      { role: 'FWD', name: 'Saka', ovr: 120, pace: 94, shooting: 89, passing: 91 },
      { role: 'FWD', name: 'Kane', ovr: 120, pace: 84, shooting: 98, passing: 92 },
      { role: 'FWD', name: 'Leão', ovr: 120, pace: 98, shooting: 88, passing: 85 },
      { role: 'DEF', name: 'Rüdiger', ovr: 120, pace: 92, shooting: 50, passing: 78 },
    ];

    const usedAiSubNames = new Set<string>();
    const aiSubNames: string[] = [];
    const fatiguedOpp = sim.oppTeam
      .filter((opp) => opp.role !== 'GK')
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, 2);

    fatiguedOpp.forEach((opp) => {
      const candidate =
        aiBenchPool.find((b) => !usedAiSubNames.has(b.name) && b.role === opp.role) ||
        aiBenchPool.find((b) => !usedAiSubNames.has(b.name));
      if (!candidate) return;
      usedAiSubNames.add(candidate.name);
      opp.name = candidate.name;
      opp.ovr = candidate.ovr;
      opp.pace = candidate.pace;
      opp.shooting = candidate.shooting;
      opp.passing = candidate.passing;
      opp.playStyles = getPlayerPlayStyles({ shortName: candidate.name, position: opp.positionLabel, role: candidate.role, ovr: candidate.ovr, pace: candidate.pace, shooting: candidate.shooting, passing: candidate.passing });
      opp.stamina = 100;
      opp.isSubbedIn = true;
      opp.ankleBrokenTimer = 0;
      opp.rapidBurstTimer = 0;
      opp.rapidWasSprinting = false;
      opp.bruiserCd = 0;
      updatePlayerRigNameTag(opp.rig, opp.name, opp.ovr, false, false);
      aiSubNames.push(candidate.name);
    });

    // Slight halftime breather for AI players who stayed on
    sim.oppTeam.forEach((opp) => {
      if (!opp.isSubbedIn) {
        opp.stamina = Math.min(100, opp.stamina + 8);
      }
    });

    // 3. Reset to 2nd half kickoff positions & enter KICKOFF_WAIT
    secondHalfKickoffRef.current?.(aiSubNames);
    pausedRef.current = false;
    setMatchState('playing');
  };

  const handlePreMatchComplete = () => {
    if (!preMatchOverlayActiveRef.current) return;
    preMatchOverlayActiveRef.current = false;
    setShowPreMatchOverlay(false);
    playWhistleSound();
    if (isOnlineHost && pushImmediateHostSyncRef.current) {
      pushImmediateHostSyncRef.current();
    }
  };

  const togglePause = () => {
    if (showPreMatchOverlay || matchState === 'ended' || matchState === 'halftime' || vsaWaitingForOpponent) return;
    const nextPaused = !manualPauseRef.current;
    manualPauseRef.current = nextPaused;
    if (!isOnline) {
      pausedRef.current = nextPaused;
    }
    setMatchState(nextPaused ? 'paused' : 'playing');
  };

  const handleForfeit = () => {
    if (endedRef.current) return;
    endedRef.current = true;
    pausedRef.current = false;
    manualPauseRef.current = false;
    if (onlineVsaConfig) {
      if (disconnectPausedRef.current) {
        void wipeVsaRoom(onlineVsaConfig.roomId);
      } else {
        const field = onlineVsaConfig.role === 'host' ? 'homeConnected' : 'awayConnected';
        void dbSet(dbRef(db, `vsa_matches/${onlineVsaConfig.roomId}/${field}`), false);
      }
      callbacksRef.current.onFinishMatch(
        scoreRef.current.user,
        Math.max(scoreRef.current.opp, 3),
        false
      );
    } else if (onlineConfig) {
      if (disconnectPausedRef.current) {
        void wipeMatchRoom(onlineConfig.roomId);
      } else {
        const field = onlineConfig.role === 'host' ? 'homeConnected' : 'awayConnected';
        void dbSet(dbRef(db, `matches/${onlineConfig.roomId}/${field}`), false);
      }
      const myScore = onlineConfig.role === 'host' ? scoreRef.current.user : scoreRef.current.opp;
      const oppScore = onlineConfig.role === 'host' ? scoreRef.current.opp : scoreRef.current.user;
      callbacksRef.current.onFinishMatch(myScore, Math.max(oppScore, 3), false);
    } else {
      callbacksRef.current.onFinishMatch(scoreRef.current.user, Math.max(scoreRef.current.opp, 3), false);
    }
    onExit();
  };

  const homeLabel = onlineVsaConfig
    ? `${onlineVsaConfig.localUsername} (YOU)`
    : onlineConfig
      ? onlineConfig.role === 'host'
        ? `${onlineConfig.localUsername} (YOU)`
        : onlineConfig.opponentUsername
      : 'MY CLUB';
  const awayLabel = onlineVsaConfig
    ? onlineVsaConfig.opponentUsername
    : onlineConfig
      ? onlineConfig.role === 'guest'
        ? `${onlineConfig.localUsername} (YOU)`
        : onlineConfig.opponentUsername
      : isChristmasMatch
        ? 'WINTER ALL-STARS'
        : isChristmasSkill
          ? 'SKILL TARGET'
          : customOpponent
            ? customOpponent.teamName
            : 'RIVALS AI';

  const handlePenaltyChoice = (corner: 'left' | 'center' | 'right') => {
    if (!penaltyHud || !penaltyHud.active) return;
    const sim = simRef.current;
    const dirs: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
    const aiPick = dirs[Math.floor(Math.random() * dirs.length)];

    const finishShootoutCheck = (
      uHist: ('goal' | 'miss')[],
      oHist: ('goal' | 'miss')[],
      uScore: number,
      oScore: number
    ): boolean => {
      const roundsDone = Math.min(uHist.length, oHist.length);
      if (uHist.length === oHist.length && roundsDone >= 5 && uScore !== oScore) {
        endedRef.current = true;
        const won = uScore > oScore;
        setPenaltyHud(null);
        setPenaltySubText(`Penalties (${uScore} - ${oScore})`);
        setMatchResult({ userScore: scoreRef.current.user, oppScore: scoreRef.current.opp, won });
        setMatchState('ended');
        callbacksRef.current.onFinishMatch(scoreRef.current.user, scoreRef.current.opp, won);
        return true;
      }
      if (roundsDone < 5) {
        const uRem = 5 - uHist.length;
        const oRem = 5 - oHist.length;
        if (uScore > oScore + oRem || oScore > uScore + uRem) {
          endedRef.current = true;
          const won = uScore > oScore;
          setPenaltyHud(null);
          setPenaltySubText(`Penalties (${uScore} - ${oScore})`);
          setMatchResult({ userScore: scoreRef.current.user, oppScore: scoreRef.current.opp, won });
          setMatchState('ended');
          callbacksRef.current.onFinishMatch(scoreRef.current.user, scoreRef.current.opp, won);
          return true;
        }
      }
      return false;
    };

    if (penaltyHud.turn === 'user_kick') {
      const scored = corner !== aiPick ? Math.random() < 0.88 : Math.random() < 0.35;
      const nextUHist = [...penaltyHud.userHistory, scored ? 'goal' : 'miss'] as ('goal' | 'miss')[];
      const nextUScore = penaltyHud.userScore + (scored ? 1 : 0);
      if (finishShootoutCheck(nextUHist, penaltyHud.oppHistory, nextUScore, penaltyHud.oppScore)) return;
      setPenaltyHud({
        ...penaltyHud,
        turn: 'user_save',
        userHistory: nextUHist,
        userScore: nextUScore,
        statusText: scored
          ? `GOAL! (${corner.toUpperCase()}) Now pick which corner to DIVE!`
          : `SAVED! (${aiPick.toUpperCase()}) Now pick which corner to DIVE!`,
      });
    } else {
      const oppScored = aiPick !== corner ? Math.random() < 0.82 : Math.random() < 0.25;
      const nextOHist = [...penaltyHud.oppHistory, oppScored ? 'goal' : 'miss'] as ('goal' | 'miss')[];
      const nextOScore = penaltyHud.oppScore + (oppScored ? 1 : 0);
      if (finishShootoutCheck(penaltyHud.userHistory, nextOHist, penaltyHud.userScore, nextOScore)) return;
      setPenaltyHud({
        ...penaltyHud,
        round: nextOHist.length + 1,
        turn: 'user_kick',
        oppHistory: nextOHist,
        oppScore: nextOScore,
        statusText: oppScored
          ? `AI Scored (${aiPick.toUpperCase()}). Aim your Round ${nextOHist.length + 1} kick!`
          : `GREAT SAVE! Aim your Round ${nextOHist.length + 1} kick!`,
      });
    }
    void sim;
  };

  const formatVsaClock = (totalSec: number) => {
    const s = Math.max(0, Math.floor(totalSec));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const vsaOppOvr = onlineVsaConfig?.opponentOvr ?? 121;
  const vsaChanceOdds = getVsaChanceOdds(teamOvr, vsaOppOvr);

  return (
    <div className="fixed inset-0 z-50 bg-[#04060b] overflow-hidden select-none touch-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Broadcast Scoreboard & Timer (No backdrop-blur over WebGL) */}
      {!showPreMatchOverlay && (
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-[#070b14]/95 border border-amber-500/40 px-4 sm:px-5 py-1.5 rounded-xl flex items-center gap-3 sm:gap-5 text-white shadow-2xl">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400" />
          <span className="text-xs font-black tracking-wider text-cyan-300 uppercase max-w-[110px] truncate">
            {homeLabel}
          </span>
          {equippedBadgeId === 'winter_badge' && Date.now() < BADGE_STORE_EXPIRES_AT && (
            <span
              title="❄️ Winter Badge Active (+2 OVR, +4 PACE, +3 DRIBBLING)"
              className="text-xs leading-none drop-shadow-[0_0_8px_rgba(34,211,238,0.9)] animate-pulse"
            >
              ❄️
            </span>
          )}
        </div>
        <div className="text-lg font-black font-mono tracking-widest text-amber-400 bg-black/70 px-3.5 py-0.5 rounded-lg border border-slate-700">
          {isChristmasSkill ? `${score.user} / ${christmasChallenge?.targetGoals ?? 3}` : `${score.user} - ${score.opp}`}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-black tracking-wider text-red-400 uppercase max-w-[110px] truncate">
            {awayLabel}
          </span>
          <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
        </div>
        <div className="border-l border-slate-700 pl-3 sm:pl-4 text-xs font-mono font-black flex items-center gap-2">
          {isChristmasSkill ? (
            <span className="text-cyan-300">
              ATT {skillAttemptHud}/{christmasChallenge?.totalAttempts ?? 5}
            </span>
          ) : mode === 'vs_attack' ? (
            <span className="text-emerald-400">{formatVsaClock(matchTime)} VSA</span>
          ) : stoppageHud?.active ? (
            <>
              <span className={stoppageHud.inAdvantage ? 'text-red-400' : 'text-emerald-400'}>
                {stoppageHud.extraMinute > 0
                  ? `${stoppageHud.baseMinute}+${stoppageHud.extraMinute}'`
                  : `${stoppageHud.baseMinute}'`}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-black leading-none">
                +{stoppageHud.addedMinutes}&apos;
              </span>
            </>
          ) : (
            <span className="text-emerald-400">
              {matchTime}&apos; / {extraTimeHud ? "120'" : "90'"}
            </span>
          )}
        </div>
      </div>
      )}

      {/* Opponent Scored Flash Banner (Online VSA) */}
      {!showPreMatchOverlay && vsaOppGoalFlash && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-red-600/95 border border-red-300 text-white font-black px-5 py-1.5 rounded-xl shadow-2xl text-xs uppercase tracking-widest animate-bounce">
          {vsaOppGoalFlash}
        </div>
      )}

      {/* Top-Right Pause Button */}
      {!showPreMatchOverlay && matchState !== 'halftime' && matchState !== 'ended' && !vsaWaitingForOpponent && vsaPreKickoffSec <= 0 && (
        <button
          onClick={togglePause}
          className="absolute top-3 right-4 z-20 bg-[#070b14]/95 border border-slate-700 hover:border-amber-400 px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-black text-slate-200 hover:text-amber-300 shadow-xl transition-colors"
        >
          <Pause className="w-4 h-4" />
          <span>Pause</span>
        </button>
      )}

      {/* Phase Prompt Banner (Kickoff / Goal Kick / Halftime) */}
      {!showPreMatchOverlay && phasePrompt && !goalBanner && !vsaOppGoalFlash && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-[#070b14]/95 border border-cyan-400/60 px-6 py-2 rounded-xl shadow-2xl text-center">
          <p className="text-xs font-black tracking-widest uppercase text-amber-300">
            {phasePrompt.title}
          </p>
          {phasePrompt.subtitle && (
            <p className="text-[10px] font-semibold text-slate-300 mt-0.5">{phasePrompt.subtitle}</p>
          )}
        </div>
      )}

      {/* VSA Chance Quality Banner */}
      {!showPreMatchOverlay && chanceBanner && !goalBanner && !phasePrompt && !vsaOppGoalFlash && vsaPreKickoffSec <= 0 && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-amber-500 text-slate-950 font-black px-6 py-1.5 rounded-xl shadow-xl text-xs tracking-widest uppercase flex items-center gap-1.5 border border-amber-200">
          <Sparkles className="w-4 h-4" /> {chanceBanner}
        </div>
      )}

      {/* Goal Celebration Banner */}
      {!showPreMatchOverlay && goalBanner && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 bg-[#070b14]/95 border-2 border-amber-400 px-8 py-3 rounded-2xl shadow-2xl text-center">
          <p className="text-2xl font-black tracking-widest text-amber-400 uppercase">GOAL!</p>
          <p className="text-xs font-bold text-white mt-0.5">{goalBanner.scorer}</p>
        </div>
      )}

      {/* Bottom-Left: 360-degree Virtual Thumbstick */}
      {!showPreMatchOverlay && (
      <div
        className="fixed z-20 w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center touch-none select-none pointer-events-auto"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          left: 'max(0.75rem, env(safe-area-inset-left))',
        }}
        onTouchStart={onJoystickStart}
        onTouchMove={onJoystickMove}
        onTouchEnd={onJoystickEnd}
        onTouchCancel={onJoystickEnd}
        onMouseDown={onJoystickStart}
        onMouseMove={onJoystickMove}
        onMouseUp={onJoystickEnd}
        onMouseLeave={onJoystickEnd}
      >
        <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-slate-950/50 border-2 border-white/25 flex items-center justify-center relative shadow-2xl">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-white/10 pointer-events-none" />
          <div
            style={{
              transform: `translate(${joystickVisual.dx}px, ${joystickVisual.dy}px)`,
            }}
            className={`absolute w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 flex items-center justify-center transition-colors ${
              joystickVisual.active
                ? 'bg-cyan-400/75 border-white shadow-lg scale-105'
                : 'bg-white/25 border-white/60 shadow-md'
            }`}
          />
        </div>
      </div>
      )}

      {/* Bottom-Right: Context-Sensitive Arcade Buttons (Keynote Ergonomic Cluster Layout) */}
      {!showPreMatchOverlay && (
      <div
        className="fixed z-20 flex flex-col items-end gap-2 select-none touch-none pointer-events-none"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
        data-active-player={activePlayerId}
      >
        {/* Power Bar Indicator (Shoot, Pass, Cross, or Through) */}
        {(shootCharge > 0 || passChargeHud.mode !== null) && (
          <div className="w-44 bg-slate-950/85 border border-white/20 rounded-lg p-1.5 flex flex-col gap-1 shadow-xl pointer-events-none">
            <div className="flex justify-between text-[9px] font-black uppercase tracking-wider">
              <span
                className={
                  passChargeHud.mode === 'cross'
                    ? 'text-emerald-400'
                    : passChargeHud.mode === 'pass'
                      ? 'text-cyan-400'
                      : passChargeHud.mode === 'through'
                        ? 'text-blue-400'
                        : shotModAim === 'finesse'
                          ? 'text-amber-400'
                          : shotModAim === 'power'
                            ? 'text-orange-400'
                            : shotModAim === 'chip'
                              ? 'text-sky-400'
                              : 'text-red-400'
                }
              >
                {passChargeHud.mode === 'cross'
                  ? 'CROSS POWER'
                  : passChargeHud.mode === 'pass'
                    ? 'PASS POWER'
                    : passChargeHud.mode === 'through'
                      ? 'THROUGH POWER'
                      : shotModAim === 'finesse'
                        ? 'FINESSE CURVE'
                        : shotModAim === 'power'
                          ? 'POWER SHOT'
                          : shotModAim === 'chip'
                            ? 'CHIP LOB'
                            : 'SHOT POWER'}
              </span>
              <span className="font-mono text-white">
                {Math.round(
                  (passChargeHud.mode !== null ? passChargeHud.charge : shootCharge) * 100
                )}
                %
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{
                  width: `${
                    (passChargeHud.mode !== null ? passChargeHud.charge : shootCharge) * 100
                  }%`,
                }}
                className={`h-full ${
                  passChargeHud.mode === 'cross'
                    ? 'bg-emerald-400'
                    : passChargeHud.mode === 'pass'
                      ? 'bg-cyan-400'
                      : passChargeHud.mode === 'through'
                        ? 'bg-blue-500'
                        : shotModAim === 'finesse'
                          ? 'bg-amber-400'
                          : shotModAim === 'power'
                            ? 'bg-gradient-to-r from-yellow-300 via-orange-500 to-red-600'
                            : shotModAim === 'chip'
                              ? 'bg-sky-400'
                              : 'bg-gradient-to-r from-amber-400 to-red-500'
                }`}
              />
            </div>
          </div>
        )}

        {hasPossession ? (
          /* OFFENSE BUTTONS - Keynote Ergonomic Cluster */
          <div className="relative w-[250px] h-[192px] sm:w-[286px] sm:h-[216px] pointer-events-none">
            {/* THROUGH (K) - Upper-Left in Cluster */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                startPassCharge(true, false, e.changedTouches[0]?.identifier ?? null);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                if (simRef.current.passCharge.active && simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              onTouchCancel={() => {
                if (simRef.current.passCharge.active && simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              onMouseDown={() => startPassCharge(true, false)}
              onMouseUp={() => {
                if (simRef.current.passCharge.active && simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              onMouseLeave={() => {
                if (simRef.current.passCharge.active && simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              className="pointer-events-auto select-none touch-none absolute right-[118px] bottom-[98px] sm:right-[138px] sm:bottom-[110px] w-[58px] h-[58px] sm:w-[66px] sm:h-[66px] rounded-full bg-blue-700/75 active:bg-blue-500/85 border-2 border-blue-300/75 text-white font-black text-[10px] shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center"
            >
              <svg className="absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90 pointer-events-none" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r="33"
                  fill="none"
                  stroke="rgba(59,130,246,0.22)"
                  strokeWidth="4"
                />
                {passChargeHud.mode === 'through' && (
                  <circle
                    cx="36"
                    cy="36"
                    r="33"
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 33}
                    strokeDashoffset={2 * Math.PI * 33 * (1 - passChargeHud.charge)}
                  />
                )}
              </svg>
              <span>THROUGH</span>
              <span className="text-[8px] text-blue-200/90">(K)</span>
            </button>

            {/* PASS (J) / Swipe-Up CROSS (C/Q) - Bottom-Left in Cluster */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore pointer capture errors
                }
                startPassCharge(false, false, e.pointerId, e.clientY);
              }}
              onPointerMove={(e) => {
                const pc = simRef.current.passCharge;
                if (!pc.active || pc.isThrough || pc.pointerId !== e.pointerId) return;
                const cross = pc.startY - e.clientY > 25;
                if (pc.isCross !== cross) {
                  pc.isCross = cross;
                  setIsCrossAim(cross);
                  setPassChargeHud({
                    mode: cross ? 'cross' : 'pass',
                    charge: pc.charge,
                  });
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore pointer release errors
                }
                if (simRef.current.passCharge.active && !simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              onPointerCancel={() => {
                if (simRef.current.passCharge.active && !simRef.current.passCharge.isThrough) {
                  releasePass();
                }
              }}
              className={`pointer-events-auto select-none touch-none absolute right-[172px] bottom-[16px] sm:right-[200px] sm:bottom-[18px] w-[58px] h-[58px] sm:w-[66px] sm:h-[66px] rounded-full border-2 text-white font-black text-[10px] shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center ${
                isCrossAim || passChargeHud.mode === 'cross'
                  ? 'bg-emerald-600/85 border-amber-300 ring-2 ring-emerald-300/60 scale-105'
                  : 'bg-cyan-700/75 active:bg-cyan-500/85 border-cyan-300/75'
              }`}
            >
              {/* Upward Cross Indicator Notch matching Keynote mockup */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-b-[7px] border-l-transparent border-r-transparent border-b-cyan-200/80"
              />
              <svg className="absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90 pointer-events-none" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r="33"
                  fill="none"
                  stroke={
                    isCrossAim || passChargeHud.mode === 'cross'
                      ? 'rgba(52,211,153,0.35)'
                      : 'rgba(34,211,238,0.22)'
                  }
                  strokeWidth="4"
                />
                {(passChargeHud.mode === 'pass' || passChargeHud.mode === 'cross') && (
                  <circle
                    cx="36"
                    cy="36"
                    r="33"
                    fill="none"
                    stroke={passChargeHud.mode === 'cross' ? '#34d399' : '#22d3ee'}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 33}
                    strokeDashoffset={2 * Math.PI * 33 * (1 - passChargeHud.charge)}
                  />
                )}
              </svg>
              <span>{isCrossAim || passChargeHud.mode === 'cross' ? 'CROSS' : 'PASS'}</span>
              <span
                className={`text-[7px] ${
                  isCrossAim || passChargeHud.mode === 'cross'
                    ? 'text-amber-200'
                    : 'text-cyan-200/90'
                }`}
              >
                {isCrossAim || passChargeHud.mode === 'cross' ? '(C/Q) LOFT' : '(J) ↑CROSS'}
              </span>
            </button>

            {/* SPRINT & SKILL (Swipe ↑ Rainbow [1], → Elastico [2], ← Roulette [3]) - LARGEST BUTTON IN CLUSTER */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore pointer capture errors
                }
                handleSprintTap();
                simRef.current.skillGesture = {
                  active: true,
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  triggered: false,
                  preview: 'none',
                };
                setSkillGestureAim('none');
              }}
              onPointerMove={(e) => {
                const sg = simRef.current.skillGesture;
                if (!sg.active || sg.pointerId !== e.pointerId) return;
                const dx = e.clientX - sg.startX;
                const dy = sg.startY - e.clientY; // positive = swipe up
                let move: 'none' | 'rainbow' | 'elastico' | 'roulette' = 'none';
                if (dy > 24 && Math.abs(dy) >= Math.abs(dx)) {
                  move = 'rainbow';
                } else if (dx > 24 && Math.abs(dx) > Math.abs(dy)) {
                  move = 'elastico';
                } else if (dx < -24 && Math.abs(dx) > Math.abs(dy)) {
                  move = 'roulette';
                }
                if (sg.preview !== move) {
                  sg.preview = move;
                  setSkillGestureAim(move);
                }
                if (move !== 'none' && !sg.triggered && simRef.current.skillCooldown <= 0) {
                  sg.triggered = true;
                  triggerSkillMove(move);
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore pointer release errors
                }
                const sg = simRef.current.skillGesture;
                if (sg.active && !sg.triggered && sg.preview !== 'none') {
                  triggerSkillMove(sg.preview);
                }
                simRef.current.sprintHeld = false;
                simRef.current.skillGesture.active = false;
                simRef.current.skillGesture.pointerId = null;
                setSkillGestureAim('none');
              }}
              onPointerCancel={() => {
                simRef.current.sprintHeld = false;
                simRef.current.skillGesture.active = false;
                simRef.current.skillGesture.pointerId = null;
                setSkillGestureAim('none');
              }}
              className={`pointer-events-auto select-none touch-none absolute right-[52px] bottom-1 sm:right-[60px] sm:bottom-1 w-[80px] h-[80px] sm:w-[92px] sm:h-[92px] rounded-full border-2 text-white font-black leading-tight shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center ${
                skillGestureAim !== 'none'
                  ? 'bg-fuchsia-600/90 border-amber-300 ring-2 ring-fuchsia-300/70 scale-105'
                  : skillCooldownHud > 0
                    ? 'bg-purple-900/75 border-purple-400/50'
                    : 'bg-purple-700/75 active:bg-purple-500/85 border-purple-300/80'
              }`}
            >
              {/* 4-Way Skill Swipe Accents matching Keynote diamond */}
              <span aria-hidden="true" className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-b-[6px] border-l-transparent border-r-transparent border-b-purple-200/75" />
              <span aria-hidden="true" className="pointer-events-none absolute -left-2 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[4px] border-b-[4px] border-r-[6px] border-t-transparent border-b-transparent border-r-purple-200/75" />
              <span aria-hidden="true" className="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent border-l-purple-200/75" />
              <svg className="absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90 pointer-events-none" viewBox="0 0 72 72">
                <circle
                  cx="36"
                  cy="36"
                  r="33"
                  fill="none"
                  stroke="rgba(192,132,252,0.22)"
                  strokeWidth="4"
                />
                {skillCooldownHud > 0 && (
                  <circle
                    cx="36"
                    cy="36"
                    r="33"
                    fill="none"
                    stroke="#e879f9"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 33}
                    strokeDashoffset={
                      2 * Math.PI * 33 * (1 - skillCooldownHud / Math.max(0.25, skillCooldownMaxRef.current))
                    }
                  />
                )}
              </svg>
              <span className="text-xs sm:text-sm tracking-wide">
                {skillGestureAim === 'rainbow'
                  ? 'RAINBOW'
                  : skillGestureAim === 'elastico'
                    ? 'ELASTICO'
                    : skillGestureAim === 'roulette'
                      ? 'ROULETTE'
                      : 'SPRINT'}
              </span>
              <span className="text-[8px] text-purple-200/90 font-mono mt-0.5">
                {skillCooldownHud > 0
                  ? `${skillCooldownHud.toFixed(1)}s`
                  : skillGestureAim !== 'none'
                    ? 'SKILL'
                    : 'SKILL'}
              </span>
            </button>

            {/* SHOOT (Swipe ↓ Finesse [Z], ↑ Chip [V], → Power Shot [X]) - Right in Cluster */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore pointer capture errors
                }
                simRef.current.shootTouch = {
                  active: true,
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  charge: 0.3,
                  modifier: 'normal',
                };
                setShotModAim('normal');
                setShootCharge(0.3);
              }}
              onPointerMove={(e) => {
                const st = simRef.current.shootTouch;
                if (!st.active || st.pointerId !== e.pointerId) return;
                const dx = e.clientX - st.startX;
                const dy = e.clientY - st.startY;
                let nextMod: 'normal' | 'finesse' | 'power' | 'chip' = 'normal';
                if (dx > 25 && Math.abs(dx) > Math.abs(dy)) {
                  nextMod = 'power';
                } else if (dy > 24 && Math.abs(dy) >= Math.abs(dx)) {
                  nextMod = 'finesse';
                } else if (-dy > 24 && Math.abs(dy) >= Math.abs(dx)) {
                  nextMod = 'chip';
                }
                if (st.modifier !== nextMod) {
                  st.modifier = nextMod;
                  setShotModAim(nextMod);
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore pointer release errors
                }
                const st = simRef.current.shootTouch;
                if (st.active) {
                  const dx = e.clientX - st.startX;
                  const dy = e.clientY - st.startY;
                  let releaseMod = st.modifier;
                  if (dx > 25 && Math.abs(dx) > Math.abs(dy)) {
                    releaseMod = 'power';
                  } else if (dy > 24 && Math.abs(dy) >= Math.abs(dx)) {
                    releaseMod = 'finesse';
                  } else if (-dy > 24 && Math.abs(dy) >= Math.abs(dx)) {
                    releaseMod = 'chip';
                  }
                  releaseShoot(releaseMod);
                }
              }}
              onPointerCancel={() => {
                if (simRef.current.shootTouch.active) {
                  releaseShoot(simRef.current.shootTouch.modifier);
                }
              }}
              className={`pointer-events-auto select-none touch-none absolute right-1 bottom-[88px] sm:right-2 sm:bottom-[100px] w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] rounded-full border-2 text-white font-black text-xs shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center ${
                shotModAim === 'finesse'
                  ? 'bg-amber-600/90 border-yellow-200 ring-2 ring-amber-300/60 scale-105'
                  : shotModAim === 'chip'
                    ? 'bg-sky-600/90 border-cyan-200 ring-2 ring-sky-300/60 scale-105'
                    : shotModAim === 'power'
                      ? 'bg-orange-600/90 border-yellow-300 ring-2 ring-orange-300/70 scale-105'
                      : 'bg-red-600/80 active:bg-red-500/90 border-amber-300/85'
              }`}
            >
              {/* 4-Way Directional Swipe Chevrons matching Keynote diamond */}
              <span aria-hidden="true" className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-b-[7px] border-l-transparent border-r-transparent border-b-amber-200/85" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-t-[7px] border-l-transparent border-r-transparent border-t-amber-200/85" />
              <span aria-hidden="true" className="pointer-events-none absolute -right-2.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[5px] border-b-[5px] border-l-[7px] border-t-transparent border-b-transparent border-l-amber-200/85" />
              <span aria-hidden="true" className="pointer-events-none absolute -left-2.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[5px] border-b-[5px] border-r-[7px] border-t-transparent border-b-transparent border-r-amber-200/40" />
              <svg className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none" viewBox="0 0 92 92">
                <circle
                  cx="46"
                  cy="46"
                  r="42"
                  fill="none"
                  stroke="rgba(251,191,36,0.22)"
                  strokeWidth="4.5"
                />
                {shootCharge > 0 && (
                  <circle
                    cx="46"
                    cy="46"
                    r="42"
                    fill="none"
                    stroke={
                      shotModAim === 'chip'
                        ? '#38bdf8'
                        : shotModAim === 'finesse'
                          ? '#fbbf24'
                          : shotModAim === 'power'
                            ? '#f97316'
                            : shootCharge > 0.72
                              ? '#ef4444'
                              : '#fbbf24'
                    }
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 42}
                    strokeDashoffset={2 * Math.PI * 42 * (1 - shootCharge)}
                  />
                )}
              </svg>
              <span className="text-xs sm:text-sm tracking-wide">
                {shotModAim === 'finesse'
                  ? 'FINESSE'
                  : shotModAim === 'chip'
                    ? 'CHIP'
                    : shotModAim === 'power'
                      ? 'POWER'
                      : 'SHOOT'}
              </span>
              <span className="text-[7px] text-amber-200/95">
                {shotModAim === 'finesse'
                  ? '↓ CURVE (Z)'
                  : shotModAim === 'chip'
                    ? '↑ LOB (V)'
                    : shotModAim === 'power'
                      ? '→ 1.6X (X)'
                      : '↑CHIP ↓FIN →PWR'}
              </span>
            </button>
          </div>
        ) : (
          /* DEFENSE BUTTONS - Keynote Ergonomic Cluster */
          <div className="relative w-[250px] h-[192px] sm:w-[286px] sm:h-[216px] pointer-events-none">
            {/* PRESS (2nd Def) - Upper-Left in Cluster */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                simRef.current.pressHeld = true;
              }}
              onTouchEnd={() => {
                simRef.current.pressHeld = false;
              }}
              onMouseDown={() => {
                simRef.current.pressHeld = true;
              }}
              onMouseUp={() => {
                simRef.current.pressHeld = false;
              }}
              className="pointer-events-auto select-none touch-none absolute right-[118px] bottom-[98px] sm:right-[138px] sm:bottom-[110px] w-[58px] h-[58px] sm:w-[66px] sm:h-[66px] rounded-full bg-amber-600/80 active:bg-amber-500/90 border-2 border-amber-300/85 text-slate-950 font-black text-[11px] shadow-2xl active:scale-90 transition-all flex items-center justify-center"
            >
              PRESS
            </button>

            {/* SWITCH - Bottom-Left in Cluster */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                handleSwitchDefender();
              }}
              onMouseDown={handleSwitchDefender}
              className="pointer-events-auto select-none touch-none absolute right-[172px] bottom-[16px] sm:right-[200px] sm:bottom-[18px] w-[58px] h-[58px] sm:w-[66px] sm:h-[66px] rounded-full bg-cyan-600/80 active:bg-cyan-500/90 border-2 border-cyan-300/85 text-white font-black text-[11px] shadow-2xl active:scale-90 transition-all flex items-center justify-center"
            >
              SWITCH
            </button>

            {/* SPRINT (Defending) - LARGEST BUTTON IN CLUSTER */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
                handleSprintTap();
                simRef.current.sprintHeld = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore
                }
                simRef.current.sprintHeld = false;
              }}
              onPointerCancel={() => {
                simRef.current.sprintHeld = false;
              }}
              onTouchStart={(e) => {
                e.preventDefault();
                handleSprintTap();
                simRef.current.sprintHeld = true;
              }}
              onTouchEnd={() => {
                simRef.current.sprintHeld = false;
              }}
              onMouseDown={() => {
                handleSprintTap();
                simRef.current.sprintHeld = true;
              }}
              onMouseUp={() => {
                simRef.current.sprintHeld = false;
              }}
              className="pointer-events-auto select-none touch-none absolute right-[52px] bottom-1 sm:right-[60px] sm:bottom-1 w-[80px] h-[80px] sm:w-[92px] sm:h-[92px] rounded-full border-2 text-white font-black shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center bg-purple-700/80 active:bg-purple-500/90 border-purple-300/85"
            >
              <span className="text-xs sm:text-sm tracking-wide">SPRINT</span>
              <span className="text-[8px] text-purple-200/95 mt-0.5">TACKLE</span>
            </button>

            {/* SLIDE TACKLE - Right in Cluster */}
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                handleSlideTackle();
              }}
              onMouseDown={handleSlideTackle}
              className="pointer-events-auto select-none touch-none absolute right-1 bottom-[88px] sm:right-2 sm:bottom-[100px] w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] rounded-full bg-red-700/80 active:bg-red-500/90 border-2 border-red-300/85 text-white font-black text-[10px] leading-tight shadow-2xl active:scale-90 transition-all flex flex-col items-center justify-center"
            >
              <span className="text-xs sm:text-sm tracking-wide">SLIDE</span>
              <span>TACKLE</span>
            </button>
          </div>
        )}
      </div>
      )}

      {/* Halftime Team Management & Substitutions Overlay */}
      {matchState === 'halftime' && (
        <div className="absolute inset-0 z-40 bg-[#04060b]/92 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-cyan-500/40 rounded-2xl p-4 max-w-5xl w-full max-h-[92vh] flex flex-col gap-3 shadow-2xl text-white">
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-black uppercase tracking-widest">
                  HALF TIME · 45&apos;
                </span>
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3.5 py-1 rounded-xl font-mono text-sm font-black tabular-nums">
                  <span className="text-cyan-300 text-xs max-w-[100px] truncate">{homeLabel}</span>
                  <span className="text-amber-400">
                    {score.user} - {score.opp}
                  </span>
                  <span className="text-red-400 text-xs max-w-[100px] truncate">{awayLabel}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold flex items-center gap-2 tabular-nums">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="text-slate-300">Substitutions Remaining:</span>
                  <span
                    className={`font-mono font-black ${
                      subsRemaining > 0 ? 'text-cyan-300' : 'text-amber-400'
                    }`}
                  >
                    {subsRemaining} / 3
                  </span>
                </div>

                <button
                  onClick={handleStartSecondHalf}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 whitespace-nowrap"
                >
                  <PlayIcon className="w-4 h-4 fill-slate-950" />
                  Start 2nd Half
                </button>
              </div>
            </div>

            {/* Instructions */}
            <div className="text-[11px] text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-1.5 flex items-center justify-between shrink-0">
              <span>
                {subsRemaining === 0
                  ? 'All 3 halftime substitutions used. Click Start 2nd Half to resume play.'
                  : selectedPitchIdx !== null
                    ? `Selected ${halftimePitch[selectedPitchIdx]?.name} (${halftimePitch[selectedPitchIdx]?.slotLabel}) — Click a Bench Player on the right to substitute.`
                    : selectedBenchIdx !== null
                      ? `Selected ${halftimeBench[selectedBenchIdx]?.name} (${halftimeBench[selectedBenchIdx]?.position}) — Click an Active On-Pitch player on the left to substitute.`
                      : 'Click a tired On-Pitch XI player on the left and a Bench Player on the right to swap (up to 3 subs).'}
              </span>
              {(selectedPitchIdx !== null || selectedBenchIdx !== null) && (
                <button
                  onClick={() => {
                    setSelectedPitchIdx(null);
                    setSelectedBenchIdx(null);
                  }}
                  className="text-amber-300 font-bold hover:underline ml-3 shrink-0"
                >
                  Cancel Selection
                </button>
              )}
            </div>

            {/* Two-Column Split: Active On-Pitch XI (Left) & Bench Players (Right) */}
            <div className="grid grid-cols-12 gap-3 flex-1 min-h-0 overflow-hidden">
              {/* Left: Active On-Pitch XI */}
              <div className="col-span-7 bg-slate-950/75 border border-slate-800 rounded-xl p-3 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2 shrink-0">
                  <h3 className="text-xs font-black uppercase tracking-wider text-cyan-300">
                    Active On-Pitch XI
                  </h3>
                  <span className="text-[10px] text-slate-400">Position · OVR · Stamina</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 overflow-y-auto pr-1">
                  {halftimePitch.map((p, idx) => {
                    const isSelected = selectedPitchIdx === idx;
                    const stamColor =
                      p.stamina >= 65
                        ? 'bg-emerald-400'
                        : p.stamina >= 38
                          ? 'bg-amber-400'
                          : 'bg-red-500';
                    const stamText =
                      p.stamina >= 65
                        ? 'text-emerald-300'
                        : p.stamina >= 38
                          ? 'text-amber-300'
                          : 'text-red-400';

                    return (
                      <button
                        key={p.simId}
                        onClick={() => handleSelectPitchInHalftime(idx)}
                        className={`text-left rounded-xl border px-2.5 py-2 transition-all flex flex-col gap-1.5 ${
                          isSelected
                            ? 'bg-cyan-500/20 border-cyan-400 ring-1 ring-cyan-300'
                            : p.subbedIn
                              ? 'bg-emerald-950/35 border-emerald-500/40 hover:border-emerald-400'
                              : 'bg-slate-900/90 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-black text-cyan-300 uppercase shrink-0">
                              {p.slotLabel}
                            </span>
                            <span className="text-xs font-extrabold text-white truncate">
                              {p.name}
                            </span>
                            {p.subbedIn && (
                              <span className="px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[8px] font-black uppercase shrink-0">
                                IN
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-black font-mono text-amber-300 tabular-nums shrink-0">
                            {p.ovr}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${p.stamina}%` }}
                              className={`h-full ${stamColor}`}
                            />
                          </div>
                          <span className={`text-[10px] font-mono font-bold tabular-nums ${stamText}`}>
                            {p.stamina}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Bench Players (Up to 7) */}
              <div className="col-span-5 bg-slate-950/75 border border-slate-800 rounded-xl p-3 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2 shrink-0">
                  <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                    Bench Players ({halftimeBench.filter((b) => !b.subbedOff).length})
                  </h3>
                  <span className="text-[10px] text-slate-400">From My Club</span>
                </div>

                {halftimeBench.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-slate-400 text-xs border border-dashed border-slate-800 rounded-xl">
                    <p className="font-bold text-slate-200">No Bench Players Assigned</p>
                    <p className="mt-1 text-[11px]">
                      Add unused club players to your 7-slot Bench in My Club to make substitutions at halftime.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5 overflow-y-auto pr-1">
                    {halftimeBench.map((b, bIdx) => {
                      const isSelected = selectedBenchIdx === bIdx;
                      const disabled = Boolean(b.subbedOff) || subsRemaining <= 0;
                      return (
                        <button
                          key={b.key}
                          disabled={disabled}
                          onClick={() => handleSelectBenchInHalftime(bIdx)}
                          className={`text-left rounded-xl border px-3 py-2 transition-all flex flex-col gap-1 ${
                            b.subbedOff
                              ? 'bg-slate-900/40 border-slate-800/60 opacity-45 cursor-not-allowed'
                              : isSelected
                                ? 'bg-amber-500/20 border-amber-400 ring-1 ring-amber-300'
                                : subsRemaining <= 0
                                  ? 'bg-slate-900/60 border-slate-800 opacity-60 cursor-not-allowed'
                                  : 'bg-slate-900/90 border-slate-800 hover:border-cyan-400/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-[9px] font-black text-cyan-300 uppercase shrink-0">
                                {b.position}
                              </span>
                              <span className="text-xs font-extrabold text-white truncate">
                                {b.name}
                              </span>
                              {b.subbedOff && (
                                <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[8px] font-black uppercase shrink-0">
                                  OFF
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-black font-mono text-amber-300 tabular-nums shrink-0">
                              {b.ovr}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                style={{ width: `${b.stamina}%` }}
                                className={`h-full ${b.subbedOff ? 'bg-slate-500' : 'bg-emerald-400'}`}
                              />
                            </div>
                            <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
                              {b.stamina}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VSA Pre-Kickoff Matchup & Chance Quality Odds Overlay */}
      {mode === 'vs_attack' && vsaPreKickoffSec > 0 && matchState !== 'ended' && (
        <div className="absolute inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-amber-500/60 rounded-3xl p-6 max-w-md w-full shadow-2xl text-center">
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">
              VS Attack · 1:30 Goal Rush
            </span>
            <h2 className="text-xl font-black text-white mt-1 uppercase tracking-wider">
              Pre-Kickoff Odds
            </h2>

            <div className="mt-4 grid grid-cols-3 items-center gap-2 bg-slate-950 border border-slate-800 rounded-2xl p-4">
              <div>
                <p className="text-xs font-black text-cyan-300 truncate">{homeLabel}</p>
                <p className="text-2xl font-black font-mono text-white mt-1">{teamOvr}</p>
                <p className="text-[9px] text-slate-400 uppercase font-bold">Team OVR</p>
              </div>
              <div className="text-xs font-black text-amber-400 uppercase">VS</div>
              <div>
                <p className="text-xs font-black text-red-400 truncate">{awayLabel}</p>
                <p className="text-2xl font-black font-mono text-white mt-1">{vsaOppOvr}</p>
                <p className="text-[9px] text-slate-400 uppercase font-bold">Team OVR</p>
              </div>
            </div>

            <div className="mt-4 bg-slate-900/90 border border-amber-500/30 rounded-2xl p-3.5">
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-300 mb-2">
                Your Chance Quality ({vsaChanceOdds.tierLabel})
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 py-2">
                  <p className="text-lg font-black font-mono text-emerald-300">{vsaChanceOdds.great}%</p>
                  <p className="text-[10px] font-black text-emerald-200 uppercase">Great</p>
                </div>
                <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 py-2">
                  <p className="text-lg font-black font-mono text-amber-300">{vsaChanceOdds.good}%</p>
                  <p className="text-[10px] font-black text-amber-200 uppercase">Good</p>
                </div>
                <div className="rounded-xl bg-slate-800/80 border border-slate-700 py-2">
                  <p className="text-lg font-black font-mono text-slate-200">{vsaChanceOdds.basic}%</p>
                  <p className="text-[10px] font-black text-slate-400 uppercase">Basic</p>
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs font-black uppercase tracking-widest text-amber-400">
              Kick-off in {vsaPreKickoffSec}...
            </p>
          </div>
        </div>
      )}

      {/* VSA Waiting for Opponent Final Whistle */}
      {vsaWaitingForOpponent && matchState !== 'ended' && reconnectCountdown === null && (
        <div className="absolute inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-amber-400/60 rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl">
            <Loader2 className="w-10 h-10 animate-spin text-amber-400 mx-auto mb-3" />
            <h2 className="text-lg font-black text-white uppercase tracking-wider">
              Time&apos;s Up! (0:00)
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Waiting for {onlineVsaConfig?.opponentUsername || 'opponent'}&apos;s final whistle...
            </p>
            <div className="my-4 text-3xl font-black font-mono tracking-widest text-amber-400 bg-slate-950 px-6 py-2.5 rounded-2xl border border-slate-800">
              {score.user} - {score.opp}
            </div>
          </div>
        </div>
      )}

      {/* Bad-Wi-Fi Reconnect Grace Period Overlay (15s Countdown) */}
      {reconnectCountdown !== null && matchState !== 'ended' && (
        <div className="absolute inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-amber-400/60 rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mx-auto mb-3 text-amber-300">
              <WifiOff className="w-6 h-6 animate-pulse" />
            </div>
            <h2 className="text-lg font-black text-white uppercase tracking-wider">
              Connection Interrupted
            </h2>
            <p className="text-sm font-black text-amber-300 mt-1 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Opponent reconnecting ({reconnectCountdown}s)...
            </p>
            <p className="text-[11px] text-slate-400 mt-2">
              Gameplay is paused cleanly. If {(onlineVsaConfig?.opponentUsername || onlineConfig?.opponentUsername) || 'your opponent'} does not return before 0s, you will be awarded a 3–0 Forfeit Win.
            </p>
          </div>
        </div>
      )}

      {/* Pause / Leave Modal */}
      {matchState === 'paused' && reconnectCountdown === null && !vsaWaitingForOpponent && (
        <div className="absolute inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-amber-500/40 rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl">
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              {isOnline ? 'ONLINE MATCH' : 'MATCH PAUSED'}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Current Score: {score.user} - {score.opp}
            </p>
            <div className="flex flex-col gap-3 mt-6">
              <button
                onClick={togglePause}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs rounded-xl uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <PlayIcon className="w-4 h-4" /> Return to Pitch
              </button>
              <button
                onClick={handleForfeit}
                className="w-full py-3 bg-red-600/20 hover:bg-red-600/35 border border-red-500/50 text-red-300 font-black text-xs rounded-xl uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Flag className="w-4 h-4" /> Forfeit Match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Penalty Shootout Overlay (120' Draw Tiebreaker in Christmas Node 3) */}
      {penaltyHud && penaltyHud.active && matchState !== 'ended' && (
        <div className="absolute inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0b1222] border border-cyan-400/60 rounded-3xl p-6 max-w-md w-full text-center shadow-2xl text-white">
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-cyan-300">
              🎄 Winter All-Stars Tie-Breaker · Round {penaltyHud.round}
            </span>
            <h2 className="text-2xl font-black uppercase tracking-wider mt-1">
              PENALTY SHOOTOUT
            </h2>

            <div className="my-4 bg-slate-950 border border-slate-800 rounded-2xl p-3 flex items-center justify-around font-mono">
              <div>
                <p className="text-[10px] font-bold text-cyan-300 uppercase">MY CLUB</p>
                <p className="text-3xl font-black text-white">{penaltyHud.userScore}</p>
              </div>
              <div className="text-xs font-black text-amber-400">PENS</div>
              <div>
                <p className="text-[10px] font-bold text-red-400 uppercase">WINTER XI</p>
                <p className="text-3xl font-black text-white">{penaltyHud.oppScore}</p>
              </div>
            </div>

            {/* Kick Trackers */}
            <div className="flex flex-col gap-1.5 mb-4 text-xs">
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-900/80">
                <span className="font-bold text-cyan-300">You</span>
                <div className="flex gap-1.5">
                  {Array.from({ length: Math.max(5, penaltyHud.userHistory.length) }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        penaltyHud.userHistory[i] === 'goal'
                          ? 'bg-emerald-400 border-emerald-200'
                          : penaltyHud.userHistory[i] === 'miss'
                            ? 'bg-red-500 border-red-300'
                            : 'bg-slate-800 border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-900/80">
                <span className="font-bold text-red-400">Winter XI</span>
                <div className="flex gap-1.5">
                  {Array.from({ length: Math.max(5, penaltyHud.oppHistory.length) }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        penaltyHud.oppHistory[i] === 'goal'
                          ? 'bg-emerald-400 border-emerald-200'
                          : penaltyHud.oppHistory[i] === 'miss'
                            ? 'bg-red-500 border-red-300'
                            : 'bg-slate-800 border-slate-600'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <p className="text-xs font-bold text-amber-300 mb-4">{penaltyHud.statusText}</p>

            <div className="grid grid-cols-3 gap-2.5">
              {(['left', 'center', 'right'] as const).map((corner) => (
                <button
                  key={corner}
                  type="button"
                  onClick={() => handlePenaltyChoice(corner)}
                  className={`py-3 rounded-xl font-black text-xs uppercase tracking-wider border transition-all active:scale-95 ${
                    penaltyHud.turn === 'user_kick'
                      ? 'bg-gradient-to-b from-emerald-500 to-emerald-700 border-emerald-300 text-slate-950 hover:brightness-110'
                      : 'bg-gradient-to-b from-cyan-500 to-blue-700 border-cyan-300 text-white hover:brightness-110'
                  }`}
                >
                  {penaltyHud.turn === 'user_kick' ? `Shoot ${corner}` : `Dive ${corner}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Post Match Summary Modal */}
      {matchState === 'ended' && matchResult && (
        <div className="absolute inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-[#0b1120] border border-amber-500/50 rounded-3xl p-6 sm:p-7 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
            <Trophy
              className={`w-12 h-12 mb-2.5 ${matchResult.won ? 'text-amber-400' : 'text-slate-400'}`}
            />
            <h2
              className={`text-2xl font-black uppercase tracking-wider ${
                matchResult.won ? 'text-amber-400' : 'text-slate-200'
              }`}
            >
              {forfeitVictory
                ? 'FORFEIT VICTORY!'
                : matchResult.won
                  ? christmasChallenge
                    ? 'NODE CLEARED!'
                    : 'VICTORY!'
                  : matchResult.userScore === matchResult.oppScore
                    ? 'DRAW'
                    : christmasChallenge
                      ? 'CHALLENGE FAILED'
                      : 'FULL TIME'}
            </h2>
            {penaltySubText && (
              <p className="text-xs font-black text-cyan-300 mt-0.5 uppercase tracking-wider">
                {penaltySubText}
              </p>
            )}
            {forfeitVictory && (
              <p className="text-[11px] font-bold text-emerald-300 mt-1">
                Opponent disconnected for 15s — Full {isOnlineVsa ? 'VSA' : 'H2H'} Rewards Awarded!
              </p>
            )}
            <div className="my-3.5 text-4xl font-black font-mono tracking-widest text-white bg-slate-950 px-8 py-2.5 rounded-2xl border border-slate-800">
              {isChristmasSkill
                ? `${matchResult.userScore} / ${christmasChallenge?.totalAttempts ?? 5}`
                : `${matchResult.userScore} - ${matchResult.oppScore}`}
            </div>

            {rewardSummary && !christmasChallenge && (
              <div className="w-full space-y-2.5 mb-4">
                {/* Promotion Celebration Banner */}
                {rewardSummary.ppEarned > 0 && (
                  <div className="w-full rounded-2xl bg-gradient-to-r from-yellow-500/25 via-amber-500/20 to-cyan-500/20 border border-yellow-300/80 px-4 py-2.5 shadow-[0_0_24px_rgba(250,204,21,0.35)]">
                    <p className="text-xs font-black uppercase tracking-wider text-yellow-200">
                      DIVISION PROMOTED! +{rewardSummary.ppEarned} PlayStyle Points ⚡
                    </p>
                    <p className="text-[10px] text-amber-100/90 font-semibold mt-0.5">
                      {rewardSummary.tierBeforeName} → {rewardSummary.tierAfterName} (Total ⚡ {rewardSummary.newTotalPp.toLocaleString()} PP)
                    </p>
                  </div>
                )}

                {/* Star Delta & Division Rank Card */}
                <div className="w-full rounded-2xl bg-slate-950/85 border border-slate-800 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="text-left">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      {rewardSummary.mode === 'vs_attack' ? 'VS Attack Rank' : 'Head-to-Head Rank'}
                    </span>
                    <span className="font-black text-white">
                      {rewardSummary.tierAfterFormatted}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-black font-mono text-xs border ${
                        rewardSummary.starDelta > 0
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : rewardSummary.starDelta < 0
                            ? 'bg-red-500/20 border-red-400/50 text-red-200'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      {rewardSummary.starDelta > 0
                        ? `+${rewardSummary.starDelta} ⭐`
                        : rewardSummary.starDelta < 0
                          ? `${rewardSummary.starDelta} ⭐`
                          : '0 ⭐ Draw'}
                    </span>
                    {rewardSummary.bonusStreakStar && (
                      <span className="block text-[9px] font-black text-orange-300 mt-0.5">
                        3-Win Streak Bonus!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-300 mb-5">
              {christmasChallenge
                ? matchResult.won
                  ? `${christmasChallenge.title} completed! Node unlocked on the Christmas Event track.`
                  : 'Complete the target score to unlock the next Christmas Event node.'
                : rewardSummary
                  ? `Earned +${rewardSummary.coinsEarned.toLocaleString()} Coins, +${rewardSummary.shardsEarned} Shards & +${rewardSummary.rankUpEarned} Rank-Up Pts!`
                  : matchResult.won
                    ? 'Earned +50,000 Coins, +500 Shards & +100 Rank-Up Pts!'
                    : 'Earned +15,000 Coins, +150 Shards & +25 Rank-Up Pts!'}
            </p>
            <button
              onClick={onExit}
              className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm rounded-xl shadow-xl hover:brightness-110 transition-all uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4" /> {christmasChallenge ? 'Return to Christmas Event' : 'Return to Rivals'}
            </button>
          </div>
        </div>
      )}

      {/* Pre-Match Broadcast Lineup Cards Overlay on Top of Live 3D Football Pitch */}
      {showPreMatchOverlay && preMatchShowcase && matchState !== 'ended' && (
        <PreMatchShowcase
          modeLabel={preMatchShowcase.modeLabel}
          stadiumName={preMatchShowcase.stadiumName}
          userClubName={preMatchShowcase.userClubName}
          userTeamOvr={preMatchShowcase.userTeamOvr}
          userFormation={preMatchShowcase.userFormation}
          userBadgeId={preMatchShowcase.userBadgeId}
          userLineup={preMatchShowcase.userLineup}
          oppClubName={preMatchShowcase.oppClubName}
          oppTeamOvr={preMatchShowcase.oppTeamOvr}
          oppFormation={preMatchShowcase.oppFormation}
          oppBadgeId={preMatchShowcase.oppBadgeId ?? null}
          oppLineup={preMatchShowcase.oppLineup}
          vsaChanceOdds={mode === 'vs_attack' ? vsaChanceOdds : null}
          onComplete={handlePreMatchComplete}
        />
      )}
    </div>
  );
};
