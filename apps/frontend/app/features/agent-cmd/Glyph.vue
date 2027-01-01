<script setup lang="ts">
defineProps<{ name: string }>();
const paths: Record<string, string> = {
  all: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  chart: 'M12 3a9 9 0 1 0 9 9h-9z M16 2v6h6a8 8 0 0 0-6-6z',
  chat: 'M7 17l-4 4V6q0-3 3-3h12q3 0 3 3v8q0 3-3 3z M8 8h8M8 12h5',
  brain:
    'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6zM19 2v4m-2-2h4',
  folder: 'M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z M3 10h18',
  code: 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  flow: 'M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4m-6 4v-4h12v4',
  puzzle:
    'M4 4h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v4h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6z',
  pen: 'M4 15L16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1z M14 5l5 5',
  shield: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
  tune: 'M3 6h4m4 0h10M7 4h4v4H7z M3 12h11m4 0h3m-7-2h4v4h-4z M3 18h5m4 0h9M8 16h4v4H8z',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3h.01',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2z M4 15q-1 0-1-2V5q0-2 2-2h8q2 0 2 2',
  check: 'M4 12l5 5L20 6',
  down: 'M6 9l6 6 6-6',
  expand: 'M7 8l5-5 5 5M7 16l5 5 5-5',
  close: 'M6 6l12 12M6 18L18 6',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  bulb: 'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4z M10 21h4',
  out: 'M6 18L18 6M8 6h10v10',
  cli: 'M4 5h16v14H4z M7 9l3 3-3 3m6 0h4',
  app: 'M6 4h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V7q0-3 3-3z M3 9h18 M7 6.5h.1 M10 6.5h.1',
  agy: 'M3 18Q6 17 9 8Q12 0 15 8Q18 17 21 18 M7 14q5-4 10 0',
  claude:
    'M12 2v20M2 12h20M7 3.34l10 17.32M3.34 7l17.32 10M3.34 17L20.66 7M7 20.66L17 3.34',
};
</script>
<template>
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.85"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
