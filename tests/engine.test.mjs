// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine, resetStorage } from './load-engine.mjs';

test('engine loads the dictionary in WebAssembly mode', async () => {
  const info = await Engine.init();
  assert.equal(info.mode, 'wasm');
  assert.ok(info.words > 80000);
});

test('correct text has no mistakes', async () => {
  const r = await Engine.check('The quick brown fox jumps over the lazy dog.');
  assert.equal(r.ok, true);
  assert.equal(r.stats.errors, 0);
  assert.equal(r.stats.accuracy, 100);
});

test('misspellings are found and the best suggestion comes first', async () => {
  const r = await Engine.check('teh quick brwon fox');
  assert.equal(r.stats.errors, 2);
  assert.equal(r.segments[0].word, 'teh');
  assert.equal(r.segments[0].sug[0], 'the');
  assert.equal(r.segments[1].sug[0], 'brown');
  assert.equal(r.corrected, 'the quick brown fox');
});

test('at most five suggestions per word', async () => {
  const r = await Engine.check('wrold');
  assert.ok(r.segments[0].sug.length <= 5);
});

test('capitals, apostrophes, numbers, links and e-mail addresses are not flagged', async () => {
  const r = await Engine.check("Hello WORLD it's 123 https://example.com me@example.com");
  assert.equal(r.stats.errors, 0);
});

test('Levenshtein distance matches known values', async () => {
  assert.equal((await Engine.distance('kitten', 'sitting')).distance, 3);
  assert.equal((await Engine.distance('same', 'same')).distance, 0);
  assert.equal((await Engine.distance('a', 'abc')).distance, 2);
});

test('distance rejects invalid input', async () => {
  await assert.rejects(() => Engine.distance('abc', '123'), /letters only/i);
  await assert.rejects(() => Engine.distance('', 'abc'));
});

test('empty text is rejected', async () => {
  await assert.rejects(() => Engine.check(''), /enter some text/i);
});

test('a word added to the dictionary stops being flagged', async () => {
  resetStorage();
  assert.equal((await Engine.check('zorblax')).stats.errors, 1);
  const added = await Engine.addWord('zorblax', false);
  assert.equal(added.ok, true);
  assert.equal((await Engine.check('zorblax')).stats.errors, 0);
});

test('invalid words cannot be added', async () => {
  await assert.rejects(() => Engine.addWord('12345', false), /not a valid word/i);
});
