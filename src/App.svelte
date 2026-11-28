<script>
  import { onDestroy, onMount } from 'svelte';
  import { Button, Slider, tooltip } from '@monos/ui';
  import { Eye, EyeOff, Maximize2, Minimize2, Pause, Play, Timer, Volume2 } from 'lucide-svelte';
  import { NOISE_TYPES, NoiseEngine, SCENE_PRESETS } from './lib/noise.js';
  import { PALETTES, VISUAL_MODES, createParticles, renderVisualFrame } from './lib/visuals.js';

  const engine = new NoiseEngine();
  const particles = createParticles(150);

  let canvasEl;
  let ctx;
  let rafId = null;
  let resizeObserver = null;
  let idleTimer = null;
  let sleepInterval = null;

  let playing = false;
  let noiseType = 'pink';
  let activeScene = 'rain';
  let dockTab = 'scenes'; // 'scenes' | 'noise' | 'visuals'
  let visualMode = 'aurora';
  let paletteKey = 'aurora';
  let volume = 45;
  let toneHz = 12000;
  let hudHidden = false;
  let isFullscreen = false;
  let canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);
  let sleepMinutes = 0; // 0 = off, 15, 30, 60
  let sleepRemainingSec = 0;

  $: activeNoise = NOISE_TYPES.find((n) => n.id === noiseType) || NOISE_TYPES[1];

  function togglePlay() {
    if (playing) {
      engine.stop();
      playing = false;
    } else {
      engine.setVolume(volume / 100);
      engine.setToneHz(toneHz);
      engine.start(noiseType);
      playing = true;
    }
  }

  function selectNoise(id) {
    activeScene = '';
    noiseType = id;
    engine.setSwell(0);
    if (playing) {
      engine.setType(id);
    } else {
      togglePlay();
    }
  }

  function applyScene(scene) {
    activeScene = scene.id;
    noiseType = scene.noise;
    toneHz = scene.toneHz;
    visualMode = scene.visual;
    paletteKey = scene.palette;
    engine.setToneHz(scene.toneHz);
    engine.setSwell(scene.swell);
    if (playing) {
      engine.setType(scene.noise);
    } else {
      engine.setVolume(volume / 100);
      void engine.start(scene.noise);
      playing = true;
    }
  }

  function handleVolumeInput() {
    engine.setVolume(volume / 100);
  }

  function handleToneInput() {
    engine.setToneHz(toneHz);
  }

  function cycleSleepTimer() {
    const cycle = [0, 15, 30, 60];
    const nextIdx = (cycle.indexOf(sleepMinutes) + 1) % cycle.length;
    sleepMinutes = cycle[nextIdx];
    sleepRemainingSec = sleepMinutes * 60;
    if (sleepInterval) {
      clearInterval(sleepInterval);
      sleepInterval = null;
    }
    if (sleepMinutes > 0) {
      sleepInterval = setInterval(() => {
        if (!playing) return;
        sleepRemainingSec -= 1;
        if (sleepRemainingSec <= 0) {
          engine.stop();
          playing = false;
          sleepMinutes = 0;
          clearInterval(sleepInterval);
          sleepInterval = null;
        }
      }, 1000);
    }
  }

  function formatSleep(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        isFullscreen = true;
      } else {
        await document.exitFullscreen();
        isFullscreen = false;
      }
    } catch {
      // Ignore fullscreen denial
    }
  }

  function scheduleIdleHide() {
    if (idleTimer) clearTimeout(idleTimer);
    if (!isFullscreen) return;
    idleTimer = setTimeout(() => {
      hudHidden = true;
    }, 3500);
  }

  function wakeHud() {
    if (hudHidden && isFullscreen) {
      hudHidden = false;
    }
    scheduleIdleHide();
  }

  let lastWidth = 0;
  let lastHeight = 0;

  function resizeCanvas() {
    if (!canvasEl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === lastWidth && h === lastHeight) return;
    lastWidth = w;
    lastHeight = h;
    canvasEl.width = Math.floor(w * dpr);
    canvasEl.height = Math.floor(h * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = (PALETTES[paletteKey] || PALETTES.aurora).bg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  onMount(() => {
    if (canvasEl) {
      ctx = canvasEl.getContext('2d');
      resizeCanvas();
    }

    const onResize = () => resizeCanvas();
    const onFsChange = () => {
      isFullscreen = Boolean(document.fullscreenElement);
      if (isFullscreen) scheduleIdleHide();
      else hudHidden = false;
    };
    const onKeydown = (e) => {
      wakeHud();
      if (e.target?.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        hudHidden = !hudHidden;
      } else if (e.key === 'f' || e.key === 'F') {
        void toggleFullscreen();
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeydown);
    document.addEventListener('fullscreenchange', onFsChange);

    const startTime = performance.now();
    const loop = (now) => {
      if (ctx) {
        renderVisualFrame({
          ctx,
          width: window.innerWidth,
          height: window.innerHeight,
          time: (now - startTime) * 0.001,
          mode: visualMode,
          paletteKey,
          spectrum: engine.getSpectrum(),
          particles
        });
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeydown);
      document.removeEventListener('fullscreenchange', onFsChange);
      if (resizeObserver) resizeObserver.disconnect();
    };
  });

  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
    if (idleTimer) clearTimeout(idleTimer);
    if (sleepInterval) clearInterval(sleepInterval);
    engine.stop();
  });
</script>

<svelte:window on:mousemove={wakeHud} on:touchstart={wakeHud} />

<div class="relative h-[100dvh] w-screen overflow-hidden font-mono select-none">
  <canvas
    bind:this={canvasEl}
    on:click={() => {
      hudHidden = !hudHidden;
    }}
    class="fixed inset-0 h-full w-full"
  ></canvas>

  <!-- Minimal top status pill -->
  <header
    class="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] transition-opacity duration-300 sm:p-5 {hudHidden
      ? 'opacity-0'
      : 'opacity-100'}"
  >
    <div class="pointer-events-auto flex items-center gap-2.5 rounded-ui border border-white/10 bg-black/45 px-3 py-1.5 text-xs text-white/90 backdrop-blur-md">
      <span class="h-2 w-2 rounded-full {playing ? 'animate-pulse bg-emerald-400' : 'bg-white/30'}"></span>
      <span class="font-semibold tracking-wide">noise-field</span>
      <span class="hidden text-white/50 sm:inline">| {activeNoise.label} ({activeNoise.formula}, {activeNoise.slope})</span>
    </div>

    <div class="pointer-events-auto flex items-center gap-1.5">
      <button
        type="button"
        use:tooltip={{ text: 'Sleep timer (15 / 30 / 60m)' }}
        on:click={cycleSleepTimer}
        class="flex items-center gap-1.5 rounded-ui border border-white/10 bg-black/45 px-2.5 py-1.5 text-xs text-white/80 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
      >
        <Timer class="h-3.5 w-3.5" />
        <span>{sleepMinutes > 0 ? formatSleep(sleepRemainingSec) : 'Timer'}</span>
      </button>

      <button
        type="button"
        use:tooltip={{ text: 'Hide UI for pure screensaver [H]' }}
        on:click={() => (hudHidden = !hudHidden)}
        class="flex items-center gap-1.5 rounded-ui border border-white/10 bg-black/45 px-2.5 py-1.5 text-xs text-white/80 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
      >
        <EyeOff class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">Screensaver</span>
      </button>

      {#if canFullscreen}
        <button
          type="button"
          use:tooltip={{ text: 'Toggle fullscreen [F]' }}
          on:click={toggleFullscreen}
          class="flex items-center gap-1.5 rounded-ui border border-white/10 bg-black/45 px-2.5 py-1.5 text-xs text-white/80 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
        >
          {#if isFullscreen}
            <Minimize2 class="h-3.5 w-3.5" />
          {:else}
            <Maximize2 class="h-3.5 w-3.5" />
          {/if}
        </button>
      {/if}
    </div>
  </header>

  <!-- Subtle restore button when HUD is hidden -->
  {#if hudHidden}
    <button
      type="button"
      on:click={() => (hudHidden = false)}
      aria-label="Show controls"
      class="fixed bottom-4 right-4 z-20 flex items-center gap-1.5 rounded-ui border border-white/10 bg-black/30 px-2.5 py-1.5 text-[11px] text-white/50 backdrop-blur-sm transition-opacity hover:text-white"
    >
      <Eye class="h-3.5 w-3.5" />
      <span>UI [H]</span>
    </button>
  {/if}

  <!-- Floating translucent control dock -->
  <div
    class="fixed inset-x-0 bottom-0 z-20 flex justify-center p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-all duration-300 sm:p-5 {hudHidden
      ? 'pointer-events-none translate-y-4 opacity-0'
      : 'translate-y-0 opacity-100'}"
  >
    <div class="w-full max-w-3xl space-y-2.5 rounded-ui border border-white/10 bg-black/60 p-3 text-white/90 shadow-2xl backdrop-blur-xl sm:p-4">
      <!-- Top bar: Play + Mode Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Button variant={playing ? 'secondary' : 'primary'} size="sm" on:click={togglePlay}>
            {#if playing}
              <Pause class="h-3.5 w-3.5" />
              <span>Pause</span>
            {:else}
              <Play class="h-3.5 w-3.5" />
              <span>Play</span>
            {/if}
          </Button>
          <span class="text-xs text-white/65">
            {#if activeScene}
              {SCENE_PRESETS.find((s) => s.id === activeScene)?.label}
            {:else}
              {activeNoise.label} ({activeNoise.formula})
            {/if}
          </span>
        </div>

        <div class="flex items-center gap-1 rounded-ui border border-white/10 bg-white/5 p-0.5 text-[11px]">
          {#each [
            { id: 'scenes', label: 'Scenes' },
            { id: 'noise', label: 'Noise' },
            { id: 'visuals', label: 'Visuals' }
          ] as tab}
            <button
              type="button"
              on:click={() => (dockTab = tab.id)}
              class="rounded-ui px-2.5 py-1 transition-colors {dockTab === tab.id
                ? 'bg-white/15 font-semibold text-white'
                : 'text-white/55 hover:text-white'}"
            >
              {tab.label}
            </button>
          {/each}
        </div>
      </div>

      <!-- Active Tab Content -->
      {#if dockTab === 'scenes'}
        <div class="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {#each SCENE_PRESETS as scene}
            <button
              type="button"
              use:tooltip={{ text: scene.desc }}
              on:click={() => applyScene(scene)}
              class="shrink-0 rounded-ui border px-2.5 py-1 text-xs transition-colors {activeScene === scene.id
                ? 'border-white/55 bg-white/15 font-semibold text-white'
                : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white'}"
            >
              {scene.label}
            </button>
          {/each}
        </div>
      {:else if dockTab === 'noise'}
        <div class="space-y-1.5">
          <div class="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {#each NOISE_TYPES as n}
              <button
                type="button"
                use:tooltip={{ text: `${n.label} (${n.slope}): ${n.desc}` }}
                on:click={() => selectNoise(n.id)}
                class="shrink-0 rounded-ui border px-2.5 py-1 text-xs transition-colors {!activeScene && noiseType === n.id
                  ? 'border-white/55 bg-white/15 font-semibold text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/65 hover:border-white/25 hover:text-white'}"
              >
                {n.label} <span class="text-[10px] text-white/45">{n.formula}</span>
              </button>
            {/each}
          </div>
          <p class="text-[11px] text-white/50">{activeNoise.desc}</p>
        </div>
      {:else}
        <div class="space-y-2">
          <div class="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {#each VISUAL_MODES as vm}
              <button
                type="button"
                on:click={() => (visualMode = vm.id)}
                class="shrink-0 rounded-ui border px-2.5 py-1 text-[11px] uppercase tracking-wider transition-colors {visualMode === vm.id
                  ? 'border-white/55 bg-white/15 font-semibold text-white'
                  : 'border-white/10 text-white/60 hover:text-white'}"
              >
                {vm.label}
              </button>
            {/each}
          </div>
          <div class="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {#each Object.entries(PALETTES) as [key, pal]}
              <button
                type="button"
                on:click={() => (paletteKey = key)}
                class="flex shrink-0 items-center gap-1.5 rounded-ui border px-2.5 py-1 text-[11px] transition-colors {paletteKey === key
                  ? 'border-white/55 bg-white/15 font-semibold text-white'
                  : 'border-white/10 text-white/60 hover:text-white'}"
              >
                <span class="h-2 w-2 rounded-full" style="background: {pal.colors[0]}"></span>
                <span>{pal.label}</span>
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Always-available Sliders -->
      <div class="grid grid-cols-2 gap-3 border-t border-white/10 pt-2">
        <div class="flex items-end gap-2 pb-0.5">
          <Volume2 class="mb-1.5 h-3.5 w-3.5 shrink-0 text-white/60" />
          <div class="flex-1">
            <Slider
              aria-label="Volume"
              min={0}
              max={100}
              step={1}
              bind:value={volume}
              format={(v) => `${v}%`}
              on:input={handleVolumeInput}
            />
          </div>
        </div>

        <div class="flex items-end gap-2 pb-0.5">
          <span
            use:tooltip={{ text: 'Low-pass warmth filter cutoff (Hz)' }}
            class="mb-1.5 shrink-0 cursor-help text-[10px] uppercase tracking-wider text-white/60 underline decoration-dotted decoration-white/30 underline-offset-2"
          >Warmth</span>
          <div class="flex-1">
            <Slider
              aria-label="Warmth low-pass filter"
              min={400}
              max={18000}
              step={200}
              bind:value={toneHz}
              format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
              on:input={handleToneInput}
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
