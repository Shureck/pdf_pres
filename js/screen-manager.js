const AUDIENCE_WINDOW_NAME = 'presenter-audience';

function buildPopupFeatures(width, height, left, top) {
  const w = Math.round(width);
  const h = Math.round(height);
  const l = Math.round(left);
  const t = Math.round(top);

  return [
    `width=${w}`,
    `height=${h}`,
    `left=${l}`,
    `top=${t}`,
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=no',
    'scrollbars=no',
    'resizable=yes',
  ].join(',');
}

/** Открыть popup синхронно — вызывать только из обработчика клика, до любого await */
export function openAudienceWindowImmediate(url = './audience.html?auto=1') {
  const features = buildPopupFeatures(
    screen.availWidth ?? 1280,
    screen.availHeight ?? 720,
    screen.availLeft ?? 0,
    screen.availTop ?? 0
  );

  const win = window.open(url, AUDIENCE_WINDOW_NAME, features);

  if (!win) {
    throw new Error('Не удалось открыть окно. Разрешите всплывающие окна для этого сайта.');
  }

  sessionStorage.setItem('audience-window', '1');
  return win;
}

export async function positionAudienceWindow(win) {
  try {
    if ('getScreenDetails' in window) {
      const screenDetails = await window.getScreenDetails();
      const screens = screenDetails.screens;
      const external = screens.find((s) => !s.isPrimary) ?? screens[0];

      win.moveTo(external.availLeft, external.availTop);
      win.resizeTo(external.availWidth, external.availHeight);
      return screens.length > 1;
    }
  } catch {
    // Window Management API недоступен
  }

  try {
    win.moveTo(screen.availLeft ?? 0, screen.availTop ?? 0);
    win.resizeTo(screen.availWidth ?? 1280, screen.availHeight ?? 720);
  } catch {
    // ignore
  }

  return false;
}

export async function openAudienceWindow(url = './audience.html?auto=1') {
  const win = openAudienceWindowImmediate(url);
  const placed = await positionAudienceWindow(win);
  return { win, placed };
}

export function waitForWindowLoad(win) {
  return new Promise((resolve) => {
    try {
      if (win.document?.readyState === 'complete') {
        resolve();
        return;
      }
    } catch {
      // Документ ещё недоступен
    }
    win.addEventListener('load', () => resolve(), { once: true });
  });
}

export async function requestAudienceFullscreen(win) {
  try {
    const doc = win.document;
    if (!doc?.documentElement?.requestFullscreen) return false;
    await doc.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

export function getExistingAudienceWindow() {
  if (sessionStorage.getItem('audience-window') !== '1') return null;

  const features = buildPopupFeatures(1, 1, 0, 0);
  const win = window.open('', AUDIENCE_WINDOW_NAME, features);

  if (!win || win.closed) {
    sessionStorage.removeItem('audience-window');
    return null;
  }

  try {
    const path = win.location.pathname;
    if (path.includes('audience')) return win;
    if (path === '' || win.location.href === 'about:blank') {
      win.close();
      sessionStorage.removeItem('audience-window');
      return null;
    }
  } catch {
    return win;
  }

  return null;
}

export function closeAudienceWindow(win) {
  if (win && !win.closed) win.close();
  sessionStorage.removeItem('audience-window');
}

export function isAudienceOpen(win) {
  return win && !win.closed;
}

export function getAudienceWindowName() {
  return AUDIENCE_WINDOW_NAME;
}
