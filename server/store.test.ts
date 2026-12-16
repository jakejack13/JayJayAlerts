import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { normalizeChannel, Store } from './store.ts';

const settings = { followMessage: 'thanks for following!', subMessage: 'just subscribed!' };

describe('normalizeChannel', () => {
  it('lowercases and strips a leading #', () => {
    assert.equal(normalizeChannel('#JakeJack'), 'jakejack');
  });

  it('rejects invalid logins', () => {
    assert.equal(normalizeChannel(''), undefined);
    assert.equal(normalizeChannel('bad name&x=1'), undefined);
    assert.equal(normalizeChannel('a'.repeat(26)), undefined);
  });
});

describe('Store', () => {
  it('returns undefined for unknown channels', () => {
    const store = new Store(':memory:');
    assert.equal(store.getChannel('nobody'), undefined);
  });

  it('registers a channel on first save and updates it afterwards', () => {
    const store = new Store(':memory:');
    store.saveChannel('JakeJack', settings);
    store.saveChannel('jakejack', { ...settings, subMessage: 'updated' });
    assert.deepEqual(store.getChannel('JAKEJACK'), {
      name: 'jakejack',
      followMessage: settings.followMessage,
      subMessage: 'updated',
    });
    assert.deepEqual(store.listChannels(), ['jakejack']);
  });

  it('rejects invalid names and over-long messages', () => {
    const store = new Store(':memory:');
    assert.throws(() => store.saveChannel('no spaces', settings), RangeError);
    assert.throws(
      () => store.saveChannel('ok', { ...settings, subMessage: 'x'.repeat(201) }),
      RangeError,
    );
  });

  it('persists across reopening the database file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'jja-'));
    try {
      const file = join(dir, 'nested', 'storage.db');
      const first = new Store(file);
      first.saveChannel('jakejack', settings);
      first.close();
      const second = new Store(file);
      assert.equal(second.getChannel('jakejack')?.subMessage, settings.subMessage);
      second.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
