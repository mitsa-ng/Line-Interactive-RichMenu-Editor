const express = require('express');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { loadConfig, createRichMenus, CONFIG_PATH: DEFAULT_CONFIG_PATH, ROOT } = require('./richmenu');
const { validateConfig } = require('./validate');

function resolveRuntimeRoot() {
  if (process.env.RICHMENU_ROOT) return process.env.RICHMENU_ROOT;
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'richmenu.config.json'))) return cwd;
  const exeDir = path.dirname(process.execPath);
  // If running inside a .app bundle, prefer the folder containing the .app
  const macAppMatch = exeDir.match(/^(.*)\/[^/]+\.app\/Contents\/MacOS$/);
  if (macAppMatch) {
    const appParent = macAppMatch[1];
    if (fs.existsSync(path.join(appParent, 'richmenu.config.json'))) return appParent;
    const resources = path.resolve(exeDir, '..', 'Resources');
    if (fs.existsSync(path.join(resources, 'richmenu.config.json'))) return resources;
    return appParent;
  }
  if (fs.existsSync(path.join(exeDir, 'richmenu.config.json'))) return exeDir;
  if (exeDir && exeDir !== cwd) return exeDir;
  return cwd;
}
const RUNTIME_ROOT = resolveRuntimeRoot();
const CONFIG_PATH = fs.existsSync(path.join(RUNTIME_ROOT, 'richmenu.config.json'))
  ? path.join(RUNTIME_ROOT, 'richmenu.config.json')
  : (fs.existsSync(path.join(process.cwd(), 'richmenu.config.json')) ? path.join(process.cwd(), 'richmenu.config.json') : DEFAULT_CONFIG_PATH);
const SETTINGS_PATH = path.join(RUNTIME_ROOT, 'local.settings.json');
const SENSITIVE_KEYS = ['CHANNEL_ACCESS_TOKEN', 'CHANNEL_SECRET'];

function loadLocalSettings() {
  try {
    if (!fs.existsSync(SETTINGS_PATH)) return {};
    const data = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'));
    const out = {};
    for (const k of SENSITIVE_KEYS) {
      if (typeof data[k] === 'string' && data[k].trim()) out[k] = data[k].trim();
    }
    return out;
  } catch {
    return {};
  }
}

function saveLocalSettings(next) {
  const current = loadLocalSettings();
  for (const k of SENSITIVE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(next, k)) {
      const v = next[k];
      if (v === null || v === '') {
        delete current[k];
      } else if (typeof v === 'string') {
        current[k] = v.trim();
      }
    }
  }
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(current, null, 2) + '\n');
  return current;
}

function applyLocalSettings() {
  const local = loadLocalSettings();
  for (const k of SENSITIVE_KEYS) {
    if (local[k] && !process.env[k]) {
      process.env[k] = local[k];
    }
  }
  return local;
}

function maskSecret(value) {
  if (!value) return '';
  if (value.length <= 8) return '*'.repeat(value.length);
  return `${value.slice(0, 4)}${'*'.repeat(Math.min(12, value.length - 8))}${value.slice(-4)}`;
}

applyLocalSettings();

const app = express();

// Block CSRF / DNS rebinding: state-changing API calls must come from the local origin as JSON.
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const port = req.socket.localPort;
  const hosts = [`localhost:${port}`, `127.0.0.1:${port}`];
  const origin = req.headers.origin;
  // only the bodyless deploy POST may omit Content-Type
  const jsonOk = req.headers['content-type'] ? req.is('application/json') : req.path === '/deploy';
  if (!hosts.includes(req.headers.host)
    || (origin !== undefined && !hosts.some((h) => origin === `http://${h}`))
    || !jsonOk) {
    return res.status(403).json({ error: 'forbidden' });
  }
  next();
});
app.use(express.json({ limit: '2mb' }));

const PUBLIC_DIRS = [
  path.join(RUNTIME_ROOT, 'public'),
  path.join(__dirname, '..', 'public'),
];
for (const dir of PUBLIC_DIRS) {
  if (fs.existsSync(dir)) {
    app.use(express.static(dir));
    break;
  }
}

const EMBEDDED_HTML = process.env.RICHMENU_EMBEDDED_HTML || '';
app.get('/', (req, res, next) => {
  for (const dir of PUBLIC_DIRS) {
    const idx = path.join(dir, 'index.html');
    if (fs.existsSync(idx)) return res.sendFile(idx);
  }
  if (EMBEDDED_HTML) return res.type('html').send(EMBEDDED_HTML);
  return next();
});

function loadRuntimeConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

