import { expect, test } from '@playwright/test';
import { uniqueChannel } from './helpers.ts';

test('a streamer can register a channel and later reload its settings', async ({ page }) => {
  const channel = uniqueChannel();
  await page.goto('/');
  await page.getByLabel('Channel').fill(channel);
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('status')).toHaveText(`${channel} is new`);

  await page.getByLabel('Follow message').fill('thanks for the follow');
  await page.getByLabel('Sub message').fill('is now subscribed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText(`Saved ${channel}`);
  await expect(page.locator('#overlay-url')).toHaveText(new RegExp(`/${channel}$`));

  await page.reload();
  await page.getByLabel('Channel').fill(channel.toUpperCase());
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('status')).toHaveText(`Loaded ${channel}`);
  await expect(page.getByLabel('Follow message')).toHaveValue('thanks for the follow');
  await expect(page.getByLabel('Sub message')).toHaveValue('is now subscribed');
});

test('the overlay URL shown after saving opens the overlay', async ({ page }) => {
  const channel = uniqueChannel();
  await page.goto('/');
  await page.getByLabel('Channel').fill(channel);
  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.locator('#overlay-url').click();
  await expect(page.locator('body[data-ready="true"]')).toBeAttached();
  await expect(page).toHaveURL(new RegExp(`/${channel}$`));
});

test('an invalid channel name is rejected', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Channel').fill('not a valid name!');
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('status')).toHaveText('Invalid channel name');
  await expect(page.getByLabel('Sub message')).toBeHidden();
});

test('the admin token field is hidden when no token is configured', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Admin token')).toBeHidden();
});
