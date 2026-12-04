import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import { assetUrl, BUNDLE_FILE } from '../web/update-policy.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const settle = () => new Promise(resolve => setImmediate(resolve));

async function load(entry, sandbox, plugins = []) {
  const { outputFiles } = await build({
    absWorkingDir: root, entryPoints: [entry], bundle: true, write: false,
    format: 'iife', globalName: 'testModule', plugins
  });
  runInNewContext(outputFiles[0].text, sandbox);
  return sandbox.testModule;
}

test('each reel stops once after finishing, cancellation or a timeout', async () => {
  const outcomes = Array.from({ length: 3 }, () => Promise.withResolvers());
  const timers = new Map();
  let timerId = 0;
  const cells = Array.from({ length: 9 }, () => ({ classList: new Set() }));
  for (const cell of cells) cell.classList.remove = key => cell.classList.delete(key);
  let removed = 0;
  let created = 0;
  const { playReels } = await load('web/game/reels.mjs', {
    document: {
      createElement() {
        const finished = outcomes[created++].promise;
        return { style: {}, remove: () => removed++, firstChild: {
          classList: { add() {}, remove() {} }, animate: () => ({ finished })
        } };
      }
    },
    setTimeout(fn, delay) { timers.set(++timerId, { fn, delay }); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  const stopped = [];
  let completed = 0;
  playReels({ querySelectorAll: () => cells, appendChild() {} },
    [0, 1, 2], Array(9).fill(''), [[], [], []], [100, 100, 100],
    col => stopped.push(col), () => completed++);
  outcomes[0].resolve();
  outcomes[1].reject(new Error('animation cancelled'));
  await settle();
  assert.deepEqual(stopped, [0, 1]);
  for (const { fn, delay } of [...timers.values()]) if (delay === 250) fn();
  outcomes[2].resolve();
  await settle();
  assert.deepEqual(stopped, [0, 1, 2]);
  assert.equal(removed, 3);
  assert.ok(cells.every(u => !u.classList.has('hidden') && u.classList.has('land')));
  assert.equal(completed, 0);
  assert.equal(timers.size, 1);
  [...timers.values()][0].fn();
  assert.equal(completed, 1);
});

test('effects preload before input, play the first queued sound and reuse relic for healing', async () => {
  const listeners = new Map();
  const tap = Promise.withResolvers();
  const fetched = [];
  const played = [];
  class AudioContext {
    state = 'suspended';
    async resume() { this.state = 'running'; }
    async decodeAudioData(name) { return name === 'tap' ? tap.promise : name; }
    createBufferSource() {
      return { playbackRate: {}, connect() {}, start() { played.push(this.buffer); } };
    }
    createGain() { return { gain: {}, connect() {} }; }
  }
  const { sfx } = await load('web/game/audio.mjs', {
    window: { AudioContext }, AudioContext,
    document: { addEventListener: (event, fn) => listeners.set(event, fn) },
    localStorage: { getItem: () => null }, setTimeout: () => {},
    fetch: async url => {
      const name = url.split('/').pop().split('.')[0];
      fetched.push(name);
      return { arrayBuffer: async () => name };
    }
  });
  await settle();
  assert.ok(fetched.includes('tap') && fetched.includes('relic'));
  assert.ok(!fetched.includes('heal'));
  sfx('heal');
  assert.deepEqual(played, []);
  listeners.get('pointerdown')();
  sfx('tap');
  tap.resolve('tap');
  await settle();
  sfx('heal');
  assert.deepEqual(played, ['tap', 'relic']);
});

test('manual update checks remain available and use local failure history if the bridge rejects', async () => {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        disabled: true, addEventListener(type, fn) { this[type] = fn; },
      });
      return elements.get(id);
    }
  };
  const tag = 'v1.1.0-web';
  const manifest = { version: '1.1.0', minNativeVersion: '1.0.0', url: assetUrl(tag, BUNDLE_FILE), sha256: 'a'.repeat(64) };
  const release = { tag_name: tag, assets: [{ name: BUNDLE_FILE }, { name: 'web-update.json' }] };
  let requests = 0, downloads = 0, boots = 0;
  const sandbox = {
    document, WEB_VERSION: '1.0.0', setTimeout: () => {},
    console: { warn() {} },
    localStorage: { getItem: key => key === 'slot-defense.failed-bundles' ? '["1.1.0"]' : null },
    enterLast: () => boots++,
    Capacitor: { isNativePlatform: () => true },
    CapacitorHttp: { async get({ url }) {
      requests++;
      return { status: 200, headers: {}, data: url.endsWith('web-update.json') ? manifest : [release] };
    } },
    CapacitorUpdater: {
      async getBuiltinVersion() { return { version: '1.0.0' }; },
      async notifyAppReady() {},
      async getFailedUpdate() { throw new Error('bridge rejected'); },
      async download() { downloads++; },
    }
  };
  const stubs = {
    '@capacitor/core': 'export const { Capacitor, CapacitorHttp } = globalThis',
    '@capgo/capacitor-updater': 'export const { CapacitorUpdater } = globalThis',
    './game/game.mjs': 'export const { enterLast } = globalThis',
  };
  await load('web/main.mjs', sandbox, [{
    name: 'update-bridge',
    setup(builder) {
      builder.onResolve({ filter: /^(@capacitor\/core|@capgo\/capacitor-updater|\.\/game\/game\.mjs)$/ },
        ({ path }) => ({ path, namespace: 'update-stub' }));
      builder.onLoad({ filter: /.*/, namespace: 'update-stub' }, ({ path }) => ({ contents: stubs[path] }));
    }
  }]);
  await settle();
  const check = elements.get('check');
  assert.equal(check.disabled, false);
  assert.equal(boots, 1);
  assert.equal(requests, 2);
  check.click();
  await settle();
  assert.equal(check.disabled, false);
  assert.equal(requests, 4);
  assert.equal(downloads, 0);
  assert.match(elements.get('update-status').textContent, /1\.1\.0의 기동에 실패/);
});
