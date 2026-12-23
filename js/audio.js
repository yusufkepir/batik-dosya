// BATIK DOSYA — Prosedürel Web Audio DSP Ses Motoru
// Harici ses dosyasına ihtiyaç duymadan gerçek zamanlı hidrofon, sonar, hidrolik ve noir ses sentezi

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.initialized = false;
    this.ambientTimer = null;
    this.thrusterGain = null;
    this.thrusterOsc = null;
    this.scannerGain = null;
    this.scannerOsc = null;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;

    // Subtle master compressor for cinematic punch
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);

    this.initialized = true;
    this._startOceanAmbience();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.08);
    }
  }

  _startOceanAmbience() {
    const ctx = this.ctx;
    // 1. Deep abyssal brown-noise current
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 1.4;

    // Slow LFO modulating ocean current swell
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const ambGain = ctx.createGain();
    ambGain.gain.value = 0.24;

    noise.connect(filter);
    filter.connect(ambGain);
    ambGain.connect(this.master);
    noise.start();

    // 2. Sub-bass pressure hum (46Hz + 69Hz)
    [46, 69].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.07 : 0.035;
      osc.connect(g);
      g.connect(this.master);
      osc.start();
    });

    // 3. Periodic distant metallic hull creaks / abyssal echoes
    this.ambientTimer = setInterval(() => {
      if (!this.initialized || this.muted || this.ctx.state !== 'running') return;
      if (Math.random() < 0.55) this._playDistantHullCreak();
    }, 9500);

    // 4. Continuous ROV Thruster Motor (gain controlled dynamically by speed)
    const tOsc = ctx.createOscillator();
    const tFilt = ctx.createBiquadFilter();
    const tGain = ctx.createGain();
    tOsc.type = 'sawtooth';
    tOsc.frequency.value = 54;
    tFilt.type = 'lowpass';
    tFilt.frequency.value = 160;
    tGain.gain.value = 0.0001;
    tOsc.connect(tFilt);
    tFilt.connect(tGain);
    tGain.connect(this.master);
    tOsc.start();
    this.thrusterOsc = tOsc;
    this.thrusterGain = tGain;

    // 5. Continuous Forensic Laser Scanner Hum (gain controlled while scanning)
    const sOsc = ctx.createOscillator();
    const sFilt = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    sOsc.type = 'triangle';
    sOsc.frequency.value = 520;
    sFilt.type = 'bandpass';
    sFilt.frequency.value = 880;
    sFilt.Q.value = 4.5;
    sGain.gain.value = 0.0001;
    sOsc.connect(sFilt);
    sFilt.connect(sGain);
    sGain.connect(this.master);
    sOsc.start();
    this.scannerOsc = sOsc;
    this.scannerGain = sGain;
  }

  setThrusterLevel(speedNorm) {
    if (!this.initialized || !this.thrusterGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const level = this.muted ? 0.0001 : Math.max(0.0001, Math.min(0.16, speedNorm * 0.14));
    this.thrusterGain.gain.setTargetAtTime(level, now, 0.08);
    this.thrusterOsc.frequency.setTargetAtTime(48 + speedNorm * 44, now, 0.08);
  }

  setScannerActive(active, progress = 0) {
    if (!this.initialized || !this.scannerGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const level = !active || this.muted ? 0.0001 : 0.11;
    this.scannerGain.gain.setTargetAtTime(level, now, 0.06);
    if (active) {
      this.scannerOsc.frequency.setTargetAtTime(460 + progress * 480, now, 0.08);
    }
  }

  playCockpitSwitch(entering) {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 220 : 440, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 520 : 180, now + 0.22);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  _playDistantHullCreak() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filt = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    const startFreq = 75 + Math.random() * 45;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.62, now + 2.6);

    filt.type = 'bandpass';
    filt.frequency.value = 240;
    filt.Q.value = 6;

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    osc.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 2.9);
  }

  playSonarPing() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Main ping + 3 underwater slapback echoes
    const echoes = [
      { delay: 0, gain: 0.28, freq: 1320, decay: 1.6 },
      { delay: 0.42, gain: 0.13, freq: 1312, decay: 1.2 },
      { delay: 0.92, gain: 0.06, freq: 1300, decay: 1.0 },
      { delay: 1.48, gain: 0.025, freq: 1290, decay: 0.8 }
    ];

    echoes.forEach((e) => {
      const t = now + e.delay;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      const filt = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(e.freq, t);
      osc.frequency.exponentialRampToValueAtTime(e.freq * 0.985, t + e.decay);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(e.freq * 2.003, t);

      filt.type = 'lowpass';
      filt.frequency.value = 2600 - e.delay * 900;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(e.gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + e.decay);

      osc.connect(filt);
      osc2.connect(filt);
      filt.connect(g);
      g.connect(this.master);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + e.decay + 0.05);
      osc2.stop(t + e.decay + 0.05);
    });
  }

  playBuild() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Heavy hydraulic thud
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.4);

    // Pressurized metallic lock + bubble hiss
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.35, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(900, now);
    filt.frequency.exponentialRampToValueAtTime(320, now + 0.3);
    const ng = ctx.createGain();
    ng.gain.value = 0.22;
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.master);
    src.start(now + 0.05);
  }

  playEvidenceFound() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Noir minor-9th arpeggio chord (D3, F3, A3, C4, E4)
    const freqs = [146.83, 174.61, 220.0, 261.63, 329.63];
    freqs.forEach((f, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 2.3);
    });
  }

  playDeductionSolved() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Dramatic brass-like noir resolution
    const chord = [130.81, 196.0, 246.94, 293.66, 392.0];
    chord.forEach((f, i) => {
      const t = now + i * 0.05;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(400, t);
      filt.frequency.linearRampToValueAtTime(1600, t + 0.4);
      filt.frequency.exponentialRampToValueAtTime(300, t + 2.5);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 2.7);
    });
  }

  playClick() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playWarning() {
    this.init();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(340, t + 0.16);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }
}
