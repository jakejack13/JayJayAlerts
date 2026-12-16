import { expect, type APIRequestContext, type Page } from '@playwright/test';

let counter = 0;

/** A channel name unique to this test run, so parallel tests never share state. */
export function uniqueChannel(prefix = 'chan'): string {
  counter += 1;
  return `${prefix}_${process.pid}_${counter}_${Date.now().toString(36)}`.slice(0, 25);
}

export async function registerChannel(
  request: APIRequestContext,
  channel: string,
  settings = { followMessage: 'followed!', subMessage: 'just subscribed!' },
): Promise<void> {
  const response = await request.put(`/api/channels/${channel}`, { data: settings });
  expect(response.ok()).toBe(true);
}

export async function openOverlay(page: Page, channel: string): Promise<void> {
  await page.goto(`/${channel}`);
  await expect(page.locator('body[data-ready="true"]')).toBeAttached();
}

export async function sendChat(
  request: APIRequestContext,
  channel: string,
  user: string,
  message: string,
): Promise<void> {
  const response = await request.post('/__test/chat', { data: { channel, user, message } });
  expect(response.status()).toBe(204);
}

export async function sendSub(
  request: APIRequestContext,
  channel: string,
  user: string,
): Promise<void> {
  const response = await request.post('/__test/sub', { data: { channel, user } });
  expect(response.status()).toBe(204);
}
