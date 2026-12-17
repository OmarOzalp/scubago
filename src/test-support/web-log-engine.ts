/**
 * The web log engine in Node, for tests: wa-sqlite's build only fetches its wasm in a browser, so
 * tests hand it the bytes. The compiled module is shared; every open gets its own instance, as
 * every browser tab does. Needs `fake-indexeddb/auto` imported first.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- the wasm is read from node_modules at run time */
import SQLiteESMFactory from '@journeyapps/wa-sqlite/dist/wa-sqlite-async.mjs';

import type { LogDatabase } from '@/lib/log-database';
import { createLogDatabase } from '@/lib/log-engine.web';

let compiled: Promise<WebAssembly.Module> | null = null;

export function loadTestWasmModule(): Promise<unknown> {
  compiled ??= (async () => {
    const { readFileSync } = require('node:fs') as typeof import('node:fs');
    const { dirname, join } = require('node:path') as typeof import('node:path');
    // Found from the package folder: Jest maps a .wasm import itself to a stand-in.
    const wasm = readFileSync(join(dirname(require.resolve('@journeyapps/wa-sqlite/package.json')), 'dist/wa-sqlite-async.wasm'));
    return WebAssembly.compile(wasm);
  })();
  const ready = compiled;
  return SQLiteESMFactory({
    instantiateWasm(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void) {
      void ready.then(async (module) => done(await WebAssembly.instantiate(module, imports), module));
      return {};
    },
  });
}

let fresh = 0;

/** A tab's connection to IndexedDB database `idbName` (a fresh, empty one when not given). */
export async function openTestWebLog(idbName = `test-log-${++fresh}`, options?: { onWrite?: () => void }): Promise<LogDatabase> {
  return createLogDatabase(await loadTestWasmModule(), idbName, options);
}
