import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import { AlertService } from './alerts.ts';
import { Store } from './store.ts';
import { TwitchBot, type TmiClient } from './twitch.ts';

class FakeClient extends EventEmitter {
  joins: string[] = [];
  connect() {
    return Promise.resolve(['irc', 443]);
  }
  join(channel: string) {
    this.joins.push(channel);
    return Promise.resolve([channel]);
  }
}

function setup(registered: string[] = ['jakejack']) {
  const store = new Store(':memory:');
  for (const name of registered)
    store.saveChannel(name, { followMessage: '', subMessage: 'subbed!' });
  const alerts: [string, string][] = [];
  const service = new AlertService(store, {
    emit: (channel, text) => alerts.push([channel, text]),
  });
  const client = new FakeClient();
  const bot = new TwitchBot(
    client as unknown as TmiClient,
    service,
    () => store.listChannels(),
    registered,
  );
  return { store, client, bot, alerts };
}

describe('TwitchBot', () => {
  it('turns chat into "display name: message" alerts for the channel', () => {
    const { client, alerts } = setup();
    client.emit('chat', '#JakeJack', { 'display-name': 'Viewer1' }, 'hi & bye #1', false);
    assert.deepEqual(alerts, [['JakeJack', 'Viewer1: hi & bye #1']]);
  });

  it('ignores the bot’s own messages', () => {
    const { client, alerts } = setup();
    client.emit('chat', '#jakejack', { 'display-name': 'Bot' }, 'echo', true);
    assert.deepEqual(alerts, []);
  });

  it('alerts new subscriptions and resubs with the configured message', () => {
    const { client, alerts } = setup();
    client.emit('subscription', '#jakejack', 'newsub', {}, '', {});
    client.emit('resub', '#jakejack', 'oldsub', 5, '', {}, {});
    assert.deepEqual(alerts, [
      ['jakejack', 'newsub subbed!'],
      ['jakejack', 'oldsub subbed!'],
    ]);
  });

  it('ignores channels that are not registered', () => {
    const { client, alerts } = setup();
    client.emit('chat', '#stranger', { 'display-name': 'X' }, 'hello', false);
    assert.deepEqual(alerts, []);
  });

  it('joins channels registered after startup, once', async () => {
    const { store, client, bot } = setup();
    store.saveChannel('newcomer', { followMessage: '', subMessage: '' });
    bot.syncChannels();
    await new Promise((resolve) => setImmediate(resolve));
    bot.syncChannels();
    assert.deepEqual(client.joins, ['#newcomer']);
  });

  it('does not start a second join while one is in flight', async () => {
    const { store, client, bot } = setup();
    store.saveChannel('busy', { followMessage: '', subMessage: '' });
    bot.syncChannels();
    bot.syncChannels();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(client.joins, ['#busy']);
  });

  it('catches up on channels registered before the connection was ready', async () => {
    const { store, client } = setup();
    store.saveChannel('early', { followMessage: '', subMessage: '' });
    client.emit('connected', 'irc', 443);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(client.joins, ['#early']);
  });
});
