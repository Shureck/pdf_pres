export class Timer {
  #elapsed = 0;
  #running = false;
  #intervalId = null;
  #displayEl = null;
  #toggleBtn = null;
  #onTick = null;

  constructor(displayEl, toggleBtn, onTick) {
    this.#displayEl = displayEl;
    this.#toggleBtn = toggleBtn;
    this.#onTick = onTick;
    this.#render();
  }

  toggle() {
    if (this.#running) {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#toggleBtn.textContent = '⏸';
    this.#toggleBtn.title = 'Пауза';
    const startTime = Date.now() - this.#elapsed;
    this.#intervalId = setInterval(() => {
      this.#elapsed = Date.now() - startTime;
      this.#render();
      this.#onTick?.(this.#elapsed);
    }, 200);
  }

  pause() {
    if (!this.#running) return;
    this.#running = false;
    this.#toggleBtn.textContent = '▶';
    this.#toggleBtn.title = 'Старт';
    clearInterval(this.#intervalId);
    this.#intervalId = null;
  }

  reset() {
    this.pause();
    this.#elapsed = 0;
    this.#render();
    this.#onTick?.(this.#elapsed);
  }

  get elapsed() {
    return this.#elapsed;
  }

  #render() {
    const totalSec = Math.floor(this.#elapsed / 1000);
    const min = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const sec = String(totalSec % 60).padStart(2, '0');
    this.#displayEl.textContent = `${min}:${sec}`;
  }
}
