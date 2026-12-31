export type Difficulty = 'chill' | 'normal' | 'intense';

export interface TuningConfig {
  laneThreshold: number;
  laneHysteresis: number;
  jumpThreshold: number;
  jumpCooldownMs: number;
  duckThreshold: number;
  smoothingAlpha: number;
  mirrorCamera: boolean;
  showCameraPip: boolean;
  showSkeleton: boolean;
  soundEnabled: boolean;
  autoHideControlsOnMirror: boolean;
  show3dOnTabletWhileCasting: boolean;
  practiceMode: boolean;
  difficulty: Difficulty;
}

export const DEFAULT_TUNING: TuningConfig = {
  laneThreshold: 0.28,
  laneHysteresis: 0.06,
  jumpThreshold: 0.16,
  jumpCooldownMs: 520,
  duckThreshold: 0.20,
  smoothingAlpha: 0.38,
  mirrorCamera: true,
  showCameraPip: true,
  showSkeleton: true,
  soundEnabled: true,
  autoHideControlsOnMirror: true,
  show3dOnTabletWhileCasting: false,
  practiceMode: false,
  difficulty: 'normal',
};

export const GAME_CONSTANTS = {
  LANE_WIDTH: 2.8,
  PLAYER_Z: 0,
  GRAVITY: 38,
  JUMP_VELOCITY: 14.5,
  DUCK_DURATION_MS: 650,
  INVULN_DURATION_MS: 1600,
  MAX_HEARTS: 3,
  TRACK_LENGTH: 150,
  SPAWN_Z: -115,
  DESPAWN_Z: 16,
  CALIBRATION_DURATION_MS: 2000,
  OUT_OF_FRAME_PAUSE_MS: 1100,
} as const;

export const DIFFICULTY_PRESETS: Record<
  Difficulty,
  { startSpeed: number; maxSpeed: number; rampPerSec: number; minWaveGap: number }
> = {
  chill: { startSpeed: 15, maxSpeed: 28, rampPerSec: 0.14, minWaveGap: 26 },
  normal: { startSpeed: 19, maxSpeed: 36, rampPerSec: 0.20, minWaveGap: 22 },
  intense: { startSpeed: 24, maxSpeed: 44, rampPerSec: 0.28, minWaveGap: 18 },
};

const TUNING_KEY = 'cardio_surf_tuning_v1';
const BEST_SCORE_KEY = 'cardio_surf_best_score_v1';

export function loadTuning(): TuningConfig {
  try {
    const raw = localStorage.getItem(TUNING_KEY);
    if (!raw) return { ...DEFAULT_TUNING };
    const parsed = JSON.parse(raw) as Partial<TuningConfig>;
    return { ...DEFAULT_TUNING, ...parsed };
  } catch {
    return { ...DEFAULT_TUNING };
  }
}

export function saveTuning(config: TuningConfig): void {
  try {
    localStorage.setItem(TUNING_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadBestScore(): number {
  try {
    const val = Number(localStorage.getItem(BEST_SCORE_KEY) ?? '0');
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore
  }
}
