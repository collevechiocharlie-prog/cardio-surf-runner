import type { BuildingSkinId, DeathEffectId, SkinId, ThemeMode } from '../config/defaults';

export type Lane = -1 | 0 | 1;

export type ObstacleKind = 'low_barrier' | 'overhead_sign' | 'train' | 'ramp';

export type GamePhase =
  | 'title'
  | 'calibrating'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'out_of_frame'
  | 'gameover';

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: Lane;
  z: number;
  length: number;
  passed: boolean;
  hit: boolean;
  colorIndex: number;
}

export interface CoinEntity {
  id: number;
  lane: Lane;
  z: number;
  y: number;
  collected: boolean;
}

export interface PlayerState {
  targetLane: Lane;
  x: number;
  y: number;
  vy: number;
  isJumping: boolean;
  isDucking: boolean;
  duckHoldFromPose: boolean;
  duckTimerMs: number;
  invulnMs: number;
  runCycle: number;
  laneTilt: number;
  onTrain: boolean;
  onTunnel: boolean;
}

export interface FrameSnapshot {
  phase: GamePhase;
  theme: ThemeMode;
  skinId: SkinId;
  deathEffectId: DeathEffectId;
  ownedBuildings: BuildingSkinId[];
  runSeed: number;
  hitEventSeq: number;
  timeSec: number;
  speed: number;
  distance: number;
  tunnelZ: number | null;
  score: number;
  coinsCollected: number;
  totalCoins: number;
  bestScore: number;
  hearts: number;
  maxHearts: number;
  practiceMode: boolean;
  combo: number;
  hitFlash: number;
  coinFlash: number;
  camShake: number;
  calProgress: number;
  countdownValue: number;
  player: {
    x: number;
    y: number;
    targetLane: Lane;
    isJumping: boolean;
    isDucking: boolean;
    onTrain: boolean;
    onTunnel: boolean;
    invuln: boolean;
    runCycle: number;
    laneTilt: number;
  };
  obstacles: Array<{
    id: number;
    k: 0 | 1 | 2 | 3; // 0=low_barrier, 1=overhead_sign, 2=train, 3=ramp
    l: Lane;
    z: number;
    len: number;
    c: number;
  }>;
  coins: Array<{
    id: number;
    l: Lane;
    z: number;
    y: number;
  }>;
}

export interface PoseLandmark2D {
  x: number;
  y: number;
  visibility?: number;
}

export interface CalibrationBaseline {
  centerX: number;
  shoulderY: number;
  torsoScale: number;
}

export interface PoseTelemetry {
  inFrame: boolean;
  calibrated: boolean;
  lane: Lane;
  isJumping: boolean;
  isDucking: boolean;
  normDx: number;
  normDy: number;
  confidence: number;
  landmarks: PoseLandmark2D[] | null;
  ignoredPoses?: PoseLandmark2D[][];
}

export type CastMode = 'none' | 'presentation' | 'mirror';

export interface CastStatus {
  mode: CastMode;
  displayName: string;
}
