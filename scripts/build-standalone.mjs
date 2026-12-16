import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const root = process.cwd();
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

// Build from a clean copy: pkg bundles any file the code references by a fixed path,
// which pulled the developer's .env (real LINE token) into the binaries.
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'richmenu-build-'));
for (const p of ['src', 'public', 'scripts/pkg.config.json', 'package.json']) {
  fs.cpSync(path.join(root, p), path.join(stage, p), { recursive: true });
}
fs.symlinkSync(path.join(root, 'node_modules'), path.join(stage, 'node_modules'));

const targets = [
  { target: 'node22-macos-arm64', out: 'linebot-richmenu-gui-mac-arm64-pkg' },
  { target: 'node22-win-x64', out: 'linebot-richmenu-gui-win-x64-pkg.exe' },
];

try {
  for (const t of targets) {
    console.log('Building', t.target);
    execSync(
      `npx -y @yao-pkg/pkg src/gui-launcher.js --targets ${t.target} --output ${JSON.stringify(path.join(dist, t.out))} --config scripts/pkg.config.json`,
      { cwd: stage, stdio: 'inherit' }
    );
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
console.log('Done. Binaries in dist/');
