import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { Store } from './store.ts';
import { createTmiClient, TwitchBot } from './twitch.ts';

const config = loadConfig();
const store = new Store(config.databasePath);

let bot: TwitchBot | undefined;
const { server, alerts, io } = createApp(config, store, {
  onChannelSaved: () => bot?.syncChannels(),
});

if (config.twitch) {
  const initial = store.listChannels();
  bot = new TwitchBot(
    createTmiClient(config.twitch, initial),
    alerts,
    () => store.listChannels(),
    initial,
  );
  bot.start().catch((error: unknown) => {
    console.error('Could not connect to Twitch:', error);
  });
} else {
  console.warn('TWITCH_BOT_USERNAME / TWITCH_OAUTH_TOKEN not set: not connecting to Twitch chat.');
}

server.listen(config.port, config.host, () => {
  console.log(`JayJayAlerts listening on http://${config.host}:${config.port}/`);
});

function shutdown(): void {
  void io.close(() => {
    store.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
