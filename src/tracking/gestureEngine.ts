import { GAME_CONSTANTS, type TuningConfig } from '../config/defaults';
import type { CalibrationBaseline, Lane, PoseLandmark2D, PoseTelemetry } from '../game/types';

// MediaPipe Pose landmark indices
const NOSE = 0;
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;
const LEFT_HIP = 23;
const RIGHT_HIP = 24;

export interface GestureEvents {
  laneChanged: boolean;
  lane: Lane;
  jumpTriggered: boolean;
  isDucking: boolean;
  inFrame: boolean;
  calibrated: boolean;
  calProgress: number;
  telemetry: PoseTelemetry;
}

interface CalibrationSample {
  x: number;
  y: number;
  scale: number;
}

export class GestureEngine {
  private tuning: TuningConfig;
  private baseline: CalibrationBaseline | null = null;
  private calibrating = false;
  private calStartMs = 0;
  private calSamples: CalibrationSample[] = [];

  private smoothX: number | null = null;
  private smoothY: number | null = null;
  private currentLane: Lane = 0;
  private isDucking = false;
  private isAboveJump = false;
  private lastJumpMs = -10_000;
  private lastSeenMs = 0;

  constructor(tuning: TuningConfig) {
    this.tuning = tuning;
  }

  updateTuning(tuning: TuningConfig): void {
    this.tuning = tuning;
  }

  startCalibration(nowMs: number): void {
    this.calibrating = true;
    this.calStartMs = nowMs;
    this.calSamples = [];
    this.baseline = null;
    this.smoothX = null;
    this.smoothY = null;
    this.currentLane = 0;
    this.isDucking = false;
    this.isAboveJump = false;
  }

  isCalibrated(): boolean {
    return this.baseline !== null;
  }

  getBaseline(): CalibrationBaseline | null {
    return this.baseline;
  }

  setBaseline(baseline: CalibrationBaseline): void {
    this.baseline = { ...baseline };
    this.calibrating = false;
    this.smoothX = baseline.centerX;
    this.smoothY = baseline.shoulderY;
    this.currentLane = 0;
    this.isDucking = false;
    this.isAboveJump = false;
  }

  getMsSinceLastSeen(nowMs: number): number {
    if (this.lastSeenMs === 0) return 0;
    return Math.max(0, nowMs - this.lastSeenMs);
  }

