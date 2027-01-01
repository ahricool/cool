<script setup lang="ts">
import { agents, filterGroups, type Agent } from '~/features/agent-cmd/catalog';
import Glyph from '~/features/agent-cmd/Glyph.vue';
const store = useSiteStore();
useHead(() => ({
  title: 'Agent 命令速查 · ' + store.site.title,
  meta: [
    {
      name: 'description',
      content:
        '分类对照 Codex CLI、Codex App、Antigravity CLI 和 Claude Code CLI 的斜杠命令、使用场景与差异。',
    },
  ],
}));
const agent = ref<Agent | ''>('');
const category = ref('');
const query = ref('');
const shared = ref(false);
const field = ref<HTMLInputElement>();
const directory = ref<HTMLElement>();
const sources = ref<HTMLDialogElement>();
const matches = computed(() =>
  filterGroups(query.value, agent.value, shared.value),
);
const count = computed(() =>
  matches.value.reduce((n, g) => n + g.commands.length, 0),
);
const visible = computed(() =>
  matches.value.filter(
    (g) => g.commands.length && (!category.value || g.title === category.value),
  ),
);
const names = computed(() =>
  visible.value.flatMap((g) => g.commands.map((c) => c.name)),
);
const open = ref(new Set(['usage']));
const allOpen = computed(() => names.value.every((n) => open.value.has(n)));
function toggle(name: string) {
  if (open.value.has(name)) open.value.delete(name);
  else open.value.add(name);
}
function reset() {
  agent.value = '';
  query.value = '';
  shared.value = false;
  category.value = '';
}
watch(query, () => {
  category.value = '';
});
watch(matches, (list) => {
  if (!list.some((g) => g.title === category.value && g.commands.length))
    category.value = '';
});
watch(names, (list) => {
  open.value = new Set(list.slice(0, 1));
  if (directory.value && directory.value.getBoundingClientRect().top < 0)
    directory.value.scrollIntoView({ behavior: 'instant' });
});
function onKey(e: KeyboardEvent) {
  if (
    e.key === '/' &&
    !e.isComposing &&
    !(
      e.target instanceof HTMLElement &&
      (e.target.isContentEditable ||
        e.target.matches('input, textarea, select'))
    ) &&
    !sources.value?.open &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey
  ) {
    e.preventDefault();
    field.value?.focus();
    field.value?.select();
  }
}
const copied = ref('');
const message = ref('');
let timer: ReturnType<typeof setTimeout>;
async function copy(name: string) {
  try {
    await navigator.clipboard.writeText('/' + name);
    copied.value = name;
    message.value = '已复制 /' + name;
  } catch {
    message.value = '剪贴板不可用，请手动复制 /' + name;
  }
  clearTimeout(timer);
  timer = setTimeout(() => {
    copied.value = '';
    message.value = '';
  }, 1800);
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey);
  clearTimeout(timer);
});
</script>

