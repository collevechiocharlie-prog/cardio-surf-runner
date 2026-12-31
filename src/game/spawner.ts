import { GAME_CONSTANTS } from '../config/defaults';
import type { CoinEntity, Lane, ObstacleEntity, ObstacleKind } from './types';

const LANES: Lane[] = [-1, 0, 1];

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
   * At least one lane is always passable (open, jumpable, or duckable),
   * and trains never block all three lanes simultaneously.
   */
  spawnWave(spawnZ: number, speed: number, rng: () => number = Math.random): SpawnedWave {
    const obstacles: ObstacleEntity[] = [];
    const coins: CoinEntity[] = [];

    // Pick a guaranteed-passable lane reachable from lastSafeLane
    const reachable = LANES.filter((l) => Math.abs(l - this.lastSafeLane) <= 1);
    const safeLane = reachable[Math.floor(rng() * reachable.length)];
    this.lastSafeLane = safeLane;

    const patternRoll = rng();
    let waveDepth = 10;

    if (patternRoll < 0.24) {
      // Pattern 1: Two trains + 1 open lane with coin line
      for (const lane of LANES) {
        if (lane === safeLane) {
          this.addCoinLine(coins, lane, spawnZ, 5, 2.4, 1.0);
        } else {
          obstacles.push(this.makeObstacle('train', lane, spawnZ, rng));
        }
      }
      waveDepth = 14;
    } else if (patternRoll < 0.44) {
      // Pattern 2: Full-width Jump Barriers (all 3 lanes require a jump!) with coin arc
      for (const lane of LANES) {
        obstacles.push(this.makeObstacle('low_barrier', lane, spawnZ, rng));
      }
      this.addJumpCoinArc(coins, safeLane, spawnZ);
      waveDepth = 6;
    } else if (patternRoll < 0.64) {
      // Pattern 3: Full-width Overhead Signs (all 3 lanes require a squat/duck!) with low coin line
      for (const lane of LANES) {
        obstacles.push(this.makeObstacle('overhead_sign', lane, spawnZ, rng));
      }
      this.addCoinLine(coins, safeLane, spawnZ - 4, 4, 2.2, 0.55);
      waveDepth = 6;
    } else if (patternRoll < 0.82) {
      // Pattern 4: Mixed cardio choice — 1 train, 1 jump barrier, 1 overhead sign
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
      waveDepth = 12;
    } else {
      // Pattern 5: Single train + staggered barrier/sign in another lane
      const otherLanes = LANES.filter((l) => l !== safeLane);
      const trainLane = otherLanes[0];
      const actionLane = otherLanes[1];
      obstacles.push(this.makeObstacle('train', trainLane, spawnZ, rng));
      obstacles.push(
        this.makeObstacle(rng() < 0.5 ? 'low_barrier' : 'overhead_sign', actionLane, spawnZ - 2, rng)
      );
      // Safe lane gets a bonus coin trail or a single clearable hurdle at higher speed
      if (speed > 24 && rng() < 0.5) {
        const hurdle: ObstacleKind = rng() < 0.5 ? 'low_barrier' : 'overhead_sign';
        obstacles.push(this.makeObstacle(hurdle, safeLane, spawnZ, rng));
        if (hurdle === 'low_barrier') {
          this.addJumpCoinArc(coins, safeLane, spawnZ);
        } else {
          this.addCoinLine(coins, safeLane, spawnZ - 3, 4, 2.1, 0.55);
        }
      } else {
        this.addCoinLine(coins, safeLane, spawnZ - 4, 5, 2.3, 1.0);
      }
      waveDepth = 12;
    }

    return { obstacles, coins, waveDepth };
  }

  private makeObstacle(kind: ObstacleKind, lane: Lane, z: number, rng: () => number): ObstacleEntity {
    const length = kind === 'train' ? 11.5 : 1.4;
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

  private addJumpCoinArc(coins: CoinEntity[], lane: Lane, centerZ: number): void {
    const offsets = [-4.2, -2.1, 0, 2.1, 4.2];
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
