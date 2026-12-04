// End-to-end checks in a real Chromium (software WebGL). Run: npx playwright test
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  // software WebGL is too slow for the full Hyper3D models; the model files are checked separately below
  await page.addInitScript(() => { window.__thinWallsNoModels = true; });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('title screen lists six nights, only the first unlocked', async ({ page }) => {
  await expect(page.locator('#title h1')).toHaveText('Thin Walls');
  const nights = page.locator('.night');
  await expect(nights).toHaveCount(6);
  await expect(nights.nth(0)).toBeEnabled();
  for (let i = 1; i < 6; i++) await expect(nights.nth(i)).toBeDisabled();
});

test('night one can be solved by hanging keys and ringing the bell', async ({ page }) => {
  await page.click('#play');
  await expect(page.locator('#voicemail')).toBeVisible();
  await expect(page.locator('#vm-text')).toContainText('key rack');
  await page.click('#vm-close');
  // wrong placement first: bell reports a count, not which keys
  const lvl = await page.evaluate(() => window.__thinWalls.level.solution);
  const rooms = Object.values(lvl);
  const guests = Object.keys(lvl);
  for (let i = 0; i < guests.length; i++) {
    await page.locator(`.guest[data-id="${guests[i]}"]`).click();
    await page.evaluate((r) => window.__thinWalls.hangKey(r), rooms[(i + 1) % rooms.length]);
  }
  await page.click('#bell');
  await expect(page.locator('#status')).toContainText('0 of 3 keys');
  for (let i = 0; i < guests.length; i++) {
    await page.locator(`.guest[data-id="${guests[i]}"]`).click();
    await page.evaluate((r) => window.__thinWalls.hangKey(r), rooms[i]);
  }
  await page.click('#bell');
  await expect(page.locator('#done')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#done-stars')).toHaveText('★★☆');
  await page.screenshot({ path: 'e2e/out/night1-solved.png' });
  await page.click('#done-menu');
  await expect(page.locator('.night').nth(1)).toBeEnabled();
});

test('clicking a listening point plays and logs it', async ({ page }) => {
  await page.click('#play');
  await page.click('#vm-close');
  await page.locator('#log li').first().click();
  await expect(page.locator('#status')).toContainText('Listening at the door of 101');
  await expect(page.locator('#log li').first()).toContainText('heard');
});

test('caption mode writes out what was heard', async ({ page }) => {
  await page.check('#captions');
  await page.click('#play');
  await page.click('#vm-close');
  await page.locator('#log li').first().click();
  await expect(page.locator('#log li').first()).toContainText('a cello');
});

test('every night renders without errors', async ({ page }) => {
  for (let i = 0; i < 6; i++) {
    await page.evaluate((n) => { window.__thinWalls.start(n); }, i);
    await expect(page.locator('#vm-title')).toHaveText(`Night ${['One', 'Two', 'Three', 'Four', 'Five', 'Six'][i]}`, { timeout: 30000 });
    await page.click('#vm-close');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `e2e/out/night${i + 1}.png` });
    const n = await page.evaluate(() => window.__thinWalls.level.points.length);
    await expect(page.locator('#log li')).toHaveCount(n);
  }
});

test('every Hyper3D model in public/models loads as glTF', async ({ page }) => {
  const fs = await import('node:fs');
  const names = fs.readdirSync('public/models').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
  expect(names.length).toBeGreaterThan(0);
  for (const n of names) {
    const r = await page.evaluate((m) => window.__thinWalls.probeModel(m), n);
    expect(r.tris, n).toBeGreaterThan(100);
    expect(r.tris, n).toBeLessThan(100000);
  }
});
