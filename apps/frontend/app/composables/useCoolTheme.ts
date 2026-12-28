import type { ColorMode } from '../themes/types';

export const adminPaletteKey = 'cool_admin_theme';

export function useSystemColorMode() {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const mode = ref<ColorMode>(query.matches ? 'dark' : 'light');
  function update() {
    mode.value = query.matches ? 'dark' : 'light';
  }
  query.addEventListener('change', update);
  onScopeDispose(() => query.removeEventListener('change', update));
  return mode;
}

const nextMode = { system: 'light', light: 'dark', dark: 'system' } as const;
const names = { system: '跟随系统', light: '浅色', dark: '深色' };

export function useCoolTheme(storageKey: string) {
  const mode = useReaderPalette(storageKey);
  const { t } = useCoolI18n();
  const label = computed(() =>
    t('当前为{current}，切换到{next}', {
      current: t(names[mode.value]),
      next: t(names[nextMode[mode.value]]),
    }),
  );
  function cycle() {
    mode.value = nextMode[mode.value];
  }
  return { mode, label, cycle };
}
