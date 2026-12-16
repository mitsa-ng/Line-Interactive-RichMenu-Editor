const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'richmenu-test-'));
const configPath = path.join(root, 'richmenu.config.json');
fs.copyFileSync(path.join(__dirname, '..', 'richmenu.config.json'), configPath);
process.env.RICHMENU_ROOT = root;
const { app } = require('../src/gui-server');
// after require: dotenv/local settings may have loaded a real token; never let a test reach the LINE API
delete process.env.CHANNEL_ACCESS_TOKEN;
delete process.env.CHANNEL_SECRET;
let server;
let port;

test.before(() => new Promise((resolve) => {
  server = app.listen(0, '127.0.0.1', () => { port = server.address().port; resolve(); });
}));
test.after(() => { server.close(); fs.rmSync(root, { recursive: true, force: true }); });

function request(method, urlPath, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath, headers: { host: `localhost:${port}`, ...headers } }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

test('cross-origin POST /api/deploy is rejected', async () => {
  const res = await request('POST', '/api/deploy', { headers: { origin: 'https://evil.example' } });
  assert.strictEqual(res.status, 403);
});

test('bad Host header (DNS rebinding) is rejected', async () => {
  const res = await request('POST', '/api/deploy', { headers: { host: `evil.example:${port}` } });
  assert.strictEqual(res.status, 403);
});

test('non-JSON body is rejected', async () => {
  const res = await request('PUT', '/api/settings', { headers: { 'content-type': 'text/plain' }, body: '{"channelAccessToken":"x"}' });
  assert.strictEqual(res.status, 403);
});

test('same-origin bare POST /api/deploy passes the guard (frontend flow)', async () => {
  assert.ok(!process.env.CHANNEL_ACCESS_TOKEN, 'token must be unset in tests');
  // browsers send Content-Length: 0 and no Content-Type for fetch(url, {method:'POST'})
  const res = await request('POST', '/api/deploy', { headers: { origin: `http://localhost:${port}`, 'content-length': 0 } });
  // 400 = reached the handler and stopped on the missing token, before any LINE call
  assert.strictEqual(res.status, 400);
  assert.match(res.body, /CHANNEL_ACCESS_TOKEN/);
});

test('same-origin PUT /api/config with valid body writes the file', async () => {
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  cfg.tabs[0].chatBarText = 'updated-by-test';
  const res = await request('PUT', '/api/config', {
    headers: { origin: `http://localhost:${port}`, 'content-type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(JSON.parse(fs.readFileSync(configPath, 'utf-8')).tabs[0].chatBarText, 'updated-by-test');
  assert.deepStrictEqual(fs.readdirSync(root).filter((f) => f.endsWith('.tmp')), []);
});

test('POST /api/images saves a real PNG without overwriting a different file', async () => {
  const sharp = require('sharp');
  const png = (r) => sharp({ create: { width: 4, height: 3, channels: 3, background: { r, g: 0, b: 0 } } }).png().toBuffer();
  const post = async (buf, name = 'menu.png') => request('POST', '/api/images', {
    headers: { 'content-type': 'application/json', origin: `http://localhost:${port}` },
    body: JSON.stringify({ name, data: buf.toString('base64') }),
  });
  const a = await png(10);
  const r1 = JSON.parse((await post(a)).body);
  assert.deepStrictEqual([r1.name, r1.width, r1.height], ['menu.png', 4, 3]);
  assert.strictEqual(JSON.parse((await post(a)).body).name, 'menu.png'); // identical content is reused
  assert.strictEqual(JSON.parse((await post(await png(200))).body).name, 'menu-1.png'); // different content gets a suffix
  assert.ok(fs.readFileSync(path.join(root, 'menu.png')).equals(a));
  assert.strictEqual((await post(Buffer.from('not an image'))).status, 400);
  assert.strictEqual((await post(a, '../evil.png')).status, 200);
  assert.ok(!fs.existsSync(path.join(root, '..', 'evil.png')));
  assert.strictEqual((await post(a, 'x.gif')).status, 400);
});
