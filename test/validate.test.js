const test = require('node:test');
const assert = require('node:assert');
const { validateConfig } = require('../src/validate');
const fixture = require('../richmenu.config.json');

const clone = () => JSON.parse(JSON.stringify(fixture));

test('accepts the shipped config', () => {
  assert.strictEqual(validateConfig(clone()), null);
});

for (const image of ['../.env', '/etc/passwd', 'sub/a.png', '..\\secret.png', '..', '.']) {
  test(`rejects tab.image ${JSON.stringify(image)}`, () => {
    const cfg = clone();
    cfg.tabs[0].image = image;
    assert.match(validateConfig(cfg), /invalid image filename/);
  });
}

test('still allows dotted plain filenames', () => {
  const cfg = clone();
  cfg.tabs[0].image = 'menu..v2.png';
  assert.strictEqual(validateConfig(cfg), null);
});
