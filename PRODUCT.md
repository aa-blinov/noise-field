# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers, writers, and remote workers looking for pure procedural focus noise (`white`, `pink`, `brown`, `grey`, etc.) paired with a calm fullscreen ambient screensaver.

## Product Purpose

Generate 7 acoustically accurate colors of noise in the browser with zero audio files, while driving a reactive, screensaver-grade fullscreen Canvas visualizer with auto-hiding controls.

## Positioning

Combines genuine DSP noise synthesis (`Paul Kellet` pink filter, Brownian integration, inverse A-weighting grey EQ, velvet impulses) with 4 generative Canvas shaders/scenes (`Aurora`, `Drift`, `Ripples`, `Horizon`).

## Operating Context

Static web application deployed on GitHub Pages (`https://aa-blinov.github.io/noise-field/`) and runnable locally with Vite (`npm run dev`).

## Capabilities and Constraints

- 100% client-side WebAudio + HTML5 Canvas; zero MP3/WAV files and zero backend calls.
- Supports 7 noise colors, volume + low-pass warmth filter, sleep timer (`15/30/60m`), 5 palettes, fullscreen, and HUD auto-hide.
- Smoothly animates even when audio is muted so it doubles as a silent screensaver.

## Brand Commitments

- Keep transitions, fades, and visuals calm, fluid, and free of harsh flashes or jarring audio clicks.
- Allow one-key (`H` / `F`) hiding of all UI chrome for pure screensaver viewing.

## Evidence on Hand

- `svelte-check` passed with `0 errors and 0 warnings` and `vite build` succeeded cleanly.
- `tests/noise.test.mjs` verifies all 7 noise sample generators (`white`, `pink`, `brown`, `blue`, `violet`, `grey`, `velvet`) produce finite, bounded, non-zero waveforms.

## Product Principles

- **Zero audio assets:** every noise color is synthesized mathematically in stereo.
- **Screensaver first:** controls fade cleanly out of the way when idle or hidden.

## Accessibility & Inclusion

- Keyboard shortcuts (`Space` play/pause, `H` hide UI, `F` fullscreen) plus `use:tooltip` explanations on every noise color.
- Works on both desktop monitors and mobile screens.
