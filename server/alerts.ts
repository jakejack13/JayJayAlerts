import type { AlertSink } from './hub.ts';
import type { Store } from './store.ts';

/** Turns Twitch events into the alert text shown on a channel's overlay. */
export class AlertService {
  readonly #store: Store;
  readonly #sink: AlertSink;

  constructor(store: Store, sink: AlertSink) {
    this.#store = store;
    this.#sink = sink;
  }

  onChat(channel: string, displayName: string, message: string): void {
    if (!this.#store.getChannel(channel)) return;
    this.#sink.emit(channel, `${displayName}: ${message}`);
  }

  onSubscription(channel: string, username: string): void {
    const registered = this.#store.getChannel(channel);
    if (!registered) return;
    this.#sink.emit(channel, `${username} ${registered.subMessage}`.trim());
  }
}
