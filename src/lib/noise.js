export const NOISE_TYPES = [
  {
    id: 'white',
    label: 'White',
    slope: '0 dB/oct',
    formula: '1/f⁰',
    desc: 'Flat energy across all frequencies. Crisp masking for sudden office or street sounds.'
  },
  {
    id: 'pink',
    label: 'Pink',
    slope: '-3 dB/oct',
    formula: '1/f¹',
    desc: 'Equal energy per octave (Paul Kellet IIR). Warm, balanced rain-like texture for deep focus.'
  },
  {
    id: 'brown',
    label: 'Brown',
    slope: '-6 dB/oct',
    formula: '1/f²',
    desc: 'Integrated Brownian random walk. Deep, rumbling ocean/thunder warmth without harsh highs.'
  },
  {
    id: 'blue',
    label: 'Blue',
    slope: '+3 dB/oct',
    formula: 'f¹',
    desc: 'Differentiated pink noise. Bright, airy mist that boosts high-frequency presence.'
  },
  {
    id: 'violet',
    label: 'Violet',
    slope: '+6 dB/oct',
    formula: 'f²',
    desc: 'Differentiated white noise. Sharp, crystalline hiss with minimal low-end rumble.'
  },
  {
    id: 'grey',
    label: 'Grey',
    slope: 'Equal-loudness',
    formula: 'Inv-A',
    desc: 'Psychoacoustically shaped via inverse A-weighting so every band feels equally loud.'
  },
  {
    id: 'velvet',
    label: 'Velvet',
    slope: 'Sparse impulse',
    formula: '±1 δ',
    desc: 'Sparse random ±1 impulses creating an organic, velvety acoustic texture.'
  }
];

export function generateNoiseSamples(type, length, sampleRate = 48000) {
  const out = new Float32Array(length);

  if (type === 'white' || type === 'grey') {
    for (let i = 0; i < length; i += 1) {
      out[i] = (Math.random() * 2 - 1) * 0.45;
    }
    return out;
  }

  if (type === 'pink') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.065;
      b6 = w * 0.115926;
    }
    return out;
  }

  if (type === 'brown') {
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      out[i] = Math.max(-0.95, Math.min(0.95, last * 2.6));
    }
    return out;
  }

  if (type === 'blue') {
    const pink = generateNoiseSamples('pink', length, sampleRate);
    let prev = 0;
    for (let i = 0; i < length; i += 1) {
      out[i] = Math.max(-0.95, Math.min(0.95, (pink[i] - prev) * 2.2));
      prev = pink[i];
    }
    return out;
  }

  if (type === 'violet') {
    let prev = 0;
    for (let i = 0; i < length; i += 1) {
      const w = Math.random() * 2 - 1;
      out[i] = (w - prev) * 0.28;
      prev = w;
    }
    return out;
  }

  // Velvet noise: sparse impulses (~1800/sec)
  const grid = Math.max(4, Math.floor(sampleRate / 1800));
  for (let m = 0; m * grid < length; m += 1) {
    const pos = m * grid + Math.floor(Math.random() * grid);
    if (pos < length) {
      out[pos] = Math.random() < 0.5 ? 0.65 : -0.65;
    }
  }
  return out;
}

export class NoiseEngine {
  constructor() {
    this.ctx = null;
    this.source = null;
    this.masterGain = null;
    this.toneFilter = null;
    this.greyLowShelf = null;
    this.greyMidDip = null;
    this.greyHighShelf = null;
    this.analyser = null;
    this.freqData = null;

    this.playing = false;
    this.type = 'pink';
    this.volume = 0.45;
    this.toneHz = 14000;
  }

  init() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.greyLowShelf = this.ctx.createBiquadFilter();
      this.greyLowShelf.type = 'lowshelf';
      this.greyLowShelf.frequency.value = 140;
      this.greyLowShelf.gain.value = 0;

      this.greyMidDip = this.ctx.createBiquadFilter();
      this.greyMidDip.type = 'peaking';
      this.greyMidDip.frequency.value = 2600;
      this.greyMidDip.Q.value = 0.9;
      this.greyMidDip.gain.value = 0;

      this.greyHighShelf = this.ctx.createBiquadFilter();
      this.greyHighShelf.type = 'highshelf';
      this.greyHighShelf.frequency.value = 7500;
      this.greyHighShelf.gain.value = 0;

      this.toneFilter = this.ctx.createBiquadFilter();
      this.toneFilter.type = 'lowpass';
      this.toneFilter.frequency.value = this.toneHz;
      this.toneFilter.Q.value = 0.5;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.85;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.greyLowShelf.connect(this.greyMidDip);
      this.greyMidDip.connect(this.greyHighShelf);
      this.greyHighShelf.connect(this.toneFilter);
      this.toneFilter.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  createStereoBuffer(type) {
    const sr = this.ctx.sampleRate;
    const len = sr * 6; // 6-second stereo loop
    const fade = 4096;
    const buffer = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch += 1) {
      const raw = generateNoiseSamples(type, len + fade, sr);
      const out = raw.subarray(0, len);
      // Equal-power crossfade tail (len..len+fade) into head (0..fade) for a seamless zero-click loop
      for (let i = 0; i < fade; i += 1) {
        const t = i / fade;
        const a = Math.sin(t * Math.PI * 0.5);
        const b = Math.cos(t * Math.PI * 0.5);
        out[i] = out[i] * a + raw[len + i] * b;
      }
      buffer.copyToChannel(out, ch);
    }
    return buffer;
  }

  applyGreyEq(isGrey) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.greyLowShelf.gain.setTargetAtTime(isGrey ? 9 : 0, now, 0.08);
    this.greyMidDip.gain.setTargetAtTime(isGrey ? -5.5 : 0, now, 0.08);
    this.greyHighShelf.gain.setTargetAtTime(isGrey ? 6.5 : 0, now, 0.08);
  }

  start(type = this.type) {
    const ctx = this.init();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    this.type = type;
    this.swapSource(type);
    this.applyGreyEq(type === 'grey');

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.001, this.volume), now, 0.18);
    this.playing = true;
  }

  swapSource(type) {
    if (!this.ctx) return;
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // Ignore stopped source
      }
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.createStereoBuffer(type);
    src.loop = true;
    src.connect(this.greyLowShelf);
    src.start();
    this.source = src;
  }

  setType(type) {
    this.type = type;
    if (!this.playing || !this.ctx) return;
    this.swapSource(type);
    this.applyGreyEq(type === 'grey');
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.playing && this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume), this.ctx.currentTime, 0.06);
    }
  }

  setToneHz(hz) {
    this.toneHz = Math.max(200, Math.min(18000, Number(hz)));
    if (this.ctx && this.toneFilter) {
      this.toneFilter.frequency.setTargetAtTime(this.toneHz, this.ctx.currentTime, 0.06);
    }
  }

  stop() {
    this.playing = false;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.15);
  }

  getSpectrum() {
    if (this.playing && this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      return this.freqData;
    }
    return null;
  }
}
