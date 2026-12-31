export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.16,
    delaySec = 0
  ): void {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playLaneSwitch(): void {
    this.tone(260, 440, 0.08, 'triangle', 0.11);
  }

  playJump(): void {
    this.tone(220, 620, 0.18, 'sine', 0.16);
    this.tone(330, 880, 0.14, 'triangle', 0.08, 0.02);
  }

  playDuck(): void {
    this.tone(320, 130, 0.15, 'triangle', 0.15);
  }

  playCoin(combo: number): void {
    const semitones = Math.min(combo, 12);
    const base = 740 * Math.pow(2, semitones / 12);
    this.tone(base, base * 1.25, 0.09, 'sine', 0.12);
    this.tone(base * 1.5, base * 1.5, 0.12, 'triangle', 0.08, 0.045);
  }

  playHit(): void {
    this.tone(180, 52, 0.28, 'sawtooth', 0.22);
    this.tone(110, 40, 0.3, 'square', 0.14, 0.02);
  }

  playCountdown(go: boolean): void {
    if (go) {
      this.tone(523.25, 523.25, 0.12, 'triangle', 0.18);
      this.tone(659.25, 659.25, 0.12, 'triangle', 0.18, 0.08);
      this.tone(783.99, 1046.5, 0.24, 'triangle', 0.2, 0.16);
    } else {
      this.tone(440, 440, 0.12, 'sine', 0.15);
    }
  }

  playCalibrated(): void {
    this.tone(440, 660, 0.12, 'sine', 0.14);
    this.tone(660, 880, 0.18, 'sine', 0.16, 0.1);
  }

  playGameOver(): void {
    this.tone(392, 349, 0.18, 'sawtooth', 0.16, 0);
    this.tone(349, 293, 0.18, 'sawtooth', 0.16, 0.16);
    this.tone(293, 196, 0.38, 'sawtooth', 0.18, 0.32);
  }
}
