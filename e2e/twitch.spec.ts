import { expect, test } from '@playwright/test';
import { openOverlay, registerChannel, uniqueChannel } from './helpers.ts';

const fake = 'http://127.0.0.1:3199';

async function waitUntilJoined(
  request: import('@playwright/test').APIRequestContext,
  channel: string,
): Promise<void> {
  await expect
    .poll(async () => (await (await request.get(`${fake}/joined`)).json()) as string[], {
      timeout: 10_000,
    })
    .toContain(channel);
}

test('chat sent over Twitch IRC appears on the channel overlay', async ({ page, request }) => {
  const channel = uniqueChannel('irc');
  await registerChannel(request, channel);
  await waitUntilJoined(request, channel);
  await openOverlay(page, channel);

  const sent = await request.post(`${fake}/chat`, {
    data: { channel, user: 'Viewer1', message: 'hello from twitch & friends #1' },
  });
  expect(sent.ok()).toBe(true);
  await expect(page.locator('#message')).toHaveText('Viewer1: hello from twitch & friends #1');
});

test('a Twitch subscription shows the channel’s sub message', async ({ page, request }) => {
  const channel = uniqueChannel('irc');
  await registerChannel(request, channel, {
    followMessage: '',
    subMessage: 'subscribed, welcome!',
  });
  await waitUntilJoined(request, channel);
  await openOverlay(page, channel);

  await request.post(`${fake}/sub`, { data: { channel, user: 'NewSub' } });
  await expect(page.locator('#message')).toHaveText('NewSub subscribed, welcome!');
});

test('chat in a channel nobody registered is ignored', async ({ page, request }) => {
  const registered = uniqueChannel('irc');
  await registerChannel(request, registered);
  await waitUntilJoined(request, registered);
  await openOverlay(page, registered);

  await request.post(`${fake}/chat`, {
    data: { channel: uniqueChannel('stranger'), user: 'X', message: 'not for you' },
  });
  await request.post(`${fake}/chat`, {
    data: { channel: registered, user: 'Y', message: 'for you' },
  });
  await expect(page.locator('#message')).toHaveText('Y: for you');
});
