/** Reusable display-preference configurations for browser tests. */
import type { Page } from '@playwright/test';

export type DisplayProfileId = 'light' | 'dark' | 'contrast' | 'forced-colors' | 'reduced-motion' | 'narrow' | 'rtl' | 'text-spacing';

export const DISPLAY_PROFILES: Record<DisplayProfileId, { colorScheme?: 'light' | 'dark'; contrast?: 'more' | 'no-preference'; forcedColors?: 'active' | 'none'; reducedMotion?: 'reduce' | 'no-preference'; viewport?: { width: number; height: number }; dir?: 'ltr' | 'rtl'; textSpacing?: boolean }> = {
  light: { colorScheme: 'light' },
  dark: { colorScheme: 'dark' },
  contrast: { contrast: 'more' },
  'forced-colors': { forcedColors: 'active' },
  'reduced-motion': { reducedMotion: 'reduce' },
  narrow: { viewport: { width: 320, height: 800 } },
  rtl: { dir: 'rtl' },
  'text-spacing': { textSpacing: true },
};

export async function applyDisplayProfile(page: Page, id: DisplayProfileId): Promise<void> {
  const profile = DISPLAY_PROFILES[id];
  if (profile.colorScheme || profile.contrast || profile.forcedColors || profile.reducedMotion) {
    await page.emulateMedia({
      colorScheme: profile.colorScheme,
      contrast: profile.contrast,
      forcedColors: profile.forcedColors,
      reducedMotion: profile.reducedMotion,
    });
  }
  if (profile.viewport) {
    await page.setViewportSize(profile.viewport);
  }
  if (profile.dir) {
    await page.evaluate((direction) => { document.documentElement.dir = direction; }, profile.dir);
  }
  if (profile.textSpacing) {
    await page.addStyleTag({ content: `
      * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
      p { margin-block-end: 2em !important; }
    ` });
  }
}
