import { loadPdf } from './storage.js';
import { pdfService, waitForLayout } from './pdf-service.js';
import { syncChannel, sendReady, sendSyncRequest } from './sync.js';

const loading = document.getElementById('loading');
const slideCanvas = document.getElementById('slideCanvas');
const fullscreenOverlay = document.getElementById('fullscreenOverlay');

const autoStart = new URLSearchParams(location.search).get('auto') === '1';

let currentPage = 1;
let initialized = false;
let renderVersion = 0;

async function enterFullscreen() {
  if (document.fullscreenElement) return true;
  try {
    await document.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

async function prepareDisplay() {
  if (autoStart) {
    const ok = await enterFullscreen();
    if (ok) {
      fullscreenOverlay.classList.add('hidden');
    }
  }
  await waitForLayout();
}

async function init() {
  try {
    await prepareDisplay();

    const buffer = await loadPdf();
    if (!buffer) {
      document.body.innerHTML =
        '<p style="color:#fff;text-align:center;margin-top:2rem">PDF не найден. Откройте презентацию через главную страницу.</p>';
      return;
    }

    await pdfService.loadFromBuffer(buffer);
    loading.classList.add('hidden');
    initialized = true;

    sendReady();
    sendSyncRequest();
    await showPage(1);
  } catch (err) {
    loading.classList.add('hidden');
    document.body.innerHTML =
      `<p style="color:#fff;text-align:center;margin-top:2rem">Ошибка: ${err.message}</p>`;
  }
}

async function showPage(page) {
  if (!initialized || page < 1 || page > pdfService.numPages) return;

  const version = ++renderVersion;
  currentPage = page;

  await waitForLayout();
  if (version !== renderVersion) return;

  const container = slideCanvas.closest('.audience__slide');
  await pdfService.renderPage(page, slideCanvas, container);
}

syncChannel.onMessage(async (msg) => {
  if (msg.type === 'slide') {
    await showPage(msg.page);
  }
  if (msg.type === 'close') {
    window.close();
  }
});

fullscreenOverlay.addEventListener('click', async () => {
  const ok = await enterFullscreen();
  if (ok) {
    fullscreenOverlay.classList.add('hidden');
    await showPage(currentPage);
  }
});

document.addEventListener('fullscreenchange', () => {
  if (!initialized) return;
  if (document.fullscreenElement) {
    fullscreenOverlay.classList.add('hidden');
  }
  scheduleRerender();
});

let rerenderTimer;
function scheduleRerender() {
  clearTimeout(rerenderTimer);
  rerenderTimer = setTimeout(() => showPage(currentPage), 100);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'f' || e.key === 'F') {
    enterFullscreen().then((ok) => {
      if (ok) fullscreenOverlay.classList.add('hidden');
    });
  }
});

window.addEventListener('resize', scheduleRerender);

init();
