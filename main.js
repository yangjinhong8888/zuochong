const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let win;
let target = { x: 0, y: 0 };   // 渲染端发来的目标位置（屏幕工作区坐标）
let current = { x: 0, y: 0 };  // 当前窗口位置

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const work = display.workArea;
  const W = 200, H = 260;

  current.x = Math.floor(work.x + work.width / 2 - W / 2);
  current.y = Math.floor(work.y + work.height / 2 - H / 2);
  target.x = current.x;
  target.y = current.y;

  win = new BrowserWindow({
    width: W,
    height: H,
    x: current.x,
    y: current.y,
    transparent: true,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    hasShadow: false,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.setIgnoreMouseEvents(false);
  win.setMenuBarVisibility(false);
  // 最高级别置顶（盖过普通置顶窗口）
  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadFile('index.html');
}

// 渲染端告诉主进程目标位置
ipcMain.on('move-to', (_e, { x, y }) => {
  // 限制在工作区内
  const display = screen.getPrimaryDisplay();
  const work = display.workArea;
  const W = win.getBounds().width;
  const H = win.getBounds().height;
  const maxX = work.x + work.width - W;
  const maxY = work.y + work.height - H;
  target.x = Math.max(work.x, Math.min(maxX, x));
  target.y = Math.max(work.y, Math.min(maxY, y));
});

ipcMain.handle('get-work-area', () => {
  return screen.getPrimaryDisplay().workArea;
});

ipcMain.on('quit-app', () => {
  app.quit();
});

// ===== 设置持久化（存到系统 userData 目录）=====
function avatarPath()  { return path.join(app.getPath('userData'), 'avatar.dat'); }
function configPath()  { return path.join(app.getPath('userData'), 'config.json'); }

ipcMain.handle('load-avatar', () => {
  try {
    const p = avatarPath();
    if (fs.existsSync(p)) return fs.readFileSync(p, 'utf-8'); // dataURL
  } catch (_) {}
  return null;
});

ipcMain.handle('save-avatar', (_e, dataUrl) => {
  fs.writeFileSync(avatarPath(), dataUrl, 'utf-8');
  return true;
});

ipcMain.handle('load-config', () => {
  try {
    const p = configPath();
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch (_) {}
  return {};
});

ipcMain.handle('save-config', (_e, cfg) => {
  fs.writeFileSync(configPath(), JSON.stringify(cfg), 'utf-8');
  return true;
});

app.whenReady().then(() => {
  createWindow();

  // 平滑移动循环（匀速，速度恒定不随距离变化）
  const SPEED = 0.75; // px/帧（16ms）≈ 45px/秒
  setInterval(() => {
    if (!win || win.isDestroyed()) return;
    const dx = target.x - current.x;
    const dy = target.y - current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;

    const step = Math.min(SPEED, dist);
    current.x += (dx / dist) * step;
    current.y += (dy / dist) * step;
    win.setPosition(Math.round(current.x), Math.round(current.y));
  }, 16);

  // 每 5 秒重申置顶，防止被其他置顶窗口抢占
  setInterval(() => {
    if (!win || win.isDestroyed()) return;
    win.setAlwaysOnTop(true, 'screen-saver');
  }, 5000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
