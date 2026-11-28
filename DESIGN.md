---
name: noise-field
description: Procedural 7-color WebAudio noise synthesizer and fullscreen ambient screensaver built on @monos/ui.
colors:
  primary: "#38bdf8"
  neutral-bg: "#090d14"
typography:
  body:
    fontFamily: "var(--ui-font-mono)"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: "var(--ui-font-mono)"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  md: "var(--ui-radius)"
spacing:
  sm: "8px"
  md: "16px"
---

# Design System: noise-field

## Overview

**Creative North Star: "Ambient Horizon"** — a fullscreen generative Canvas backdrop paired with a translucent, auto-hiding floating control dock so the page works effortlessly as a living screensaver.

## Layout & Navigation

- Fullscreen `100vw × 100vh` Canvas with `devicePixelRatio` scaling.
- Translucent top status pill and bottom control dock, toggleable via `Screensaver [H]` or `Fullscreen [F]`.