app.get('/api/config', (_req, res) => {
  try {
    res.json(loadRuntimeConfig());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/config', (req, res) => {
  const errMsg = validateConfig(req.body);
  if (errMsg) return res.status(400).json({ error: errMsg });
  try {
    const tmp = `${CONFIG_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(req.body, null, 2) + '\n');
    fs.renameSync(tmp, CONFIG_PATH);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/status', (_req, res) => {
  const token = process.env.CHANNEL_ACCESS_TOKEN || '';
  const secret = process.env.CHANNEL_SECRET || '';
  res.json({
    hasChannelAccessToken: Boolean(token),
    hasChannelSecret: Boolean(secret),
    channelAccessTokenMasked: maskSecret(token),
    channelSecretMasked: maskSecret(secret),
    configPath: CONFIG_PATH,
    settingsPath: SETTINGS_PATH,
    runtimeRoot: RUNTIME_ROOT,
  });
});

app.get('/api/settings', (_req, res) => {
  const token = process.env.CHANNEL_ACCESS_TOKEN || '';
  const secret = process.env.CHANNEL_SECRET || '';
  const local = loadLocalSettings();
  res.json({
    hasChannelAccessToken: Boolean(token),
    hasChannelSecret: Boolean(secret),
    channelAccessTokenMasked: maskSecret(token),
    channelSecretMasked: maskSecret(secret),
    tokenSource: local.CHANNEL_ACCESS_TOKEN ? 'local.settings.json' : (process.env.CHANNEL_ACCESS_TOKEN ? 'environment/.env' : 'missing'),
    secretSource: local.CHANNEL_SECRET ? 'local.settings.json' : (process.env.CHANNEL_SECRET ? 'environment/.env' : 'missing'),
  });
});

app.put('/api/settings', (req, res) => {
  try {
    const body = req.body || {};
    const next = {};
    if (Object.prototype.hasOwnProperty.call(body, 'channelAccessToken')) next.CHANNEL_ACCESS_TOKEN = body.channelAccessToken;
    if (Object.prototype.hasOwnProperty.call(body, 'channelSecret')) next.CHANNEL_SECRET = body.channelSecret;

    for (const [k, v] of Object.entries(next)) {
      if (v !== null && v !== '' && typeof v !== 'string') {
        return res.status(400).json({ error: `${k} must be string` });
      }
    }

    const saved = saveLocalSettings(next);
    // apply saved values to current process (explicit update wins)
    for (const k of SENSITIVE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(next, k)) {
        if (saved[k]) process.env[k] = saved[k];
        else if (next[k] === '' || next[k] === null) delete process.env[k];
      }
    }
    // if .env provided value and local cleared, keep .env? we only clear process.env when explicitly cleared;
    // reload dotenv-less fallback: not necessary.

    const token = process.env.CHANNEL_ACCESS_TOKEN || '';
    const secret = process.env.CHANNEL_SECRET || '';
    res.json({
      ok: true,
      hasChannelAccessToken: Boolean(token),
      hasChannelSecret: Boolean(secret),
      channelAccessTokenMasked: maskSecret(token),
      channelSecretMasked: maskSecret(secret),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/images/:name', (req, res) => {
  const name = path.basename(req.params.name);
  if (!/\.(png|jpg|jpeg|webp)$/i.test(name)) return res.status(400).json({ error: 'invalid image name' });
  const candidates = [path.join(RUNTIME_ROOT, name), path.join(ROOT, name)];
  const file = candidates.find((p) => fs.existsSync(p));
  if (!file) return res.status(404).json({ error: 'not found' });
  res.sendFile(file);
});

// Body: { name, data: base64 }. JSON keeps the upload behind the same-origin JSON guard above.
app.post('/api/images', async (req, res) => {
  const { name, data } = req.body || {};
  if (typeof name !== 'string' || typeof data !== 'string') return res.status(400).json({ error: 'name and data are required' });
  const parsed = path.parse(path.basename(name));
  const ext = parsed.ext.toLowerCase();
  if (!['.png', '.jpg', '.jpeg'].includes(ext)) return res.status(400).json({ error: '只接受 PNG 或 JPEG 圖片' });
  const buf = Buffer.from(data, 'base64');
  if (buf.length > 1024 * 1024) return res.status(400).json({ error: '圖片超過 1 MB（LINE 上限）' });
  let meta;
  try { meta = await sharp(buf).metadata(); } catch { return res.status(400).json({ error: '無法讀取圖片內容' }); }
  if (!['png', 'jpeg'].includes(meta.format)) return res.status(400).json({ error: '只接受 PNG 或 JPEG 圖片' });
  const base = parsed.name.replace(/[\\/]/g, '_') || 'image';
  // never overwrite a different existing file: reuse identical content, else add a suffix
  let fileName = base + ext;
  for (let i = 1; ; i++) {
    const p = path.join(RUNTIME_ROOT, fileName);
    if (!fs.existsSync(p) || fs.readFileSync(p).equals(buf)) break;
    fileName = `${base}-${i}${ext}`;
  }
  try {
    fs.writeFileSync(path.join(RUNTIME_ROOT, fileName), buf);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
  res.json({ ok: true, name: fileName, width: meta.width, height: meta.height });
});

app.post('/api/deploy', async (_req, res) => {
  const logs = [];
  const logger = { log: (...args) => logs.push(args.join(' ')) };
  try {
    applyLocalSettings();
    const cfg = loadRuntimeConfig();
    const errMsg = validateConfig(cfg);
    if (errMsg) return res.status(400).json({ error: errMsg, logs });
    if (!process.env.CHANNEL_ACCESS_TOKEN) {
      return res.status(400).json({ error: 'Missing CHANNEL_ACCESS_TOKEN（請在 GUI 的「設定」中填入，或放入 .env）', logs });
    }
    // allow image resolution from runtime root
    const runtimeCfg = JSON.parse(JSON.stringify(cfg));
    const result = await createRichMenus({ config: runtimeCfg, logger, imageRoot: RUNTIME_ROOT });
    res.json({ ok: true, logs, result: result.map(({ name, alias, id, isDefault }) => ({ name, alias, id, isDefault })) });
  } catch (err) {
    logs.push(`ERROR: ${err.message}`);
    res.status(500).json({ error: err.message, logs });
  }
});

function start() {
  const PORT = parseInt(process.env.GUI_PORT, 10) || 3100;
  return app.listen(PORT, '127.0.0.1', () => {
    console.log(`🧩 Rich Menu GUI running at http://localhost:${PORT}`);
  });
}

if (require.main === module) start();

module.exports = { app, start };
