import type { Ref } from 'vue';
import type { ColorMode } from '../themes/types';

type Preference = ColorMode | 'system';

function readPreference(key: string, fallback: Preference): Preference {
  try {
    const saved = window.localStorage.getItem(key);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return fallback;
  }
}

function usePaletteState(key: string) {
  return useState<Preference>(`reader-palette:${key}`, () =>
    readPreference(key, 'system'),
  );
}

/** The app root owns synchronization. External changes never trigger a write. */
export function useResolvedPalette(key: string, system: Ref<ColorMode>) {
  const preference = usePaletteState(key);
  function refresh() {
    preference.value = readPreference(key, preference.value);
  }
  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) refresh();
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) refresh();
  }
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', onPageShow);
  onScopeDispose(() => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', onPageShow);
  });
  return computed(() =>
    preference.value === 'system' ? system.value : preference.value,
  );
}

/** Share the choice across layout remounts. Only explicit changes are persisted. */
export function useReaderPalette(key: string) {
  const preference = usePaletteState(key);
  return computed({
    get: () => preference.value,
    set(value: Preference) {
      preference.value = value;
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // The current tab can still switch modes.
      }
    },
  });
}
