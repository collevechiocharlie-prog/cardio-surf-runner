import { describe, expect, it } from 'vitest';
import { WaveSpawner } from '../game/spawner';

describe('WaveSpawner', () => {
  it('never generates an unsolvable 3-train wall across 1,000 waves', () => {
    const spawner = new WaveSpawner();
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < 1000; i++) {
      const wave = spawner.spawnWave(-115, 20 + (i % 20), rng);
      const trainLanes = new Set(
        wave.obstacles.filter((o) => o.kind === 'train').map((o) => o.lane)
      );
      expect(trainLanes.size).toBeLessThan(3);
      expect(wave.waveDepth).toBeGreaterThan(0);
    }
  });
});
