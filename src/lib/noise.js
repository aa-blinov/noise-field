export const SCENE_PRESETS = [
  {
    id: 'rain',
    label: 'Rain',
    noise: 'pink',
    toneHz: 3800,
    swell: 0.12,
    visual: 'caustics',
    palette: 'nord',
    desc: 'Steady rainfall against a windowpane'
  },
  {
    id: 'storm',
    label: 'Storm',
    noise: 'brown',
    toneHz: 2600,
    swell: 0.45,
    visual: 'aurora',
    palette: 'nord',
    desc: 'Heavy downpour with deep rolling thunder'
  },
  {
    id: 'snow',
    label: 'Snow',
    noise: 'brown',
    toneHz: 1100,
    swell: 0,
    visual: 'particles',
    palette: 'mono',
    desc: 'Hushed winter snowfall & drifting flakes'
  },
  {
    id: 'forest',
    label: 'Forest',
    noise: 'pink',
    toneHz: 2100,
    swell: 0.35,
    visual: 'aurora',
    palette: 'bio',
    desc: 'Slow wind breathing through pine canopies'
  },
  {
    id: 'campfire',
    label: 'Campfire',
    noise: 'fire',
    toneHz: 3200,
    swell: 0.22,
    visual: 'nebula',
    palette: 'ember',
    desc: 'Warm flame roar with sparse crackling wood pops'
  },
  {
    id: 'ocean',
    label: 'Ocean',
    noise: 'brown',
    toneHz: 950,
    swell: 0.55,
    visual: 'rings',
    palette: 'aurora',
    desc: 'Rolling surf with slow tidal swells'
  },
  {
    id: 'waterfall',
    label: 'Waterfall',
    noise: 'pink',
    toneHz: 7500,
    swell: 0.08,
    visual: 'horizon',
    palette: 'bio',
    desc: 'Rich, bright rushing water masking all distractions'
  },
  {
    id: 'cabin',
    label: 'Cabin',
    noise: 'brown',
    toneHz: 380,
    swell: 0.05,
    visual: 'nebula',
    palette: 'nord',
    desc: 'Deep airplane cabin / night-train low rumble'
  },
  {
    id: 'vinyl',
    label: 'Vinyl',
    noise: 'velvet',
    toneHz: 4200,
    swell: 0,
    visual: 'orbit',
    palette: 'ember',
    desc: 'Soft analog tape hiss & warm vinyl texture'
  },
  {
    id: 'cosmos',
    label: 'Cosmos',
    noise: 'grey',
    toneHz: 1600,
    swell: 0.1,
    visual: 'orbit',
    palette: 'aurora',
    desc: 'Equal-loudness deep ambient drone'
  }
];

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

