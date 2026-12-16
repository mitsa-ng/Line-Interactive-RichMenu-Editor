// Renders the neutral starter images named in richmenu.config.json (one per tab) via Playwright.
// Usage: node scripts/make-default-images.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'richmenu.config.json'), 'utf8'));
const { width: W, height: H } = cfg.size;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'richmenu-img-'));
const box = ({ x, y, width, height }) => `left:${x}px;top:${y}px;width:${width}px;height:${height}px`;

for (const tab of cfg.tabs) {
  const tabs = cfg.tabLayout.map((r) => {
    const t = cfg.tabs[r.slot];
    return `<div class="tab${t === tab ? ' on' : ''}" style="${box(r)}">${t.name}</div>`;
  }).join('');
  const buttons = cfg.buttonLayout.map((r, i) => {
    const label = cfg.messages[tab.alias][i] ?? '';
    return `<div class="btn" style="${box(r)}"><div class="card"><div class="dot">${[...label][0] ?? ''}</div><div class="label">${label}</div></div></div>`;
  }).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: ${W}px; height: ${H}px; position: relative; background: #f4f6f5;
      font-family: "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", "Heiti TC", sans-serif; }
    .tab, .btn { position: absolute; display: flex; align-items: center; justify-content: center; }
    .tab { font-size: 44px; font-weight: 600; color: #6b7570; background: #fff; border-bottom: 6px solid #e3e8e5; }
    .tab + .tab { border-left: 2px solid #eef1ef; }
    .tab.on { color: #fff; background: #06C755; border-bottom-color: #04a246; }
    .btn { padding: 18px; }
    .card { width: 100%; height: 100%; background: #fff; border-radius: 28px; border: 2px solid #e6ebe8;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; }
    .dot { width: 120px; height: 120px; border-radius: 50%; background: #e6f9ee; color: #06C755;
      display: flex; align-items: center; justify-content: center; font-size: 60px; font-weight: 700; }
    .label { font-size: 46px; font-weight: 600; color: #1f2a24; }
  </style><body>${tabs}${buttons}</body>`;
  const htmlFile = path.join(tmp, `${tab.alias}.html`);
  fs.writeFileSync(htmlFile, html);
  const out = path.join(root, tab.image);
  execFileSync('npx', ['-y', 'playwright', 'screenshot', '--browser', 'chromium', `--viewport-size=${W},${H}`,
    `file://${htmlFile}`, out], { stdio: 'inherit' });
  console.log(`wrote ${tab.image}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
