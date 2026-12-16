import { AlertQueue } from './alert-queue.js';

interface PublicConfig {
  alertDurationMs: number;
}

const channel = window.location.pathname.replace(/^\/+|\/+$/g, '');
const message = document.getElementById('message');
if (!message) throw new Error('Missing #message element');

const config = (await (await fetch('/api/config')).json()) as PublicConfig;
const queue = new AlertQueue(message, config.alertDurationMs);

const socket = io({ query: { channel } });
socket.on('alert', ({ text }) => {
  queue.enqueue(text);
});
document.body.dataset.ready = 'true';
