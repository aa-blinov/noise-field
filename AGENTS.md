# AGENTS.md — agent context for `noise-field`

## Stack and entry points
- Framework: Svelte 4 + Vite 5 + Tailwind CSS + `@monos/ui`.
- Entry points: `src/main.js`, `src/App.svelte`, `src/lib/noise.js`, `src/lib/visuals.js`.

## Guardrails
- **Keep `base: './'` in `vite.config.js`.** Required for GitHub Pages subpath hosting under `/noise-field/`.
- **Zero audio files.** All 7 noise colors (`white`, `pink`, `brown`, `blue`, `violet`, `grey`, `velvet`) must be generated procedurally via WebAudio buffers and `BiquadFilterNode`s in `src/lib/noise.js`.

## Verification
```bash
npm run check
npm run build
node tests/noise.test.mjs
uv run python /Users/justcomex/Documents/pet/golden-repo/scripts/housecheck.py --strict .
```
