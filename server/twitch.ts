import tmi from 'tmi.js';
import type { AlertService } from './alerts.ts';
import type { TwitchConfig } from './config.ts';

/** The slice of the tmi.js client the bot depends on (keeps the bot testable). */
export type TmiClient = Pick<tmi.Client, 'on' | 'connect' | 'join'>;

export function createTmiClient(config: TwitchConfig, channels: string[]): tmi.Client {
  return new tmi.Client({
    identity: { username: config.username, password: config.oauthToken },
    channels,
    connection: {
      reconnect: true,
      ...(config.server && { server: config.server }),
      ...(config.port && { port: config.port }),
      ...(config.secure !== undefined && { secure: config.secure }),
    },
  });
}

/** Listens to Twitch chat and feeds chat messages and subscriptions to the alert service. */
export class TwitchBot {
  readonly #client: TmiClient;
  readonly #listChannels: () => string[];
  readonly #joined: Set<string>;
  readonly #joining = new Set<string>();

  /**
   * @param client A tmi.js client already configured with `initialChannels`.
   * @param listChannels Returns every registered channel (used to join channels added later).
   */
  constructor(
    client: TmiClient,
    alerts: AlertService,
    listChannels: () => string[],
    initialChannels: string[],
  ) {
    this.#client = client;
    this.#listChannels = listChannels;
    this.#joined = new Set(initialChannels);

    client.on('chat', (channel, userstate, message, self) => {
      if (self) return;
      alerts.onChat(
        stripHash(channel),
        userstate['display-name'] ?? userstate.username ?? '',
        message,
      );
    });
    client.on('subscription', (channel, username) => {
      alerts.onSubscription(stripHash(channel), username);
    });
    client.on('resub', (channel, username) => {
      alerts.onSubscription(stripHash(channel), username);
    });
    client.on('connected', () => {
      this.syncChannels();
    });
  }

  async start(): Promise<void> {
    await this.#client.connect();
  }

  /** Joins any registered channel the bot is not in yet. Safe to call at any time. */
  syncChannels(): void {
    for (const name of this.#listChannels()) {
      if (this.#joined.has(name) || this.#joining.has(name)) continue;
      this.#joining.add(name);
      this.#client
        .join(`#${name}`)
        .then(
          () => this.#joined.add(name),
          (error: unknown) => {
            console.error(`Could not join #${name}:`, error);
          },
        )
        .finally(() => this.#joining.delete(name));
    }
  }
}

function stripHash(channel: string): string {
  return channel.replace(/^#/, '');
}
