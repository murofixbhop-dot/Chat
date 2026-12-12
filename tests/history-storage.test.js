'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const state = source.slice(source.indexOf("const HISTORY_FILE = 'history.json';"), source.indexOf('// Удаление сообщения', source.indexOf("const HISTORY_FILE = 'history.json';")));
const historyFunctions = source.slice(source.indexOf('async function loadHistory() {'), source.indexOf('// ========== ИНИЦИАЛИЗАЦИЯ ХРАНИЛИЩА =========='));
const reconnect = source.slice(source.indexOf('async function reconnectStorage() {'), source.indexOf('async function storageWatchdog() {'));

function fixture({ read = async () => [], write = async () => {} } = {}) {
  const writes = [];
  const timers = [];
  const logs = [];
  let reads = 0;
  const context = vm.createContext({
    Buffer,
    console: Object.fromEntries(['log', 'error'].map(level => [level, (...args) => logs.push(args.join(' '))])),
    USE_SELF: true, USE_SB: false, USE_B2: false, USE_R2: false,
    selfReadJson: async () => { reads++; return read(); },
    selfUpload: async (_name, buffer) => {
      const snapshot = JSON.parse(buffer.toString());
      writes.push(snapshot);
      await write(snapshot);
    },
    setTimeout(callback, delay) {
      const timer = { callback, delay, cleared: false, unref() { this.unreferenced = true; } };
      timers.push(timer);
      return timer;
    },
    clearTimeout(timer) { timer.cleared = true; },
    storageDirty: false, users: new Map(), usersLoaded: true, storageReconnectPromise: null,
    loadUsers: async () => true, saveUsers: async () => true, ensureHumanBotAccount() {},
    loadAiConversations: async () => {}, loadAiFiles: async () => {}
  });
  vm.runInContext(state + historyFunctions + reconnect + `
    globalThis.api = {
      loadHistory, saveHistory, reconnectStorage,
      set(messages) { messageHistory = messages; },
      get messages() { return messageHistory; },
      get loaded() { return historyLoaded; },
      get dirty() { return historyDirty; }
    };
  `, context);
  return { api: context.api, writes, timers, logs, get reads() { return reads; } };
}

const plain = value => JSON.parse(JSON.stringify(value));
const nextTurn = () => new Promise(setImmediate);

test('TLS failure leaves initial history unowned and cannot overwrite remote messages', async () => {
  let online = false;
  const f = fixture({ read: async () => {
    if (!online) throw Object.assign(new Error('TLS connection reset'), { code: 'ECONNRESET' });
    return [{ id: 1, text: 'remote' }, { id: 2, text: 'old' }];
  } });
  f.api.set([{ id: 2, text: 'local update' }, { id: 3, text: 'during outage' }]);
  assert.equal(await f.api.loadHistory(), false);
  assert.equal(f.api.loaded, false);
  assert.equal(await f.api.saveHistory(), false);
  assert.equal(f.writes.length, 0);
  assert.ok(f.logs.some(log => log.includes('сохранение отложено')));
  assert.ok(!f.logs.some(log => log.includes('не найден')));
  online = true;
  assert.equal(await f.api.loadHistory(), true);
  assert.deepEqual(plain(f.api.messages), [
    { id: 1, text: 'remote' }, { id: 2, text: 'local update' }, { id: 3, text: 'during outage' }
  ]);
  assert.equal(await f.api.saveHistory(), true);
  assert.deepEqual(f.writes[0], plain(f.api.messages));
});

test('authorization and invalid history never become an empty writable history', async () => {
  for (const read of [
    async () => { throw Object.assign(new Error('Forbidden'), { response: { status: 403 } }); },
    async () => ({ invalid: true }),
    async () => [null]
  ]) {
    const f = fixture({ read });
    assert.equal(await f.api.loadHistory(), false);
    assert.equal(await f.api.saveHistory(), false);
    assert.equal(f.writes.length, 0);
  }
});

test('confirmed missing history keeps messages accepted before the first read', async () => {
  const f = fixture({ read: async () => { throw Object.assign(new Error('Missing'), { response: { status: 404 } }); } });
  f.api.set([{ id: 1, text: 'first message' }]);
  assert.equal(await f.api.loadHistory(), true);
  assert.equal(await f.api.saveHistory(), true);
  assert.deepEqual(f.writes, [[{ id: 1, text: 'first message' }]]);
});

test('overlapping saves serialize PUTs and coalesce pending snapshots to the newest state', async () => {
  const release = [];
  const f = fixture({ write: () => new Promise(resolve => release.push(resolve)) });
  await f.api.loadHistory();
  f.api.set([{ id: 1, text: 'first' }]);
  const first = f.api.saveHistory();
  await nextTurn();
  f.api.set([{ id: 1, text: 'second' }]);
  const second = f.api.saveHistory();
  f.api.set([{ id: 1, text: 'newest' }]);
  const third = f.api.saveHistory();
  assert.equal(first, second);
  assert.equal(second, third);
  assert.deepEqual(f.writes, [[{ id: 1, text: 'first' }]]);
  release.shift()();
  await nextTurn();
  assert.deepEqual(f.writes, [[{ id: 1, text: 'first' }], [{ id: 1, text: 'newest' }]]);
  release.shift()();
  assert.equal(await first, true);
  assert.equal(f.api.dirty, false);
});

test('failed history saves share one retry timer and retry the latest memory', async () => {
  let failing = true;
  const f = fixture({ write: async () => {
    if (failing) throw Object.assign(new Error('TLS reset'), { code: 'ECONNRESET' });
  } });
  await f.api.loadHistory();
  f.api.set([{ id: 1, text: 'old' }]);
  assert.equal(await f.api.saveHistory(), false);
  f.api.set([{ id: 1, text: 'new' }]);
  assert.equal(await f.api.saveHistory(), false);
  assert.equal(f.timers.length, 1);
  assert.equal(f.timers[0].delay, 10000);
  assert.equal(f.timers[0].unreferenced, true);
  failing = false;
  f.timers[0].callback();
  await nextTurn();
  assert.deepEqual(f.writes.at(-1), [{ id: 1, text: 'new' }]);
  assert.equal(f.api.dirty, false);
});

test('successful retry cancels the pending timer and reconnect never reloads stale history', async () => {
  let failing = true;
  const f = fixture({
    read: async () => [{ id: 1, text: 'remote before edit' }],
    write: async () => { if (failing) throw new Error('temporary outage'); }
  });
  await f.api.loadHistory();
  f.api.set([{ id: 1, text: 'edited during outage' }]);
  await f.api.saveHistory();
  failing = false;
  await f.api.reconnectStorage();
  assert.equal(f.reads, 1);
  assert.deepEqual(f.writes.at(-1), [{ id: 1, text: 'edited during outage' }]);
  assert.equal(f.timers[0].cleared, true);
});

test('simultaneous initial reads share one request and keep messages received during it', async () => {
  let finish;
  const f = fixture({ read: () => new Promise(resolve => { finish = resolve; }) });
  const first = f.api.loadHistory();
  const second = f.api.loadHistory();
  f.api.set([{ id: 2, text: 'new' }]);
  finish([{ id: 1, text: 'stored' }]);
  await Promise.all([first, second]);
  assert.equal(f.reads, 1);
  assert.deepEqual(plain(f.api.messages), [{ id: 1, text: 'stored' }, { id: 2, text: 'new' }]);
});
