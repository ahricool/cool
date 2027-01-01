<script setup lang="ts">
import CommandDirectory from '~/features/agent-cmd/CommandDirectory.vue';
import { directorySummary } from '~/features/agent-cmd/catalog';
import PageFrame from '../components/PageFrame.vue';
import PageHeader from '../components/PageHeader.vue';
</script>

<template>
  <PageFrame>
    <template #header>
      <PageHeader title="Agent 命令速查" title-lang="zh-CN">
        <div class="post-meta" lang="zh-CN">{{ directorySummary }}</div>
      </PageHeader>
    </template>
    <CommandDirectory class="directory" />
  </PageFrame>
</template>

<style scoped>
.directory {
  --header: var(--reading-header-height);
  --panel: var(--sakura-surface);
  --ink: var(--sakura-text);
  --muted: var(--sakura-muted);
  --border: var(--sakura-border);
  --primary: var(--sakura-accent-strong);
  --selected-text: var(--sakura-button-foreground);
  --selected: var(--sakura-button-primary);
  --soft: var(--sakura-soft);
  --accent: var(--sakura-accent-light-5);
  --shadow: var(--sakura-shadow);
}
</style>
