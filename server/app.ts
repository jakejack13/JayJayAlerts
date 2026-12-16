import { timingSafeEqual } from 'node:crypto';
import { createServer, type Server as HttpServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { Server as SocketServer } from 'socket.io';
import { AlertService } from './alerts.ts';
import type { Config } from './config.ts';
import { AlertHub, roomFor } from './hub.ts';
import { normalizeChannel, type Store } from './store.ts';

/** The repository root, found by walking up to package.json (works from `server/` and `dist/server/`). */
function findRoot(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) return dir;
    if (dirname(dir) === dir) throw new Error('Could not locate project root');
  }
}

const ROOT = findRoot(import.meta.dirname);
const WEB_DIR = join(ROOT, 'web');
const ASSET_DIR = join(ROOT, 'dist', 'web');

export interface App {
  server: HttpServer;
  alerts: AlertService;
  io: SocketServer;
}

function tokenMatches(expected: string, header: string | undefined): boolean {
  const given = Buffer.from(header?.replace(/^Bearer\s+/i, '') ?? '');
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export interface AppHooks {
  /** Called after channel settings are saved (including first-time registration). */
  onChannelSaved?: (name: string) => void;
}

export function createApp(config: Config, store: Store, hooks: AppHooks = {}): App {
  const app = express();
  app.disable('x-powered-by');
  const server = createServer(app);
  const io = new SocketServer(server);
  const alerts = new AlertService(store, new AlertHub(io));

  app.use((_req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(express.json({ limit: '4kb' }));
  app.use('/assets', express.static(ASSET_DIR));

  app.get('/api/config', (_req, res) => {
    res.json({
      authRequired: config.adminToken !== undefined,
      alertDurationMs: config.alertDurationMs,
    });
  });

  app.get('/api/channels/:name', (req, res) => {
    const name = normalizeChannel(req.params.name);
    if (!name) {
      res.status(400).json({ error: 'Invalid channel name' });
      return;
    }
    const channel = store.getChannel(name);
    res.json({
      name,
      registered: channel !== undefined,
      followMessage: channel?.followMessage ?? '',
      subMessage: channel?.subMessage ?? '',
    });
  });

  app.put('/api/channels/:name', (req: Request<{ name: string }>, res: Response) => {
    if (config.adminToken && !tokenMatches(config.adminToken, req.headers.authorization)) {
      res.status(401).json({ error: 'Invalid or missing admin token' });
      return;
    }
    const body: unknown = req.body;
    const { followMessage, subMessage } = (body ?? {}) as Record<string, unknown>;
    if (!isString(followMessage) || !isString(subMessage)) {
      res.status(400).json({ error: 'followMessage and subMessage must be strings' });
      return;
    }
    try {
      const saved = store.saveChannel(req.params.name, { followMessage, subMessage });
      hooks.onChannelSaved?.(saved.name);
      res.json(saved);
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
    }
  });

  if (config.testMode) {
    app.post('/__test/chat', (req, res) => {
      const { channel, user, message } = req.body as Record<string, string>;
      alerts.onChat(channel ?? '', user ?? '', message ?? '');
      res.status(204).end();
    });
    app.post('/__test/sub', (req, res) => {
      const { channel, user } = req.body as Record<string, string>;
      alerts.onSubscription(channel ?? '', user ?? '');
      res.status(204).end();
    });
  }

  app.get('/', (_req, res) => {
    res.sendFile(join(WEB_DIR, 'settings.html'));
  });

  app.get('/:channel', (req, res, next) => {
    const name = normalizeChannel(req.params.channel);
    if (!name || !store.getChannel(name)) {
      next();
      return;
    }
    res.sendFile(join(WEB_DIR, 'overlay.html'));
  });

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not found\n');
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error);
    res.status(500).type('text/plain').send('Internal server error\n');
  });

  io.on('connection', (socket) => {
    const requested = socket.handshake.query.channel;
    const name = isString(requested) ? normalizeChannel(requested) : undefined;
    if (!name || !store.getChannel(name)) {
      socket.disconnect(true);
      return;
    }
    void socket.join(roomFor(name));
  });

  return { server, alerts, io };
}
