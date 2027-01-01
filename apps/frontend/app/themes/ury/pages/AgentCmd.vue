<script setup lang="ts">
import CommandDirectory from '~/features/agent-cmd/CommandDirectory.vue';
import { directorySummary } from '~/features/agent-cmd/catalog';
</script>
<template>
  <section lang="zh-CN">
    <h1>Agent 命令速查</h1>
    <p>{{ directorySummary }}</p>
    <CommandDirectory class="directory" />
  </section>
</template>
<style scoped>
.directory {
  --header: 0px;
  --panel: var(--ury-page);
  --ink: var(--ury-text);
  --muted: var(--ury-muted);
  --border: var(--ury-line);
  --primary: var(--ury-code-title);
  --selected-text: var(--ury-page);
  --selected: var(--ury-text);
  --soft: var(--ury-surface);
  --accent: var(--ury-muted);
  --shadow: none;
}
@media (max-width: 900px) {
  .directory {
    --header: 65px;
  }
}
</style>
