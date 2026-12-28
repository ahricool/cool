<script setup lang="ts">
import { sakuraAppearance } from '../appearance';

const { mode, label, cycle } = useCoolTheme(sakuraAppearance.readerStorageKey);
</script>
<template>
  <button
    type="button"
    class="reading-control floating-theme"
    :aria-label="label"
    :title="label"
    @click="cycle"
  >
    <svg
      class="navigation-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <g v-if="mode === 'system'">
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M12 17v4m-4 0h8" />
      </g>
      <g v-else-if="mode === 'light'">
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
        />
      </g>
      <path
        v-else
        d="M20.2 14.15A8.4 8.4 0 0 1 9.85 3.8a8.4 8.4 0 1 0 10.35 10.35Z"
      />
    </svg>
  </button>
</template>
