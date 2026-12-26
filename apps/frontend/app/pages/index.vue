<script setup lang="ts">
import type { WelcomeWorld, Weather } from '~/features/welcome/world';

definePageMeta({ layout: false });
const host = ref<HTMLElement>();
const controls = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const state = ref<'loading' | 'ready' | 'unavailable'>('loading');
const { locale } = useCoolI18n();
const english = computed(() => locale.value === 'en');
const hour = ref(0);
// The menu opens on demand and only exists once the scene is ready.
const menuOpen = ref(false);
const timeValue = computed(() => {
  const minutes = Math.round(hour.value * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});
let world: WelcomeWorld | undefined;
let cancelled = false;
watch(hour, (value) => world?.setHour(value));
// A manual choice restarts the countdown to the next weather roll.
const WEATHER_MS = 60 * 1000;
const weather = ref<Weather>('clear');
let weatherUntil = 0;
watch(weather, (value) => world?.setWeather(value));
function selectWeather(value: Weather) {
  weather.value = value;
  weatherUntil = performance.now() + WEATHER_MS;
}
// One in-scene day per real hour. Dragging the slider pauses the clock.
const DAY_MS = 60 * 60 * 1000;
const dragging = ref(false);
function closeMenu(restoreFocus = false) {
  menuOpen.value = false;
  dragging.value = false;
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
function syncClock() {
  clearInterval(clock);
  if (motion?.matches || state.value !== 'ready') return;
  // Start a fresh minute without replaying time spent in reduced motion.
  lastTick = performance.now();
  weatherUntil = lastTick + WEATHER_MS;
  clock = setInterval(tick, 250);
}
// The sky samples this same clock between the less frequent lighting/UI ticks.
function sampleHour(now = performance.now()) {
  if (
    state.value !== 'ready' ||
    dragging.value ||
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
useHead({ title: '梦桜' });
onMounted(async () => {
  try {
    const { mountWelcomeWorld } = await import('~/features/welcome/world');
    if (cancelled || !host.value) return;
    // Start at the same point in the hourly cycle after a reload.
    hour.value = ((Date.now() % DAY_MS) / DAY_MS) * 24;
    world = mountWelcomeWorld(
      host.value,
      () => {
        state.value = 'unavailable';
        clearInterval(clock);
      },
      controls.value,
      sampleHour,
    );
    state.value = 'ready';
    motion = matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', syncClock);
    syncClock();
  } catch {
    if (!cancelled) state.value = 'unavailable';
  }
});
onBeforeUnmount(() => {
  cancelled = true;
  motion?.removeEventListener('change', syncClock);
  clearInterval(clock);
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
        @click="menuOpen = !menuOpen"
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
            @pointerdown="dragging = true"
            @pointerup="dragging = false"
            @pointercancel="dragging = false"
            @blur="dragging = false"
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
  </main>
</template>

<style>
html[data-surface='welcome'],
html[data-surface='welcome'] body {
  margin: 0;
  background: #fff1f6;
}
</style>
<style scoped>
.welcome-world {
  position: fixed;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  color: #334b4a;
  background: #fff1f6;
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
.world-controls {
  --inset: 20px;
  position: absolute;
  --lead: 34px;
  top: calc(max(var(--inset), env(safe-area-inset-top)) + var(--lead));
  /* Allow the lower plaques to swing past the top eyelet. */
  right: calc(32px + env(safe-area-inset-right));
  /* Keep the chain's coordinate system even when only the doll is visible. */
  width: 117px;
  min-height: 1px;
  height: min(
    383px,
    100dvh - 2 * var(--inset) - var(--lead) - 27px - env(safe-area-inset-top) -
      env(safe-area-inset-bottom)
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
.time-ema input {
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
