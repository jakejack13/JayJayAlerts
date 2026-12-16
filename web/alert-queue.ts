/** Shows queued alerts one at a time, oldest first. */
export class AlertQueue {
  readonly #element: HTMLElement;
  readonly #durationMs: number;
  readonly #pending: string[] = [];
  #showing = false;

  constructor(element: HTMLElement, durationMs: number) {
    this.#element = element;
    this.#durationMs = durationMs;
  }

  enqueue(text: string): void {
    this.#pending.push(text);
    this.#next();
  }

  #next(): void {
    if (this.#showing) return;
    const text = this.#pending.shift();
    if (text === undefined) return;
    this.#showing = true;
    this.#element.textContent = text;
    setTimeout(() => {
      this.#element.textContent = '';
      this.#showing = false;
      this.#next();
    }, this.#durationMs);
  }
}
