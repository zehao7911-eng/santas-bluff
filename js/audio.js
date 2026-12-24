export class BluffAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambienceTimer = null;
    this.ambStep = 0;
    this.ambStarted = false;
    this.highTension = false;
  }

  setTensionMode(urgent) {
    if (this.highTension === urgent) return;
    this.highTension = urgent;
    if (this.ambStarted) {
      if (this.ambienceTimer) clearInterval(this.ambienceTimer);
      this._scheduleAmbienceLoop();
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.66;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  startParlorAmbience() {
    if (this.ambStarted) return;
    this.ensureContext();
    this.ambStarted = true;
    this._scheduleAmbienceLoop();
  }

  _scheduleAmbienceLoop() {
    const bassNotes = [196.0, 233.08, 293.66, 233.08, 174.61, 220.0, 261.63, 220.0];
    const intervalMs = this.highTension ? 330 : 460;
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const step = this.ambStep++;
      this._tone(step % 2 === 0 ? (this.highTension ? 1320 : 1180) : 940, 0, 0.025, this.highTension ? 0.026 : 0.018, 'triangle');
      if (step % 2 === 0) {
        const f = bassNotes[(step / 2) % bassNotes.length];
        this._tone(f, 0, 0.30, this.highTension ? 0.048 : 0.036, 'sine');
      }
      if (this.highTension && step % 4 === 0) {
        this._tone(78, 0, 0.14, 0.075, 'sine', 48);
      }
    }, intervalMs);
  }

  playMemorizeCues(niceCount, bombCount) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < niceCount; i++) {
      this._tone(880 + i * 110, i * 0.11, 0.22, 0.11, 'triangle');
    }
    const offset = niceCount * 0.11 + 0.08;
    for (let j = 0; j < bombCount; j++) {
      this._tone(165 - j * 14, offset + j * 0.12, 0.22, 0.13, 'sawtooth', 95);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.66, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  _tone(freq, offset, dur = 0.25, vol = 0.2, type = 'triangle', freqEnd = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + offset;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  _noise(offset, dur, vol, bandFreq, q = 1.2) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + offset;
    const len = Math.max(64, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = bandFreq;
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  playCarouselTick(pitchBoost = 1) {
    this._tone(740 * pitchBoost, 0, 0.045, 0.14, 'triangle', 420 * pitchBoost);
  }

  playLidSnap() {
    this._tone(260, 0, 0.08, 0.18, 'triangle', 120);
    this._noise(0, 0.07, 0.14, 1400, 1.6);
  }

  playSuspenseHeart() {
    this._tone(110, 0, 0.14, 0.22, 'sine', 62);
    this._tone(92, 0.16, 0.14, 0.16, 'sine', 54);
  }

  playNiceGift(healed = false) {
    const notes = healed ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => {
      this._tone(f, i * 0.055, 0.42, 0.20, 'triangle');
      this._tone(f * 2, i * 0.055, 0.34, 0.08, 'sine');
    });
  }

  playCoalBlast(isDouble = false) {
    // Punchy comic cartoon KA-BOOM + soot fizz + rattling wooden spring!
    this._tone(isDouble ? 135 : 155, 0, 0.46, isDouble ? 0.42 : 0.34, 'sawtooth', 32);
    this._noise(0, 0.52, isDouble ? 0.44 : 0.34, 480, 0.7);
    this._noise(0.04, 0.36, 0.22, 2200, 1.4);
    // Comical loose-hat spring boing!
    this._tone(280, 0.12, 0.28, 0.16, 'triangle', 620);
    this._tone(420, 0.22, 0.24, 0.12, 'sine', 180);
  }

  playGlassShatter() {
    [1850, 2320, 2890, 3420, 2110].forEach((f, i) => {
      this._tone(f, i * 0.028, 0.14, 0.11, 'sine', f * 0.85);
    });
    this._noise(0, 0.18, 0.18, 3800, 1.8);
  }

  playDealerClack(happy = true) {
    // Expressive wooden Nutcracker jaw clack-clack-clack!
    const pitches = happy ? [420, 520, 480, 600] : [320, 260, 210];
    pitches.forEach((f, i) => {
      this._tone(f, i * 0.085, 0.065, 0.16, 'square', f * 0.72);
    });
  }

  playXRay() {
    this._tone(680, 0, 0.45, 0.14, 'sine', 1360);
    this._tone(1020, 0.06, 0.42, 0.12, 'triangle', 1540);
  }

  playDoubleBow() {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this._tone(f, i * 0.045, 0.28, 0.18, 'triangle');
    });
  }

  playFreeze() {
    this._noise(0, 0.32, 0.20, 3400, 2.2);
    [1567.98, 2093.0, 2637.02].forEach((f, i) => {
      this._tone(f, i * 0.05, 0.45, 0.14, 'sine');
    });
  }

  playEject() {
    this._tone(320, 0, 0.18, 0.18, 'triangle', 860);
    this._noise(0.05, 0.16, 0.15, 1600, 1.4);
  }

  playInvertBell() {
    // Mysterious magical polarity-flip golden handbell resonance!
    [987.77, 1318.51, 1479.98, 1975.53].forEach((f, i) => {
      this._tone(f, i * 0.055, 0.52, 0.18, 'sine');
      this._tone(f * 0.5, i * 0.055, 0.48, 0.10, 'triangle');
    });
  }

  playVictory(playerWon) {
    if (playerWon) {
      const fanfare = [[523.25, 0], [659.25, 0.08], [783.99, 0.16], [1046.5, 0.26], [1318.5, 0.40], [1567.98, 0.54]];
      fanfare.forEach(([f, dt]) => {
        this._tone(f, dt, 0.65, 0.22, 'triangle');
        this._tone(f * 0.5, dt, 0.65, 0.11, 'sine');
      });
    } else {
      const sad = [[392, 0], [369.99, 0.16], [349.23, 0.32], [293.66, 0.48]];
      sad.forEach(([f, dt]) => this._tone(f, dt, 0.55, 0.18, 'sawtooth'));
    }
  }
}
