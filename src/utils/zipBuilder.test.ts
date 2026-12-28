import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildZip, crc32, encodeUtf8 } from './zipBuilder';

test('crc32 matches standard check value for "123456789"', () => {
  assert.equal(crc32(encodeUtf8('123456789')), 0xcbf43926);
});

test('buildZip produces valid ZIP header, central directory, and EOCD signature', () => {
  const archive = buildZip([
    { path: 'nileml-language/package.json', data: encodeUtf8('{"name":"nileml-language"}') },
    { path: 'nileml-language/README.md', data: encodeUtf8('# NileML') },
  ]);
  const view = new DataView(archive.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(archive.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(archive.length - 12, true), 2);
});

test('bundled VS Code runtime executes NileML C++-style code cleanly', () => {
  const req = createRequire(import.meta.url);
  const runtime = req('../../vscode-nileml/nileml-runtime.js');
  const res = runtime.runMyLang(`
    fn sq(n) { return n * n }
    let sum = 0
    for (let i = 1; i <= 3; i++) { sum += sq(i) }
    say "sum=" + sum
  `);
  assert.equal(res.ok, true);
  assert.deepEqual(res.output, ['sum=14']);
});
