import { loadPdf, setTotalPages, clearSessionMeta, getSessionMeta } from './storage.js';
import { pdfService, waitForLayout } from './pdf-service.js';
import { syncChannel, sendSlide, sendClose, sendSyncRequest } from './sync.js';
import { Timer } from './timer.js';
import {
  openAudienceWindowImmediate,
  positionAudienceWindow,
  getExistingAudienceWindow,
  isAudienceOpen,
  waitForWindowLoad,
  requestAudienceFullscreen,
  closeAudienceWindow,
} from './screen-manager.js';

const loading = document.getElementById('loading');
const currentCanvas = document.getElementById('currentCanvas');
const nextCanvas = document.getElementById('nextCanvas');
const nextFrame = document.getElementById('nextFrame');
const nextEnd = document.getElementById('nextEnd');
const currentPageEl = document.getElementById('currentPage');
const totalPagesEl = document.getElementById('totalPages');
const statusText = document.getElementById('statusText');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const openAudienceBtn = document.getElementById('openAudienceBtn');
const exitBtn = document.getElementById('exitBtn');
const timerDisplay = document.getElementById('timerDisplay');
const timerToggle = document.getElementById('timerToggle');
const timerReset = document.getElementById('timerReset');

let currentPage = 1;
let totalPages = 0;
let audienceWindow = null;
let renderVersion = 0;

const timer = new Timer(timerDisplay, timerToggle);

async function init() {
  try {
    const buffer = await loadPdf();
    if (!buffer) {
      window.location.href = './index.html';
      return;
    }

    await pdfService.loadFromBuffer(buffer);
    totalPages = pdfService.numPages;
    setTotalPages(totalPages);
    totalPagesEl.textContent = totalPages;

    await waitForLayout();
    await renderSlides();
    loading.classList.add('hidden');
    statusText.textContent = getSessionMeta()?.fileName ?? 'Готово';

    await ensureAudience();
  } catch (err) {
    statusText.textContent = 'Ошибка: ' + err.message;
    loading.classList.add('hidden');
  }
}

async function renderSlides() {
  const version = ++renderVersion;
  currentPageEl.textContent = currentPage;

  await waitForLayout();
  if (version !== renderVersion) return;

  const currentFrame = currentCanvas.closest('.slide-frame');
  await pdfService.renderPage(currentPage, currentCanvas, currentFrame);

  if (version !== renderVersion) return;

  if (currentPage < totalPages) {
    nextFrame.classList.remove('hidden');
    nextEnd.classList.add('hidden');
    await pdfService.renderPage(currentPage + 1, nextCanvas, nextFrame);
  } else {
    nextFrame.classList.add('hidden');
    nextEnd.classList.remove('hidden');
  }

  preloadAdjacent();
  sendSlide(currentPage);
}

function preloadAdjacent() {
  if (currentPage > 1) pdfService.preload(currentPage - 1);
  if (currentPage < totalPages) pdfService.preload(currentPage + 1);
  if (currentPage + 2 <= totalPages) pdfService.preload(currentPage + 2);
}

function goToPage(page) {
  const clamped = Math.max(1, Math.min(page, totalPages));
  if (clamped === currentPage) return;
  currentPage = clamped;
  renderSlides();
}

function nextSlide() {
  goToPage(currentPage + 1);
}

function prevSlide() {
  goToPage(currentPage - 1);
}

async function ensureAudience() {
  const existing = getExistingAudienceWindow();
  if (existing) {
    audienceWindow = existing;
    statusText.textContent = 'Экран зрителей открыт';
    statusText.classList.remove('presenter__status--warning');
    watchAudienceWindow();
    return;
  }

  await openAudience();
}

async function openAudience() {
  try {
    const win = openAudienceWindowImmediate('./audience.html?auto=1');
    audienceWindow = win;
    const placed = await positionAudienceWindow(win);
    await waitForWindowLoad(win);
    await requestAudienceFullscreen(win);

    if (!placed) {
      statusText.textContent = 'Перетащите окно зрителей на проектор';
      statusText.classList.add('presenter__status--warning');
    } else {
      statusText.textContent = 'Экран зрителей открыт';
      statusText.classList.remove('presenter__status--warning');
    }

    watchAudienceWindow();
  } catch (err) {
    statusText.textContent = err.message;
    statusText.classList.add('presenter__status--warning');
  }
}

function watchAudienceWindow() {
  const checkClosed = setInterval(() => {
    if (!isAudienceOpen(audienceWindow)) {
      clearInterval(checkClosed);
      audienceWindow = null;
      statusText.textContent = 'Окно зрителей закрыто';
      statusText.classList.add('presenter__status--warning');
    }
  }, 1000);
}

syncChannel.onMessage((msg) => {
  if (msg.type === 'ready') {
    sendSlide(currentPage);
  }
  if (msg.type === 'sync-request') {
    sendSlide(currentPage);
  }
});

prevBtn.addEventListener('click', prevSlide);
nextBtn.addEventListener('click', nextSlide);
openAudienceBtn.addEventListener('click', openAudience);

timerToggle.addEventListener('click', () => timer.toggle());
timerReset.addEventListener('click', () => timer.reset());

exitBtn.addEventListener('click', () => {
  sendClose();
  closeAudienceWindow(audienceWindow);
  audienceWindow = null;
  clearSessionMeta();
  window.location.href = './index.html';
});

document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowRight':
    case ' ':
    case 'PageDown':
      e.preventDefault();
      nextSlide();
      break;
    case 'ArrowLeft':
    case 'PageUp':
      e.preventDefault();
      prevSlide();
      break;
    case 'Home':
      e.preventDefault();
      goToPage(1);
      break;
    case 'End':
      e.preventDefault();
      goToPage(totalPages);
      break;
  }
});

window.addEventListener('beforeunload', () => {
  sendClose();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderSlides(), 100);
});

init();