// Dedicated real-time AudioWorklet processor:
// - Zero memory allocations inside process() -> zero GC dropouts
// - Independent L/R filter states -> true uncorrelated stereo, zero loop seams
const WORKLET_CODE = `
class NoiseWorkletProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.type = 'pink';

    // Left channel states
    this.p0L = 0; this.p1L = 0; this.p2L = 0; this.p3L = 0; this.p4L = 0; this.p5L = 0; this.p6L = 0;
    this.brownL = 0;
    this.prevPinkL = 0;
    this.prevWhiteL = 0;
    this.velvetStepL = 0;
    this.velvetNextL = 12;
    this.crackleEnvL = 0;
    this.cracklePrevL = 0;

    // Right channel states (independent for true stereo)
    this.p0R = 0; this.p1R = 0; this.p2R = 0; this.p3R = 0; this.p4R = 0; this.p5R = 0; this.p6R = 0;
    this.brownR = 0;
    this.prevPinkR = 0;
    this.prevWhiteR = 0;
    this.velvetStepR = 0;
    this.velvetNextR = 17;
    this.crackleEnvR = 0;
    this.cracklePrevR = 0;

    this.velvetGrid = Math.max(4, Math.floor(sampleRate / 1800));

    this.port.onmessage = (e) => {
      if (e.data && e.data.type) {
        this.type = e.data.type;
      }
    };
  }

  process(inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const chL = out[0];
    const chR = out.length > 1 ? out[1] : null;
    const n = chL.length;
    const type = this.type;

    for (let i = 0; i < n; i++) {
      let sL = 0;
      let sR = 0;

      if (type === 'white' || type === 'grey') {
        sL = (Math.random() * 2 - 1) * 0.42;
        sR = (Math.random() * 2 - 1) * 0.42;
      } else if (type === 'pink') {
        const wL = Math.random() * 2 - 1;
        this.p0L = 0.99886 * this.p0L + wL * 0.0555179;
        this.p1L = 0.99332 * this.p1L + wL * 0.0750759;
        this.p2L = 0.96900 * this.p2L + wL * 0.1538520;
        this.p3L = 0.86650 * this.p3L + wL * 0.3104856;
        this.p4L = 0.55000 * this.p4L + wL * 0.5329522;
        this.p5L = -0.7616 * this.p5L - wL * 0.0168980;
        sL = (this.p0L + this.p1L + this.p2L + this.p3L + this.p4L + this.p5L + this.p6L + wL * 0.5362) * 0.065;
        this.p6L = wL * 0.115926;

        const wR = Math.random() * 2 - 1;
        this.p0R = 0.99886 * this.p0R + wR * 0.0555179;
        this.p1R = 0.99332 * this.p1R + wR * 0.0750759;
        this.p2R = 0.96900 * this.p2R + wR * 0.1538520;
        this.p3R = 0.86650 * this.p3R + wR * 0.3104856;
        this.p4R = 0.55000 * this.p4R + wR * 0.5329522;
        this.p5R = -0.7616 * this.p5R - wR * 0.0168980;
        sR = (this.p0R + this.p1R + this.p2R + this.p3R + this.p4R + this.p5R + this.p6R + wR * 0.5362) * 0.065;
        this.p6R = wR * 0.115926;
      } else if (type === 'brown') {
        const wL = Math.random() * 2 - 1;
        this.brownL = (this.brownL + 0.02 * wL) / 1.02;
        sL = this.brownL * 2.5;
        if (sL > 0.95) sL = 0.95;
        else if (sL < -0.95) sL = -0.95;

        const wR = Math.random() * 2 - 1;
        this.brownR = (this.brownR + 0.02 * wR) / 1.02;
        sR = this.brownR * 2.5;
        if (sR > 0.95) sR = 0.95;
        else if (sR < -0.95) sR = -0.95;
      } else if (type === 'blue') {
        const wL = Math.random() * 2 - 1;
        this.p0L = 0.99886 * this.p0L + wL * 0.0555179;
        this.p1L = 0.99332 * this.p1L + wL * 0.0750759;
        this.p2L = 0.96900 * this.p2L + wL * 0.1538520;
        this.p3L = 0.86650 * this.p3L + wL * 0.3104856;
        this.p4L = 0.55000 * this.p4L + wL * 0.5329522;
        this.p5L = -0.7616 * this.p5L - wL * 0.0168980;
        const pinkL = (this.p0L + this.p1L + this.p2L + this.p3L + this.p4L + this.p5L + this.p6L + wL * 0.5362) * 0.065;
        this.p6L = wL * 0.115926;
        sL = (pinkL - this.prevPinkL) * 2.2;
        this.prevPinkL = pinkL;

        const wR = Math.random() * 2 - 1;
        this.p0R = 0.99886 * this.p0R + wR * 0.0555179;
        this.p1R = 0.99332 * this.p1R + wR * 0.0750759;
        this.p2R = 0.96900 * this.p2R + wR * 0.1538520;
        this.p3R = 0.86650 * this.p3R + wR * 0.3104856;
        this.p4R = 0.55000 * this.p4R + wR * 0.5329522;
        this.p5R = -0.7616 * this.p5R - wR * 0.0168980;
        const pinkR = (this.p0R + this.p1R + this.p2R + this.p3R + this.p4R + this.p5R + this.p6R + wR * 0.5362) * 0.065;
        this.p6R = wR * 0.115926;
        sR = (pinkR - this.prevPinkR) * 2.2;
        this.prevPinkR = pinkR;
      } else if (type === 'violet') {
        const wL = Math.random() * 2 - 1;
        sL = (wL - this.prevWhiteL) * 0.28;
        this.prevWhiteL = wL;

        const wR = Math.random() * 2 - 1;
        sR = (wR - this.prevWhiteR) * 0.28;
        this.prevWhiteR = wR;
      } else if (type === 'fire') {
        // Real campfire: warm low brown flame bed + sparse decaying wood crackles
        const wL = Math.random() * 2 - 1;
        this.brownL = (this.brownL + 0.015 * wL) / 1.015;
        if (Math.random() < 0.00022) this.crackleEnvL = 0.45 + Math.random() * 0.55;
        const popL = (Math.random() * 2 - 1) * this.crackleEnvL;
        const crispL = popL - this.cracklePrevL * 0.65;
        this.cracklePrevL = popL;
        this.crackleEnvL *= 0.985;
        sL = this.brownL * 1.6 + crispL * 0.55;

        const wR = Math.random() * 2 - 1;
        this.brownR = (this.brownR + 0.015 * wR) / 1.015;
        if (Math.random() < 0.00022) this.crackleEnvR = 0.45 + Math.random() * 0.55;
        const popR = (Math.random() * 2 - 1) * this.crackleEnvR;
        const crispR = popR - this.cracklePrevR * 0.65;
        this.cracklePrevR = popR;
        this.crackleEnvR *= 0.985;
        sR = this.brownR * 1.6 + crispR * 0.55;
      } else {
        // Velvet noise: sparse random +-1 impulses
        if (this.velvetStepL === this.velvetNextL) {
          sL = Math.random() < 0.5 ? 0.65 : -0.65;
        }
        this.velvetStepL++;
        if (this.velvetStepL >= this.velvetGrid) {
          this.velvetStepL = 0;
          this.velvetNextL = Math.floor(Math.random() * this.velvetGrid);
        }

        if (this.velvetStepR === this.velvetNextR) {
          sR = Math.random() < 0.5 ? 0.65 : -0.65;
        }
        this.velvetStepR++;
        if (this.velvetStepR >= this.velvetGrid) {
          this.velvetStepR = 0;
          this.velvetNextR = Math.floor(Math.random() * this.velvetGrid);
        }
      }

      chL[i] = sL;
      if (chR) chR[i] = sR;
    }

    return true;
  }
}
registerProcessor('noise-worklet-processor', NoiseWorkletProcessor);
`;

