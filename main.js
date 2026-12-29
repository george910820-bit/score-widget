// 學生加分小工具 — 主程式（視窗、置頂、存檔）
const { app, BrowserWindow, ipcMain, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const WinBox = require('./winbox.js');

// 搶答小遊戲放在 iframe 裡，讓它們不用再點一次也能出聲音
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// ---------- 資料存放位置 ----------
// 免安裝版（portable）：資料放在 exe 旁邊的「加分小工具資料」資料夾，
// 這樣整個資料夾放在 D 槽、隨身碟或雲端同步資料夾都能帶著走，不怕還原卡。
function resolveDataDir() {
  const candidates = [];
  if (process.env.PORTABLE_EXECUTABLE_DIR) candidates.push(process.env.PORTABLE_EXECUTABLE_DIR);
  if (app.isPackaged) candidates.push(path.dirname(process.execPath));
  else candidates.push(__dirname);
  for (const base of candidates) {
    const dir = path.join(base, '加分小工具資料');
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch (e) { /* 這個位置不能寫，試下一個 */ }
  }
  const fallback = path.join(app.getPath('userData'), '加分小工具資料');
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

let DATA_DIR, DATA_FILE, WIN_FILE, BACKUP_DIR;

function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

// 先寫暫存檔再改名，避免寫到一半當機把資料弄壞
function writeJSONSafe(file, obj) {
  const text = JSON.stringify(obj, null, 2);
  const tmp = file + '.tmp';
  try {
    fs.writeFileSync(tmp, text, 'utf8');
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.writeFileSync(file, text, 'utf8');
  }
}

function todayStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

// 每天第一次開啟時備份一份，保留最近 30 份
function dailyBackup() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const target = path.join(BACKUP_DIR, `data-${todayStamp()}.json`);
    if (!fs.existsSync(target)) fs.copyFileSync(DATA_FILE, target);
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => /^data-\d{8}\.json$/.test(f)).sort();
    while (files.length > 30) fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
  } catch (e) { /* 備份失敗不影響使用 */ }
}

function loadData() {
  let data = readJSON(DATA_FILE);
  if (!data) {
    // 主檔讀不到時，改用最新的備份
    try {
      const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json')).sort();
      if (files.length) data = readJSON(path.join(BACKUP_DIR, files[files.length - 1]));
    } catch (e) { /* 沒有備份 */ }
  }
  return data;
}

// ---------- 視窗 ----------
let win = null;
const DEFAULT_WIN = { width: 340, height: 520, x: undefined, y: undefined, lastW: 0, lastH: 0, pinned: true, mini: false, miniStyle: 'bar', barCap: 0, cardUserW: 0, anchor: null };
// 目前位置所在那個螢幕的可用範圍（不含工作列）
const workArea = (a) => (a ? screen.getDisplayNearestPoint({ x: Math.round(a.x + (a.right ? -20 : 20)), y: Math.round(a.y + 10) }) : screen.getPrimaryDisplay()).workArea;
let box = null, winState = { ...DEFAULT_WIN };
let content = null;      // 畫面最後一次量到的大小
let placed = null;       // 程式自己放的位置，用來分辨是不是使用者拖的
let sizing = false;      // 使用者正在拉邊框

function boundsVisible(b) {
  if (b.x === undefined || b.y === undefined) return false;
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x + 60 > a.x && b.x < a.x + a.width - 60 && b.y + 20 > a.y && b.y < a.y + a.height - 20;
  });
}

let saveWinTimer = null;
function saveWinState() {
  clearTimeout(saveWinTimer);
  saveWinTimer = setTimeout(() => writeJSONSafe(WIN_FILE, winState), 400);
}

function createWindow() {
  const saved = readJSON(WIN_FILE) || {};
  const st = { ...DEFAULT_WIN };
  Object.keys(DEFAULT_WIN).forEach((k) => { if (saved[k] !== undefined && saved[k] !== null) st[k] = saved[k]; });
  box = WinBox.create(st, workArea);
  winState = box.state;
  const [minW, minH] = box.minSize();
  const opts = {
    width: Math.round(winState.mini ? winState.lastW || 366 : winState.width),
    height: Math.round(winState.mini ? winState.lastH || 64 : winState.height),
    minWidth: minW,
    minHeight: minH,
    frame: false,
    resizable: true,
    alwaysOnTop: winState.pinned,
    backgroundColor: '#fffaf0',
    title: '學生加分小工具',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  };
  if (boundsVisible(winState)) { opts.x = winState.x; opts.y = winState.y; }
  win = new BrowserWindow(opts);
  // 'screen-saver' 是最高的置頂層級：PowerPoint 全螢幕放映時也會浮在上面
  if (winState.pinned) win.setAlwaysOnTop(true, 'screen-saver');
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  const same = (p, q) => p && ['x', 'y', 'width', 'height'].every((k) => Math.abs(p[k] - q[k]) <= 1);
  const busyWin = () => !win || win.isMinimized() || win.isMaximized();
  const remember = (b) => { winState.x = b.x; winState.y = b.y; if (winState.mini) { winState.lastW = b.width; winState.lastH = b.height; } saveWinState(); };
  if (!winState.anchor || opts.x === undefined) box.setAnchor(win.getBounds());
  // 使用者拖曳視窗：記住位置；換到別的螢幕時，重新告訴畫面可以用多大
  win.on('moved', () => {
    if (busyWin()) return;
    const b = win.getBounds();
    if (same(placed, b)) return;
    placed = b; box.setAnchor(b); remember(b); sendLimits();
  });
  // 使用者拉邊框：橫條記最長多長，卡片記寬度（高度自動），一般視窗記寬高
  win.on('will-resize', () => { sizing = true; });
  win.on('resized', () => {
    sizing = false;
    if (busyWin()) return;
    const b = win.getBounds();
    if (same(placed, b)) return;
    placed = b; box.resized(b, content); remember(b);
    if (winState.mini) sendLimits();
  });
  win.on('closed', () => { win = null; });
  // 最大化時通知畫面切換成展示模式
  const sendMax = () => { if (win) win.webContents.send('win:maximized', win.isMaximized()); };
  win.on('maximize', sendMax);
  win.on('unmaximize', sendMax);
}

