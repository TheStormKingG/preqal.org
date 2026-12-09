import { test, expect } from '@playwright/test';

/* A tab opened before a release asks for page files the release renamed.
   It must reload itself onto the new release, and if a page still cannot
   load, show a message with a reload button, never a blank screen
   (blank screens seen 9 Dec 2026). The dev server serves each page as its
   own module, so blocking that module stands in for a renamed file. */

const URL = 'http://localhost:3000/';
const RESOURCES = /\/pages\/Resources\.tsx(\?.*)?$/;

test('a missing page file reloads the site once and the page opens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Decline/i }).click().catch(() => {});
  let blocked = 0;
  await page.route(RESOURCES, (r) => (blocked++ === 0 ? r.fulfill({ status: 404, body: 'gone' }) : r.continue()));
  await page.getByRole('link', { name: 'Templates' }).first().click();
  // The Templates page's own heading (the home heading lingers during the page change).
  await expect(page.getByRole('heading', { level: 1, name: /Start building/i })).toBeVisible({ timeout: 15_000 });
  expect(page.url()).toContain('/resources');
  expect(blocked, 'the first try failed and the reload fetched it').toBeGreaterThanOrEqual(2);
});

test('a page that still cannot load shows a reload message, not a blank screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Decline/i }).click().catch(() => {});
  await page.route(RESOURCES, (r) => r.fulfill({ status: 404, body: 'gone' }));
  await page.getByRole('link', { name: 'Templates' }).first().click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('This page did not load', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Reload the page' })).toBeVisible();
  // and the nav is still there, so the reader can go elsewhere
  await expect(page.getByRole('link', { name: 'Contact' }).first()).toBeVisible();
});
