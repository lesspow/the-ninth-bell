// audio.js — the abbey's soundscape, synthesised with WebAudio: rain on
// the roof, a low drone, thunder, footsteps and splashes, a heartbeat
// that quickens as the Listener nears, whispers panned to where it stands,
// the bell for each fuse, and the screech you do not want to hear.
// Everything is generated; the game ships no audio files.

export class AbbeyAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.rainGain = null;
    this.droneGain = null;
    this.heartTimer = 0;
    this.thunderTimer = 9;
  }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startRain();
    this.startDrone();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  noiseBuffer(seconds = 2) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      data[i] = last * 3.2;
    }
    return buffer;
  }

  startRain() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 1400; filter.Q.value = 0.4;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.05;
    src.connect(filter).connect(this.rainGain).connect(this.master);
    src.start();
    // drips inside: short filtered pings at random
    const drip = () => {
      if (!this.ctx) return;
      this.tone(1900 + Math.random() * 900, 0.09, 0.018, 'sine',
        (Math.random() * 2 - 1) * 0.8, 700);
      this.dripTimer = setTimeout(drip, 700 + Math.random() * 3800);
    };
    drip();
  }

  startDrone() {
    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.035;
    this.droneGain.connect(this.master);
    for (const [freq, type, gain] of [[55, 'sine', 1], [55 * 1.5, 'sine', 0.4], [110.7, 'triangle', 0.22]]) {
      const osc = ctx.createOscillator();
      osc.type = type; osc.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = gain;
      osc.connect(g).connect(this.droneGain);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.016;
    lfo.connect(lfoGain).connect(this.droneGain.gain);
    lfo.start();
  }

  tone(freq, seconds, volume, type = 'sine', pan = 0, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + Math.min(0.02, seconds * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    let node = gain;
    if (ctx.createStereoPanner && pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner); node = panner;
    }
    osc.connect(gain);
    node.connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.05);
  }

  noise(seconds, volume, filterFreq, type = 'lowpass', pan = 0, delay = 0, sweepTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.2, seconds));
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    let node = gain;
    if (ctx.createStereoPanner && pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(panner); node = panner;
    }
    src.connect(filter).connect(gain);
    node.connect(this.master);
    src.start(t); src.stop(t + seconds + 0.05);
  }

  // Called every frame with the Listener's distance (Infinity when dormant).
  update(dt, listenerDistance, sanity) {
    if (!this.ctx || this.muted) return;
    this.thunderTimer -= dt;
    if (this.thunderTimer <= 0) {
      this.thunderTimer = 14 + Math.random() * 26;
      this.thunder();
    }
    if (listenerDistance < 11) {
      const urgency = 1 - listenerDistance / 11;
      const interval = 1.05 - urgency * 0.62;
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = interval;
        const vol = 0.12 + urgency * 0.5;
        this.tone(58, 0.16, vol, 'sine', 0, 40);
        this.tone(52, 0.13, vol * 0.7, 'sine', 0, 38, 0.16);
      }
    }
    if (this.droneGain) {
      const target = 0.03 + (1 - sanity / 100) * 0.05;
      this.droneGain.gain.value += (target - this.droneGain.gain.value) * dt * 0.5;
    }
  }

  thunder() {
    this.noise(2.8, 0.16, 120, 'lowpass', (Math.random() * 2 - 1) * 0.4);
    this.noise(1.1, 0.05, 900, 'lowpass', 0, 0.05, 200);
  }

  footstep(running, flooded, crouched) {
    if (flooded) {
      this.noise(0.28, running ? 0.16 : 0.09, 900, 'bandpass', 0, 0, 350);
    } else {
      this.noise(0.11, crouched ? 0.02 : running ? 0.11 : 0.06, 320, 'lowpass');
      this.tone(running ? 74 : 64, 0.09, crouched ? 0.015 : 0.05, 'sine', 0, 46);
    }
  }

  whisper(pan = 0, strength = 1) {
    // formant-ish sweeps of filtered noise, never quite a word
    for (let i = 0; i < 3; i++) {
      const from = 900 + Math.random() * 1600;
      this.noise(0.5 + Math.random() * 0.4, 0.055 * strength, from, 'bandpass',
        pan, i * 0.34, from * (0.5 + Math.random() * 0.9));
    }
  }

  bell(toll = 1) {
    // inharmonic partials of a great bell, struck `toll` times
    for (let i = 0; i < toll; i++) {
      const delay = i * 1.15;
      for (const [mult, vol, dur] of [[1, 0.22, 3.4], [2.02, 0.12, 2.4], [2.74, 0.08, 1.7], [3.76, 0.05, 1.1], [5.4, 0.025, 0.6]]) {
        this.tone(196 * mult, dur, vol, 'sine', 0, null, delay);
      }
      this.noise(0.08, 0.06, 2600, 'bandpass', 0, delay);
    }
  }

  pickup(kind) {
    if (kind === 'fuse') {
      this.tone(880, 0.5, 0.12, 'sine');
      this.tone(1318, 0.7, 0.09, 'sine', 0, null, 0.09);
      this.bell(1);
    } else if (kind === 'oil') {
      this.noise(0.35, 0.1, 700, 'bandpass', 0, 0, 300);
      this.tone(392, 0.3, 0.07, 'triangle', 0, null, 0.05);
    } else {
      this.tone(523, 0.4, 0.09, 'sine');
      this.tone(784, 0.55, 0.08, 'sine', 0, null, 0.1);
    }
  }

  doorCreak() {
    this.tone(140 + Math.random() * 60, 0.7, 0.045, 'sawtooth', 0, 90);
    this.noise(0.5, 0.03, 500, 'bandpass', 0, 0, 240);
  }

  lampClick(on) {
    this.noise(0.05, 0.12, 3200, 'highpass');
    if (on) this.noise(0.4, 0.05, 600, 'bandpass', 0, 0.03, 1200);
  }

  lever() {
    this.noise(0.12, 0.2, 500, 'lowpass');
    this.tone(98, 0.5, 0.16, 'square', 0, 65, 0.1);
    this.noise(1.6, 0.08, 180, 'lowpass', 0, 0.15, 90); // gate grinding
    this.bell(2);
  }

  vanish() {
    this.whisper(0, 1.4);
    this.tone(1568, 1.1, 0.05, 'sine', 0, 784);
    this.noise(0.8, 0.07, 2400, 'bandpass', 0, 0, 500);
  }

  screech() {
    for (const [from, to, vol] of [[2400, 700, 0.3], [3100, 900, 0.22], [1800, 500, 0.26]]) {
      this.tone(from, 1.15, vol, 'sawtooth', 0, to);
    }
    this.noise(1.1, 0.24, 3400, 'bandpass', 0, 0, 700);
    this.tone(49, 1.4, 0.4, 'sine', 0, 33);
  }

  uiClick() { this.tone(660, 0.08, 0.05, 'triangle'); }
  notePage() { this.noise(0.3, 0.06, 1800, 'bandpass', 0, 0, 900); }
  denied() { this.tone(196, 0.25, 0.09, 'triangle', 0, 147); }
}
