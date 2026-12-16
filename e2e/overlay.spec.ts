import { expect, test } from '@playwright/test';
import { openOverlay, registerChannel, sendChat, sendSub, uniqueChannel } from './helpers.ts';

test('unregistered channels have no overlay', async ({ page }) => {
  const response = await page.goto(`/${uniqueChannel('nobody')}`);
  expect(response?.status()).toBe(404);
});

test('a chat message shows as "name: message" and then clears', async ({ page, request }) => {
  const channel = uniqueChannel();
  await registerChannel(request, channel);
  await openOverlay(page, channel);

  await sendChat(request, channel, 'Viewer1', 'hello there');
  const message = page.locator('#message');
  await expect(message).toHaveText('Viewer1: hello there');
  await expect(message).toHaveText('');
});

test('a subscription uses the channel’s configured sub message', async ({ page, request }) => {
  const channel = uniqueChannel();
  await registerChannel(request, channel, { followMessage: '', subMessage: 'joined the party!' });
  await openOverlay(page, channel);

  await sendSub(request, channel, 'NewSub');
  await expect(page.locator('#message')).toHaveText('NewSub joined the party!');
});

test('alerts display one at a time in the order received', async ({ page, request }) => {
  const channel = uniqueChannel();
  await registerChannel(request, channel);
  await openOverlay(page, channel);

  await sendChat(request, channel, 'A', 'first');
  await sendChat(request, channel, 'B', 'second');
  await sendChat(request, channel, 'C', 'third');

  const message = page.locator('#message');
  await expect(message).toHaveText('A: first');
  await expect(message).toHaveText('B: second');
  await expect(message).toHaveText('C: third');
  await expect(message).toHaveText('');
});

test('special characters survive intact and HTML is not interpreted', async ({ page, request }) => {
  const channel = uniqueChannel();
  await registerChannel(request, channel);
  await openOverlay(page, channel);

  const text = 'a&b=c #1 <img src=x onerror=alert(1)> 100%';
  await sendChat(request, channel, 'Tricky', text);
  await expect(page.locator('#message')).toHaveText(`Tricky: ${text}`);
  await expect(page.locator('#message img')).toHaveCount(0);
});

test('alerts only reach the overlay of their own channel', async ({ browser, request }) => {
  const mine = uniqueChannel('mine');
  const other = uniqueChannel('other');
  await registerChannel(request, mine);
  await registerChannel(request, other);
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const [pageMine, pageOther] = [await context.newPage(), await context.newPage()];
  await openOverlay(pageMine, mine);
  await openOverlay(pageOther, other);

  await sendChat(request, mine, 'Viewer', 'only for mine');
  await expect(pageMine.locator('#message')).toHaveText('Viewer: only for mine');
  await expect(pageOther.locator('#message')).toHaveText('');
  await context.close();
});

test('a channel registered while the server is running works without a restart', async ({
  page,
  request,
}) => {
  const channel = uniqueChannel('late');
  await registerChannel(request, channel);
  await openOverlay(page, channel);
  await sendChat(request, channel, 'Late', 'hi');
  await expect(page.locator('#message')).toHaveText('Late: hi');
});

test('every overlay connected to a channel receives the alert', async ({ browser, request }) => {
  const channel = uniqueChannel();
  await registerChannel(request, channel);
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const [one, two] = [await context.newPage(), await context.newPage()];
  await openOverlay(one, channel);
  await openOverlay(two, channel);

  await sendChat(request, channel, 'Fan', 'broadcast');
  await expect(one.locator('#message')).toHaveText('Fan: broadcast');
  await expect(two.locator('#message')).toHaveText('Fan: broadcast');
  await context.close();
});
