import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

export function waitForLayout() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

function getRenderSize(containerEl) {
  const rect = containerEl.getBoundingClientRect();
  let w = Math.floor(rect.width);
  let h = Math.floor(rect.height);

  if (w < 100 || h < 100) {
    let el = containerEl.parentElement;
    while (el && (w < 100 || h < 100)) {
      const parentRect = el.getBoundingClientRect();
      w = Math.max(w, Math.floor(parentRect.width));
      h = Math.max(h, Math.floor(parentRect.height));
      el = el.parentElement;
    }
  }

  if (w < 100) w = window.innerWidth;
  if (h < 100) h = window.innerHeight;

  return { width: w, height: h };
}

export class PdfService {
  #doc = null;

  async loadFromBuffer(buffer) {
    const loadingTask = pdfjsLib.getDocument({ data: buffer });
    this.#doc = await loadingTask.promise;
    return this.#doc;
  }

  get numPages() {
    return this.#doc?.numPages ?? 0;
  }

  clearCache() {
    // Совместимость с вызовами из presenter/audience при resize
  }

  async renderPage(pageNum, canvas, containerEl) {
    if (!this.#doc) throw new Error('PDF не загружен');

    const page = await this.#doc.getPage(pageNum);
    const { width: cw, height: ch } = getRenderSize(containerEl);
    const dpr = window.devicePixelRatio || 1;
    const baseViewport = page.getViewport({ scale: 1, rotation: 0 });
    const fitScale = Math.min(cw / baseViewport.width, ch / baseViewport.height);
    const renderScale = fitScale * dpr;
    const viewport = page.getViewport({ scale: renderScale, rotation: 0 });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
    canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
  }

  async preload(pageNum) {
    if (!this.#doc || pageNum < 1 || pageNum > this.#doc.numPages) return;
    await this.#doc.getPage(pageNum);
  }
}

export const pdfService = new PdfService();
