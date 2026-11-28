# Architecture

`noise-field` is a zero-backend Svelte 4 + Tailwind CSS + `@monos/ui` application:

- **`src/lib/noise.js`**: `generateNoiseSamples` and `NoiseEngine` synthesize 7 stereo noise colors (`white`, `pink`, `brown`, `blue`, `violet`, `grey`, `velvet`) with crossfaded 6s buffers, inverse A-weighting `BiquadFilterNode`s for Grey noise, a warmth low-pass filter, and an `AnalyserNode`.
- **`src/lib/visuals.js`**: `renderVisualFrame` draws `Aurora`, `Drift`, `Ripples`, and `Horizon` at 60–120fps across 5 palettes.
- **`src/App.svelte`**: Fullscreen Canvas host, floating translucent dock, sleep timer, and `[Space] / [H] / [F]` keyboard controls.
