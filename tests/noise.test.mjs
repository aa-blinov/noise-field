import assert from 'node:assert/strict';
import { NOISE_TYPES, generateNoiseSamples } from '../src/lib/noise.js';

assert.equal(NOISE_TYPES.length, 7, 'Expected 7 noise colors');

for (const n of NOISE_TYPES) {
  const samples = generateNoiseSamples(n.id, 4096, 48000);
  assert.equal(samples.length, 4096);
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    assert.ok(Number.isFinite(samples[i]), `${n.id} sample must be finite`);
    assert.ok(Math.abs(samples[i]) <= 1.0, `${n.id} sample must stay in [-1, 1]`);
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / samples.length);
  assert.ok(rms > 0.01, `${n.id} RMS should be non-zero (got ${rms})`);
}

console.log('noise.test.mjs passed');
