import {
  DIFFICULTY_PRESETS,
  GAME_CONSTANTS,
  loadBestScore,
  loadShopProfile,
  saveBestScore,
  saveShopProfile,
  type ShopProfile,
  type TuningConfig,
} from '../config/defaults';
import { SoundEngine } from './audio';
import { WaveSpawner } from './spawner';
import type {
  CoinEntity,
  FrameSnapshot,
  GamePhase,
  Lane,
  ObstacleEntity,
  ObstacleKind,
  PlayerState,
} from './types';

const KIND_CODE: Record<ObstacleKind, 0 | 1 | 2 | 3> = {
  low_barrier: 0,
  overhead_sign: 1,
  train: 2,
  ramp: 3,
};

export interface GameEvents {
  onPhaseChange?: (phase: GamePhase) => void;
  onCoinsBanked?: (added: number, newTotal: number) => void;
}

export class GameEngine {
  private tuning: TuningConfig;
  private shopProfile: ShopProfile;
  private readonly audio: SoundEngine;
  private readonly spawner = new WaveSpawner();
  private readonly events: GameEvents;

  private phase: GamePhase = 'title';
  private timeSec = 0;
  private speed = 19;
  private distance = 0;
  private score = 0;
  private coinsCollected = 0;
  private coinsBankedThisRun = 0;
  private bestScore = loadBestScore();
  private hearts: number = GAME_CONSTANTS.MAX_HEARTS;
  private combo = 0;
  private comboTimerMs = 0;
  private hitFlash = 0;
  private coinFlash = 0;
  private camShake = 0;
  private hitEventSeq = 0;
  private calProgress = 0;
  private countdownMs = 0;
  private lastCountdownBeep = 4;

