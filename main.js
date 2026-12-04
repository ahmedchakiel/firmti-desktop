const path = require('path');
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');

const APP_URL = 'https://firmti.expo.app';
const APP_ORIGIN = new URL(APP_URL).origin;
const OFFLINE_PAGE = path.join(__dirname, 'offline.html');

let mainWindow = null;

function isInternalUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    return parsed.origin === APP_ORIGIN;
  } catch {
    return false;
  }
}

function openExternalSafely(urlString) {
  try {
    const parsed = new URL(urlString);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      shell.openExternal(urlString);
    }
  } catch {
    // Ongeldige URL negeren
  }
}

function setupMenu() {
  if (process.platform === 'darwin') {
    const template = [
      {
        label: 'Firmti',
        submenu: [
          { role: 'about', label: 'Over Firmti' },
          { type: 'separator' },
          { role: 'hide', label: 'Verberg Firmti' },
          { role: 'hideOthers', label: 'Verberg andere' },
          { role: 'unhide', label: 'Toon alles' },
          { type: 'separator' },
          { role: 'quit', label: 'Stop Firmti' },
        ],
      },
      {
        label: 'Bewerken',
        submenu: [
          { role: 'undo', label: 'Herstel' },
          { role: 'redo', label: 'Opnieuw' },
          { type: 'separator' },
          { role: 'cut', label: 'Knip' },
          { role: 'copy', label: 'Kopieer' },
          { role: 'paste', label: 'Plak' },
          { role: 'selectAll', label: 'Selecteer alles' },
        ],
      },
      {
        label: 'Weergave',
        submenu: [
          {
            label: 'Opnieuw laden',
            accelerator: 'CmdOrCtrl+R',
            click: () => {
              if (mainWindow && !mainWindow.isDestroyed()) {
                loadFirmti();
              }
            },
          },
          { type: 'separator' },
          { role: 'resetZoom', label: 'Werkelijke grootte' },
          { role: 'zoomIn', label: 'Zoom in' },
          { role: 'zoomOut', label: 'Zoom uit' },
          { type: 'separator' },
          { role: 'togglefullscreen', label: 'Schermvullende weergave' },
        ],
      },
      {
        label: 'Venster',
        submenu: [
          { role: 'minimize', label: 'Minimaliseer' },
          { role: 'close', label: 'Sluit' },
        ],
      },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  } else {
    Menu.setApplicationMenu(null);
  }
}

function loadFirmti() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.loadURL(APP_URL).catch(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.loadFile(OFFLINE_PAGE);
    }
  });
}

function createWindow() {
  const iconPath =
    process.platform === 'win32'
      ? path.join(__dirname, 'build', 'icon.ico')
      : path.join(__dirname, 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1000,
    minHeight: 650,
    title: 'Firmti',
    icon: iconPath,
    backgroundColor: '#F4EFE2',
    autoHideMenuBar: process.platform !== 'darwin',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.platform !== 'darwin') {
    mainWindow.setMenuBarVisibility(false);
    mainWindow.removeMenu();
  }

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  // Houd de venstertitel altijd op "Firmti"
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle('Firmti');
    }
  });

  // Open links naar andere websites in de standaardbrowser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternalUrl(url)) {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.loadURL(url);
      }
    } else {
      openExternalSafely(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://') || isInternalUrl(url)) {
      return;
    }
    event.preventDefault();
    openExternalSafely(url);
  });

  // Toon eigen offline-pagina wanneer laden mislukt (bv. geen internetverbinding)
  mainWindow.webContents.on(
    'did-fail-load',
    (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) {
        return;
      }
      if (validatedURL && validatedURL.startsWith('file://')) {
        return;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.loadFile(OFFLINE_PAGE);
      }
    }
  );

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  loadFirmti();
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  ipcMain.handle('retry-load', () => {
    loadFirmti();
  });

  app.whenReady().then(() => {
    setupMenu();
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
}