function sendLimits() { if (win && winState.mini) win.webContents.send('win:limits', box.limits()); }
function put(b) {
  placed = b;
  const c = win.getBounds();
  if (['x', 'y', 'width', 'height'].some((k) => Math.abs(c[k] - b[k]) > 1)) win.setBounds(b);
  winState.x = b.x; winState.y = b.y;
  if (winState.mini) { winState.lastW = b.width; winState.lastH = b.height; }
  saveWinState();
}

// 只允許開一個，避免兩個視窗同時寫同一份資料
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  });

  app.whenReady().then(() => {
    DATA_DIR = resolveDataDir();
    DATA_FILE = path.join(DATA_DIR, 'data.json');
    WIN_FILE = path.join(DATA_DIR, 'window.json');
    BACKUP_DIR = path.join(DATA_DIR, 'backup');
    dailyBackup();
    createWindow();
  });

  app.on('window-all-closed', () => {
    clearTimeout(saveWinTimer);
    try { writeJSONSafe(WIN_FILE, winState); } catch (e) { /* ignore */ }
    app.quit();
  });
}

// ---------- 跟畫面溝通 ----------
ipcMain.handle('data:load', () => ({
  data: loadData(),
  dataDir: DATA_DIR,
  dataUrl: pathToFileURL(DATA_DIR).href.replace(/\/?$/, '/'),
  pinned: winState.pinned,
  mini: winState.mini,
  miniStyle: winState.miniStyle
}));

// 頭貼、音效檔只能存在資料夾裡的 avatars／sounds，避免寫到別的地方
const SAFE_FILE = /^(avatars|sounds)\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|mp3|wav|ogg|m4a)$/;
ipcMain.handle('file:save', (_e, rel, bytes) => {
  if (!SAFE_FILE.test(rel)) throw new Error('bad path');
  const full = path.join(DATA_DIR, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, Buffer.from(bytes));
  return rel;
});
ipcMain.handle('file:delete', (_e, rel) => {
  if (!SAFE_FILE.test(rel)) return false;
  try { fs.unlinkSync(path.join(DATA_DIR, rel)); } catch (e) { /* 已經不在了 */ }
  return true;
});

// 研究紀錄匯出成 CSV，放在資料夾裡的「研究紀錄」
ipcMain.handle('export:csv', (_e, name, text) => {
  const safe = String(name).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) || 'export';
  const dir = path.join(DATA_DIR, '研究紀錄');
  fs.mkdirSync(dir, { recursive: true });
  const full = path.join(dir, safe + '.csv');
  fs.writeFileSync(full, String(text), 'utf8');
  shell.showItemInFolder(full);
  return full;
});

ipcMain.handle('win:toggleMax', () => {
  if (!win || winState.mini) return false;
  if (win.isMaximized()) win.unmaximize(); else win.maximize();
  return win.isMaximized();
});

ipcMain.handle('data:save', (_e, data) => {
  writeJSONSafe(DATA_FILE, data);
  return true;
});

ipcMain.handle('win:minimize', () => { if (win) win.minimize(); });
ipcMain.handle('win:close', () => { if (win) win.close(); });

ipcMain.handle('win:pin', (_e, on) => {
  winState.pinned = !!on;
  if (win) {
    if (on) win.setAlwaysOnTop(true, 'screen-saver');
    else win.setAlwaysOnTop(false);
  }
  saveWinState();
  return winState.pinned;
});

ipcMain.handle('win:opacity', (_e, v) => {
  const val = Math.min(1, Math.max(0.3, Number(v) || 1));
  if (win) win.setOpacity(val);
  return val;
});

// 切換迷你模式：橫條、卡片的寬高都跟著內容（畫面量好送過來），位置規則在 winbox.js
const okSize = (k) => k && Number.isFinite(k.w) && Number.isFinite(k.h) && k.w > 0 && k.h > 0;
ipcMain.handle('win:mini', (_e, on, size, style) => {
  if (!win) return false;
  if (win.isMaximized()) win.unmaximize();
  winState.mini = !!on;
  if (style === 'bar' || style === 'card') winState.miniStyle = style;
  win.setMinimumSize(...box.minSize());
  if (on) { content = okSize(size) ? size : { w: 366, h: 120 }; put(box.mini(content)); } else put(box.full());
  return winState.mini;
});

ipcMain.handle('win:fit', (_e, size) => {
  if (!win || !winState.mini || win.isMaximized() || !okSize(size)) return;
  content = size;
  if (!sizing) put(box.mini(size));
});
ipcMain.handle('win:limits', () => box.limits());

ipcMain.handle('app:openDataDir', () => shell.openPath(DATA_DIR));
