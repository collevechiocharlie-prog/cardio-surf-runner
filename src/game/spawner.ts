import { GAME_CONSTANTS } from '../config/defaults';
import type { CoinEntity, Lane, ObstacleEntity, ObstacleKind } from './types';

const LANES: Lane[] = [-1, 0, 1];
const TRAIN_LEN = 11.5;

export interface SpawnedWave {
  obstacles: ObstacleEntity[];
  coins: CoinEntity[];
  waveDepth: number;
}

export class WaveSpawner {
  private nextId = 1;
  private lastSafeLane: Lane = 0;

  reset(): void {
    this.nextId = 1;
    this.lastSafeLane = 0;
  }

  /**
   * Generates a guaranteed-solvable obstacle + coin wave at spawnZ.
   * Includes ramped trains AND closely spaced train-to-train jump gaps
   * (with bridging coin arcs) so the runner can leap from roof to roof!
   */
  spawnWave(spawnZ: number, speed: number, rng: () => number = Math.random): SpawnedWave {
    const obstacles: ObstacleEntity[] = [];
    const coins: CoinEntity[] = [];

    const reachable = LANES.filter((l) => Math.abs(l - this.lastSafeLane) <= 1);
    const safeLane = reachable[Math.floor(rng() * reachable.length)];
    this.lastSafeLane = safeLane;

    const patternRoll = rng();
    let waveDepth = 10;

    if (patternRoll < 0.30) {
      // Pattern 1: RAMPED TRAIN + TRAIN-TO-TRAIN ROOFTOP JUMP!
      const train1Z = spawnZ - GAME_CONSTANTS.RAMP_LENGTH - 1.5;
      const rampZ = train1Z + TRAIN_LEN * 0.5 + GAME_CONSTANTS.RAMP_LENGTH * 0.5;

      obstacles.push(this.makeObstacle('ramp', safeLane, rampZ, rng));
      obstacles.push(this.makeObstacle('train', safeLane, train1Z, rng));

      // Coins guiding up the ramp & across Train 1 roof
      this.addRampCoinClimb(coins, safeLane, rampZ);
      this.addCoinLine(coins, safeLane, train1Z + 4.0, 4, 2.2, GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95);

      // Train 2 placed close enough (~5.8m gap) to jump cleanly from Train 1's roof onto Train 2!
      const jumpGap = 5.6;
      const train2Z = train1Z - TRAIN_LEN - jumpGap;
      const hopMode = rng();

      if (hopMode < 0.55) {
        // Straight ahead train-to-train jump in the same lane with a bridging high coin arc
        obstacles.push(this.makeObstacle('train', safeLane, train2Z, rng));
        const gapCenterZ = train1Z - TRAIN_LEN * 0.5 - jumpGap * 0.5;
        this.addRooftopJumpArc(coins, safeLane, gapCenterZ);
        this.addCoinLine(coins, safeLane, train2Z + 3.8, 4, 2.2, GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95);

        // Optional adjacent parallel train to hop sideways onto!
        const adjLanes = LANES.filter((l) => Math.abs(l - safeLane) === 1);
        const adjLane = adjLanes[Math.floor(rng() * adjLanes.length)];
        obstacles.push(this.makeObstacle('train', adjLane, train2Z - 4.5, rng));
      } else {
        // Diagonal / adjacent-lane train-to-train jump!
        const adjLanes = LANES.filter((l) => Math.abs(l - safeLane) === 1);
        const nextLane = adjLanes[Math.floor(rng() * adjLanes.length)];
        const train2DiagZ = train1Z - TRAIN_LEN - 4.5;
        obstacles.push(this.makeObstacle('train', nextLane, train2DiagZ, rng));
        this.addCoinLine(coins, nextLane, train2DiagZ + 4.0, 5, 2.1, GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95);
        this.lastSafeLane = nextLane;
      }

      // Ground obstacle in another lane for visual richness
      const otherLanes = LANES.filter((l) => l !== safeLane);
      const sideLane = otherLanes[Math.floor(rng() * otherLanes.length)];
      if (rng() < 0.65) {
        obstacles.push(this.makeObstacle('low_barrier', sideLane, spawnZ, rng));
      }

      waveDepth = 31;
    } else if (patternRoll < 0.48) {
      // Pattern 2: Two trains + 1 open lane with coin line
      for (const lane of LANES) {
        if (lane === safeLane) {
          this.addCoinLine(coins, lane, spawnZ, 5, 2.4, 1.0);
        } else {
          obstacles.push(this.makeObstacle('train', lane, spawnZ, rng));
        }
      }
      waveDepth = 14;
    } else if (patternRoll < 0.66) {
      // Pattern 3: Full-width Jump Barriers with coin arc
      for (const lane of LANES) {
        obstacles.push(this.makeObstacle('low_barrier', lane, spawnZ, rng));
      }
      this.addJumpCoinArc(coins, safeLane, spawnZ);
      waveDepth = 6;
    } else if (patternRoll < 0.82) {
      // Pattern 4: Full-width Overhead Duck Signs with low coin line
      for (const lane of LANES) {
        obstacles.push(this.makeObstacle('overhead_sign', lane, spawnZ, rng));
      }
      this.addCoinLine(coins, safeLane, spawnZ - 4, 4, 2.2, 0.55);
      waveDepth = 6;
    } else {
      // Pattern 5: Mixed cardio choice — 1 train, 1 jump barrier, 1 overhead sign
      const otherLanes = LANES.filter((l) => l !== safeLane);
      const trainLane = otherLanes[Math.floor(rng() * otherLanes.length)];
      const thirdLane = otherLanes.find((l) => l !== trainLane)!;

      obstacles.push(this.makeObstacle('train', trainLane, spawnZ, rng));
      const safeKind: ObstacleKind = rng() < 0.5 ? 'low_barrier' : 'overhead_sign';
      const thirdKind: ObstacleKind = safeKind === 'low_barrier' ? 'overhead_sign' : 'low_barrier';

      obstacles.push(this.makeObstacle(safeKind, safeLane, spawnZ, rng));
      obstacles.push(this.makeObstacle(thirdKind, thirdLane, spawnZ, rng));

      if (safeKind === 'low_barrier') {
        this.addJumpCoinArc(coins, safeLane, spawnZ);
      } else {
        this.addCoinLine(coins, safeLane, spawnZ - 3, 4, 2.1, 0.55);
      }
      waveDepth = speed > 26 ? 13 : 11;
    }

    return { obstacles, coins, waveDepth };
  }

