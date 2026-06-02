const CHANNEL_NAME = 'presenter-mode-sync';

export class SyncChannel {
  #channel;
  #listeners = new Set();

  constructor() {
    this.#channel = new BroadcastChannel(CHANNEL_NAME);
    this.#channel.onmessage = (e) => {
      for (const fn of this.#listeners) fn(e.data);
    };
  }

  send(data) {
    this.#channel.postMessage(data);
  }

  onMessage(fn) {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }

  close() {
    this.#channel.close();
  }
}

export const syncChannel = new SyncChannel();

export function sendSlide(page) {
  syncChannel.send({ type: 'slide', page });
}

export function sendClose() {
  syncChannel.send({ type: 'close' });
}

export function sendReady() {
  syncChannel.send({ type: 'ready' });
}

export function sendSyncRequest() {
  syncChannel.send({ type: 'sync-request' });
}
