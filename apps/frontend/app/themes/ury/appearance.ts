import { normalizeUryAppearance } from '@cool/content';
import type { ThemeAppearanceDefinition } from '../types';

/** Light or dark comes from the device, with no reader choice. */
export const uryAppearance: ThemeAppearanceDefinition = {
  resolve: (saved) => {
    const settings = normalizeUryAppearance(saved.ury);
    return {
      fontSize: settings.fontSize,
      palette: 'system',
      attributes: { 'data-ury-width': settings.readingWidth },
    };
  },
};
