import {
  DIFFICULTY_PRESETS,
  GAME_CONSTANTS,
  loadBestScore,
  saveBestScore,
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

const KIND_CODE: Record<ObstacleKind, 0 | 1 | 2> = {
  low_barrier: 0,
  overhead_sign: 1,
  train: 2,
};

export interface GameEvents {
  onPhaseChange?: (phase: GamePhase) => void;
}

export class GameEngine {
  private tuning: TuningConfig;
  private readonly audio: SoundEngine;
  private readonly spawner = new WaveSpawner();
  private readonly events: GameEvents;

  private phase: GamePhase = 'title';
  private timeSec = 0;
  private speed = 19;
  private distance = 0;
  private score = 0;
  private coinsCollected = 0;
  private bestScore = loadBestScore();
  private hearts: number = GAME_CONSTANTS.MAX_HEARTS;
  private combo = 0;
  private comboTimerMs = 0;
  private hitFlash = 0;
  private coinFlash = 0;
  private camShake = 0;
  private calProgress = 0;
  private countdownMs = 0;
  private lastCountdownBeep = 4;

  private distanceUntilNextWave = 24;
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];

  private player: PlayerState = this.createInitialPlayer();

  constructor(tuning: TuningConfig, audio: SoundEngine, events: GameEvents = {}) {
    this.tuning = tuning;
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
    };
  }

  updateTuning(tuning: TuningConfig): void {
    this.tuning = tuning;
    this.audio.setEnabled(tuning.soundEnabled);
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
    this.resetRunState();
    this.calProgress = 0;
    this.setPhase('calibrating');
  }

  startCountdown(): void {
    this.resetRunState();
    this.countdownMs = 3000;
    this.lastCountdownBeep = 4;
    this.setPhase('countdown');
  }

  startImmediately(): void {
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
    this.resetRunState();
    this.setPhase('title');
  }

  private resetRunState(): void {
    const preset = DIFFICULTY_PRESETS[this.tuning.difficulty];
    this.speed = preset.startSpeed;
    this.distance = 0;
    this.score = 0;
    this.coinsCollected = 0;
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
    this.distanceUntilNextWave = 26;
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
    if (!this.player.isJumping) {
      this.player.isJumping = true;
      this.player.vy = GAME_CONSTANTS.JUMP_VELOCITY;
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
      // Fast-fall slam when ducking mid-air
      this.player.vy = -22;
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
        this.player.vy = -22;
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

    // Visual decay always updates
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.6);
    this.coinFlash = Math.max(0, this.coinFlash - dt * 3.5);
    this.camShake = Math.max(0, this.camShake - dt * 4.5);

    if (this.phase === 'title' || this.phase === 'calibrating') {
      // Idle scenic cruise animation
      this.player.runCycle += dt * 7;
      this.distance += dt * 8;
      return;
    }

    if (this.phase === 'countdown') {
      this.player.runCycle += dt * 9;
      this.distance += dt * 10;
      const targetX = this.player.targetLane * GAME_CONSTANTS.LANE_WIDTH;
      this.player.x += (targetX - this.player.x) * Math.min(1, dt * 12);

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

    // Combo decay
    if (this.combo > 0) {
      this.comboTimerMs -= dt * 1000;
      if (this.comboTimerMs <= 0) {
        this.combo = 0;
      }
    }

    // Update player lateral motion & lean
    const targetX = this.player.targetLane * GAME_CONSTANTS.LANE_WIDTH;
    const dx = targetX - this.player.x;
    this.player.x += dx * Math.min(1, dt * 15);
    this.player.laneTilt = Math.max(-0.35, Math.min(0.35, -dx * 0.14));

    // Jump physics
    if (this.player.isJumping) {
      this.player.y += this.player.vy * dt;
      this.player.vy -= GAME_CONSTANTS.GRAVITY * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.isJumping = false;
      }
    }

    // Duck timer (for keyboard/swipe; pose hold keeps isDucking active while crouched)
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

    // Spawn waves with speed-scaled reaction spacing
    this.distanceUntilNextWave -= dz;
    if (this.distanceUntilNextWave <= 0) {
      const wave = this.spawner.spawnWave(GAME_CONSTANTS.SPAWN_Z, this.speed);
      this.obstacles.push(...wave.obstacles);
      this.coins.push(...wave.coins);
      const speedBonusGap = (this.speed - preset.startSpeed) * 0.65;
      this.distanceUntilNextWave = preset.minWaveGap + wave.waveDepth + speedBonusGap;
    }

    // Advance obstacles & check forgiving collisions
    for (const obs of this.obstacles) {
      obs.z += dz;
      if (!obs.hit) {
        this.checkObstacleCollision(obs);
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z - o.length * 0.5 < GAME_CONSTANTS.DESPAWN_Z);

    // Advance coins & collect
    for (const coin of this.coins) {
      coin.z += dz;
      if (!coin.collected) {
        this.checkCoinPickup(coin);
      }
    }
    this.coins = this.coins.filter((c) => !c.collected && c.z < GAME_CONSTANTS.DESPAWN_Z);

    // Track best score live
    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      saveBestScore(this.bestScore);
    }
  }

  private checkObstacleCollision(obs: ObstacleEntity): void {
    const laneCenterX = obs.lane * GAME_CONSTANTS.LANE_WIDTH;
    const lateralDist = Math.abs(this.player.x - laneCenterX);
    // Forgiving lateral hitbox (body steps are slightly softer than thumb swipes)
    if (lateralDist > GAME_CONSTANTS.LANE_WIDTH * 0.36) return;

    const halfLen = obs.length * 0.5;
    const obsFront = obs.z + halfLen;
    const obsBack = obs.z - halfLen;
    const playerHalfDepth = 0.42;

    if (obsFront < -playerHalfDepth || obsBack > playerHalfDepth) return;

    // Height clearance checks
    if (obs.kind === 'low_barrier') {
      // Cleared if player jumped above 0.85m
      if (this.player.y >= 0.85) return;
    } else if (obs.kind === 'overhead_sign') {
      // Cleared if player is ducking/squatting
      if (this.player.isDucking) return;
    }
    // Trains cannot be jumped over or ducked under

    if (this.player.invulnMs > 0) return;

    obs.hit = true;
    this.hitFlash = 1;
    this.camShake = 1;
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

    if (dx < 1.15 && dz < 1.25 && dy < 1.35) {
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
    return {
      phase: this.phase,
      timeSec: this.timeSec,
      speed: Math.round(this.speed * 10) / 10,
      distance: Math.round(this.distance * 10) / 10,
      score: Math.floor(this.score),
      coinsCollected: this.coinsCollected,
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
