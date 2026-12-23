'use strict';

const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'dist', 'icons', 'icon-512.png'),
    path.join(__dirname, '..', 'public', 'icons', 'icon-512.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function parseQueryFromArgs(argv) {
  const params = new URLSearchParams();
  for (const arg of argv) {
    if (arg.startsWith('--query=')) {
      const raw = arg.slice('--query='.length).replace(/^\?/, '');
      for (const [k, v] of new URLSearchParams(raw).entries()) {
        params.set(k, v);
      }
    } else if (arg === '--autoplay') {
      params.set('autoplay', '1');
    } else if (arg === '--skipintro') {
      params.set('skipintro', '1');
    } else if (arg === '--fps') {
      params.set('fps', '1');
    } else if (arg.startsWith('--act=')) {
      params.set('act', arg.slice('--act='.length));
    }
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const icon = resolveIconPath();

  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    title: 'Battle of Eldoret — No Turning Back',
    backgroundColor: '#140b06',
    icon,
    autoHideMenuBar: true,
    fullscreenable: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      devTools: !app.isPackaged || process.env.ELDORET_DEVTOOLS === '1',
    },
  });

  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.key === 'Enter' && input.alt)) {
      event.preventDefault();
      if (mainWindow) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.ELECTRON_START_URL;
  const query = parseQueryFromArgs(process.argv);

  const smokeOut = process.env.ELDORET_SMOKE_SCREENSHOT;
  if (smokeOut) {
    const smokeDelayMs = Number(process.env.ELDORET_SMOKE_DELAY_MS || 4500);
    const consoleErrors = [];
    mainWindow.webContents.on('console-message', (_ev, level, message) => {
      if (level >= 3) consoleErrors.push(message);
    });
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        try {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          const img = await mainWindow.webContents.capturePage();
          fs.mkdirSync(path.dirname(smokeOut), { recursive: true });
          fs.writeFileSync(smokeOut, img.toPNG());
          const reportPath = smokeOut.replace(/\.png$/i, '.json');
          const state = await mainWindow.webContents
            .executeJavaScript('window.__eldoret ? { state: window.__eldoret.state, act: window.__eldoret.act, fps: window.__eldoret.fps } : null')
            .catch(() => null);
          fs.writeFileSync(
            reportPath,
            JSON.stringify({ url: mainWindow.webContents.getURL(), title: mainWindow.getTitle(), state, consoleErrors }, null, 2)
          );
        } finally {
          app.quit();
        }
      }, smokeDelayMs);
    });
  }

  if (devUrl) {
    mainWindow.loadURL(query ? `${devUrl}${query}` : devUrl);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    const search = query ? query.slice(1) : undefined;
    mainWindow.loadFile(indexPath, search ? { search } : undefined);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

ipcMain.handle('eldoret:toggle-fullscreen', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('eldoret:is-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

ipcMain.handle('eldoret:quit', () => {
  app.quit();
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
