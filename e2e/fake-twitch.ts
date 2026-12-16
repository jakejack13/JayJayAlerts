/**
 * A tiny stand-in for Twitch's IRC-over-WebSocket chat server, used by the end-to-end tests.
 * WebSocket clients (the app's tmi.js bot) speak IRC; tests drive it over plain HTTP:
 *   POST /chat {channel, user, message}   POST /sub {channel, user}   GET /joined
 */
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';

const port = Number(process.env.FAKE_TWITCH_PORT ?? 3199);
const clients = new Set<WebSocket>();
const joined = new Set<string>();

const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on('data', (chunk: Buffer) => chunks.push(chunk));
  req.on('end', () => {
    const body = chunks.length
      ? (JSON.parse(Buffer.concat(chunks).toString()) as Record<string, string>)
      : {};
    const { channel = '', user = '', message = '' } = body;
    if (req.method === 'GET' && req.url === '/joined') {
      res.setHeader('Content-Type', 'application/json').end(JSON.stringify([...joined]));
      return;
    }
    if (req.method === 'POST' && req.url === '/chat') {
      broadcast(
        `@display-name=${user};id=1;room-id=1;user-id=2;tmi-sent-ts=1 ` +
          `:${user.toLowerCase()}!${user.toLowerCase()}@${user.toLowerCase()}.tmi.twitch.tv PRIVMSG #${channel} :${message}`,
      );
    } else if (req.method === 'POST' && req.url === '/sub') {
      broadcast(
        `@display-name=${user};login=${user.toLowerCase()};msg-id=sub;msg-param-sub-plan=1000;` +
          `msg-param-cumulative-months=1;room-id=1;user-id=3;system-msg=${user}\\ssubscribed ` +
          `:tmi.twitch.tv USERNOTICE #${channel}`,
      );
    } else {
      res.statusCode = 404;
      res.end();
      return;
    }
    res.statusCode = 204;
    res.end();
  });
});

function broadcast(line: string): void {
  for (const client of clients) client.send(line);
}

new WebSocketServer({ server }).on('connection', (socket) => {
  let nick = 'bot';
  clients.add(socket);
  socket.on('close', () => clients.delete(socket));
  socket.on('message', (data: Buffer) => {
    for (const line of data.toString().split('\r\n').filter(Boolean)) {
      const [command, ...rest] = line.split(' ');
      if (command === 'NICK') {
        nick = rest[0] ?? nick;
        socket.send(`:tmi.twitch.tv 001 ${nick} :Welcome, GLHF!`);
        socket.send(`:tmi.twitch.tv 376 ${nick} :>`);
      } else if (command === 'JOIN') {
        for (const channel of (rest[0] ?? '').split(',')) {
          joined.add(channel.replace(/^#/, ''));
          socket.send(`:${nick}!${nick}@${nick}.tmi.twitch.tv JOIN ${channel}`);
          // Real Twitch confirms a join with USERSTATE and ROOMSTATE; tmi.js waits for them.
          socket.send(
            `@display-name=${nick};emote-sets=0;mod=0;subscriber=0;user-type= :tmi.twitch.tv USERSTATE ${channel}`,
          );
          socket.send(`@room-id=1;slow=0 :tmi.twitch.tv ROOMSTATE ${channel}`);
        }
      } else if (command === 'PING') {
        socket.send(`PONG ${rest.join(' ')}`);
      }
    }
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Fake Twitch IRC listening on ${port}`);
});