export function generateNoiseSamples(type, length, sampleRate = 48000) {
  const out = new Float32Array(length);

  if (type === 'white' || type === 'grey') {
    for (let i = 0; i < length; i += 1) {
      out[i] = (Math.random() * 2 - 1) * 0.42;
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
      out[i] = Math.max(-0.95, Math.min(0.95, last * 2.5));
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
    this.workletNode = null;
    this.workletReady = false;
    this.workletLoading = null;
    this.fallbackSource = null;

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
    this.toneHz = 12000;
    this.swell = 0;
    this.lfo = null;
    this.lfoGain = null;
  }

  async init() {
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

      // Subtle slow LFO for natural wind/ocean swells
      this.lfo = this.ctx.createOscillator();
      this.lfo.type = 'sine';
      this.lfo.frequency.value = 0.09;
      this.lfoGain = this.ctx.createGain();
      this.lfoGain.gain.value = 0;
      this.lfo.connect(this.lfoGain);
      this.lfoGain.connect(this.toneFilter.frequency);
      this.lfo.start();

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

    if (!this.workletReady && !this.workletLoading && this.ctx.audioWorklet) {
      this.workletLoading = (async () => {
        try {
          const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          await this.ctx.audioWorklet.addModule(url);
          URL.revokeObjectURL(url);
          this.workletNode = new AudioWorkletNode(this.ctx, 'noise-worklet-processor', {
            numberOfInputs: 0,
            numberOfOutputs: 1,
            outputChannelCount: [2]
          });
          this.workletNode.connect(this.greyLowShelf);
          this.workletNode.port.postMessage({ type: this.type });
          this.workletReady = true;
        } catch {
          this.workletReady = false;
        }
      })();
    }

    if (this.workletLoading) {
      await this.workletLoading;
    }

    return this.ctx;
  }

  applyGreyEq(isGrey) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.greyLowShelf.gain.setTargetAtTime(isGrey ? 9 : 0, now, 0.08);
    this.greyMidDip.gain.setTargetAtTime(isGrey ? -5.5 : 0, now, 0.08);
    this.greyHighShelf.gain.setTargetAtTime(isGrey ? 6.5 : 0, now, 0.08);
  }

  startFallbackBuffer(type) {
    if (!this.ctx) return;
    if (this.fallbackSource) {
      try {
        this.fallbackSource.stop();
        this.fallbackSource.disconnect();
      } catch {
        // Ignore stopped source
      }
    }
    const sr = this.ctx.sampleRate;
    const len = sr * 6;
    const buffer = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch += 1) {
      buffer.copyToChannel(generateNoiseSamples(type, len, sr), ch);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.greyLowShelf);
    src.start();
    this.fallbackSource = src;
  }

  async start(type = this.type) {
    this.type = type;
    this.playing = true;
    const ctx = await this.init();
    if (!ctx || !this.playing) return;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.workletReady && this.workletNode) {
      this.workletNode.port.postMessage({ type: this.type });
    } else {
      this.startFallbackBuffer(this.type);
    }
    this.applyGreyEq(this.type === 'grey');

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.001, this.volume), now, 0.16);
  }

  setType(type) {
    this.type = type;
    if (!this.playing || !this.ctx) return;
    if (this.workletReady && this.workletNode) {
      this.workletNode.port.postMessage({ type });
    } else {
      this.startFallbackBuffer(type);
    }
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
      this.updateSwell();
    }
  }

  setSwell(amount) {
    this.swell = Math.max(0, Math.min(1, Number(amount) || 0));
    this.updateSwell();
  }

  updateSwell() {
    if (this.ctx && this.lfoGain) {
      const depth = this.toneHz * 0.42 * this.swell;
      this.lfoGain.gain.setTargetAtTime(depth, this.ctx.currentTime, 0.15);
    }
  }

  stop() {
    this.playing = false;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
  }

  getSpectrum() {
    if (this.playing && this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      return this.freqData;
    }
    return null;
  }
}
