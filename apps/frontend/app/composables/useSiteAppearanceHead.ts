import { defaultAppearance } from '@cool/content';
import {
  resolveSiteTheme,
  resolveThemeColorMode,
  siteThemes,
} from '~/themes/registry';

/** Both Nuxt roots establish the active surface; CSS remains isolated after SPA navigation. */
export function useSiteAppearanceHead() {
  const route = useRoute();
  const systemMode = useSystemColorMode();
  const adminMode = useResolvedPalette(adminPaletteKey, systemMode);
  const pinia = useNuxtApp().$pinia;
  const store = pinia ? useSiteStore(pinia) : undefined;
  const appearance = computed(
    () => store?.site.appearance ?? defaultAppearance,
  );
  const { locale, contentLang } = useCoolI18n();
  const isWelcome = computed(() => route.path === '/');
  const isAdmin = computed(() => /^\/admin(?:\/|$)/.test(route.path));
  const theme = computed(() => resolveSiteTheme(appearance.value.themeId));
  const keys = siteThemes.flatMap(({ appearance }) =>
    appearance.readerStorageKey ? [appearance.readerStorageKey] : [],
  );
  const preferences = Object.fromEntries(
    [...new Set(keys)].map((key) => [key, useResolvedPalette(key, systemMode)]),
  );
  const publicAppearance = computed(() => {
    const key = theme.value.appearance.readerStorageKey;
    return theme.value.appearance.resolve(
      appearance.value,
      key ? preferences[key]!.value : null,
    );
  });
  const dark = computed(() =>
    isAdmin.value
      ? adminMode.value === 'dark'
      : resolveThemeColorMode(
          theme.value,
          publicAppearance.value.palette === 'dark' ? 'dark' : 'light',
        ) === 'dark',
  );
  onMounted(() => {
    if (store && !store.loaded && !store.failed) void store.load();
  });
  useHead(() => ({
    htmlAttrs: {
      class: !isWelcome.value && dark.value ? 'dark' : '',
      lang: contentLang(locale.value),
      'data-surface': isWelcome.value
        ? 'welcome'
        : isAdmin.value
          ? 'admin'
          : 'blog',
      ...(!isAdmin.value ? publicAppearance.value.attributes : {}),
      'data-site-theme': isAdmin.value ? undefined : theme.value.id,
      style: `--site-font-scale: ${(isAdmin.value ? appearance.value.fontSize : publicAppearance.value.fontSize) / 100}`,
    },
    bodyAttrs: {
      class: isWelcome.value
        ? 'welcome-ui'
        : isAdmin.value
          ? 'admin-ui'
          : `${theme.value.directory}-ui`,
    },
    link: [
      {
        key: 'site-icon',
        rel: 'icon',
        type: 'image/svg+xml',
        href: isAdmin.value ? '/favicon.svg' : theme.value.assets.icon,
      },
      ...(isAdmin.value || theme.value.assets.touchIcon
        ? [
            {
              key: 'touch-icon',
              rel: 'apple-touch-icon' as const,
              sizes: '180x180',
              href: isAdmin.value
                ? '/apple-touch-icon.png'
                : (theme.value.assets.touchIcon ?? '/apple-touch-icon.png'),
            },
          ]
        : []),
    ],
  }));
  const ready = computed(() => !store || store.initialized);
  return { appearance, dark, isAdmin, ready };
}
