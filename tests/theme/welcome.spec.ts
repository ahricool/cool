import { test, expect, type Page } from '@playwright/test';
import { themeFixture } from './fixture';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { env } from 'node:process';
import { gunzipSync } from 'node:zlib';

// Nuxt uses hashed-only production chunk names; find the actual scene module.
const assets = resolve(
  env.THEME_STATIC_ROOT ?? 'apps/frontend/.output/public',
  '_nuxt',
);
const worldChunk = readdirSync(assets).find(
  (file) =>
    file.endsWith('.js') &&
    readFileSync(resolve(assets, file), 'utf8').includes(
      'Unable to build garden geometry',
    ),
);
if (!worldChunk)
  throw new Error('Build the welcome scene before running browser tests');

test('production entry skips route prefetch and ships matching gzip assets', () => {
  const entry = resolve(assets, '../index.html');
  const html = readFileSync(entry, 'utf8');
  expect(html).not.toMatch(/<link\b[^>]*\brel=["']prefetch["']/i);
  expect(html).toMatch(/<link\b[^>]*\brel=["']modulepreload["']/i);
  for (const file of [entry, resolve(assets, worldChunk)]) {
    const original = readFileSync(file);
    const compressed = readFileSync(file + '.gz');
    expect(compressed.length).toBeLessThan(original.length);
    expect(gunzipSync(compressed).equals(original)).toBe(true);
  }
});

// While the scene chunk is still loading, the menu is unavailable. Exercise
// client-side navigation without waiting for that chunk or reloading the page.
async function openHome(page: Page) {
  await page.evaluate(async () => {
    const root = document.getElementById('__nuxt') as HTMLElement & {
      __vue_app__: {
        config: {
          globalProperties: { $router: { push(path: string): Promise<void> } };
        };
      };
    };
    await root.__vue_app__.config.globalProperties.$router.push('/home');
  });
}

/** Scene controls appear after the first render. */
async function sceneReady(page: Page) {
  const supportsWebGL = await page.evaluate(() => {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return false;
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  });
  test.skip(!supportsWebGL, 'This browser does not expose WebGL2');
  await expect(page.locator('.welcome-world')).toHaveAttribute(
    'data-state',
    'ready',
    { timeout: 20000 },
  );
}

/** Only the pink background is visible. */
async function expectBareBackground(page: Page) {
  const world = page.locator('.welcome-world');
  await expect(world).toHaveCSS('background-color', 'rgb(255, 241, 246)');
  await expect(page.getByRole('status')).toHaveCount(0);
  await expect(page.locator('.welcome-world svg:visible')).toHaveCount(0);
  for (const controls of await page.locator('.world-controls').all())
    await expect(controls).toBeHidden();
  await expect(world.locator('a[href="/home"]')).toHaveCount(0);
}

for (const themeId of ['default', 'ury']) {
  test(`welcome is independent and navigation preserves ${themeId}`, async ({
    page,
  }) => {
    await themeFixture(page, { themeId });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute(
      'data-surface',
      'welcome',
    );
    await sceneReady(page);
    await expect(
      page.locator('[data-theme-root], .site-header, .ury-masthead'),
    ).toHaveCount(0);
    const homeLink = page.locator('.welcome-world a[href="/home"]');
    await expect(homeLink).toHaveCount(0);
    await page.getByRole('button', { name: '展开或收起菜单' }).click();
    await expect(homeLink).toHaveAccessibleName('进入首页');
    await homeLink.click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator(`[data-theme-root="${themeId}"]`)).toBeVisible();
    await expect(page.locator('.welcome-canvas canvas')).toHaveCount(0);
    await page.goBack();
    await expect(page.locator('html')).toHaveAttribute(
      'data-surface',
      'welcome',
    );
    await sceneReady(page);
    await expect(homeLink).toHaveCount(0);
    await page.goForward();
    await expect(page.locator(`[data-theme-root="${themeId}"]`)).toBeVisible();
  });
}

test('WebGL failure leaves only the pink background, including narrow screens', async ({
  page,
}) => {
  await themeFixture(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      if (type.includes('webgl')) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('.welcome-world')).toHaveAttribute(
    'data-state',
    'unavailable',
  );
  await expectBareBackground(page);
  // Nothing on the page takes keyboard focus either.
  await page.keyboard.press('Tab');
  expect(
    await page.evaluate(() =>
      document.activeElement?.closest('.welcome-world') ? 'world' : 'outside',
    ),
  ).toBe('outside');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('the garden renders without half-float color buffers', async ({
  page,
}) => {
  await themeFixture(page);
  await page.addInitScript(() => {
    if (!window.WebGL2RenderingContext) return;
    const prototype = WebGL2RenderingContext.prototype;
    const getExtension = prototype.getExtension;
    prototype.getExtension = function (
      this: WebGL2RenderingContext,
      name: string,
    ) {
      if (/^EXT_color_buffer_(half_)?float$/i.test(name)) return null;
      return getExtension.call(this, name);
    } as typeof getExtension;
    const allocate = prototype.texStorage2D;
    prototype.texStorage2D = function (...args) {
      if (args[2] === this.RGBA16F)
        throw new Error(
          'Half-float target allocated without color buffer support',
        );
      allocate.apply(this, args);
    };
  });
  await page.goto('/');
  await sceneReady(page);
  const canvas = page.locator('.welcome-canvas canvas');
  const initial = await canvas.screenshot();
  await page.keyboard.press('6');
  await expect
    .poll(async () => (await canvas.screenshot()).equals(initial))
    .toBe(false);
});

test('the scene shows only the pink background while it loads', async ({
  page,
}) => {
  await themeFixture(page);
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/_nuxt/${worldChunk}`, async (route) => {
    await waiting;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.welcome-world')).toHaveAttribute(
    'data-state',
    'loading',
  );
  await expectBareBackground(page);
  release();
});

test('direct traditional entry does not fetch the welcome Three.js chunk', async ({
  page,
}) => {
  await themeFixture(page);
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('/home');
  await expect(page.locator('.story-card')).toBeVisible();
  expect(
    scripts.some((url) => new URL(url).pathname.endsWith('/' + worldChunk)),
  ).toBe(false);
  await page.goto('/posts/fixture-post');
  await expect(page.locator('.post-header')).toBeVisible();
});

test('a delayed scene import cannot mount after leaving the welcome page', async ({
  page,
}) => {
  await themeFixture(page);
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested = false;
  await page.route(`**/_nuxt/${worldChunk}`, async (route) => {
    requested = true;
    await waiting;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => requested).toBe(true);
  await openHome(page);
  await expect(page.locator('.story-card')).toBeVisible();
  release();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.welcome-canvas canvas')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-surface', 'blog');
});

test('welcome controls follow the persisted reader language', async ({
  page,
  context,
}) => {
  await themeFixture(page);
  await context.addCookies([
    { name: 'cool_locale', value: 'en', url: 'http://127.0.0.1:43871' },
  ]);
  await page.goto('/');
  await sceneReady(page);
  await page.getByRole('button', { name: 'Toggle scene menu' }).click();
  await expect(page.getByRole('slider', { name: 'Time of day' })).toBeVisible();
  // Recreate the panel between paints, so the final controls have exactly
  // the same bounds and a ResizeObserver alone would miss the new buttons.
  await page
    .locator('.doll-toggle')
    .evaluate(async (toggle: HTMLButtonElement) => {
      toggle.click();
      await Promise.resolve();
      toggle.click();
    });
  await expect(page.getByRole('button', { name: 'Rain' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Snow' })).toBeVisible();
  await page.getByRole('link', { name: 'Go to homepage' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('rendered garden rotates, zooms and falls back to the bare background after context loss', async ({
  page,
}) => {
  await themeFixture(page);
  const shaderErrors: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /shader|WebGLProgram/i.test(message.text())
    )
      shaderErrors.push(message.text());
  });
  await page.goto('/');
  const supportsWebGL = await page.evaluate(() => {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return false;
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  });
  test.skip(!supportsWebGL, 'This browser does not expose WebGL2');
  const world = page.locator('.welcome-world');
  const canvas = page.locator('.welcome-canvas canvas');
  await expect(world).toHaveAttribute('data-state', 'ready');
  await page.keyboard.press('6');
  const shrine = await canvas.screenshot();
  // Both events land before the next frame, even on a fast device.
  await page.evaluate(() => {
    for (const type of ['keydown', 'keyup'])
      window.dispatchEvent(new KeyboardEvent(type, { key: 'd', code: 'KeyD' }));
  });
  await expect
    .poll(async () => (await canvas.screenshot()).equals(shrine))
    .toBe(false);
  await page.keyboard.press('1');
  const initial = await canvas.screenshot();
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('The garden canvas has no layout bounds');
  await page.mouse.move(bounds.width * 0.5, bounds.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(bounds.width * 0.65, bounds.height * 0.48, {
    steps: 12,
  });
  await page.mouse.up();
  await expect
    .poll(async () => (await canvas.screenshot()).equals(initial))
    .toBe(false);
  const rotated = await canvas.screenshot();
  await page.mouse.wheel(0, -240);
  await expect
    .poll(async () => (await canvas.screenshot()).equals(rotated))
    .toBe(false);
  expect(shaderErrors).toEqual([]);
  await canvas.evaluate((element) => {
    const context = (element as HTMLCanvasElement).getContext('webgl2');
    const extension = context?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('Context-loss extension unavailable');
    extension.loseContext();
  });
  await expect(world).toHaveAttribute('data-state', 'unavailable');
  await expect(canvas).toBeHidden();
  await expectBareBackground(page);
});

test('doll pull cord controls time and weather, supports keyboard and fits portrait screens', async ({
  page,
}) => {
  await themeFixture(page);
  await page.clock.setFixedTime(new Date('2026-01-01T08:20:00Z'));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await sceneReady(page);
  const canvas = page.locator('.welcome-canvas canvas');
  const capture = () =>
    canvas.screenshot({ mask: [page.locator('.world-controls')] });
  const slider = page.getByRole('slider', { name: '一天中的时间' });
  const toggle = page.getByRole('button', { name: '展开或收起菜单' });
  // No panel or home hit area when only the doll is visible.
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const dock = await toggle.boundingBox();
  expect(dock && dock.y >= 0 && dock.y < 40).toBeTruthy();
  await expect(slider).toHaveCount(0);
  await expect(page.locator('.world-controls')).toHaveCount(1);
  await expect(page.locator('.welcome-world a[href="/home"]')).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(slider).toHaveAttribute('aria-valuetext', '08:00');
  await expect(page.locator('.scene-menu > .ema')).toHaveCount(3);
  await expect(page.locator('.scene-menu')).toHaveText('');
  await expect(page.getByRole('link', { name: '进入首页' })).toHaveAttribute(
    'href',
    '/home',
  );
  // The same accessible button follows the doll down below the last plaque.
  const home = page.locator('.home-link');
  await expect
    .poll(async () => {
      const handle = await toggle.boundingBox();
      const board = await home.boundingBox();
      return !!handle && !!board && handle.y > board.y + board.height;
    })
    .toBe(true);
  await toggle.click();
  await expect.poll(() => toggle.boundingBox()).toEqual(dock);
  await toggle.click();
  await expect(slider).toBeVisible();
  const morning = await capture();
  await slider.fill('16');
  await expect(slider).toHaveAttribute('aria-valuetext', '16:00');
  await expect.poll(async () => (await capture()).equals(morning)).toBe(false);
  const afternoon = await capture();
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(slider).toHaveValue('0');
  await expect(slider).toHaveAttribute('aria-valuetext', '00:00');
  await expect
    .poll(async () => (await capture()).equals(afternoon))
    .toBe(false);
  // Compare the same sky without the keyboard focus ring above the plaque.
  await slider.blur();
  const night = await capture();
  await slider.press('End');
  await slider.blur();
  await expect(slider).toHaveValue('24');
  await expect.poll(async () => (await capture()).equals(night)).toBe(true);
  const clear = page.getByRole('button', { name: '晴天' });
  const rain = page.getByRole('button', { name: '小雨' });
  const snow = page.getByRole('button', { name: '下雪' });
  await expect(clear).toHaveAttribute('aria-pressed', 'true');
  await rain.click();
  await expect(rain).toHaveAttribute('aria-pressed', 'true');
  await expect(clear).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await capture()).equals(night)).toBe(false);
  const rainyNight = await capture();
  await snow.click();
  await expect(snow).toHaveAttribute('aria-pressed', 'true');
  await expect(rain).toHaveAttribute('aria-pressed', 'false');
  await expect
    .poll(async () => (await capture()).equals(rainyNight))
    .toBe(false);
  await clear.click();
  await expect(clear).toHaveAttribute('aria-pressed', 'true');
  await expect(snow).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await capture()).equals(night)).toBe(true);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const controls of await page.locator('.world-controls').all()) {
    const bounds = await controls.boundingBox();
    expect(
      bounds &&
        bounds.x >= 0 &&
        bounds.x + bounds.width <= 320 &&
        bounds.y >= 0 &&
        bounds.y + bounds.height <= 844,
    ).toBeTruthy();
  }
  await toggle.click();
  await expect(slider).toHaveCount(0);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.press('Enter');
  await page.keyboard.press('Tab');
  await expect(slider).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(slider).toHaveCount(0);
  await toggle.click();
  await expect(slider).toHaveValue('24');
  await canvas.click({ position: { x: 24, y: 416 } });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.welcome-world a[href="/home"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the scene clock follows live changes to reduced motion', async ({
  page,
}) => {
  await themeFixture(page);
  await page.clock.install();
  await page.clock.setFixedTime(new Date('2026-01-01T08:55:00Z'));
  await page.goto('/');
  await sceneReady(page);
  await page.getByRole('button', { name: '展开或收起菜单' }).click();
  const slider = page.getByRole('slider', { name: '一天中的时间' });
  await expect(slider).toHaveAttribute('aria-valuetext', '22:00');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(slider).not.toHaveAttribute('aria-valuetext', '22:00');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Manual adjustments still work while simulated time is paused.
  await slider.fill('14');
  await expect(slider).toHaveAttribute('aria-valuetext', '14:00');
  await page.clock.fastForward(3000);
  await expect(slider).toHaveAttribute('aria-valuetext', '14:00');
});

test.describe('touch camera', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 740 } });

  test('parallel drag pans, pinch zooms and one finger still rotates', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(90000);
    test.skip(
      browserName !== 'chromium',
      'Multi-touch input uses Chromium CDP',
    );
    await themeFixture(page);
    await page.goto('/');
    await sceneReady(page);
    const canvas = page.locator('.welcome-canvas canvas');
    const client = await page.context().newCDPSession(page);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      ...xs: number[]
    ) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: xs.map((x, id) => ({ id, x, y: 400 })),
      });

    const initial = await canvas.screenshot();
    await touch('touchStart', 100, 200);
    await touch('touchMove', 150, 250);
    await touch('touchEnd');
    await expect
      .poll(async () => (await canvas.screenshot()).equals(initial))
      .toBe(false);

    const panned = await canvas.screenshot();
    await touch('touchStart', 150, 250);
    await touch('touchMove', 100, 300);
    await touch('touchEnd');
    await expect
      .poll(async () => (await canvas.screenshot()).equals(panned))
      .toBe(false);

    const zoomed = await canvas.screenshot();
    await touch('touchStart', 150);
    await touch('touchMove', 210);
    await touch('touchEnd');
    await expect
      .poll(async () => (await canvas.screenshot()).equals(zoomed))
      .toBe(false);
  });
});