  private makeObstacle(kind: ObstacleKind, lane: Lane, z: number, rng: () => number): ObstacleEntity {
    const length =
      kind === 'train' ? TRAIN_LEN : kind === 'ramp' ? GAME_CONSTANTS.RAMP_LENGTH : 1.4;
    return {
      id: this.nextId++,
      kind,
      lane,
      z,
      length,
      passed: false,
      hit: false,
      colorIndex: Math.floor(rng() * 3),
    };
  }

  private addCoinLine(
    coins: CoinEntity[],
    lane: Lane,
    startZ: number,
    count: number,
    spacing: number,
    y: number
  ): void {
    for (let i = 0; i < count; i++) {
      coins.push({
        id: this.nextId++,
        lane,
        z: startZ - i * spacing,
        y,
        collected: false,
      });
    }
  }

  private addRampCoinClimb(coins: CoinEntity[], lane: Lane, rampCenterZ: number): void {
    const half = GAME_CONSTANTS.RAMP_LENGTH * 0.5;
    for (let i = 0; i < 3; i++) {
      const frac = (i + 0.5) / 3;
      coins.push({
        id: this.nextId++,
        lane,
        z: rampCenterZ + half - frac * GAME_CONSTANTS.RAMP_LENGTH,
        y: frac * GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95,
        collected: false,
      });
    }
  }

  private addRooftopJumpArc(coins: CoinEntity[], lane: Lane, centerZ: number): void {
    const base = GAME_CONSTANTS.TRAIN_ROOF_Y;
    const offsets = [-2.2, 0, 2.2];
    const heights = [base + 1.85, base + 2.5, base + 1.85];
    for (let i = 0; i < offsets.length; i++) {
      coins.push({
        id: this.nextId++,
        lane,
        z: centerZ + offsets[i],
        y: heights[i],
        collected: false,
      });
    }
  }

  private addJumpCoinArc(coins: CoinEntity[], lane: Lane, centerZ: number): void {
    const offsets = [-4.0, -2.0, 0, 2.0, 4.0];
    const heights = [1.2, 2.35, 2.85, 2.35, 1.2];
    for (let i = 0; i < offsets.length; i++) {
      coins.push({
        id: this.nextId++,
        lane,
        z: centerZ + offsets[i],
        y: heights[i],
        collected: false,
      });
    }
  }

  getSpawnZ(): number {
    return GAME_CONSTANTS.SPAWN_Z;
  }
}
