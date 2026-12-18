import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __game: {
      ready: boolean;
      life: { minute: number; seed: number; people: { act: string | null; brain: { src: string; preset: string | null } }[]; dilemma: unknown };
    };
  }
}

const life = (p: Page) => p.evaluate(() => {
  const l = window.__game.life;
  const p = l.people[0]!;
  return { minute: l.minute, seed: l.seed, act: p.act, brain: p.brain, dilemma: l.dilemma, people: l.people.length };
});

async function fresh(page: Page, intro = false) {
  await page.goto('/');
  await page.evaluate(async (intro) => {
    localStorage.clear();
    if (!intro) localStorage.setItem('human-brain-prefs', JSON.stringify({ introSeen: true }));
    await new Promise((r) => { const q = indexedDB.deleteDatabase('human-brain'); q.onsuccess = q.onerror = q.onblocked = r; });
  }, intro);
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready);
}

/** Answers any dilemma so time keeps running. */
async function clearDilemma(page: Page) {
  const btn = page.locator('.dilemma button.self');
  if (await btn.isVisible()) await btn.click();
}

test.beforeEach(async ({ page }) => {
  await fresh(page);
});

test('loads and time runs', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("A Man's Code");
  const a = await life(page);
  await page.getByRole('button', { name: 'Turbo' }).click();
  await page.waitForTimeout(1500);
  const b = await life(page);
  expect(b.minute).toBeGreaterThan(a.minute + 30);
});

test('orders get an answer', async ({ page }) => {
  await page.getByRole('tab', { name: 'Orders' }).click();
  await page.getByRole('button', { name: 'Shower' }).click();
  await expect(page.locator('.answer')).toHaveText(/Okay|Refused|already|afford|hour/);
});

test('an endless loop in the brain is stopped and the old brain comes back', async ({ page }) => {
  await page.getByRole('tab', { name: 'Code' }).click();
  const before = (await life(page)).brain;
  await page.locator('#src').fill('function score(a, me, t) {\n  while (true) {}\n}');
  await page.getByRole('button', { name: 'Load into the brain' }).click();
  await expect(page.locator('.msg')).toContainText('endless loop', { timeout: 5000 });
  expect((await life(page)).brain).toEqual(before);

  // The game keeps going, and decisions still work.
  await page.getByRole('button', { name: 'Turbo' }).click();
  const m = (await life(page)).minute;
  await page.waitForTimeout(500);
  await clearDilemma(page);
  await page.waitForTimeout(1500);
  expect((await life(page)).minute).toBeGreaterThan(m + 20);
});

test('a brain that hangs only later is replaced while running', async ({ page }) => {
  // Fine for the check (at 07:30), hangs from 09:00 on.
  await page.getByRole('tab', { name: 'Code' }).click();
  await page.locator('#src').fill('function score(a, me, t) {\n  if (t.hour >= 9) while (true) {}\n  return a.id === "stare" ? 50 : 0;\n}');
  await page.getByRole('button', { name: 'Load into the brain' }).click();
  await expect(page.locator('.msg')).toContainText('Loaded');
  await page.getByRole('button', { name: 'Turbo' }).click();
  await expect(page.locator('.msg')).toContainText('Went back to the previous brain', { timeout: 15000 });
  const m = (await life(page)).minute;
  await clearDilemma(page);
  await page.waitForTimeout(1500);
  await clearDilemma(page);
  expect((await life(page)).minute).toBeGreaterThan(m);
});

test('the life is saved and comes back after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Turbo' }).click();
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.evaluate(() => (window as unknown as { __game: { save(): Promise<void> } }).__game.save());
  const saved = await life(page);
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready);
  const back = await life(page);
  expect(back.seed).toBe(saved.seed);
  expect(back.minute).toBeGreaterThanOrEqual(saved.minute);
});

