// Loads web/js/engine.js in Node (no browser): the real C engine runs as WebAssembly.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const web = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const store = new Map();
globalThis.location = { hostname: 'example.com', protocol: 'https:' };   // not local -> WebAssembly mode
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.fetch = async (path) => {
  const data = readFileSync(join(web, path));
  return { ok: true, arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
};

export const Engine = new Function(readFileSync(join(web, 'js', 'engine.js'), 'utf8') + '; return Engine;')();
export const resetStorage = () => store.clear();
