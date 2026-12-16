import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** The per-channel settings a streamer can edit. */
export interface ChannelSettings {
  followMessage: string;
  subMessage: string;
}

export interface Channel extends ChannelSettings {
  name: string;
}

const CHANNEL_PATTERN = /^[a-z0-9_]{1,25}$/;
const MAX_MESSAGE_LENGTH = 200;

/**
 * Normalizes a Twitch channel name (case-insensitive, optional leading `#`).
 * Returns `undefined` when the name is not a valid Twitch login.
 */
export function normalizeChannel(raw: string): string | undefined {
  const name = raw.trim().replace(/^#/, '').toLowerCase();
  return CHANNEL_PATTERN.test(name) ? name : undefined;
}

interface ChannelRow {
  name: string;
  follow_message: string;
  sub_message: string;
}

function toChannel(row: ChannelRow): Channel {
  return { name: row.name, followMessage: row.follow_message, subMessage: row.sub_message };
}

/** SQLite-backed storage for channel registration and settings. */
export class Store {
  readonly #db: DatabaseSync;

  /** @param path Database file path, or `:memory:` for an ephemeral store. */
  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS channels (
        name TEXT PRIMARY KEY,
        follow_message TEXT NOT NULL DEFAULT '',
        sub_message TEXT NOT NULL DEFAULT ''
      ) STRICT;
    `);
  }

  /** Returns the channel, or `undefined` if it is not registered. */
  getChannel(name: string): Channel | undefined {
    const key = normalizeChannel(name);
    if (!key) return undefined;
    const row = this.#db.prepare('SELECT * FROM channels WHERE name = ?').get(key) as
      ChannelRow | undefined;
    return row && toChannel(row);
  }

  /** Lists every registered channel name. */
  listChannels(): string[] {
    const rows = this.#db.prepare('SELECT name FROM channels ORDER BY name').all() as {
      name: string;
    }[];
    return rows.map((row) => row.name);
  }

  /**
   * Registers the channel if needed and stores its settings.
   * @throws RangeError when the channel name or a message is invalid.
   */
  saveChannel(name: string, settings: ChannelSettings): Channel {
    const key = normalizeChannel(name);
    if (!key) throw new RangeError(`Invalid channel name: ${name}`);
    for (const value of [settings.followMessage, settings.subMessage]) {
      if (value.length > MAX_MESSAGE_LENGTH) {
        throw new RangeError(`Messages are limited to ${MAX_MESSAGE_LENGTH} characters`);
      }
    }
    this.#db
      .prepare(
        `INSERT INTO channels (name, follow_message, sub_message) VALUES (?, ?, ?)
         ON CONFLICT(name) DO UPDATE SET
           follow_message = excluded.follow_message,
           sub_message = excluded.sub_message`,
      )
      .run(key, settings.followMessage, settings.subMessage);
    return { name: key, ...settings };
  }

  close(): void {
    this.#db.close();
  }
}
