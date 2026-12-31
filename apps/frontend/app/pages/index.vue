<script setup lang="ts">
import { loadGarden } from '~/features/welcome/load-garden';
import type { WelcomeWorld, Weather } from '~/features/welcome/world';

definePageMeta({ layout: false });
const host = ref<HTMLElement>();
const controls = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const state = ref<'loading' | 'ready' | 'unavailable'>('loading');
const { locale } = useCoolI18n();
const english = computed(() => locale.value === 'en');
const hour = ref(0);
const paused = ref(false);
const clockTitle = computed(() =>
  english.value
    ? paused.value
      ? 'Resume time and weather'
      : 'Pause time and weather'
    : paused.value
      ? '继续时间和天气'
      : '暂停时间和天气',
);
// The menu opens on demand and only exists once the scene is ready.
const menuOpen = ref(false);
const timeValue = computed(() => {
  const minutes = Math.round(hour.value * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});
let world: WelcomeWorld | undefined;
const loading = new AbortController();
watch(hour, (value) => world?.setHour(value));
// A manual choice restarts the countdown to the next weather roll.
const WEATHER_MS = 60 * 1000;
const weather = ref<Weather>('clear');
let weatherUntil = 0;
let weatherRemaining = WEATHER_MS;
watch(weather, (value) => world?.setWeather(value));
function selectWeather(value: Weather) {
  weather.value = value;
  weatherRemaining = WEATHER_MS;
  weatherUntil = performance.now() + WEATHER_MS;
}
// One in-scene day per real hour. Dragging the slider pauses the clock.
const DAY_MS = 60 * 60 * 1000;
let dragPointer: number | undefined;
function startDragging(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || dragPointer !== undefined)
    return;
  dragPointer = event.pointerId;
  world?.setDraggingTime(true);
}
function releasePointer(event: PointerEvent) {
  if (event.pointerId === dragPointer) stopDragging();
}
function stopDragging() {
  if (dragPointer === undefined) return;
  dragPointer = undefined;
  lastTick = performance.now();
  world?.setDraggingTime(false);
}
function toggleMenu() {
  if (menuOpen.value) closeMenu();
  else menuOpen.value = true;
}
function closeMenu(restoreFocus = false) {
  menuOpen.value = false;
  stopDragging();
  if (restoreFocus) trigger.value?.focus();
}
function onFocusOut(event: FocusEvent) {
  if (
    event.relatedTarget instanceof Node &&
    !(event.currentTarget as HTMLElement).contains(event.relatedTarget)
  )
    closeMenu();
}
let clock: ReturnType<typeof setInterval> | undefined;
let motion: MediaQueryList | undefined;
let lastTick = 0;
// Pause only the day/night cycle and weather rolls. The world's animation
// clock continues to drive wind, walking and falling rain or snow.
function toggleClock() {
  if (!paused.value) hour.value = sampleHour();
  paused.value = !paused.value;
  syncClock();
  world?.setClockPaused(paused.value);
}
function syncClock() {
  const now = performance.now();
  if (clock !== undefined) {
    clearInterval(clock);
    clock = undefined;
    weatherRemaining = Math.max(0, weatherUntil - now);
  }
  if (paused.value || motion?.matches || state.value !== 'ready') return;
  lastTick = now;
  weatherUntil = now + weatherRemaining;
  clock = setInterval(tick, 250);
}
// The sky samples this same clock between the less frequent lighting/UI ticks.
function sampleHour(now = performance.now()) {
  if (
    state.value !== 'ready' ||
    paused.value ||
    dragPointer !== undefined ||
    motion?.matches ||
    document.hidden
  )
    return hour.value;
  const elapsed = Math.min(now - lastTick, 1000);
  return (hour.value + (elapsed / DAY_MS) * 24) % 24;
}
function tick() {
  const now = performance.now();
  hour.value = sampleHour(now);
  lastTick = now;
  if (document.hidden || state.value !== 'ready') return;
  if (now >= weatherUntil) {
    const roll = Math.random();
    weather.value = roll < 0.1 ? 'snow' : roll < 0.2 ? 'rain' : 'clear';
    weatherUntil = now + WEATHER_MS;
  }
}
// The SPA shares index.html with the blog and admin. Scope installation
// hints and the dynamic browser tint to this page's lifetime.
const appleWebApp = 'standalone' in navigator;
const tint = ref('#fff1f6');
useHead({
  title: '梦桜',
  link: [{ rel: 'manifest', href: '/welcome-manifest.json' }],
  meta: [
    {
      name: 'viewport',
      content: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
    { name: 'mobile-web-app-capable', content: 'yes' },
    // Legacy iOS install hint only. Recent WebKit can ignore translucent
    // status bars, so layout never depends on it being honored.
    ...(appleWebApp
      ? [
          { name: 'apple-mobile-web-app-capable', content: 'yes' },
          {
            name: 'apple-mobile-web-app-status-bar-style',
            content: 'black-translucent',
          },
        ]
      : []),
  ],
});
useHead(() => ({
  meta: [{ name: 'theme-color', content: tint.value }],
  htmlAttrs: { style: `--welcome-sky: ${tint.value}` },
}));

let tintTimer: ReturnType<typeof setInterval> | undefined;
function syncTint() {
  if (world && !document.hidden) tint.value = world.skyColor();
}
onMounted(async () => {
  try {
    const garden = loadGarden(loading.signal);
    const { mountWelcomeWorld } = await import('~/features/welcome/world');
    if (loading.signal.aborted || !host.value) return;
    // Start at the same point in the hourly cycle after a reload.
    const previewNight =
      import.meta.dev && new URLSearchParams(location.search).has('night');
    hour.value = previewNight ? 0 : ((Date.now() % DAY_MS) / DAY_MS) * 24;
    world = await mountWelcomeWorld(
      host.value,
      () => {
        state.value = 'unavailable';
        clearInterval(clock);
        clearInterval(tintTimer);
        tint.value = '#fff1f6';
      },
      { garden, signal: loading.signal },
      controls.value,
      sampleHour,
    );
    if (loading.signal.aborted) return world.dispose();
    if (previewNight) toggleClock();
    state.value = 'ready';
    // The range can lose focus or disappear before the pointer is released.
    const options = { signal: loading.signal };
    window.addEventListener('pointerup', releasePointer, options);
    window.addEventListener('pointercancel', releasePointer, options);
    window.addEventListener('blur', stopDragging, options);
    syncTint();
    tintTimer = setInterval(syncTint, 500);
    motion = matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', syncClock);
    syncClock();
  } catch {
    if (!loading.signal.aborted) {
      loading.abort();
      state.value = 'unavailable';
    }
  }
});
onBeforeUnmount(() => {
  loading.abort();
  motion?.removeEventListener('change', syncClock);
  clearInterval(clock);
  clearInterval(tintTimer);
  world?.dispose();
});
</script>

<template>
  <main class="welcome-world" :data-state="state">
    <div
      ref="host"
      class="welcome-canvas"
      @pointerdown="closeMenu()"
      role="img"
      :aria-label="
        english
          ? 'A miniature shrine on a summer meadow where Sparkle walks in the courtyard. Drag to rotate, drag with two fingers to pan, scroll or pinch to zoom.'
          : '草坪上的神社微缩庭院，花火在前院散步。拖动旋转，双指同向拖动平移，滚轮或双指捏合缩放。'
      "
    />
    <div class="welcome-safe">
      <nav
        ref="controls"
        class="world-controls"
        :aria-label="english ? 'Scene controls' : '场景控制'"
        @keydown.esc.stop="closeMenu(true)"
        @focusout="onFocusOut"
      >
        <button
          ref="trigger"
          type="button"
          class="doll-toggle"
          :aria-label="english ? 'Toggle scene menu' : '展开或收起菜单'"
          :aria-expanded="menuOpen"
          :aria-controls="menuOpen ? 'scene-menu' : undefined"
          @click="toggleMenu"
        />
        <div
          v-if="menuOpen && state === 'ready'"
          id="scene-menu"
          class="scene-menu"
        >
          <div class="ema time-ema">
            <input
              id="scene-time"
              v-model.number="hour"
              type="range"
              min="0"
              max="24"
              step="0.1"
              :aria-label="english ? 'Time of day' : '一天中的时间'"
              :aria-valuetext="timeValue"
              @pointerdown="startDragging"
              @lostpointercapture="releasePointer"
              @blur="stopDragging"
            />
            <button
              type="button"
              class="clock-toggle"
              :aria-label="
                english ? 'Pause time and weather' : '暂停时间和天气'
              "
              :aria-pressed="paused"
              :title="clockTitle"
              @click="toggleClock"
            />
          </div>
          <div
            class="ema weather-row"
            role="group"
            :aria-label="english ? 'Weather' : '天气'"
          >
            <button
              type="button"
              :aria-label="english ? 'Clear' : '晴天'"
              :aria-pressed="weather === 'clear'"
              @click="selectWeather('clear')"
            />
            <button
              type="button"
              :aria-label="english ? 'Rain' : '小雨'"
              :aria-pressed="weather === 'rain'"
              @click="selectWeather('rain')"
            />
            <button
              type="button"
              :aria-label="english ? 'Snow' : '下雪'"
              :aria-pressed="weather === 'snow'"
              @click="selectWeather('snow')"
            />
          </div>
          <NuxtLink
            class="ema home-link"
            to="/home"
            :prefetch="false"
            :aria-label="english ? 'Go to homepage' : '进入首页'"
          />
        </div>
      </nav>
    </div>
  </main>
</template>

<style>
html[data-surface='welcome'],
html[data-surface='welcome'] body {
  margin: 0;
  background: var(--welcome-sky, #fff1f6);
}
</style>
<style scoped>
.welcome-world {
  position: fixed;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  color: #334b4a;
  background: var(--welcome-sky, #fff1f6);
}
.welcome-canvas {
  position: absolute;
  inset: 0;
  touch-action: none;
}
.welcome-world[data-state='unavailable'] .welcome-canvas {
  visibility: hidden;
}
.welcome-canvas :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
.welcome-safe {
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-right: env(safe-area-inset-right, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
  --safe-left: env(safe-area-inset-left, 0px);
  position: absolute;
  inset: 0;
  /* Observe the anchor edges independently. Swapping left/right cutouts
     moves the hit areas without resizing a four-sided safe rectangle. */
  top: var(--safe-top);
  right: var(--safe-right);
  pointer-events: none;
}
.world-controls {
  --inset: 20px;
  position: absolute;
  --lead: 34px;
  top: calc(var(--inset) + var(--lead));
  /* Allow the lower plaques to swing past the top eyelet. */
  right: 32px;
  /* Keep the chain's coordinate system even when only the doll is visible. */
  width: clamp(1px, 100% - 64px - var(--safe-left), 117px);
  min-height: 1px;
  height: min(
    383px,
    100% - 2 * var(--inset) - var(--lead) - 27px - var(--safe-bottom)
  );
  pointer-events: none;
}
.welcome-world:not([data-state='ready']) .world-controls {
  visibility: hidden;
}
.world-controls button {
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  color: inherit;
  font: inherit;
}
.world-controls :focus-visible {
  outline: 2px solid #862537;
  outline-offset: 3px;
}
.doll-toggle {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 1;
  width: 56px;
  height: 74px;
  pointer-events: auto;
  border-radius: 36%;
  touch-action: manipulation;
}
.scene-menu {
  position: absolute;
  inset: 0;
}
/* Only the focus rings and hit areas are native. The meshes follow these controls. */
.ema {
  position: absolute;
  top: 0;
  right: 0;
  pointer-events: auto;
  transform: scale(0);
}
.ema:focus-visible,
.ema :focus-visible {
  outline: 5px solid #862537;
  outline-offset: 2px;
}
/* The clock face is centred at x=42 on the 214-unit board. */
.clock-toggle {
  position: absolute;
  left: 0;
  top: 0;
  width: 64px;
  height: 100%;
  touch-action: manipulation;
}
.time-ema input {
  touch-action: none;
  appearance: none;
  position: absolute;
  left: 64px;
  width: 138px;
  margin: 0;
  height: 100%;
  background: transparent;
  cursor: pointer;
}
.time-ema input::-webkit-slider-thumb {
  appearance: none;
  width: 34px;
  height: 34px;
  background: transparent;
}
.time-ema input::-moz-range-thumb {
  width: 34px;
  height: 34px;
  background: transparent;
  border: 0;
}
.time-ema input::-moz-range-track {
  background: transparent;
}
.weather-row {
  display: flex;
}
.weather-row button {
  flex: 1;
}
@media (max-width: 600px), (max-height: 420px) {
  .world-controls {
    --inset: 12px;
  }
}
</style>
