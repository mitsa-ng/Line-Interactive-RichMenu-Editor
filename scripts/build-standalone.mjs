import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });

const targets = [
  { target: 'node22-macos-arm64', out: 'dist/linebot-richmenu-gui-mac-arm64-pkg' },
  { target: 'node22-win-x64', out: 'dist/linebot-richmenu-gui-win-x64-pkg.exe' },
];

for (const t of targets) {
  console.log('Building', t.target);
  execSync(
    `npx -y @yao-pkg/pkg src/gui-launcher.js --targets ${t.target} --output ${t.out} --config scripts/pkg.config.json`,
    { cwd: root, stdio: 'inherit' }
  );
}
console.log('Done. Binaries in dist/');
