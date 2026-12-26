import test from 'node:test';
import assert from 'node:assert/strict';
import { isNmlFileName, ensureNmlFileName, exampleFileName } from './nmlFiles';

test('isNmlFileName accepts .nml case-insensitively and rejects other extensions', () => {
  assert.equal(isNmlFileName('hello.nml'), true);
  assert.equal(isNmlFileName('GAME.NML'), true);
  assert.equal(isNmlFileName('index.html'), false);
  assert.equal(isNmlFileName('script.txt'), false);
  assert.equal(isNmlFileName('program'), false);
});

test('ensureNmlFileName normalizes filenames to .nml', () => {
  assert.equal(ensureNmlFileName('hello.nml'), 'hello.nml');
  assert.equal(ensureNmlFileName('hello.html'), 'hello.nml');
  assert.equal(ensureNmlFileName('my script'), 'my script.nml');
  assert.equal(ensureNmlFileName('   '), 'program.nml');
});

test('exampleFileName formats example ids as .nml filenames', () => {
  assert.equal(exampleFileName('times-table'), 'times-table.nml');
  assert.equal(exampleFileName('Feature Tour'), 'feature-tour.nml');
});
