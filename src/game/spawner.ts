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
   * Includes occasional ramped trains so the runner can climb onto train roofs.
   */
  spawnWave(spawnZ: number, speed: number, rng: () => number = Math.random): SpawnedWave {
    const obstacles: ObstacleEntity[] = [];
    const coins: CoinEntity[] = [];

    const reachable = LANES.filter((l) => Math.abs(l - this.lastSafeLane) <= 1);
    const safeLane = reachable[Math.floor(rng() * reachable.length)];
    this.lastSafeLane = safeLane;

    const patternRoll = rng();
    let waveDepth = 10;

    if (patternRoll < 0.26) {
      // Pattern 1: RAMPED TRAIN ROOFTOP RUN!
      // Spawn a train with a boarding ramp right in front on safeLane + rooftop coin trail
      const trainZ = spawnZ - GAME_CONSTANTS.RAMP_LENGTH - 1.5;
      const rampZ = trainZ + TRAIN_LEN * 0.5 + GAME_CONSTANTS.RAMP_LENGTH * 0.5;

      obstacles.push(this.makeObstacle('ramp', safeLane, rampZ, rng));
      obstacles.push(this.makeObstacle('train', safeLane, trainZ, rng));

      // Coins guiding up the ramp & along the train roof
      this.addRampCoinClimb(coins, safeLane, rampZ);
      this.addCoinLine(
        coins,
        safeLane,
        trainZ + 4.2,
        5,
        2.1,
        GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95
      );

      // Sometimes chain a second train right behind for an extended rooftop sprint!
      const chainSecond = rng() < 0.55;
      if (chainSecond) {
        const secondTrainZ = trainZ - TRAIN_LEN - 0.8;
        obstacles.push(this.makeObstacle('train', safeLane, secondTrainZ, rng));
        this.addCoinLine(
          coins,
          safeLane,
          secondTrainZ + 4.2,
          5,
          2.1,
          GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95
        );
      }

      // Place another train or obstacle in one of the other lanes for variety
      const otherLanes = LANES.filter((l) => l !== safeLane);
      const sideTrainLane = otherLanes[Math.floor(rng() * otherLanes.length)];
      obstacles.push(this.makeObstacle('train', sideTrainLane, trainZ - 2, rng));

      const thirdLane = otherLanes.find((l) => l !== sideTrainLane)!;
      if (rng() < 0.6) {
        obstacles.push(
          this.makeObstacle(rng() < 0.5 ? 'low_barrier' : 'overhead_sign', thirdLane, spawnZ, rng)
        );
      }

      waveDepth = chainSecond ? 28 : 18;
    } else if (patternRoll < 0.44) {
      // Pattern 2: Two trains + 1 open lane with coin line
      for (const lane of LANES) {
        if (lane === safeLane) {
          this.addCoinLine(coins, lane, spawnZ, 5, 2.4, 1.0);
        } else {
          obstacles.push(this.makeObstacle('train', lane, spawnZ, rng));
        }
      }
      waveDepth = 14;
    } else if (patternRoll < 0.62) {
      // Pattern 3: Full-width Jump Barriers (all 3 lanes require a jump!) with coin arc
      for (const lane of LANES) {
        obstacles.push(this.makeObstacle('low_barrier', lane, spawnZ, rng));
      }
      this.addJumpCoinArc(coins, safeLane, spawnZ);
      waveDepth = 6;
    } else if (patternRoll < 0.78) {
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
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      const frac = (i + 0.5) / steps;
      const z = rampCenterZ + half - frac * GAME_CONSTANTS.RAMP_LENGTH;
      const y = frac * GAME_CONSTANTS.TRAIN_ROOF_Y + 0.95;
      coins.push({
        id: this.nextId++,
        lane,
        z,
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
