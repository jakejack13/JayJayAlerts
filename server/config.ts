export interface TwitchConfig {
  username: string;
  oauthToken: string;
  /** Override the IRC endpoint (used by the end-to-end tests' fake Twitch). */
  server?: string;
  port?: number;
  secure?: boolean;
}

export interface Config {
  port: number;
  host: string;
  databasePath: string;
  /** When set, saving channel settings requires `Authorization: Bearer <token>`. */
  adminToken: string | undefined;
  alertDurationMs: number;
  /** Enables `/__test/*` endpoints that simulate Twitch events. Never enable in production. */
  testMode: boolean;
  twitch: TwitchConfig | undefined;
}

function positiveInt(value: string | undefined, fallback: number, name: string): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer, got "${value}"`);
  }
  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const username = env.TWITCH_BOT_USERNAME;
  const oauthToken = env.TWITCH_OAUTH_TOKEN;
  return {
    port: positiveInt(env.PORT, 3000, 'PORT'),
    host: env.HOST || '0.0.0.0',
    databasePath: env.DATABASE_PATH || './data/storage.db',
    adminToken: env.ADMIN_TOKEN || undefined,
    alertDurationMs: positiveInt(env.ALERT_DURATION_MS, 5000, 'ALERT_DURATION_MS'),
    testMode: env.TEST_MODE === '1',
    twitch:
      username && oauthToken
        ? {
            username,
            oauthToken,
            ...(env.TWITCH_IRC_SERVER && { server: env.TWITCH_IRC_SERVER }),
            ...(env.TWITCH_IRC_PORT && {
              port: positiveInt(env.TWITCH_IRC_PORT, 443, 'TWITCH_IRC_PORT'),
            }),
            ...(env.TWITCH_IRC_SECURE && { secure: env.TWITCH_IRC_SECURE !== '0' }),
          }
        : undefined,
  };
}
