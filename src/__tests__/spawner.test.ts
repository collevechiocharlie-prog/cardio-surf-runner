import { describe, expect, it } from 'vitest';
import { WaveSpawner } from '../game/spawner';

describe('WaveSpawner', () => {
  it('never generates an unsolvable 3-train ground wall and occasionally spawns ramped trains', () => {
    const spawner = new WaveSpawner();
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    let rampCount = 0;

    for (let i = 0; i < 1000; i++) {
      const wave = spawner.spawnWave(-115, 20 + (i % 20), rng);
      const rampedLanes = new Set(wave.obstacles.filter((o) => o.kind === 'ramp').map((o) => o.lane));
      if (rampedLanes.size > 0) rampCount++;

      // Count ground-blocking (unramped) train lanes
      const unRampedTrainLanes = new Set(
        wave.obstacles
          .filter((o) => o.kind === 'train' && !rampedLanes.has(o.lane))
          .map((o) => o.lane)
      );
      expect(unRampedTrainLanes.size).toBeLessThan(3);
      expect(wave.waveDepth).toBeGreaterThan(0);
    }

    // Ramped trains should appear regularly (~20-30% of waves)
    expect(rampCount).toBeGreaterThan(150);
    expect(rampCount).toBeLessThan(400);
  });
});
