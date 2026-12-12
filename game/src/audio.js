// Tiny synthesized soundscape: no audio files, just WebAudio oscillators.
// A soft step, a seed chime, a thorn sting and a gate fanfare.

export class LanternAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  ensure() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      this.context = new AudioCtor();
    }
    if (this.context.state === "suspended") this.context.resume();
    return this.context;
  }

  tone({ freq, endFreq, type = "sine", seconds = 0.15, gain = 0.08, delay = 0 }) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  step(hurrying) {
    this.tone({ freq: hurrying ? 190 : 150, endFreq: 95, type: "triangle", seconds: 0.07, gain: 0.025 });
  }

  bump() {
    this.tone({ freq: 82, endFreq: 55, type: "square", seconds: 0.09, gain: 0.03 });
  }

  seed(count) {
    const base = 660 + count * 90;
    this.tone({ freq: base, type: "sine", seconds: 0.22, gain: 0.09 });
    this.tone({ freq: base * 1.5, type: "sine", seconds: 0.3, gain: 0.07, delay: 0.07 });
  }

  oil() {
    this.tone({ freq: 420, endFreq: 720, type: "triangle", seconds: 0.2, gain: 0.07 });
  }

  thorn() {
    this.tone({ freq: 320, endFreq: 90, type: "sawtooth", seconds: 0.28, gain: 0.06 });
  }

  gateOpen() {
    [523, 659, 784].forEach((freq, i) =>
      this.tone({ freq, type: "triangle", seconds: 0.35, gain: 0.08, delay: i * 0.11 }),
    );
  }

  locked() {
    this.tone({ freq: 140, type: "square", seconds: 0.12, gain: 0.05 });
    this.tone({ freq: 140, type: "square", seconds: 0.12, gain: 0.05, delay: 0.16 });
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((freq, i) =>
      this.tone({ freq, type: "triangle", seconds: 0.5, gain: 0.09, delay: i * 0.14 }),
    );
    this.tone({ freq: 1319, type: "sine", seconds: 0.8, gain: 0.07, delay: 0.6 });
  }
}
