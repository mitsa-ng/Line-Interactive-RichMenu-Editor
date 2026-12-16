const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// This entry is used for packaged builds. It inlines the GUI HTML.
const HTML = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf-8');
process.env.RICHMENU_EMBEDDED_HTML = HTML;

const port = process.env.GUI_PORT || '3100';
process.env.GUI_PORT = port;

require('./gui-server').start();

const url = `http://127.0.0.1:${port}`; // server binds 127.0.0.1 only
if (process.env.RICHMENU_NO_OPEN !== '1') {
  setTimeout(() => {
    try {
      if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
      else if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true }).unref();
      else spawn('xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
    } catch (_) {}
  }, 500);
}
