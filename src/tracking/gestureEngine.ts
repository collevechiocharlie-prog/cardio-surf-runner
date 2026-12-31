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

interface ExtractedCandidate {
  x: number;
  y: number;
  scale: number;
  shoulderWidth: number;
  apparentSize: number;
  confidence: number;
  landmarks: PoseLandmark2D[];
}

export class GestureEngine {
  private tuning: TuningConfig;
  private baseline: CalibrationBaseline | null = null;
  private calibrating = false;
  private calStartMs = 0;
  private calSamples: CalibrationSample[] = [];

  private smoothX: number | null = null;
  private smoothY: number | null = null;
  private prevNormDx = 0;
  private prevNormDy = 0;
  private prevProcessMs = 0;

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
    this.prevNormDx = 0;
    this.prevNormDy = 0;
    this.prevProcessMs = 0;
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
    this.prevNormDx = 0;
    this.prevNormDy = 0;
    this.prevProcessMs = 0;
    this.currentLane = 0;
    this.isDucking = false;
    this.isAboveJump = false;
  }

  getMsSinceLastSeen(nowMs: number): number {
    if (this.lastSeenMs === 0) return 0;
    return Math.max(0, nowMs - this.lastSeenMs);
  }

  /**
   * Single-pose convenience entry point (used by tests & single-pose feeds).
   */
  process(landmarks: PoseLandmark2D[] | null, nowMs: number): GestureEvents {
    return this.processPoses(landmarks ? [landmarks] : [], nowMs);
  }

  /**
   * Multi-pose entry point: selects ONLY the foreground player closest to the tablet
   * and actively ignores smaller/background people sitting on a couch or walking behind.
   */
  processPoses(allPoses: PoseLandmark2D[][], nowMs: number): GestureEvents {
    const candidates: ExtractedCandidate[] = [];
    for (const pose of allPoses) {
      const c = this.extractBodyMetrics(pose);
      if (c) candidates.push(c);
    }

    const selected = this.selectForegroundCandidate(candidates);
    const ignoredPoses = candidates
      .filter((c) => c !== selected)
      .map((c) => c.landmarks);

    const emptyTelemetry: PoseTelemetry = {
      inFrame: false,
      calibrated: this.baseline !== null,
      lane: this.currentLane,
      isJumping: false,
      isDucking: false,
      normDx: 0,
      normDy: 0,
      confidence: 0,
      landmarks: null,
      ignoredPoses,
    };

    if (!selected) {
      if (this.calibrating) {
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

    // 2-second standing calibration (locks onto closest foreground player)
    if (this.calibrating) {
      this.calSamples.push({ x: selected.x, y: selected.y, scale: selected.scale });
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
            confidence: selected.confidence,
            landmarks: selected.landmarks,
            ignoredPoses,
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
          confidence: selected.confidence,
          landmarks: selected.landmarks,
          ignoredPoses,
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
          confidence: selected.confidence,
          landmarks: selected.landmarks,
          ignoredPoses,
        },
      };
    }

    // Velocity-adaptive smoothing (1-Euro style)
    const baseAlpha = Math.max(0.18, Math.min(0.92, this.tuning.smoothingAlpha));
    if (this.smoothX === null || this.smoothY === null) {
      this.smoothX = selected.x;
      this.smoothY = selected.y;
    } else {
      const moveX = Math.abs(selected.x - this.smoothX) / this.baseline.torsoScale;
      const moveY = Math.abs(selected.y - this.smoothY) / this.baseline.torsoScale;
      const alphaX = Math.min(0.94, baseAlpha + Math.min(0.45, moveX * 2.8));
      const alphaY = Math.min(0.96, baseAlpha + Math.min(0.48, moveY * 3.4));
      this.smoothX = this.smoothX + alphaX * (selected.x - this.smoothX);
      this.smoothY = this.smoothY + alphaY * (selected.y - this.smoothY);
    }

    const normDx = (this.smoothX - this.baseline.centerX) / this.baseline.torsoScale;
    const normDy = (this.baseline.shoulderY - this.smoothY) / this.baseline.torsoScale;

    const dtSec =
      this.prevProcessMs > 0 ? Math.max(0.01, Math.min(0.12, (nowMs - this.prevProcessMs) / 1000)) : 0.033;
    const velX = this.prevProcessMs > 0 ? (normDx - this.prevNormDx) / dtSec : 0;
    const velY = this.prevProcessMs > 0 ? (normDy - this.prevNormDy) / dtSec : 0;
    this.prevNormDx = normDx;
    this.prevNormDy = normDy;
    this.prevProcessMs = nowMs;

    // 1. Lane classification with hysteresis + subtle velocity lead
    const leadDx = normDx + Math.max(-0.08, Math.min(0.08, velX * 0.035));
    const prevLane = this.currentLane;
    const thresh = this.tuning.laneThreshold;
    const hyst = Math.min(this.tuning.laneHysteresis, thresh * 0.45);

    if (this.currentLane === 0) {
      if (leadDx > thresh) this.currentLane = 1;
      else if (leadDx < -thresh) this.currentLane = -1;
    } else if (this.currentLane === 1) {
      if (leadDx < -thresh) this.currentLane = -1;
      else if (normDx < thresh - hyst) this.currentLane = 0;
    } else {
      if (leadDx > thresh) this.currentLane = 1;
      else if (normDx > -(thresh - hyst)) this.currentLane = 0;
    }

    // 2. Low-latency Jump detection
    let jumpTriggered = false;
    const jumpExit = this.tuning.jumpThreshold * 0.45;
    const jumpVelocityHit = normDy >= this.tuning.jumpThreshold * 0.5 && velY >= 1.5;
    if (normDy >= this.tuning.jumpThreshold || jumpVelocityHit) {
      if (!this.isAboveJump && nowMs - this.lastJumpMs >= this.tuning.jumpCooldownMs) {
        jumpTriggered = true;
        this.lastJumpMs = nowMs;
      }
      this.isAboveJump = true;
    } else if (normDy <= jumpExit) {
      this.isAboveJump = false;
    }

    // 3. Low-latency Squat / Duck detection
    const duckEnter = -this.tuning.duckThreshold;
    const duckExit = -(this.tuning.duckThreshold * 0.62);
    const duckVelocityHit = normDy <= duckEnter * 0.58 && velY <= -1.65;
    if (!this.isDucking && (normDy <= duckEnter || duckVelocityHit)) {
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
        confidence: selected.confidence,
        landmarks: selected.landmarks,
        ignoredPoses,
      },
    };
  }

  /**
   * Selects the closest foreground player and rejects smaller background silhouettes
   * (e.g., family members sitting on a couch behind the player).
   */
  private selectForegroundCandidate(candidates: ExtractedCandidate[]): ExtractedCandidate | null {
    if (candidates.length === 0) return null;

    // 1. Before calibration: always lock onto the largest (closest) person in frame
    if (!this.baseline) {
      let best: ExtractedCandidate | null = null;
      let bestScore = -Infinity;
      for (const c of candidates) {
        // Apparent body size dominates so the person closest to the tablet always wins
        const centerBonus = -Math.abs(c.x - 0.5) * 0.35;
        const score = c.apparentSize * 3.2 + centerBonus + c.confidence * 0.12;
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      return best;
    }

    // 2. After calibration: HARD-REJECT smaller background people (< 64% of calibrated player size)
    const minForegroundScale = this.baseline.torsoScale * 0.64;
    const foregroundOnly = candidates.filter((c) => c.scale >= minForegroundScale);
    if (foregroundOnly.length === 0) {
      // Only distant background people remain in frame — treat foreground player as out of frame!
      return null;
    }

    let best: ExtractedCandidate | null = null;
    let bestScore = -Infinity;
    const refX = this.smoothX ?? this.baseline.centerX;
    const refY = this.smoothY ?? this.baseline.shoulderY;

    for (const c of foregroundOnly) {
      const distFromPrev = Math.hypot(c.x - refX, c.y - refY);
      const scaleDiff = Math.abs(c.scale - this.baseline.torsoScale);

      // Strongly reward closest/largest foreground body + scale match + spatial continuity
      const score =
        c.apparentSize * 2.5 -
        scaleDiff * 2.2 -
        distFromPrev * 1.45 +
        c.confidence * 0.15;

      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    return best;
  }

  private extractBodyMetrics(landmarks: PoseLandmark2D[] | null): ExtractedCandidate | null {
    if (!landmarks || landmarks.length <= RIGHT_HIP) return null;

    const ls = landmarks[LEFT_SHOULDER];
    const rs = landmarks[RIGHT_SHOULDER];
    const lh = landmarks[LEFT_HIP];
    const rh = landmarks[RIGHT_HIP];
    const nose = landmarks[NOSE];

    const lsVis = ls.visibility ?? 1;
    const rsVis = rs.visibility ?? 1;
    const shoulderConf = Math.min(lsVis, rsVis);
    if (shoulderConf < 0.42) return null;

    const rawCenterX = (ls.x + rs.x) * 0.5;
    const shoulderY = (ls.y + rs.y) * 0.5;
    const x = this.tuning.mirrorCamera ? 1 - rawCenterX : rawCenterX;

    const hipConf = Math.min(lh.visibility ?? 0, rh.visibility ?? 0);
    const shoulderWidth = Math.hypot(ls.x - rs.x, ls.y - rs.y);
    let scale = shoulderWidth * 1.15;

    if (hipConf >= 0.45) {
      const hipY = (lh.y + rh.y) * 0.5;
      const torsoH = hipY - shoulderY;
      if (torsoH > 0.05) {
        scale = torsoH;
      }
    } else if ((nose.visibility ?? 0) >= 0.5) {
      const headToShoulder = Math.max(0.04, shoulderY - nose.y);
      scale = Math.max(scale, headToShoulder * 2.1);
    }

    scale = Math.max(0.05, Math.min(0.65, scale));
    const apparentSize = Math.max(scale, shoulderWidth * 1.25);

    return {
      x,
      y: shoulderY,
      scale,
      shoulderWidth,
      apparentSize,
      confidence: shoulderConf,
      landmarks,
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