test('switches to Greek and to a woman', async ({ page }) => {
  await page.getByRole('button', { name: 'Ελληνικά' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Κώδικας ενός άντρα');
  await page.getByRole('tab', { name: 'Χαρακτήρας' }).click();
  await page.getByRole('radio', { name: 'Γυναίκα' }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Κώδικας μιας γυναίκας');
  await expect(page.getByRole('heading', { name: 'Ποια είναι' })).toBeVisible();
});

test('tabs work with the keyboard', async ({ page }) => {
  await page.getByRole('tab', { name: 'Mind' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Why?' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Why?' })).toBeFocused();
});

test('the editor colours code and marks the line of an error', async ({ page }) => {
  await page.getByRole('tab', { name: 'Code' }).click();
  await expect(page.locator('.editor .tk-keyword').first()).toHaveText('function');
  await page.locator('#src').fill('function score(a) {\n  let s = 0;\n  s += nope.x;\n  return s;\n}');
  await page.locator('#src').press('Control+Enter');
  await expect(page.locator('.msg')).toContainText('line 3');
  await expect(page.locator('.gutter .err')).toHaveText('3');
});

test('the Why tab explains the last decision', async ({ page }) => {
  await page.getByRole('tab', { name: 'Why?' }).click();
  const act = (await life(page)).act;
  await expect(page.locator('.why-row.chosen')).toHaveCount(1);
  expect(await page.locator('.why-row').count()).toBeGreaterThan(10);
  await expect(page.locator('.why-table')).toContainText('Total');
  // Picking another option shows its numbers.
  const other = page.locator('.why-row:not(.chosen)').first();
  await other.click();
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  expect(act).toBeTruthy();
});

test('two brains live the same week side by side', async ({ page }) => {
  await page.getByRole('tab', { name: 'Compare' }).click();
  await page.getByLabel('Brain B').selectOption('sunday');
  await page.getByRole('button', { name: 'Live the week twice' }).click();
  await expect(page.locator('.lab-table')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.lab-table')).toContainText('Sunday forever');
  await expect(page.locator('.day')).toHaveCount(7);
});

test('a brain that hangs in the comparison is stopped with a message', async ({ page }) => {
  await page.getByRole('tab', { name: 'Code' }).click();
  await page.locator('#src').fill('function score(a, me, t) {\n  if (t.day >= 2) while (true) {}\n  return 0;\n}');
  await page.getByRole('tab', { name: 'Compare' }).click();
  await page.getByLabel('Brain B').selectOption('draft');
  // Shorten the limit for the test.
  await page.evaluate(() => { (window as unknown as { __compareLimit: number }).__compareLimit = 1500; });
  await page.getByRole('button', { name: 'Live the week twice' }).click();
  await expect(page.locator('.msg')).toContainText('endless loop', { timeout: 10000 });
  await expect(page.locator('.msg')).toContainText('Editor draft');
  // The game still runs.
  const m = (await life(page)).minute;
  await page.getByRole('button', { name: 'Turbo' }).click();
  await page.waitForTimeout(800);
  await clearDilemma(page);
  await page.waitForTimeout(800);
  expect((await life(page)).minute).toBeGreaterThan(m);
});

test('someone moves in: two people, shared flat, their own minds', async ({ page }) => {
  await page.getByRole('tab', { name: 'Character' }).click();
  await page.getByLabel('Name', { exact: true }).last().fill('Eleni');
  await page.getByRole('button', { name: 'Moves in' }).click();
  await expect(page.getByRole('group', { name: 'Whose life you are looking at' })).toBeVisible();
  expect((await life(page)).people).toBe(2);
  await expect(page.getByText('Closeness')).toBeVisible();
  // Switch to her: the panels follow.
  await page.getByRole('button', { name: 'Eleni' }).first().click();
  await page.getByRole('tab', { name: 'Mind' }).click();
  await expect(page.locator('.why').first()).toContainText('Eleni');
  // Time runs for both.
  await page.getByRole('button', { name: 'Turbo' }).click();
  const m = (await life(page)).minute;
  await page.waitForTimeout(800);
  await clearDilemma(page);
  await page.waitForTimeout(800);
  expect((await life(page)).minute).toBeGreaterThan(m + 20);
  // A house rule can be proposed.
  await page.getByRole('tab', { name: 'Character' }).click();
  await page.getByRole('button', { name: 'Propose' }).first().click();
  await page.getByRole('tab', { name: 'Journal' }).click();
  await expect(page.locator('.log')).toContainText(/house rule|No agreement/);
});

test('a week later: the weekly review with charts, and a life goal', async ({ page }) => {
  await page.getByRole('tab', { name: 'Mind' }).click();
  await expect(page.getByRole('heading', { name: 'Life so far' })).toBeVisible();
  await page.getByRole('radio', { name: 'Get fit (fitness 60)' }).click();
  await expect(page.getByRole('radio', { name: 'Get fit (fitness 60)' })).toHaveAttribute('aria-checked', 'true');
  // Live a week in a few seconds.
  await page.evaluate(async () => {
    const g = (window as unknown as { __game: { command(c: unknown): Promise<unknown>; driver: { run(n: number): Promise<number> } } }).__game;
    await g.command({ type: 'auto', on: true });
    let left = 7 * 1440;
    while (left > 0) left -= Math.max(1, await g.driver.run(Math.min(left, 2000)));
  });
  await page.getByRole('tab', { name: /Week/ }).click();
  await expect(page.getByRole('heading', { name: 'Week 1' })).toBeVisible();
  expect(await page.locator('svg.chart').count()).toBeGreaterThanOrEqual(3);
  await expect(page.getByText('Skills this week')).toBeVisible();
});

test('a first visit starts with a short introduction', async ({ page }) => {
  await fresh(page, true);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Step 1 of 5');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(dialog).toContainText('Step 2 of 5');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready);
  await expect(page.getByRole('dialog')).toBeHidden();
  // It can be opened again from the header.
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('several saved lives: start another, then go back to the first', async ({ page }) => {
  const first = (await life(page)).seed;
  await page.getByRole('button', { name: 'Lives' }).click();
  await page.getByRole('button', { name: 'New life: Woman' }).click();
  await page.waitForFunction((s) => window.__game.life.seed !== s, first);
  await page.getByRole('button', { name: 'Lives' }).click();
  const items = page.locator('.lives li');
  await expect(items).toHaveCount(2);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForFunction((s) => window.__game.life.seed === s, first);
  // Deleting the other one needs two presses.
  await page.getByRole('button', { name: 'Lives' }).click();
  const del = page.locator('.lives li:not(.current)').getByRole('button', { name: /Delete/ });
  await del.click();
  await page.locator('.lives li:not(.current)').getByRole('button', { name: /Sure/ }).click();
  await expect(items).toHaveCount(1);
});

test('sound can be muted, and stays muted', async ({ page }) => {
  const btn = page.getByRole('button', { name: 'Sound' });
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready);
  await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
});

test('installable app: manifest, service worker, and it opens offline', async ({ page, context }) => {
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel=manifest]')!.getAttribute('href')!;
    return (await fetch(href)).json();
  });
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512')).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Let the first install finish caching everything.
  await expect.poll(() => page.evaluate(async () => {
    const keys = await caches.keys();
    return keys.length ? (await (await caches.open(keys[0]!)).keys()).length : 0;
  }), { timeout: 15000 }).toBeGreaterThan(10);
  // Offline, the service worker serves the page and everything it needs.
  // (Playwright's offline mode does not route a reload's modules through the worker,
  // so this checks the files directly; a reload with the server stopped was checked by hand.)
  await context.setOffline(true);
  const served = await page.evaluate(async () => {
    const urls = ['./', ...[...document.scripts].map((s) => s.src), ...[...document.querySelectorAll('link[rel=stylesheet]')].map((l) => (l as HTMLLinkElement).href), './manifest.webmanifest'];
    return Promise.all(urls.map(async (u) => { try { return (await fetch(u)).status; } catch { return 0; } }));
  });
  await context.setOffline(false);
  expect(served.length).toBeGreaterThanOrEqual(3);
  for (const st of served) expect(st).toBe(200);
});

test('Thinkoula: free questions on the home computer, asked from Orders', async ({ page }) => {
  await page.getByRole('tab', { name: 'Mind' }).click();
  await expect(page.getByRole('heading', { name: 'Thinkoula, the AI helper' })).toBeVisible();
  await expect(page.getByText('Free plan: 0 of 3 questions today')).toBeVisible();
  await page.getByRole('tab', { name: 'Orders' }).click();
  await expect(page.getByRole('button', { name: 'Ask Thinkoula' })).toBeVisible();
});
