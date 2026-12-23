/**
 * Juicy Procedural Web Audio API Arcade + Industrial SFX Engine.
 * Zero external audio files — instant offline PWA soundscape.
 */
class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.08,
    endFreq?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playCashDing(combo = 1) {
    const boost = Math.min(1.6, 1 + (combo - 1) * 0.08);
    this.tone(880 * boost, 0.08, 'triangle', 0.08);
    this.tone(1320 * boost, 0.14, 'sine', 0.09, undefined, 0.06);
  }

  playZapClean(combo = 1) {
    const boost = Math.min(1.5, 1 + (combo - 1) * 0.07);
    this.tone(360 * boost, 0.08, 'sawtooth', 0.07, 980 * boost);
    this.tone(1180 * boost, 0.09, 'triangle', 0.06, undefined, 0.05);
  }

  playDefectIntercept() {
    this.tone(620, 0.06, 'square', 0.06, 940);
    this.tone(1240, 0.11, 'triangle', 0.08, undefined, 0.055);
  }

  playFinePenalty() {
    this.tone(240, 0.18, 'sawtooth', 0.1, 120);
    this.tone(160, 0.22, 'sawtooth', 0.09, 90, 0.12);
  }

  playJamAlarm() {
    this.tone(520, 0.09, 'square', 0.05, 420);
    this.tone(520, 0.09, 'square', 0.05, 420, 0.12);
  }

  playBoltSnap(step: number) {
    const f = 440 + step * 95;
    this.tone(f, 0.06, 'triangle', 0.08, f * 1.35);
  }

  playUpgradeBuy() {
    this.tone(440, 0.09, 'triangle', 0.08);
    this.tone(554, 0.09, 'triangle', 0.08, undefined, 0.08);
    this.tone(659, 0.12, 'triangle', 0.08, undefined, 0.16);
    this.tone(880, 0.22, 'sine', 0.1, undefined, 0.24);
  }

  playClick() {
    this.tone(520, 0.04, 'triangle', 0.05, 680);
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
      this.tone(n, 0.22, 'triangle', 0.09, undefined, idx * 95);
    });
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
