import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { executeUserScript, checkUserScriptsAccess } from '../src/utils/injection.ts';

function mockUserScripts(overrides = {}) {
  const calls = [];
  globalThis.chrome = {
    userScripts: {
      getScripts: async () => [],
      execute: async (injection) => {
        calls.push(injection);
        return [{ frameId: 0, documentId: 'document', result: { __barescriptSuccess: true } }];
      },
      ...overrides,
    },
  };
  return calls;
}

test('passes source directly without evaluating it in the extension', async () => {
  const calls = mockUserScripts();
  const code = 'throw new Error("must only run in the target page")';
  await executeUserScript(42, code);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].target, { tabId: 42 });
  assert.equal(calls[0].world, 'MAIN');
  assert.equal(calls[0].injectImmediately, true);
  assert.ok(calls[0].js[0].code.includes(code));
});

test('missing userScripts API provides actionable instructions', async () => {
  globalThis.chrome = {};
  await assert.rejects(checkUserScriptsAccess, /Allow User Scripts.*Developer mode/);
});

test('revoked permission is detected even when the API object exists', async () => {
  const calls = mockUserScripts({
    getScripts: async () => { throw new Error('Permission revoked'); },
  });
  await assert.rejects(() => executeUserScript(42, ''), /Permission revoked/);
  assert.equal(calls.length, 0);
});

test('surfaces target-frame exceptions returned by the browser', async () => {
  mockUserScripts({
    execute: async () => [{ frameId: 0, error: 'ReferenceError: run is not defined' }],
  });
  await assert.rejects(() => executeUserScript(42, ''), /Frame 0: ReferenceError/);
});

test('captures MAIN-world runtime errors when the browser omits error', async () => {
  mockUserScripts({
    execute: async (injection) => [{
      frameId: 0,
      result: runInNewContext(injection.js[0].code),
    }],
  });
  await assert.rejects(
    () => executeUserScript(42, 'throw new Error("intentional verification error");'),
    /Frame 0: Error: intentional verification error/,
  );
});

test('captures thrown values even when their string conversion throws', async () => {
  mockUserScripts({
    execute: async (injection) => [{
      frameId: 0,
      result: runInNewContext(injection.js[0].code),
    }],
  });
  await assert.rejects(
    () => executeUserScript(42, 'throw {toString(){throw new Error("conversion failed")}};'),
    /Unknown script error/,
  );
});

test('wrapped source executes successfully without dynamic evaluation', async () => {
  const page = {};
  mockUserScripts({
    execute: async (injection) => [{
      frameId: 0,
      result: runInNewContext(injection.js[0].code, page),
    }],
  });
  await executeUserScript(42, 'globalThis.executed = true;');
  assert.equal(page.executed, true);
});

test('surfaces rejected injection and never retries script execution', async () => {
  let attempts = 0;
  mockUserScripts({
    execute: async () => {
      attempts++;
      throw new Error('Target tab closed');
    },
  });
  await assert.rejects(() => executeUserScript(42, ''), /Target tab closed/);
  assert.equal(attempts, 1);
});

test('empty injection results are not reported as successful', async () => {
  mockUserScripts({ execute: async () => [] });
  await assert.rejects(() => executeUserScript(42, ''), /No target frame/);
});

test('missing completion result is not silently treated as success', async () => {
  mockUserScripts({ execute: async () => [{ frameId: 0 }] });
  await assert.rejects(() => executeUserScript(42, ''), /did not report completion/);
});

test('both injection paths use the shared executor, without eval/Function', async () => {
  const source = await readFile(new URL('../src/background/background.ts', import.meta.url), 'utf8');
  assert.equal(source.match(/await executeUserScript\(tabId, wrappedCode\)/g)?.length, 2);
  assert.doesNotMatch(source, /new Function|\beval\s*\(/);
});
