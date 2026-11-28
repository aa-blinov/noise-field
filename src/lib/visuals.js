export const VISUAL_MODES = [
  { id: 'aurora', label: 'Aurora' },
  { id: 'nebula', label: 'Nebula' },
  { id: 'caustics', label: 'Caustics' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'particles', label: 'Drift' },
  { id: 'rings', label: 'Ripples' },
  { id: 'horizon', label: 'Horizon' }
];

export const PALETTES = {
  aurora: {
    label: 'Boreal',
    bg: '#090d14',
    colors: ['#38bdf8', '#818cf8', '#2dd4bf', '#a78bfa']
  },
  ember: {
    label: 'Ember',
    bg: '#161311',
    colors: ['#fabd2f', '#fe8019', '#d65d0e', '#ebdbb2']
  },
  nord: {
    label: 'Nord',
    bg: '#141921',
    colors: ['#88c0d0', '#81a1c1', '#a3be8c', '#d8dee9']
  },
  bio: {
    label: 'Bio',
    bg: '#061210',
    colors: ['#34d399', '#22d3ee', '#a3e635', '#99f6e4']
  },
  mono: {
    label: 'Mono',
    bg: '#111111',
    colors: ['#f5f5f5', '#a3a3a3', '#737373', '#d4d4d4']
  }
};

export function createParticles(count = 140) {
  const pts = [];
  for (let i = 0; i < count; i += 1) {
    pts.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0004,
      vy: (Math.random() - 0.5) * 0.0004,
      size: 0.8 + Math.random() * 2.4,
      colorIdx: i % 4,
      phase: Math.random() * Math.PI * 2
    });
  }
  return pts;
}

function getEnergy(spectrum, time, bandStart, bandEnd) {
  if (!spectrum) {
    return 0.28 + 0.12 * Math.sin(time * 0.8 + bandStart * 0.3);
  }
  let sum = 0;
  const end = Math.min(spectrum.length, bandEnd);
  for (let i = bandStart; i < end; i += 1) {
    sum += spectrum[i];
  }
  const count = Math.max(1, end - bandStart);
  return Math.min(1, sum / (count * 210));
}

