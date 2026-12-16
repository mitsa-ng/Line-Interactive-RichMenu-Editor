const test = require('node:test');
const assert = require('node:assert');
const sharp = require('sharp'); // dev-only: generates fixtures
const { imageInfo } = require('../src/image-info');

test('reads PNG and JPEG sizes the same as sharp', async () => {
  const base = sharp({ create: { width: 1200, height: 810, channels: 3, background: '#06c755' } });
  assert.deepStrictEqual(imageInfo(await base.clone().png().toBuffer()), { format: 'png', width: 1200, height: 810 });
  assert.deepStrictEqual(imageInfo(await base.clone().jpeg().toBuffer()), { format: 'jpeg', width: 1200, height: 810 });
  assert.deepStrictEqual(imageInfo(await base.clone().jpeg({ progressive: true }).withMetadata().toBuffer()), { format: 'jpeg', width: 1200, height: 810 });
});

test('rejects non-images and truncated files', async () => {
  assert.strictEqual(imageInfo(Buffer.from('not an image at all, just text')), null);
  assert.strictEqual(imageInfo(await sharp({ create: { width: 8, height: 8, channels: 3, background: '#000' } }).gif().toBuffer()), null);
  assert.strictEqual(imageInfo(Buffer.from([0xff, 0xd8, 0xff])), null);
});
