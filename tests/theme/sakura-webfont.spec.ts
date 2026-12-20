import { expect, test, type Page } from '@playwright/test';
import { themeFixture } from './fixture';

const family = 'LXGW WenKai Mono';
const prefix = 'lxgw-wenkai-mono';
const rare = '\u{30EDE}';

async function downloadedWebfonts(page: Page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    return performance
      .getEntriesByType('resource')
      .map((entry) => {
        const url = new URL(entry.name);
        const { encodedBodySize } = entry as PerformanceResourceTiming;
        return { path: url.pathname, bytes: encodedBodySize };
      })
      .filter(({ path }) => path.endsWith('.woff2'));
  });
}

test(`${family} loads matching shards and fetches a rare character on demand`, async ({
  page,
}, info) => {
  await themeFixture(page);
  await page.goto('/home');
  const title = page.locator('.story-title').first();
  await expect(title).toContainText('春天的故事');
  await expect(title).toHaveCSS('font-family', new RegExp(`^"?${family}`));

  const initial = await downloadedWebfonts(page);
  await info.attach('initial font responses', {
    body: JSON.stringify(initial, null, 2),
    contentType: 'application/json',
  });
  expect(initial.map(({ path }) => path)).toEqual(
    expect.arrayContaining([
      expect.stringContaining(`/${prefix}-basic`),
      expect.stringContaining(`/${prefix}-common`),
    ]),
  );
  expect(
    initial.every(
      ({ path, bytes }) => path.includes(`/${prefix}-`) && bytes > 0,
    ),
  ).toBe(true);
  expect(initial.reduce((sum, { bytes }) => sum + bytes, 0)).toBeLessThan(
    350_000,
  );

  await title.evaluate((element, character) => {
    element.append(document.createTextNode(character));
  }, rare);
  await expect
    .poll(async () =>
      (await downloadedWebfonts(page)).filter(
        ({ path, bytes }) =>
          bytes > 0 && !initial.some((entry) => entry.path === path),
      ),
    )
    .toEqual([
      {
        path: expect.stringMatching(new RegExp(`/${prefix}-u[0-9a-f]+`)),
        bytes: expect.any(Number),
      },
    ]);
});

test('the garden and editor use the global font without a public theme layout', async ({
  page,
}) => {
  await themeFixture(page);
  await page.goto('/');
  await expect(page.locator('.welcome-world')).toHaveCSS(
    'font-family',
    /^"?LXGW WenKai Mono/,
  );
  await page.route('**/api/v1/admin/tags', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto('/admin/posts/new');
  await expect(page.getByRole('textbox', { name: '正文' })).toHaveCSS(
    'font-family',
    /^"?LXGW WenKai Mono/,
  );
});

test('Ury and Admin share WenKai even with an old saved font choice', async ({
  page,
}) => {
  await themeFixture(page, { themeId: 'ury', font: 'bubble-candy' });
  for (const [url, selector] of [
    ['/home', '[data-theme-root]'],
    ['/admin/settings', '.settings-panel'],
  ] as const) {
    await page.goto(url);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator('body')).toHaveCSS(
      'font-family',
      /^"?LXGW WenKai Mono/,
    );
    const fonts = await downloadedWebfonts(page);
    expect(fonts.length).toBeGreaterThan(0);
    expect(
      fonts.every(
        ({ path, bytes }) => path.includes(`/${prefix}-`) && bytes > 0,
      ),
    ).toBe(true);
  }
  await page.getByRole('tab', { name: '外观', exact: true }).click();
  await expect(
    page.getByRole('slider', { name: '字体大小', exact: true }),
  ).toBeVisible();
  await expect(page.locator('#appearance-font-label')).toHaveCount(0);
  await expect(
    page.getByRole('radio', { name: /LXWG|LXGW|梦幻泡泡糖果/ }),
  ).toHaveCount(0);
});
