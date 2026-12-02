import { expect, test } from '@playwright/test';

const appwriteRowsUrl = 'https://fra.cloud.appwrite.io/v1/**';
const testDish = 'Pasta di prova offline';

const rows = Array.from({ length: 20 }, (_, index) => ({
  $id: `menu-${index}`,
  week: Math.floor(index / 5),
  day: index % 5,
  primi_piatti: [testDish],
  secondi_piatti: ['Pollo'],
  piatto_dello_chef: 'Piatto dello chef',
  contorni: ['Insalata'],
  alternative_variabili: ['Formaggio'],
  meat_label: [],
  fish_label: [],
  vegan_label: [],
}));

test('reopens the saved menu and app shell while offline', async ({ context, page }) => {
  await page.clock.install({ time: new Date('2026-10-26T12:00:00Z') });
  await context.route(appwriteRowsUrl, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-headers': 'accept, x-appwrite-project',
          'access-control-allow-methods': 'GET, OPTIONS',
          'access-control-allow-origin': '*',
        },
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ total: rows.length, rows }),
    });
  });

  await page.goto('/');
  await expect(page.getByText(testDish, { exact: true })).toBeVisible();
  await expect(page.locator('.menu-data-warning')).toHaveCount(0);

  // Let Angular's production service worker install and take control of a
  // subsequent navigation before taking the browser offline.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect(page.getByText(testDish, { exact: true })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText(testDish, { exact: true })).toBeVisible();
  await expect(page.locator('.offline-banner').getByText(/Sei offline/)).toBeVisible();
  await expect(page.locator('.offline-banner').getByText(/Aggiornato il/)).toBeVisible();
});
