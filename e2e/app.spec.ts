import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __game: {
      ready: boolean;
      life: { minute: number; seed: number; act: string | null; brain: { src: string; preset: string | null }; dilemma: number | null };
    };
  }
}

const life = (p: Page) => p.evaluate(() => {
  const l = window.__game.life;
  return { minute: l.minute, seed: l.seed, act: l.act, brain: l.brain, dilemma: l.dilemma };
});

async function fresh(page: Page) {
  await page.goto('/');
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((r) => { const q = indexedDB.deleteDatabase('human-brain'); q.onsuccess = q.onerror = q.onblocked = r; });
  });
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
  await page.getByRole('radio', { name: 'Γυναίκα' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Κώδικας μιας γυναίκας');
  await expect(page.getByRole('heading', { name: 'Ποια είναι' })).toBeVisible();
});

test('tabs work with the keyboard', async ({ page }) => {
  await page.getByRole('tab', { name: 'Mind' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Orders' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Orders' })).toBeFocused();
});
