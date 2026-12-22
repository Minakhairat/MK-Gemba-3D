/**
 * Procedural Web Audio API Tactical SFX Engine.
 * Zero external audio files needed — instant offline PWA compatibility.
 */
class TacticalAudioEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playLaserScan() {
    this.playTone(920, 0.09, 'sawtooth', 0.05, 1480);
    setTimeout(() => this.playTone(1560, 0.07, 'sine', 0.05), 70);
  }

  playToolSwitch() {
    this.playTone(320, 0.05, 'triangle', 0.06, 540);
  }

  playStopwatchTick() {
    this.playTone(1240, 0.04, 'square', 0.045, 980);
  }

  playRedTagFire() {
    this.playTone(210, 0.08, 'sawtooth', 0.09, 95);
    setTimeout(() => this.playTone(760, 0.09, 'triangle', 0.06, 1120), 65);
  }

  playKaizenInstall() {
    this.playTone(440, 0.1, 'triangle', 0.07, 554);
    setTimeout(() => this.playTone(554, 0.1, 'triangle', 0.07, 659), 100);
    setTimeout(() => this.playTone(880, 0.22, 'sine', 0.08), 200);
  }

  playRadioSquelch() {
    this.playTone(1850, 0.045, 'square', 0.035, 1200);
    setTimeout(() => this.playTone(1400, 0.055, 'sine', 0.035), 55);
  }

  playAlertError() {
    this.playTone(240, 0.14, 'sawtooth', 0.07, 175);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.08), idx * 110);
    });
  }
}

export const tacticalAudio = new TacticalAudioEngine();
