import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING } from '../config/defaults';
import type { PoseLandmark2D } from '../game/types';
import { GestureEngine } from '../tracking/gestureEngine';

function makeLandmarks(
  centerX: number,
  shoulderY: number,
  torsoHeight = 0.25,
  visibility = 0.95
): PoseLandmark2D[] {
  const arr: PoseLandmark2D[] = Array.from({ length: 33 }, () => ({
    x: centerX,
    y: shoulderY,
    visibility: 0.9,
  }));
  const halfW = torsoHeight * 0.45;
  arr[0] = { x: centerX, y: shoulderY - torsoHeight * 0.4, visibility };
  arr[11] = { x: centerX - halfW, y: shoulderY, visibility };
  arr[12] = { x: centerX + halfW, y: shoulderY, visibility };
  arr[23] = { x: centerX - halfW * 0.8, y: shoulderY + torsoHeight, visibility };
  arr[24] = { x: centerX + halfW * 0.8, y: shoulderY + torsoHeight, visibility };
  return arr;
}

describe('GestureEngine', () => {
  it('completes 2-second calibration and locks scale-invariant baseline', () => {
    const engine = new GestureEngine({ ...DEFAULT_TUNING, mirrorCamera: true });
    engine.startCalibration(1000);

    for (let t = 1000; t <= 2900; t += 200) {
      const res = engine.process(makeLandmarks(0.5, 0.4, 0.25), t);
      expect(res.calibrated).toBe(false);
    }

    const done = engine.process(makeLandmarks(0.5, 0.4, 0.25), 3100);
    expect(done.calibrated).toBe(true);
    expect(done.calProgress).toBe(1);
    expect(engine.getBaseline()?.torsoScale).toBeCloseTo(0.25, 2);
  });

  it('maps mirrored side steps cleanly with hysteresis', () => {
    const engine = new GestureEngine({
      ...DEFAULT_TUNING,
      mirrorCamera: true,
      smoothingAlpha: 0.85,
      laneThreshold: 0.28,
      laneHysteresis: 0.06,
    });
    engine.setBaseline({ centerX: 0.5, shoulderY: 0.4, torsoScale: 0.25 });

    // In raw front camera, stepping physically RIGHT decreases raw X (< 0.5)
    // Mirrored X = 1 - 0.40 = 0.60 -> dx = +0.10 -> normDx = +0.40 > 0.28 => RIGHT (+1)
    let res = engine.process(makeLandmarks(0.4, 0.4, 0.25), 100);
    expect(res.lane).toBe(1);

    // Slight jitter back inside threshold (normDx ~ 0.24) should HOLD lane 1 due to hysteresis (0.28 - 0.06 = 0.22)
    res = engine.process(makeLandmarks(0.438, 0.4, 0.25), 150);
    expect(res.lane).toBe(1);

    // Stepping back to center returns to lane 0
    res = engine.process(makeLandmarks(0.5, 0.4, 0.25), 200);
    expect(res.lane).toBe(0);

    // Stepping physically LEFT increases raw X (> 0.5) => mirrored X < 0.5 => LEFT (-1)
    res = engine.process(makeLandmarks(0.62, 0.4, 0.25), 260);
    expect(res.lane).toBe(-1);
  });

  it('triggers jump once with cooldown and holds duck while crouched', () => {
    const engine = new GestureEngine({
      ...DEFAULT_TUNING,
      smoothingAlpha: 0.85,
      jumpThreshold: 0.16,
      jumpCooldownMs: 500,
      duckThreshold: 0.2,
    });
    engine.setBaseline({ centerX: 0.5, shoulderY: 0.4, torsoScale: 0.25 });

    // Upward spike: shoulderY moves up from 0.40 to 0.33 (delta = +0.07 / 0.25 = +0.28)
    const j1 = engine.process(makeLandmarks(0.5, 0.33, 0.25), 1000);
    expect(j1.jumpTriggered).toBe(true);

    // Still mid-air: should NOT double-trigger
    const j2 = engine.process(makeLandmarks(0.5, 0.32, 0.25), 1050);
    expect(j2.jumpTriggered).toBe(false);

    // Land and bounce too soon (within 500ms cooldown): should NOT trigger
    engine.process(makeLandmarks(0.5, 0.4, 0.25), 1200);
    const bounce = engine.process(makeLandmarks(0.5, 0.33, 0.25), 1300);
    expect(bounce.jumpTriggered).toBe(false);

    // After cooldown passes, jumping works again
    engine.process(makeLandmarks(0.5, 0.4, 0.25), 1500);
    const j3 = engine.process(makeLandmarks(0.5, 0.33, 0.25), 1600);
    expect(j3.jumpTriggered).toBe(true);

    // Return to neutral, then squat down (shoulderY drops to 0.48 => normDy = -0.32)
    engine.process(makeLandmarks(0.5, 0.4, 0.25), 1700);
    const d1 = engine.process(makeLandmarks(0.5, 0.48, 0.25), 1760);
    expect(d1.isDucking).toBe(true);
    const d2 = engine.process(makeLandmarks(0.5, 0.47, 0.25), 1820);
    expect(d2.isDucking).toBe(true);

    // Stand back up
    const stand = engine.process(makeLandmarks(0.5, 0.4, 0.25), 1900);
    expect(stand.isDucking).toBe(false);
  });

  it('reports out-of-frame when shoulder visibility drops', () => {
    const engine = new GestureEngine(DEFAULT_TUNING);
    engine.setBaseline({ centerX: 0.5, shoulderY: 0.4, torsoScale: 0.25 });

    const lost = engine.process(makeLandmarks(0.5, 0.4, 0.25, 0.1), 500);
    expect(lost.inFrame).toBe(false);
  });
});
