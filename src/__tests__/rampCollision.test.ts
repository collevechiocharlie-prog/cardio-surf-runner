import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, GAME_CONSTANTS } from '../config/defaults';
import { SoundEngine } from '../game/audio';
import { GameEngine } from '../game/gameEngine';
import type { ObstacleEntity } from '../game/types';

function injectObstacles(engine: GameEngine, obstacles: ObstacleEntity[]): void {
  (engine as unknown as { obstacles: ObstacleEntity[] }).obstacles = obstacles;
}

describe('Ramp & Train Rooftop Physics', () => {
  it('climbs smoothly onto a train roof when entering a ramp from the front', () => {
    const audio = new SoundEngine();
    audio.setEnabled(false);
    const engine = new GameEngine({ ...DEFAULT_TUNING, soundEnabled: false }, audio);
    engine.startImmediately();

    const rampLen = GAME_CONSTANTS.RAMP_LENGTH;
    const trainLen = 11.5;
    // Place ramp front lip just ahead of player (z = -0.2), train right behind it
    const rampZ = -rampLen * 0.5 - 0.2;
    const trainZ = rampZ - rampLen * 0.5 - trainLen * 0.5;

    injectObstacles(engine, [
      { id: 1, kind: 'ramp', lane: 0, z: rampZ, length: rampLen, passed: false, hit: false, colorIndex: 0 },
      { id: 2, kind: 'train', lane: 0, z: trainZ, length: trainLen, passed: false, hit: false, colorIndex: 0 },
    ]);

    // Step forward through the entire ramp and onto the train roof
    for (let i = 0; i < 35; i++) {
      engine.step(0.02);
    }

    const snap = engine.getSnapshot();
    expect(snap.hearts).toBe(GAME_CONSTANTS.MAX_HEARTS);
    expect(snap.player.onTrain).toBe(true);
    expect(snap.player.y).toBeCloseTo(GAME_CONSTANTS.TRAIN_ROOF_Y, 1);
  });

  it('registers a side hit and does NOT teleport to roof when swapping late into the tall side of a ramp', () => {
    const audio = new SoundEngine();
    audio.setEnabled(false);
    const engine = new GameEngine({ ...DEFAULT_TUNING, soundEnabled: false }, audio);
    engine.startImmediately();

    const rampLen = GAME_CONSTANTS.RAMP_LENGTH;
    // Place a ramp in lane 0 such that z=0 is already 80% up the ramp (~2.7m high!)
    // frontZ = rampZ + 3.2; want (frontZ - 0) / 6.4 = 0.8 => frontZ = 5.12 => rampZ = 1.92
    const rampZ = 1.92;
    injectObstacles(engine, [
      { id: 10, kind: 'ramp', lane: 0, z: rampZ, length: rampLen, passed: false, hit: false, colorIndex: 0 },
    ]);

    // Player starts at ground level (y = 0) right inside the tall back section of the ramp
    engine.step(0.016);

    const snap = engine.getSnapshot();
    expect(snap.player.y).toBeLessThan(0.5);
    expect(snap.player.onTrain).toBe(false);
    expect(snap.hearts).toBe(GAME_CONSTANTS.MAX_HEARTS - 1);
  });

  it('prevents jumping onto a train directly from ground level', () => {
    const audio = new SoundEngine();
    audio.setEnabled(false);
    const engine = new GameEngine({ ...DEFAULT_TUNING, soundEnabled: false }, audio);
    engine.startImmediately();

    // Place a train just ahead of the player with no ramp
    injectObstacles(engine, [
      { id: 20, kind: 'train', lane: 0, z: -10.5, length: 11.5, passed: false, hit: false, colorIndex: 0 },
    ]);

    // Jump from ground level right as the train arrives
    engine.triggerJump();
    let maxY = 0;
    for (let i = 0; i < 35; i++) {
      engine.step(0.016);
      maxY = Math.max(maxY, engine.getSnapshot().player.y);
    }

    const snap = engine.getSnapshot();
    // Peak ground jump is ~2.09m, well below the 3.38m train roof
    expect(maxY).toBeLessThan(2.3);
    expect(snap.player.onTrain).toBe(false);
    expect(snap.hearts).toBe(GAME_CONSTANTS.MAX_HEARTS - 1);
  });

  it('allows jumping from on top of a train onto the flat subway tunnel roof', () => {
    const audio = new SoundEngine();
    audio.setEnabled(false);
    const engine = new GameEngine({ ...DEFAULT_TUNING, soundEnabled: false }, audio);
    engine.startImmediately();

    // Put player on top of a train right before a flat-roofed tunnel
    const internal = engine as unknown as {
      player: { y: number; onTrain: boolean };
      tunnelZ: number | null;
    };
    internal.player.y = GAME_CONSTANTS.TRAIN_ROOF_Y;
    internal.player.onTrain = true;
    internal.tunnelZ = -(GAME_CONSTANTS.TUNNEL_LENGTH * 0.5) - 6.0; // Front edge at z = -6.0

    injectObstacles(engine, [
      { id: 30, kind: 'train', lane: 0, z: -2.0, length: 11.5, passed: false, hit: false, colorIndex: 0 },
    ]);

    // Jump off the train roof toward the flat tunnel roof
    engine.triggerJump();
    for (let i = 0; i < 45; i++) {
      engine.step(0.016);
    }

    const snap = engine.getSnapshot();
    expect(snap.player.onTunnel).toBe(true);
    expect(snap.player.y).toBeCloseTo(GAME_CONSTANTS.TUNNEL_ROOF_Y, 1);
    expect(snap.hearts).toBe(GAME_CONSTANTS.MAX_HEARTS);
  });
});
