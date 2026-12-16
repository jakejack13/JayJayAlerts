import type { Server } from 'socket.io';
import { normalizeChannel } from './store.ts';

/** Anything alerts can be pushed to. */
export interface AlertSink {
  emit(channel: string, text: string): void;
}

export function roomFor(channel: string): string {
  return `channel:${channel}`;
}

/** Fans alerts out to every overlay connected for a channel. */
export class AlertHub implements AlertSink {
  readonly #io: Server;

  constructor(io: Server) {
    this.#io = io;
  }

  emit(channel: string, text: string): void {
    const name = normalizeChannel(channel);
    if (name) this.#io.to(roomFor(name)).emit('alert', { text });
  }
}
