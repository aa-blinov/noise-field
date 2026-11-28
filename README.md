# noise-field

Procedural **7-color WebAudio noise synthesizer** (`White`, `Pink`, `Brown`, `Blue`, `Violet`, `Grey`, `Velvet`) paired with a **fullscreen ambient Canvas screensaver**.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![CI](https://github.com/aa-blinov/noise-field/actions/workflows/ci.yml/badge.svg)](https://github.com/aa-blinov/noise-field/actions/workflows/ci.yml)

Live app: [aa-blinov.github.io/noise-field](https://aa-blinov.github.io/noise-field/)

## Quick start

```bash
git clone https://github.com/aa-blinov/noise-field.git
cd noise-field
npm install
npm run dev
```

## Features

- **7 acoustic noise colors:** `White (1/f⁰)`, `Pink (-3 dB/oct)`, `Brown (-6 dB/oct)`, `Blue (+3 dB/oct)`, `Violet (+6 dB/oct)`, `Grey (equal-loudness)`, and `Velvet (sparse impulse)`.
- **4 fullscreen screensaver modes:** `Aurora`, `Drift` (curl-noise particles), `Ripples`, and `Horizon`, reactive to live `AnalyserNode` FFT spectrum.
- **5 color palettes + auto-hide HUD:** `Boreal`, `Ember`, `Nord`, `Bio`, `Mono`, plus `Screensaver [H]`, `Fullscreen [F]`, `Warmth` low-pass filter, and `15/30/60m` sleep timer.

## Development

```bash
npm run dev                # start Vite dev server
npm run check              # run svelte-check
npm run build              # build static bundle to dist/
node tests/noise.test.mjs  # run DSP sample tests
```

See [docs/architecture.md](docs/architecture.md) for module details.

## License

[MIT](LICENSE)
