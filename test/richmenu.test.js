const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const { createRichMenus } = require('../src/richmenu');

const SIZE = { width: 40, height: 30 };
const silent = { log() {} };

async function makeImage(dir, name, size = SIZE) {
  const file = path.join(dir, name);
  const img = sharp({ create: { width: size.width, height: size.height, channels: 3, background: '#888' } });
  await (name.endsWith('.png') ? img.png() : img.jpeg()).toFile(file);
  return file;
}

function makeConfig(images) {
  const aliases = ['rm-a', 'rm-b'];
  return {
    size: SIZE,
    tabs: aliases.map((alias, i) => ({ name: alias, alias, image: images[i], isDefault: i === 0 })),
    tabLayout: [],
    buttonLayout: [{ x: 0, y: 0, width: 40, height: 30 }],
    messages: { 'rm-a': ['a'], 'rm-b': ['b'] },
  };
}

// Channel starts with one old menu and aliases rm-a (reused) and rm-old (obsolete).
function fakeClients({ failUploadOn } = {}) {
  const calls = [];
  const menus = ['old-1'];
  let n = 0;
  let uploads = 0;
  const client = {
    async getRichMenuList() { calls.push(['list']); return { richmenus: menus.map((richMenuId) => ({ richMenuId })) }; },
    async getRichMenuAliasList() {
      calls.push(['aliasList']);
      return { aliases: [{ richMenuAliasId: 'rm-a', richMenuId: 'old-1' }, { richMenuAliasId: 'rm-old', richMenuId: 'old-1' }] };
    },
    async createRichMenu(body) { const id = `new-${++n}`; menus.push(id); calls.push(['create', body.name, id]); return { richMenuId: id }; },
    async deleteRichMenu(id) { menus.splice(menus.indexOf(id), 1); calls.push(['delete', id]); },
    async createRichMenuAlias(req) { calls.push(['createAlias', req.richMenuAliasId, req.richMenuId]); },
    async updateRichMenuAlias(alias, req) { calls.push(['updateAlias', alias, req.richMenuId]); },
    async deleteRichMenuAlias(alias) { calls.push(['deleteAlias', alias]); },
    async setDefaultRichMenu(id) { calls.push(['default', id]); },
  };
  const blobClient = {
    async setRichMenuImage(id, blob) {
      uploads++;
      calls.push(['upload', id, blob.type]);
      if (uploads === failUploadOn) throw new Error('upload boom');
    },
  };
  return { calls, menus, clients: { client, blobClient } };
}

const mutating = (calls) => calls.filter(([op]) => !['list', 'aliasList'].includes(op));

test('happy path: create → upload → alias → default → delete old', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
  await makeImage(dir, 'a.png');
  await makeImage(dir, 'b.png');
  const fake = fakeClients();
  const result = await createRichMenus({ config: makeConfig(['a.png', 'b.png']), logger: silent, imageRoot: dir, clients: fake.clients });

  assert.deepStrictEqual(mutating(fake.calls), [
    ['create', 'rm-a', 'new-1'],
    ['upload', 'new-1', 'image/png'],
    ['create', 'rm-b', 'new-2'],
    ['upload', 'new-2', 'image/png'],
    ['updateAlias', 'rm-a', 'new-1'],
    ['createAlias', 'rm-b', 'new-2'],
    ['default', 'new-1'],
    ['deleteAlias', 'rm-old'],
    ['delete', 'old-1'],
  ]);
  assert.deepStrictEqual(fake.menus, ['new-1', 'new-2']);
  assert.deepStrictEqual(result.map(({ name, alias, id, isDefault }) => ({ name, alias, id, isDefault })), [
    { name: 'rm-a', alias: 'rm-a', id: 'new-1', isDefault: true },
    { name: 'rm-b', alias: 'rm-b', id: 'new-2', isDefault: false },
  ]);
});

test('upload failure on 2nd tab keeps old menus and rolls back new ones', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
  await makeImage(dir, 'a.png');
  await makeImage(dir, 'b.png');
  const fake = fakeClients({ failUploadOn: 2 });
  await assert.rejects(
    createRichMenus({ config: makeConfig(['a.png', 'b.png']), logger: silent, imageRoot: dir, clients: fake.clients }),
    /upload boom/,
  );
  const ops = fake.calls;
  assert.ok(ops.some((c) => c[0] === 'delete' && c[1] === 'new-1'), 'first new menu should be deleted');
  assert.ok(!ops.some((c) => c[0] === 'delete' && c[1] === 'old-1'), 'old menu must not be deleted');
  assert.ok(!ops.some((c) => c[0] === 'deleteAlias'), 'old aliases must not be deleted');
  assert.deepStrictEqual(fake.menus, ['old-1']);
});

test('wrong image dimensions throws before any createRichMenu', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
  await makeImage(dir, 'a.png');
  await makeImage(dir, 'b.png', { width: 41, height: 30 });
  const fake = fakeClients();
  await assert.rejects(
    createRichMenus({ config: makeConfig(['a.png', 'b.png']), logger: silent, imageRoot: dir, clients: fake.clients }),
    /圖片尺寸不符: b\.png 為 41x30，設定要求 40x30/,
  );
  assert.deepStrictEqual(mutating(fake.calls), []);
});

test('jpg image is uploaded as image/jpeg', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-'));
  await makeImage(dir, 'a.jpg');
  await makeImage(dir, 'b.jpeg');
  const fake = fakeClients();
  await createRichMenus({ config: makeConfig(['a.jpg', 'b.jpeg']), logger: silent, imageRoot: dir, clients: fake.clients });
  const uploads = fake.calls.filter((c) => c[0] === 'upload').map((c) => c[2]);
  assert.deepStrictEqual(uploads, ['image/jpeg', 'image/jpeg']);
});
