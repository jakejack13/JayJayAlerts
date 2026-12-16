import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { Store } from './store.ts';

const config = loadConfig();
const store = new Store(config.databasePath);
const { server, io } = createApp(config, store);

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
