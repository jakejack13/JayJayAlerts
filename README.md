# JayJayAlerts

A Twitch alerts service, created for and by [JakeJack](https://twitch.tv/JakeJack).
Add a browser source to OBS and chat messages and new subscriptions show up as on-screen alerts.

## Features

- **Chat alerts**: every chat message in a registered channel appears as `Name: message`.
- **Subscription alerts**: new subs and resubs appear as `name <your sub message>`.
- **Per-channel overlay** at `/<channel>`, with alerts shown one at a time, oldest first.
- **Settings page** at `/` to register a channel and edit its follow and sub messages.
  Settings are stored in SQLite and take effect immediately, with no restart.
- Optional `ADMIN_TOKEN` so only you can change settings.

Follow alerts are not available: Twitch no longer sends follow events over chat, so they would
need EventSub. The follow message is still stored for when that is added.

## Run it

```sh
cp .env.example .env   # add TWITCH_BOT_USERNAME and TWITCH_OAUTH_TOKEN
docker compose up --build
```

Open <http://localhost:3000>, enter your channel name, save, and use the overlay URL it shows
as an OBS browser source. Data lives in `./data/storage.db`.

Without Docker (Node 22.18+):

```sh
npm ci && npm run build && npm start
```

## Configuration

| Variable                                    | Default             | Purpose                                              |
| ------------------------------------------- | ------------------- | ---------------------------------------------------- |
| `TWITCH_BOT_USERNAME`, `TWITCH_OAUTH_TOKEN` | unset               | Bot identity. Without them the bot does not connect. |
| `PORT`, `HOST`                              | `3000`, `0.0.0.0`   | Where the server listens.                            |
| `DATABASE_PATH`                             | `./data/storage.db` | SQLite file (`:memory:` for throwaway).              |
| `ADMIN_TOKEN`                               | unset               | Required (as a bearer token) to save settings.       |
| `ALERT_DURATION_MS`                         | `5000`              | How long each alert is shown.                        |

## Architecture

One Node process (Express 5, socket.io, `tmi.js`, `node:sqlite`):

```
Twitch chat -> TwitchBot -> AlertService -> AlertHub -> overlay pages (socket.io)
settings page -> /api/channels/:name -> Store (SQLite)
```

- `server/store.ts`: channel registration and settings.
- `server/alerts.ts`: turns Twitch events into alert text.
- `server/twitch.ts`: the chat transport; joins channels registered later.
- `server/app.ts`: HTTP API, pages and socket.io.
- `web/`: TypeScript for the overlay and settings pages (compiled to `dist/web`).

## Development

```sh
npm ci
npm run lint && npm run typecheck && npm test   # unit tests
npx playwright install chromium
npm run build && npm run test:e2e                # end-to-end tests
```

The Playwright suite starts the real server, plus a small fake Twitch IRC server
(`e2e/fake-twitch.ts`) so the actual `tmi.js` connection is exercised.