  private distanceUntilNextWave = 24;
  private tunnelZ: number | null = null;
  private nextTunnelDist = 90;
  private coyoteTimerMs = 0;
  private runSeed = 1;
  private tunnelCoinSeq = 900_000;
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];

  private player: PlayerState = this.createInitialPlayer();

  constructor(tuning: TuningConfig, audio: SoundEngine, events: GameEvents = {}) {
    this.tuning = tuning;
    this.shopProfile = loadShopProfile();
    this.audio = audio;
    this.events = events;
    this.audio.setEnabled(tuning.soundEnabled);
    this.speed = DIFFICULTY_PRESETS[tuning.difficulty].startSpeed;
  }

  private createInitialPlayer(): PlayerState {
    return {
      targetLane: 0,
      x: 0,
      y: 0,
      vy: 0,
      isJumping: false,
      isDucking: false,
      duckHoldFromPose: false,
      duckTimerMs: 0,
      invulnMs: 0,
      runCycle: 0,
      laneTilt: 0,
      onTrain: false,
      onTunnel: false,
    };
  }

  updateTuning(tuning: TuningConfig): void {
    this.tuning = tuning;
    this.audio.setEnabled(tuning.soundEnabled);
  }

  updateShopProfile(profile: ShopProfile): void {
    this.shopProfile = { ...profile };
  }

  getShopProfile(): ShopProfile {
    return this.shopProfile;
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  setPhase(next: GamePhase): void {
    if (this.phase === next) return;
    this.phase = next;
    this.events.onPhaseChange?.(next);
  }

  setCalibrationProgress(progress01: number): void {
    this.calProgress = Math.max(0, Math.min(1, progress01));
  }

  startCalibration(): void {
    this.bankRunCoins();
    this.resetRunState();
    this.calProgress = 0;
    this.setPhase('calibrating');
  }

  startCountdown(): void {
    this.bankRunCoins();
    this.resetRunState();
    this.countdownMs = 3000;
    this.lastCountdownBeep = 4;
    this.setPhase('countdown');
  }

  startImmediately(): void {
    this.bankRunCoins();
    this.resetRunState();
    this.setPhase('playing');
  }

  pause(reason: 'paused' | 'out_of_frame' = 'paused'): void {
    if (this.phase === 'playing') {
      this.setPhase(reason);
    }
  }

  resume(): void {
    if (this.phase === 'paused' || this.phase === 'out_of_frame') {
      this.setPhase('playing');
    }
  }

  returnToTitle(): void {
    this.bankRunCoins();
    this.resetRunState();
    this.setPhase('title');
  }

  bankRunCoins(): number {
    const unbanked = this.coinsCollected - this.coinsBankedThisRun;
    if (unbanked > 0) {
      this.coinsBankedThisRun = this.coinsCollected;
      this.shopProfile = {
        ...this.shopProfile,
        totalCoins: this.shopProfile.totalCoins + unbanked,
      };
      saveShopProfile(this.shopProfile);
      this.events.onCoinsBanked?.(unbanked, this.shopProfile.totalCoins);
      return unbanked;
    }
    return 0;
  }

  private resetRunState(): void {
    const preset = DIFFICULTY_PRESETS[this.tuning.difficulty];
    this.speed = preset.startSpeed;
    this.distance = 0;
    this.score = 0;
    this.coinsCollected = 0;
    this.coinsBankedThisRun = 0;
    this.hearts = GAME_CONSTANTS.MAX_HEARTS;
    this.combo = 0;
    this.comboTimerMs = 0;
    this.hitFlash = 0;
    this.coinFlash = 0;
    this.camShake = 0;
    this.obstacles = [];
    this.coins = [];
    this.spawner.reset();
    this.player = this.createInitialPlayer();
    this.distanceUntilNextWave = 24;
    this.tunnelZ = null;
    this.nextTunnelDist = 80;
    this.coyoteTimerMs = 0;
    this.runSeed = Math.floor(Math.random() * 1_000_000) + 1;
  }

  // --- Player Control Inputs (Camera Pose, Keyboard, Touch) ---

  setTargetLane(lane: Lane): void {
    if (this.phase !== 'playing' && this.phase !== 'countdown') return;
    if (this.player.targetLane !== lane) {
      this.player.targetLane = lane;
      if (this.phase === 'playing') {
        this.audio.playLaneSwitch();
      }
    }
  }

  shiftLane(delta: -1 | 1): void {
    const next = Math.max(-1, Math.min(1, this.player.targetLane + delta)) as Lane;
    this.setTargetLane(next);
  }

  triggerJump(): void {
    if (this.phase !== 'playing') return;
    if (!this.player.isJumping || this.coyoteTimerMs > 0) {
      this.player.isJumping = true;
      this.player.vy = GAME_CONSTANTS.JUMP_VELOCITY;
      this.coyoteTimerMs = 0;
      this.player.isDucking = false;
      this.player.duckTimerMs = 0;
      this.audio.playJump();
    }
  }

  triggerTimedDuck(): void {
    if (this.phase !== 'playing') return;
    if (!this.player.isDucking) {
      this.audio.playDuck();
    }
    this.player.isDucking = true;
    this.player.duckTimerMs = GAME_CONSTANTS.DUCK_DURATION_MS;
    if (this.player.isJumping && this.player.vy > -18) {
      this.player.vy = -24;
    }
  }

  setPoseDuck(ducking: boolean): void {
    if (this.phase !== 'playing') {
      this.player.duckHoldFromPose = false;
      this.player.isDucking = false;
      return;
    }
    if (ducking && !this.player.duckHoldFromPose) {
      this.audio.playDuck();
      if (this.player.isJumping && this.player.vy > -18) {
        this.player.vy = -24;
      }
    }
    this.player.duckHoldFromPose = ducking;
    if (ducking) {
      this.player.isDucking = true;
      this.player.duckTimerMs = 0;
    } else if (this.player.duckTimerMs <= 0) {
      this.player.isDucking = false;
    }
  }

  // --- Main Fixed-Safe Update Step ---

  step(dtSec: number): void {
    const dt = Math.min(dtSec, 0.05);
    this.timeSec += dt;

    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.6);
    this.coinFlash = Math.max(0, this.coinFlash - dt * 3.5);
    this.camShake = Math.max(0, this.camShake - dt * 4.5);

    if (this.phase === 'title' || this.phase === 'calibrating') {
      this.player.runCycle += dt * 7;
      this.distance += dt * 8;
      return;
    }

    if (this.phase === 'countdown') {
      this.player.runCycle += dt * 9;
      this.distance += dt * 10;
      const targetX = this.player.targetLane * GAME_CONSTANTS.LANE_WIDTH;
      this.player.x += (targetX - this.player.x) * Math.min(1, dt * 20);

      this.countdownMs -= dt * 1000;
      const num = Math.ceil(this.countdownMs / 1000);
      if (num < this.lastCountdownBeep && num >= 1) {
        this.lastCountdownBeep = num;
        this.audio.playCountdown(false);
      }
      if (this.countdownMs <= 0) {
        this.audio.playCountdown(true);
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    const preset = DIFFICULTY_PRESETS[this.tuning.difficulty];
    this.speed = Math.min(preset.maxSpeed, this.speed + preset.rampPerSec * dt);
    const dz = this.speed * dt;
    this.distance += dz;
    this.score += dz * 1.4;

    if (this.combo > 0) {
      this.comboTimerMs -= dt * 1000;
      if (this.comboTimerMs <= 0) {
        this.combo = 0;
      }
    }

    // Snappier lateral lane response (reduced visual input lag)
    const targetX = this.player.targetLane * GAME_CONSTANTS.LANE_WIDTH;
    const dx = targetX - this.player.x;
    this.player.x += dx * Math.min(1, dt * 24);
    this.player.laneTilt = Math.max(-0.35, Math.min(0.35, -dx * 0.14));

    // Advance obstacles first so surface height (ramps + train roofs) is exact
    for (const obs of this.obstacles) {
      obs.z += dz;
    }

    const wasElevated = this.player.onTrain || this.player.onTunnel;
    const { supportY, onTrain, onTunnel } = this.computeSupportSurface();
    this.player.onTrain = onTrain;
    this.player.onTunnel = onTunnel;

    if (this.coyoteTimerMs > 0) {
      this.coyoteTimerMs = Math.max(0, this.coyoteTimerMs - dt * 1000);
    }

    if (this.player.isJumping) {
      this.player.y += this.player.vy * dt;
      this.player.vy -= GAME_CONSTANTS.GRAVITY * dt;
      if (this.player.y <= supportY && this.player.vy <= 0) {
        this.player.y = supportY;
        this.player.vy = 0;
        this.player.isJumping = false;
      }
    } else if (supportY > this.player.y) {
      this.player.y = supportY;
      this.player.vy = 0;
    } else if (this.player.y > supportY + 0.05) {
      // Walked off the back/side of a train or tunnel roof -> grant 150ms coyote-time!
      this.player.isJumping = true;
      this.player.vy = 0;
      if (wasElevated) {
        this.coyoteTimerMs = 150;
      }
    } else {
      this.player.y = supportY;
    }

    // Advance or spawn a flat-roofed Subway Tunnel with an approach ramped train & rooftop coin jackpot
    if (this.tunnelZ !== null) {
      this.tunnelZ += dz;
      if (this.tunnelZ > 42) {
        this.tunnelZ = null;
        this.nextTunnelDist = this.distance + 115 + Math.random() * 55;
      }
    } else if (this.distance >= this.nextTunnelDist) {
      this.spawnTunnelWithApproach();
    }

    // Duck timer
    if (this.player.duckTimerMs > 0) {
      this.player.duckTimerMs -= dt * 1000;
      if (this.player.duckTimerMs <= 0 && !this.player.duckHoldFromPose) {
        this.player.isDucking = false;
      }
    }

    if (this.player.invulnMs > 0) {
      this.player.invulnMs = Math.max(0, this.player.invulnMs - dt * 1000);
    }

    this.player.runCycle += dt * (this.speed * 0.52);

    // Check collisions against obstacles
    for (const obs of this.obstacles) {
      if (!obs.hit) {
        this.checkObstacleCollision(obs);
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z - o.length * 0.5 < GAME_CONSTANTS.DESPAWN_Z);

    // Spawn waves
    this.distanceUntilNextWave -= dz;
    if (this.distanceUntilNextWave <= 0) {
      const wave = this.spawner.spawnWave(GAME_CONSTANTS.SPAWN_Z, this.speed);
      this.obstacles.push(...wave.obstacles);
      this.coins.push(...wave.coins);
      const speedBonusGap = (this.speed - preset.startSpeed) * 0.65;
      this.distanceUntilNextWave = preset.minWaveGap + wave.waveDepth + speedBonusGap;
    }

    // Advance coins & collect
    for (const coin of this.coins) {
      coin.z += dz;
      if (!coin.collected) {
        this.checkCoinPickup(coin);
      }
    }
    this.coins = this.coins.filter((c) => !c.collected && c.z < GAME_CONSTANTS.DESPAWN_Z);

    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      saveBestScore(this.bestScore);
    }
  }

  private spawnTunnelWithApproach(): void {
    const tunnelHalf = GAME_CONSTANTS.TUNNEL_LENGTH * 0.5;
    this.tunnelZ = -134; // Tunnel front portal at z = -112
    const tunnelFrontZ = this.tunnelZ + tunnelHalf;

    // Spawn a ramped approach train leading right up to the tunnel entrance so you can
    // ride up the ramp onto the train and jump cleanly onto the flat tunnel roof!
    const approachLane = ([-1, 0, 1] as Lane[])[Math.floor(Math.random() * 3)];
    const trainLen = 11.5;
    const trainZ = tunnelFrontZ + trainLen * 0.5 + 2.4;
    const rampZ = trainZ + trainLen * 0.5 + GAME_CONSTANTS.RAMP_LENGTH * 0.5;

    this.obstacles.push(
      {
        id: this.tunnelCoinSeq++,
        kind: 'ramp',
        lane: approachLane,
        z: rampZ,
        length: GAME_CONSTANTS.RAMP_LENGTH,
        passed: false,
        hit: false,
        colorIndex: 0,
      },
      {
        id: this.tunnelCoinSeq++,
        kind: 'train',
        lane: approachLane,
        z: trainZ,
        length: trainLen,
        passed: false,
        hit: false,
        colorIndex: Math.floor(Math.random() * 3),
      }
    );

    // Bonus coin trail running right along the flat tunnel roof!
    const roofCoinY = GAME_CONSTANTS.TUNNEL_ROOF_Y + 0.95;
    for (let i = 0; i < 10; i++) {
      this.coins.push({
        id: this.tunnelCoinSeq++,
        lane: approachLane,
        z: tunnelFrontZ - 3 - i * 3.8,
        y: roofCoinY,
        collected: false,
      });
    }

    // Push next normal wave back so it doesn't overlap the approach train
    this.distanceUntilNextWave = Math.max(this.distanceUntilNextWave, 26);
  }

  private computeSupportSurface(): { supportY: number; onTrain: boolean; onTunnel: boolean } {
    let supportY = 0;
    let onTrain = false;
    let onTunnel = false;
    const laneTol = GAME_CONSTANTS.LANE_WIDTH * 0.44;
    const maxRampStepUp = 1.05;

    // 1. Check flat Subway Tunnel roof (reachable ONLY by jumping from a train roof!)
    if (this.tunnelZ !== null) {
      const tunnelHalf = GAME_CONSTANTS.TUNNEL_LENGTH * 0.5;
      const tFront = this.tunnelZ + tunnelHalf;
      const tBack = this.tunnelZ - tunnelHalf;
      if (0 <= tFront + 0.55 && 0 >= tBack - 0.55) {
        if (this.player.y >= GAME_CONSTANTS.TUNNEL_ROOF_Y - 0.65) {
          supportY = GAME_CONSTANTS.TUNNEL_ROOF_Y;
          onTunnel = true;
        }
      }
    }

    // 2. Check ramps & train roofs
    for (const obs of this.obstacles) {
      if (obs.hit) continue;
      const laneCenterX = obs.lane * GAME_CONSTANTS.LANE_WIDTH;
      if (Math.abs(this.player.x - laneCenterX) > laneTol) continue;

      const halfLen = obs.length * 0.5;
      const frontZ = obs.z + halfLen;
      const backZ = obs.z - halfLen;

      if (obs.kind === 'ramp') {
        if (0 <= frontZ + 0.35 && 0 >= backZ - 0.55) {
          const progress = Math.max(0, Math.min(1, (frontZ - 0) / obs.length));
          const rampY = progress * GAME_CONSTANTS.TRAIN_ROOF_Y;
          if (rampY <= this.player.y + maxRampStepUp && rampY > supportY) {
            supportY = rampY;
            onTrain = progress > 0.3;
          }
        }
      } else if (obs.kind === 'train') {
        if (0 <= frontZ + 0.45 && 0 >= backZ - 0.45) {
          // Strict height check: ground jump peaks at 2.09m (< 2.83m), so you MUST take a ramp
          // or jump from another train to land on a train roof!
          if (this.player.y >= GAME_CONSTANTS.TRAIN_ROOF_Y - 0.55) {
            if (GAME_CONSTANTS.TRAIN_ROOF_Y > supportY) {
              supportY = GAME_CONSTANTS.TRAIN_ROOF_Y;
              onTrain = true;
            }
          }
        }
      }
    }

    return { supportY, onTrain, onTunnel };
  }

  private checkObstacleCollision(obs: ObstacleEntity): void {
    // Running on top of the flat tunnel roof clears all ground/track obstacles underneath
    if (this.player.y >= GAME_CONSTANTS.TUNNEL_ROOF_Y - 0.5) return;

    const laneCenterX = obs.lane * GAME_CONSTANTS.LANE_WIDTH;
    const lateralDist = Math.abs(this.player.x - laneCenterX);
    if (lateralDist > GAME_CONSTANTS.LANE_WIDTH * 0.36) return;

    const halfLen = obs.length * 0.5;
    const obsFront = obs.z + halfLen;
    const obsBack = obs.z - halfLen;
    const playerHalfDepth = 0.42;

    if (obsFront < -playerHalfDepth || obsBack > playerHalfDepth) return;

    if (obs.kind === 'ramp') {
      const progress = Math.max(0, Math.min(1, (obsFront - 0) / obs.length));
      const rampY = progress * GAME_CONSTANTS.TRAIN_ROOF_Y;
      if (rampY <= this.player.y + 1.05) return;
    } else if (obs.kind === 'low_barrier') {
      if (this.player.y >= 0.85) return;
    } else if (obs.kind === 'overhead_sign') {
      if (this.player.isDucking || this.player.y >= 2.8) return;
    } else if (obs.kind === 'train') {
      if (this.player.y >= GAME_CONSTANTS.TRAIN_ROOF_Y - 0.55) return;
    }

    if (this.player.invulnMs > 0) return;

    obs.hit = true;
    this.hitFlash = 1;
    this.camShake = 1;
    this.hitEventSeq += 1;
    this.combo = 0;
    this.audio.playHit();

    if (this.tuning.practiceMode) {
      this.player.invulnMs = GAME_CONSTANTS.INVULN_DURATION_MS;
      return;
    }

    this.hearts -= 1;
    if (this.hearts <= 0) {
      this.hearts = 0;
      saveBestScore(this.bestScore);
      this.bankRunCoins();
      this.audio.playGameOver();
      this.setPhase('gameover');
    } else {
      this.player.invulnMs = GAME_CONSTANTS.INVULN_DURATION_MS;
    }
  }

  private checkCoinPickup(coin: CoinEntity): void {
    const coinX = coin.lane * GAME_CONSTANTS.LANE_WIDTH;
    const dx = Math.abs(this.player.x - coinX);
    const dz = Math.abs(coin.z - GAME_CONSTANTS.PLAYER_Z);
    const playerCenterY = this.player.y + (this.player.isDucking ? 0.55 : 1.05);
    const dy = Math.abs(playerCenterY - coin.y);

    if (dx < 1.2 && dz < 1.3 && dy < 1.45) {
      coin.collected = true;
      this.coinsCollected += 1;
      this.combo += 1;
      this.comboTimerMs = 2600;
      this.score += 15 + Math.min(this.combo, 10) * 2;
      this.coinFlash = 1;
      this.audio.playCoin(this.combo);
    }
  }

  getSnapshot(): FrameSnapshot {
    const countdownValue = this.phase === 'countdown' ? Math.max(1, Math.ceil(this.countdownMs / 1000)) : 0;
    const liveTotalCoins = this.shopProfile.totalCoins + (this.coinsCollected - this.coinsBankedThisRun);

    return {
      phase: this.phase,
      theme: this.tuning.theme,
      skinId: this.shopProfile.equippedSkin,
      deathEffectId: this.shopProfile.equippedEffect,
      ownedBuildings: this.shopProfile.ownedBuildings,
      runSeed: this.runSeed,
      hitEventSeq: this.hitEventSeq,
      timeSec: this.timeSec,
      speed: Math.round(this.speed * 10) / 10,
      distance: Math.round(this.distance * 10) / 10,
      tunnelZ: this.tunnelZ !== null ? Math.round(this.tunnelZ * 100) / 100 : null,
      score: Math.floor(this.score),
      coinsCollected: this.coinsCollected,
      totalCoins: liveTotalCoins,
      bestScore: this.bestScore,
      hearts: this.hearts,
      maxHearts: GAME_CONSTANTS.MAX_HEARTS,
      practiceMode: this.tuning.practiceMode,
      combo: this.combo,
      hitFlash: Math.round(this.hitFlash * 100) / 100,
      coinFlash: Math.round(this.coinFlash * 100) / 100,
      camShake: Math.round(this.camShake * 100) / 100,
      calProgress: Math.round(this.calProgress * 100) / 100,
      countdownValue,
      player: {
        x: Math.round(this.player.x * 1000) / 1000,
        y: Math.round(this.player.y * 1000) / 1000,
        targetLane: this.player.targetLane,
        isJumping: this.player.isJumping,
        isDucking: this.player.isDucking,
        onTrain: this.player.onTrain,
        onTunnel: this.player.onTunnel,
        invuln: this.player.invulnMs > 0,
        runCycle: Math.round(this.player.runCycle * 100) / 100,
        laneTilt: Math.round(this.player.laneTilt * 1000) / 1000,
      },
      obstacles: this.obstacles.map((o) => ({
        id: o.id,
        k: KIND_CODE[o.kind],
        l: o.lane,
        z: Math.round(o.z * 100) / 100,
        len: o.length,
        c: o.colorIndex,
      })),
      coins: this.coins.map((c) => ({
        id: c.id,
        l: c.lane,
        z: Math.round(c.z * 100) / 100,
        y: Math.round(c.y * 100) / 100,
      })),
    };
  }
}