export function renderVisualFrame({ ctx, width, height, time, mode, paletteKey, spectrum, particles }) {
  const pal = PALETTES[paletteKey] || PALETTES.aurora;

  // Soft trail fade for silky screensaver motion
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = pal.bg;
  ctx.globalAlpha = mode === 'particles' ? 0.16 : 0.24;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  const low = getEnergy(spectrum, time, 1, 12);
  const mid = getEnergy(spectrum, time, 12, 48);
  const high = getEnergy(spectrum, time, 48, 100);

  if (mode === 'aurora') {
    ctx.globalCompositeOperation = 'lighter';
    const layers = 4;
    for (let l = 0; l < layers; l += 1) {
      const energy = l === 0 ? low : l === 1 ? mid : high;
      ctx.beginPath();
      const baseY = height * (0.34 + l * 0.11);
      const amp = height * (0.06 + energy * 0.14);
      const freq = 0.0022 + l * 0.0009;
      const speed = 0.25 + l * 0.12;

      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 14) {
        const wave1 = Math.sin(x * freq + time * speed + l * 1.4);
        const wave2 = Math.cos(x * freq * 1.9 - time * speed * 0.7 + l);
        const y = baseY + (wave1 * 0.65 + wave2 * 0.35) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amp, 0, height);
      grad.addColorStop(0, pal.colors[l % pal.colors.length] + '55');
      grad.addColorStop(0.55, pal.colors[l % pal.colors.length] + '18');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  if (mode === 'particles') {
    ctx.globalCompositeOperation = 'lighter';
    const boost = 1 + (low + mid) * 1.4;
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const angle =
        Math.sin(p.x * 4.5 + time * 0.18) * Math.PI +
        Math.cos(p.y * 4.5 - time * 0.14) * Math.PI;
      p.x += Math.cos(angle) * 0.00045 * boost + p.vx;
      p.y += Math.sin(angle) * 0.00045 * boost + p.vy;
      if (p.x < 0) p.x += 1;
      if (p.x > 1) p.x -= 1;
      if (p.y < 0) p.y += 1;
      if (p.y > 1) p.y -= 1;

      const px = p.x * width;
      const py = p.y * height;
      const pulse = 0.45 + 0.55 * Math.sin(time * 1.4 + p.phase);
      const r = p.size * (1 + high * 1.4) * (0.7 + pulse * 0.5);

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = pal.colors[p.colorIdx] + 'aa';
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  if (mode === 'rings') {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.42;
    const ringCount = 9;
    ctx.globalCompositeOperation = 'lighter';
    for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
      const baseR = ((rIdx + 1) / ringCount) * maxR;
      const energy = rIdx % 3 === 0 ? low : rIdx % 3 === 1 ? mid : high;
      ctx.beginPath();
      const steps = 96;
      for (let s = 0; s <= steps; s += 1) {
        const theta = (s / steps) * Math.PI * 2;
        const wobble =
          Math.sin(theta * 3 + time * 0.5 + rIdx) * (8 + energy * 24) +
          Math.cos(theta * 5 - time * 0.35 + rIdx * 0.7) * (4 + energy * 14);
        const rad = baseR + wobble;
        const x = cx + Math.cos(theta) * rad;
        const y = cy + Math.sin(theta) * rad;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = pal.colors[rIdx % pal.colors.length] + '66';
      ctx.lineWidth = 1.4 + energy * 1.8;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  if (mode === 'nebula') {
    // Slow meditative breathing halos (~0.12 Hz breathing rhythm)
    ctx.globalCompositeOperation = 'lighter';
    const breath = 0.5 + 0.5 * Math.sin(time * 0.45);
    const minDim = Math.min(width, height);
    for (let k = 0; k < 3; k += 1) {
      const energy = k === 0 ? low : k === 1 ? mid : high;
      const cx = width * (0.5 + 0.14 * Math.sin(time * 0.14 + k * 2.1));
      const cy = height * (0.48 + 0.1 * Math.cos(time * 0.11 + k * 1.7));
      const r = minDim * (0.24 + k * 0.1 + breath * 0.11 + energy * 0.08);
      const grad = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
      const col = pal.colors[k % pal.colors.length];
      grad.addColorStop(0, col + '55');
      grad.addColorStop(0.55, col + '1c');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  if (mode === 'caustics') {
    // Meditative water-silk interference ribbons
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 5; s += 1) {
      const energy = s % 2 === 0 ? low : mid;
      ctx.beginPath();
      const baseY = height * (0.2 + s * 0.15);
      for (let x = 0; x <= width; x += 12) {
        const y =
          baseY +
          Math.sin(x * 0.004 + time * (0.22 + s * 0.04) + s) * (24 + energy * 38) +
          Math.cos(x * 0.009 - time * 0.17 + s * 1.3) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.colors[s % pal.colors.length] + '55';
      ctx.lineWidth = 1.8 + energy * 2.2;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  if (mode === 'orbit') {
    // Hypnotic slow Lissajous phase orbits with soft glowing trails
    ctx.globalCompositeOperation = 'lighter';
    const cx = width * 0.5;
    const cy = height * 0.48;
    const rx = width * 0.32;
    const ry = height * 0.28;
    for (let k = 0; k < 3; k += 1) {
      const t = time * (0.22 + k * 0.06);
      const energy = k === 0 ? low : k === 1 ? mid : high;
      ctx.beginPath();
      const segs = 120;
      for (let i = 0; i <= segs; i += 1) {
        const p = t + (i / segs) * Math.PI * 2;
        const x = cx + Math.sin(p * (2 + k) + time * 0.08) * rx * (0.75 + energy * 0.25);
        const y = cy + Math.cos(p * (3 + k) - time * 0.06) * ry * (0.75 + energy * 0.25);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pal.colors[k % pal.colors.length] + '44';
      ctx.lineWidth = 1.3 + energy * 1.5;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    return;
  }

  // Horizon mode: minimal glowing frequency horizon
  const bars = 64;
  const barW = width / bars;
  const midY = height * 0.54;
  ctx.globalCompositeOperation = 'lighter';
  for (let b = 0; b < bars; b += 1) {
    const val = spectrum
      ? spectrum[Math.min(spectrum.length - 1, Math.floor((b / bars) * 96))] / 255
      : 0.2 + 0.18 * Math.sin(b * 0.2 + time * 1.3) * Math.cos(b * 0.08 - time * 0.7);
    const barH = (0.04 + val * 0.32) * height;
    const col = pal.colors[b % pal.colors.length];
    const grad = ctx.createLinearGradient(0, midY - barH, 0, midY + barH * 0.45);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(0.5, col + '88');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(b * barW + 1, midY - barH, Math.max(2, barW - 2), barH * 1.45);
  }
  ctx.globalCompositeOperation = 'source-over';
}
