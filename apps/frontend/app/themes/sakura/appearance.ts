import { normalizeFontSize } from '@cool/content';
import type { ThemeAppearanceDefinition } from '../types';

export const sakuraAppearance = {
  readerStorageKey: 'cool_theme',
  resolve: (saved, preference) => ({
    fontSize: normalizeFontSize(saved.fontSize),
    palette: preference === 'dark' ? 'dark' : 'light',
  }),
} satisfies ThemeAppearanceDefinition;
