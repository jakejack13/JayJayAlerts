import { expect, test } from '@playwright/test';
import { uniqueChannel } from './helpers.ts';

test('saving requires the admin token when one is configured', async ({ page }) => {
  const channel = uniqueChannel();
  await page.goto('/');
  await page.getByLabel('Channel').fill(channel);
  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByLabel('Sub message').fill('hello');

  await page.getByLabel('Admin token').fill('wrong');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toContainText('Could not save');

  await page.getByLabel('Admin token').fill('test-token');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText(`Saved ${channel}`);
});
