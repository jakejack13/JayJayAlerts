/** Minimal typing for the global provided by /socket.io/socket.io.js. */
interface ClientSocket {
  on(event: 'alert', listener: (payload: { text: string }) => void): void;
}
declare function io(options: { query: Record<string, string> }): ClientSocket;