<template>
  <div ref="directory" class="manual" lang="zh-CN">
    <div class="bar">
      <div class="filters">
        <div class="search">
          <Glyph name="search" />
          <input
            ref="field"
            v-model="query"
            type="text"
            aria-label="搜索命令、功能或场景"
            placeholder="搜索命令、功能或场景…"
            @keydown.esc="query = ''"
          />
          <button
            v-if="query"
            aria-label="清空搜索"
            @click="
              query = '';
              field?.focus();
            "
          >
            <Glyph name="close" />
          </button>
          <kbd v-else>/</kbd>
        </div>
        <div class="agents" role="group" aria-label="按 Agent 筛选">
          <button :aria-pressed="!agent" @click="agent = ''">全部</button>
          <button
            v-for="a in agents"
            :key="a.id"
            :aria-label="a.label"
            :aria-pressed="a.id === agent"
            @click="agent = a.id"
          >
            <Glyph :name="a.id" :class="a.id" /><span>{{ a.label }}</span
            ><span class="compact">{{ a.compact }}</span>
          </button>
        </div>
      </div>
    </div>
    <div class="layout">
      <aside>
        <h2>命令分类</h2>
        <nav aria-label="命令分类">
          <button :aria-pressed="!category" @click="category = ''">
            <Glyph name="all" />全部命令 <small>{{ count }}</small>
          </button>
          <button
            v-for="g in matches"
            :key="g.title"
            :aria-pressed="g.title === category"
            :disabled="!g.commands.length"
            @click="category = g.title"
          >
            <Glyph :name="g.icon" />{{ g.title
            }}<small>{{ g.commands.length }}</small>
          </button>
        </nav>
        <button class="sources" @click="sources?.showModal()">
          <Glyph name="book" />官方文档与收录范围<Glyph name="out" />
        </button>
      </aside>
      <div class="results">
        <div class="options">
          <label><input v-model="shared" type="checkbox" />仅看多端支持</label>
          <button
            :disabled="!names.length"
            @click="open = new Set(allOpen ? [] : names)"
          >
            <Glyph name="expand" />{{
              allOpen && names.length ? '全部收起' : '全部展开'
            }}
          </button>
        </div>
        <section v-for="g in visible" :key="g.title">
          <h2>
            {{ g.title }}<small>{{ g.commands.length }}</small>
          </h2>
          <article
            v-for="c in g.commands"
            :key="c.name"
            :class="{ expanded: open.has(c.name) }"
          >
            <div class="summary">
              <h3>
                <button
                  :aria-expanded="open.has(c.name)"
                  :aria-controls="
                    open.has(c.name) ? 'details-' + c.name : undefined
                  "
                  @click="toggle(c.name)"
                >
                  <code>/{{ c.name }}</code>
                  <span class="description">{{ c.title }}</span>
                  <span v-if="!open.has(c.name)" class="badges">
                    <template v-for="a in agents" :key="a.id">
                      <span v-if="c.details[a.id]" :class="a.id"
                        ><Glyph :name="a.id" />{{ a.label }}</span
                      >
                    </template>
                  </span>
                  <Glyph name="down" class="arrow" />
                </button>
              </h3>
              <button
                class="copy"
                :aria-label="'复制 /' + c.name"
                :title="'复制 /' + c.name"
                @click="copy(c.name)"
              >
                <Glyph :name="copied === c.name ? 'check' : 'copy'" />
              </button>
            </div>
            <div
              v-if="open.has(c.name)"
              :id="'details-' + c.name"
              class="content"
            >
              <p class="scenario">
                <Glyph name="bulb" /><strong>使用场景</strong
                ><span>{{ c.scenario }}</span>
              </p>
              <dl>
                <template v-for="a in agents" :key="a.id">
                  <div
                    v-if="c.details[a.id]"
                    :class="{ chosen: a.id === agent }"
                  >
                    <dt>
                      <span :class="a.id"
                        ><Glyph :name="a.id" />{{ a.label }}</span
                      >
                    </dt>
                    <dd>
                      <template
                        v-for="(part, index) in c.details[a.id]?.split('`')"
                        :key="index"
                        ><code v-if="index % 2">{{ part }}</code
                        ><template v-else>{{ part }}</template></template
                      >
                    </dd>
                  </div>
                </template>
              </dl>
            </div>
          </article>
        </section>
        <div v-if="!names.length" class="empty">
          <h2>没有匹配的命令</h2>
          <button @click="reset">清除搜索和筛选</button>
        </div>
        <footer>
          <button @click="sources?.showModal()">
            <Glyph name="book" />官方文档与收录范围
          </button>
          <button @click="directory?.scrollIntoView()">回到顶部 ↑</button>
        </footer>
      </div>
    </div>
    <dialog
      ref="sources"
      aria-labelledby="sources-title"
      @click.self="sources?.close()"
    >
      <div class="doc">
        <button aria-label="关闭文档说明" @click="sources?.close()">
          <Glyph name="close" />
        </button>
        <h2 id="sources-title">官方文档与收录范围</h2>
        <p>
          2027 年 1 月 1
          日核对。收录交互界面的内置斜杠命令及随附技能、工作流。别名随对应命令列出，未计入项目自定义命令和另装插件。
        </p>
        <p>
          Codex App
          指桌面端。命令会随版本、登录方式、套餐及工作区变化，请以本机输入 /
          后的菜单为准。
        </p>
        <a
          v-for="a in agents"
          :key="a.id"
          :href="a.url"
          target="_blank"
          rel="noopener noreferrer"
          ><Glyph :name="a.id" :class="a.id" />{{ a.label }}<Glyph name="out"
        /></a>
      </div>
    </dialog>
    <div role="status" class="notice" v-show="message">{{ message }}</div>
  </div>
</template>

<style scoped src="./manual.css"></style>
