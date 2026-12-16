import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createApp, type App } from './app.ts';
import type { Config } from './config.ts';
import { Store } from './store.ts';

const baseConfig: Config = {
  port: 0,
  host: '127.0.0.1',
  databasePath: ':memory:',
  adminToken: undefined,
  alertDurationMs: 100,
  testMode: false,
  twitch: undefined,
};

async function start(config: Config): Promise<{ app: App; url: string }> {
  const app = createApp(config, new Store(':memory:'));
  await new Promise<void>((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  return { app, url: `http://127.0.0.1:${(app.server.address() as AddressInfo).port}` };
}

const json = { 'Content-Type': 'application/json' };
const settings = JSON.stringify({ followMessage: 'f', subMessage: 's' });

describe('channel API', () => {
  let app: App;
  let url: string;
  before(async () => ({ app, url } = await start(baseConfig)));
  after(() => app.io.close());

  it('reports unregistered channels with empty defaults', async () => {
    const body: unknown = await (await fetch(`${url}/api/channels/Someone`)).json();
    assert.deepEqual(body, {
      name: 'someone',
      registered: false,
      followMessage: '',
      subMessage: '',
    });
  });

  it('saves and reads back settings', async () => {
    const put = await fetch(`${url}/api/channels/Someone`, {
      method: 'PUT',
      headers: json,
      body: settings,
    });
    assert.equal(put.status, 200);
    const body = (await (await fetch(`${url}/api/channels/someone`)).json()) as Record<
      string,
      unknown
    >;
    assert.equal(body.registered, true);
    assert.equal(body.subMessage, 's');
  });

  it('rejects invalid names and bodies', async () => {
    const badName = await fetch(`${url}/api/channels/bad%20name`, {
      method: 'PUT',
      headers: json,
      body: settings,
    });
    assert.equal(badName.status, 400);
    const badBody = await fetch(`${url}/api/channels/ok`, {
      method: 'PUT',
      headers: json,
      body: '{"subMessage":1}',
    });
    assert.equal(badBody.status, 400);
  });

  it('serves the overlay only for registered channels', async () => {
    assert.equal((await fetch(`${url}/someone`)).status, 200);
    assert.equal((await fetch(`${url}/unregistered`)).status, 404);
    assert.equal((await fetch(`${url}/favicon.ico`)).status, 404);
  });

  it('does not expose test endpoints outside test mode', async () => {
    const res = await fetch(`${url}/__test/chat`, { method: 'POST', headers: json, body: '{}' });
    assert.equal(res.status, 404);
  });
});

describe('admin token', () => {
  let app: App;
  let url: string;
  before(async () => ({ app, url } = await start({ ...baseConfig, adminToken: 'secret' })));
  after(() => app.io.close());

  it('requires the token to save settings', async () => {
    const put = (auth?: string) =>
      fetch(`${url}/api/channels/someone`, {
        method: 'PUT',
        headers: auth ? { ...json, Authorization: auth } : json,
        body: settings,
      });
    assert.equal((await put()).status, 401);
    assert.equal((await put('Bearer wrong')).status, 401);
    assert.equal((await put('Bearer secret')).status, 200);
  });
});