  process(landmarks: PoseLandmark2D[] | null, nowMs: number): GestureEvents {
    const emptyTelemetry: PoseTelemetry = {
      inFrame: false,
      calibrated: this.baseline !== null,
      lane: this.currentLane,
      isJumping: false,
      isDucking: false,
      normDx: 0,
      normDy: 0,
      confidence: 0,
      landmarks,
    };

    const extracted = this.extractBodyMetrics(landmarks);
    if (!extracted) {
      if (this.calibrating) {
        // Reset calibration timer if player steps out during calibration
        this.calStartMs = nowMs;
        this.calSamples = [];
      }
      return {
        laneChanged: false,
        lane: this.currentLane,
        jumpTriggered: false,
        isDucking: false,
        inFrame: false,
        calibrated: this.baseline !== null,
        calProgress: 0,
        telemetry: emptyTelemetry,
      };
    }

    this.lastSeenMs = nowMs;

    // Handle 2-second standing calibration
    if (this.calibrating) {
      this.calSamples.push({ x: extracted.x, y: extracted.y, scale: extracted.scale });
      const elapsed = nowMs - this.calStartMs;
      const progress = Math.min(1, Math.max(0, elapsed / GAME_CONSTANTS.CALIBRATION_DURATION_MS));

      if (elapsed >= GAME_CONSTANTS.CALIBRATION_DURATION_MS && this.calSamples.length >= 4) {
        const baseline = this.computeMedianBaseline(this.calSamples);
        this.setBaseline(baseline);
        return {
          laneChanged: false,
          lane: 0,
          jumpTriggered: false,
          isDucking: false,
          inFrame: true,
          calibrated: true,
          calProgress: 1,
          telemetry: {
            ...emptyTelemetry,
            inFrame: true,
            calibrated: true,
            confidence: extracted.confidence,
            landmarks,
          },
        };
      }

      return {
        laneChanged: false,
        lane: 0,
        jumpTriggered: false,
        isDucking: false,
        inFrame: true,
        calibrated: false,
        calProgress: progress,
        telemetry: {
          ...emptyTelemetry,
          inFrame: true,
          calibrated: false,
          confidence: extracted.confidence,
          landmarks,
        },
      };
    }

    if (!this.baseline) {
      return {
        laneChanged: false,
        lane: this.currentLane,
        jumpTriggered: false,
        isDucking: false,
        inFrame: true,
        calibrated: false,
        calProgress: 0,
        telemetry: {
          ...emptyTelemetry,
          inFrame: true,
          confidence: extracted.confidence,
          landmarks,
        },
      };
    }

    // Exponential moving average smoothing
    const alpha = Math.max(0.1, Math.min(0.85, this.tuning.smoothingAlpha));
    this.smoothX = this.smoothX === null ? extracted.x : this.smoothX + alpha * (extracted.x - this.smoothX);
    this.smoothY = this.smoothY === null ? extracted.y : this.smoothY + alpha * (extracted.y - this.smoothY);

    // Normalized deltas relative to standing torso scale
    // +normDx = player moved to their physical RIGHT
    // +normDy = player moved UP (jump); -normDy = player moved DOWN (duck/squat)
    const normDx = (this.smoothX - this.baseline.centerX) / this.baseline.torsoScale;
    const normDy = (this.baseline.shoulderY - this.smoothY) / this.baseline.torsoScale;

    // 1. Lane classification with hysteresis deadband
    const prevLane = this.currentLane;
    const thresh = this.tuning.laneThreshold;
    const hyst = Math.min(this.tuning.laneHysteresis, thresh * 0.45);

    if (this.currentLane === 0) {
      if (normDx > thresh) this.currentLane = 1;
      else if (normDx < -thresh) this.currentLane = -1;
    } else if (this.currentLane === 1) {
      if (normDx < -thresh) this.currentLane = -1;
      else if (normDx < thresh - hyst) this.currentLane = 0;
    } else {
      if (normDx > thresh) this.currentLane = 1;
      else if (normDx > -(thresh - hyst)) this.currentLane = 0;
    }

    // 2. Rising-edge Jump detection with cooldown
    let jumpTriggered = false;
    const jumpExit = this.tuning.jumpThreshold * 0.5;
    if (normDy >= this.tuning.jumpThreshold) {
      if (!this.isAboveJump && nowMs - this.lastJumpMs >= this.tuning.jumpCooldownMs) {
        jumpTriggered = true;
        this.lastJumpMs = nowMs;
      }
      this.isAboveJump = true;
    } else if (normDy <= jumpExit) {
      this.isAboveJump = false;
    }

    // 3. Sustained Squat / Duck with hysteresis
    const duckEnter = -this.tuning.duckThreshold;
    const duckExit = -(this.tuning.duckThreshold * 0.65);
    if (!this.isDucking && normDy <= duckEnter) {
      this.isDucking = true;
    } else if (this.isDucking && normDy >= duckExit) {
      this.isDucking = false;
    }

    return {
      laneChanged: this.currentLane !== prevLane,
      lane: this.currentLane,
      jumpTriggered,
      isDucking: this.isDucking,
      inFrame: true,
      calibrated: true,
      calProgress: 1,
      telemetry: {
        inFrame: true,
        calibrated: true,
        lane: this.currentLane,
        isJumping: this.isAboveJump,
        isDucking: this.isDucking,
        normDx,
        normDy,
        confidence: extracted.confidence,
        landmarks,
      },
    };
  }

  private extractBodyMetrics(
    landmarks: PoseLandmark2D[] | null
  ): { x: number; y: number; scale: number; confidence: number } | null {
    if (!landmarks || landmarks.length <= RIGHT_HIP) return null;

    const ls = landmarks[LEFT_SHOULDER];
    const rs = landmarks[RIGHT_SHOULDER];
    const lh = landmarks[LEFT_HIP];
    const rh = landmarks[RIGHT_HIP];
    const nose = landmarks[NOSE];

    const lsVis = ls.visibility ?? 1;
    const rsVis = rs.visibility ?? 1;
    const shoulderConf = Math.min(lsVis, rsVis);
    if (shoulderConf < 0.45) return null;

    const rawCenterX = (ls.x + rs.x) * 0.5;
    const shoulderY = (ls.y + rs.y) * 0.5;
    const x = this.tuning.mirrorCamera ? 1 - rawCenterX : rawCenterX;

    // Prefer shoulder-to-hip torso height; fall back to shoulder width if hips are cropped
    const hipConf = Math.min(lh.visibility ?? 0, rh.visibility ?? 0);
    const shoulderWidth = Math.hypot(ls.x - rs.x, ls.y - rs.y);
    let scale = shoulderWidth * 1.15;

    if (hipConf >= 0.45) {
      const hipY = (lh.y + rh.y) * 0.5;
      const torsoH = hipY - shoulderY;
      if (torsoH > 0.08) {
        scale = torsoH;
      }
    } else if ((nose.visibility ?? 0) >= 0.5) {
      const headToShoulder = Math.max(0.05, shoulderY - nose.y);
      scale = Math.max(scale, headToShoulder * 2.1);
    }

    scale = Math.max(0.1, Math.min(0.65, scale));

    return {
      x,
      y: shoulderY,
      scale,
      confidence: shoulderConf,
    };
  }

  private computeMedianBaseline(samples: CalibrationSample[]): CalibrationBaseline {
    const median = (arr: number[]): number => {
      const sorted = [...arr].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) * 0.5 : sorted[mid];
    };
    return {
      centerX: median(samples.map((s) => s.x)),
      shoulderY: median(samples.map((s) => s.y)),
      torsoScale: median(samples.map((s) => s.scale)),
    };
  }
}
