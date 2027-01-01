import { expect, test } from '@playwright/test';
import { site } from './urls';
import { defaultSite, defaultHomepage } from '../../packages/content/src/types';

test.beforeEach(async ({ page }) => {
  await page.route('**/public/site', (route) =>
    route.fulfill({
      json: {
        ...defaultSite,
        appearance: {
          ...defaultSite.appearance,
          themeId: 'default',
          background: 'dot',
        },
      },
    }),
  );
  await page.route('**/public/config', (route) =>
    route.fulfill({ json: { homepage: defaultHomepage } }),
  );
});

test('compare usage and find agent-specific names from the command directory', async ({
  page,
  context,
}) => {
  await page.goto(site + '/agent-cmd');
  await expect(page.locator('.site-header.over-banner')).toBeVisible();
  await expect(page.locator('.page-pattern')).toHaveCount(1);
  await expect(page.locator('.page-heading h1')).toHaveText('Agent 命令速查');
  await expect(page.locator('.site-footer')).toBeAttached();
  await expect(page.locator('main')).toHaveCount(1);
  const surface = page.locator('.bar');
  const before = await surface.evaluate(
    (e) => getComputedStyle(e).backgroundColor,
  );
  await page.locator('.floating-theme').click();
  await expect
    .poll(() => surface.evaluate((e) => getComputedStyle(e).backgroundColor))
    .not.toBe(before);
  const usage = page.locator('#details-usage');
  await expect(usage.locator('dt')).toHaveCount(4);
  await expect(usage).toContainText('token');
  await expect(usage).toContainText('订阅额度余量');
  await page.keyboard.press('/');
  const search = page.getByRole('textbox');
  await expect(search).toBeFocused();
  await search.fill('/quota');
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Codex CLI', exact: true }).click();
  await expect(page.getByText('没有匹配的命令')).toBeVisible();
  await page.getByRole('button', { name: '清除搜索和筛选' }).click();
  await page.getByRole('checkbox').check();
  await expect(page.getByText('/insights', { exact: true })).toHaveCount(0);
  await page.getByText('代码与评审', { exact: false }).first().click();
  await expect(page.locator('.results > section')).toHaveCount(1);
  await page.getByRole('button', { name: '全部展开' }).click();
  await expect(page.locator('#details-review')).toContainText('/code-review');
  await page.getByRole('button', { name: '全部收起' }).click();
  await expect(page.locator('article dl')).toHaveCount(0);
  await context.grantPermissions(['clipboard-write', 'clipboard-read']);
  await page.getByRole('button', { name: '复制 /review', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('/review');
  await page
    .getByRole('button', { name: '官方文档与收录范围' })
    .first()
    .click();
  await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(4);
});

test('narrow screens can reach every agent and switch filters mid-list', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(site + '/agent-cmd');
  const claude = page.getByRole('button', {
    name: 'Claude Code CLI',
    exact: true,
  });
  await expect(claude).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: '全部展开' }).click();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.evaluate(() =>
    window.scrollTo({ top: 4500, behavior: 'instant' }),
  );
  await expect
    .poll(() =>
      page.locator('.bar').evaluate((e) => e.getBoundingClientRect().top),
    )
    .toBe(56);
  await claude.click();
  await expect(page.locator('#details-usage')).toBeInViewport();
  await page.getByRole('textbox').fill('/fewer-permission-prompts');
  await expect(page.locator('#details-fewer-permission-prompts')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test('the alternative reading layout keeps its own navigation and background', async ({
  page,
}) => {
  await page.route('**/public/site', (route) =>
    route.fulfill({
      json: {
        ...defaultSite,
        appearance: { ...defaultSite.appearance, themeId: 'ury' },
      },
    }),
  );
  await page.goto(site + '/agent-cmd');
  await expect(page.locator('.ury-masthead')).toBeVisible();
  await expect(page.locator('.ury-main #details-usage dt')).toHaveCount(4);
  await expect(page.locator('.page-pattern,.site-header')).toHaveCount(0);
  await expect(page.locator('main')).toHaveCount(1);
});
