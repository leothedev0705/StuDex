import { app, BrowserWindow, screen, ipcMain } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { dbService } from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: isDev ? 1400 : width,
    height: isDev ? 900 : height,
    fullscreen: !isDev, // Fullscreen in production (distraction-locked)
    frame: true,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    show: false, // Don't show until ready
  });

  // Load the app
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    
    // Focus the window (distraction-lock behavior)
    if (!isDev) {
      mainWindow?.setFullScreen(true);
      mainWindow?.setMenuBarVisibility(false);
    }
  });

  // Prevent navigation away from the app
  mainWindow.webContents.on('will-navigate', (event) => {
    if (!isDev) {
      event.preventDefault();
    }
  });

  // Prevent new window creation
  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // Initialize database (non-blocking)
  try {
    dbService.initialize();
  } catch (error) {
    console.error('Database initialization error:', error);
  }
  
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  dbService.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC handlers for database and app logic
ipcMain.handle('app:get-version', () => {
  return app.getVersion();
});

// Handle fullscreen toggle (for dev mode)
ipcMain.handle('app:toggle-fullscreen', () => {
  if (mainWindow) {
    const isFullscreen = mainWindow.isFullScreen();
    mainWindow.setFullScreen(!isFullscreen);
    return !isFullscreen;
  }
  return false;
});

// Database IPC handlers
ipcMain.handle('db:create-session', (_event, session) => {
  return dbService.createSession(session);
});

ipcMain.handle('db:get-active-session', () => {
  return dbService.getActiveSession();
});

ipcMain.handle('db:update-session', (_event, id, updates) => {
  return dbService.updateSession(id, updates);
});

ipcMain.handle('db:add-recall-attempt', (_event, attempt) => {
  return dbService.addRecallAttempt(attempt);
});

ipcMain.handle('db:get-recall-accuracy', (_event, sessionId) => {
  return dbService.getSessionRecallAccuracy(sessionId);
});

ipcMain.handle('db:update-concept-strength', (_event, concept, topic, isCorrect) => {
  return dbService.updateConceptStrength(concept, topic, isCorrect);
});

ipcMain.handle('db:get-concepts-for-review', () => {
  return dbService.getConceptsForReview();
});
