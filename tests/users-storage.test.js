'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

// Execute the production persistence and login handler with an isolated durable store.
// A fresh VM models a Render restart; no production service or account is contacted.
const source = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const persistenceStart = source.includes('// ========== USERS PERSISTENCE ==========')
  ? source.indexOf('// ========== USERS PERSISTENCE ==========') : source.indexOf('async function loadUsers() {');
const persistence = source.slice(persistenceStart, source.indexOf('// ========== ЗАГРУЗКА ФАЙЛОВ =========='));
const login = source.slice(source.indexOf("app.post('/api/login',"), source.indexOf('// Обновление профиля', source.indexOf("app.post('/api/login',")));
const passwordHelpers = source.slice(source.indexOf('function cleanUsername('), source.indexOf('function sanitizeAvatarUrl('));
const plain = value => JSON.parse(JSON.stringify(value));
const nextTurn = () => new Promise(setImmediate);

function fixture({ store = { users: {} }, read, write, r2 = false, sendVerifyEmail = async () => {} } = {}) {
  const writes = [], timers = [], logs = [], routes = new Map();
  let reads = 0, healthChecks = 0;
  const context = vm.createContext({
    Buffer, crypto, Map, Set,
    users: new Map(), pendingRegistrations: new Map(), registeringUsers: new Set(),
    emailVerifyCodes: new Map(), USERS_FILE: 'users.json', SELF_TOKEN: 'test-token',
    USE_SELF: !r2, USE_SB: false, USE_B2: false, USE_R2: r2,
    historyLoaded: true, historyDirty: false,
    console: Object.fromEntries(['log', 'warn', 'error'].map(level => [level, (...args) => logs.push(args.join(' '))])),
    selfReadJson: async () => { reads++; return read ? read() : plain(store.users); },
    selfUpload: async (_name, buffer) => {
      const snapshot = JSON.parse(buffer.toString());
      writes.push(snapshot);
      if (write) await write(snapshot);
      store.users = plain(snapshot);
    },
    storageUpload: async (_name, buffer) => {
      const snapshot = JSON.parse(buffer.toString());
      writes.push(snapshot);
      if (write) await write(snapshot);
      store.users = plain(snapshot);
    },
    selfAxios: async () => { healthChecks++; return { status: 200, data: store.users }; },
    r2Download: async () => ({ url: 'https://isolated-storage.test/users.json', extraHeaders: { 'x-test-signed': 'yes' } }),
    axios: { get: async (_url, cfg) => { reads++; assert.equal(cfg.headers['x-test-signed'], 'yes'); return { data: JSON.stringify(store.users) }; }, head: async () => {} },
    setTimeout(callback, delay) { const timer = { callback, delay, cleared: false, unref() {} }; timers.push(timer); return timer; },
    clearTimeout(timer) { timer.cleared = true; },
    setInterval() { return { unref() {} }; },
    ensureHumanBotAccount() {}, loadHistory: async () => true, saveHistory: async () => true,
    loadAiConversations: async () => {}, loadAiFiles: async () => {},
    app: { post(route, handler) { routes.set(route, handler); } },
    enforceRateLimit: () => true, isHumanBotUsername: () => false,
    setSessionCookie(_req, res, username) { res.cookies.push(username); },
    setCsrfCookie: () => 'isolated-csrf', sendVerifyEmail,
  });
  vm.runInContext(passwordHelpers + persistence + login + `
    globalThis.api = {
      loadUsers, saveUsers, reconnectStorage, storageWatchdog,
      set(name, data) { users.set(name, data); },
      remove(name) { users.delete(name); },
      get(name) { return users.get(name); },
      get loaded() { return usersLoaded; },
      get dirty() { return storageDirty; },
      get online() { return storageOnline; },
      set online(value) { storageOnline = value; }
    };
  `, context);
  return {
    api: context.api, writes, timers, logs, store, emailVerifyCodes: context.emailVerifyCodes,
    get reads() { return reads; }, get healthChecks() { return healthChecks; },
    async auth(username, mode = 'register', password = 'account-test-password', email) {
      const res = { statusCode: 200, cookies: [], headers: {},
        status(code) { this.statusCode = code; return this; },
        json(data) { this.body = plain(data); return this; },
        set(name, value) { this.headers[name] = value; return this; },
        setHeader(name, value) { this.headers[name] = value; return this; }
      };
      await routes.get('/api/login')({ body: { username, password, mode, email }, headers: {} }, res);
      return res;
    }
  };
}

test('a confirmed registration survives a Render-style restart and can log in', async () => {
  const store = { users: {} };
  const first = fixture({ store });
  await first.api.loadUsers();
  const registered = await first.auth('restart_user');
  assert.equal(registered.statusCode, 200);
  assert.equal(registered.body.success, true);
  assert.deepEqual(registered.cookies, ['restart_user']);
  assert.ok(store.users.restart_user?.passwordHash, 'Success must mean the account was written to durable storage');
  assert.notEqual(store.users.restart_user.passwordHash, 'account-test-password');
  const restarted = fixture({ store });
  await restarted.api.loadUsers();
  const loggedIn = await restarted.auth('restart_user', 'login');
  assert.equal(loggedIn.statusCode, 200);
  assert.equal(loggedIn.body.user.username, 'restart_user');
});

test('failed initial reads block registration and cannot overwrite stored accounts', async () => {
  const f = fixture({ read: async () => { throw Object.assign(new Error('TLS reset'), { code: 'ECONNRESET' }); } });
  assert.equal(await f.api.loadUsers(), false);
  assert.equal(await f.api.saveUsers(), false);
  const registered = await f.auth('unsafe_user');
  assert.equal(registered.statusCode, 503);
  assert.notEqual(registered.body.success, true);
  assert.deepEqual(registered.cookies, []);
  assert.equal(f.writes.length, 0);
  assert.equal(f.api.loaded, false);
});

test('failed account writes never acknowledge registration or issue a login cookie', async () => {
  const f = fixture({ write: async () => { throw new Error('Storage unavailable'); } });
  await f.api.loadUsers();
  const registered = await f.auth('unsaved_user');
  assert.equal(registered.statusCode, 503);
  assert.notEqual(registered.body.success, true);
  assert.deepEqual(registered.cookies, []);
  assert.equal(f.store.users.unsaved_user, undefined);
  assert.equal(f.api.dirty, true);
  const retryLogin = await f.auth('unsaved_user', 'login');
  assert.notEqual(retryLogin.body.success, true, 'An unsaved RAM account must not bypass durable registration through login');
  assert.deepEqual(retryLogin.cookies, []);
});

test('a failed registration can be retried after storage recovers', async () => {
  let failing = true;
  const f = fixture({ write: async () => { if (failing) throw new Error('Temporary outage'); } });
  await f.api.loadUsers();
  assert.equal((await f.auth('recover_user')).statusCode, 503);
  failing = false;
  const retried = await f.auth('recover_user');
  assert.equal(retried.statusCode, 200);
  assert.equal(retried.body.success, true);
  assert.ok(f.store.users.recover_user);
  const restarted = fixture({ store: f.store });
  await restarted.api.loadUsers();
  assert.equal((await restarted.auth('recover_user', 'login')).body.success, true);
});

test('login cannot expose a new account while its first durable write is still pending', async () => {
  let finish;
  const f = fixture({ write: () => new Promise(resolve => { finish = resolve; }) });
  await f.api.loadUsers();
  const registration = f.auth('pending_user');
  await nextTurn();
  let earlyLogin;
  const login = f.auth('pending_user', 'login').then(response => { earlyLogin = response; return response; });
  await nextTurn();
  assert.notEqual(earlyLogin?.body.success, true, 'The account must not log in before its first write commits');
  finish();
  assert.equal((await registration).body.success, true);
  await login;
});

test('overlapping account writes serialize and preserve the newest registration', async () => {
  const release = [];
  const f = fixture({ write: () => new Promise(resolve => release.push(resolve)) });
  await f.api.loadUsers();
  f.api.set('first_user', { nickname: 'First' });
  const first = f.api.saveUsers();
  await nextTurn();
  f.api.set('second_user', { nickname: 'Second' });
  const second = f.api.saveUsers();
  await nextTurn();
  assert.equal(f.writes.length, 1, 'A second PUT must wait for the first to finish');
  release.shift()();
  await nextTurn();
  assert.equal(f.writes.length, 2);
  assert.ok(f.writes[1].second_user, 'The following PUT must include the new account');
  release.shift()();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.ok(f.store.users.first_user && f.store.users.second_user);
  assert.equal(f.api.dirty, false);
});

test('corrupt JSON and errors mentioning 404 never become an empty writable user database', async () => {
  for (const read of [
    async () => [], async () => ({ broken_user: null }), async () => ({ broken_user: [] }),
    async () => { throw new Error('Upstream failed on request 404abc'); },
    async () => { throw Object.assign(new Error('Forbidden'), { response: { status: 403 } }); }
  ]) {
    const f = fixture({ read });
    assert.equal(await f.api.loadUsers(), false);
    assert.equal(await f.api.saveUsers(), false);
    assert.equal(f.writes.length, 0);
  }
});

test('a confirmed missing user file permits the first durable registration', async () => {
  const f = fixture({ read: async () => { throw Object.assign(new Error('Missing'), { response: { status: 404 } }); } });
  assert.equal(await f.api.loadUsers(), true);
  assert.equal((await f.auth('first_registration')).body.success, true);
  assert.ok(f.store.users.first_registration);
});

test('concurrent initial reads share one request and retain users accepted during it', async () => {
  let finish;
  const f = fixture({ read: () => new Promise(resolve => { finish = resolve; }) });
  const first = f.api.loadUsers();
  const second = f.api.loadUsers();
  await nextTurn();
  f.api.set('local_user', { nickname: 'Local' });
  finish({ remote_user: { nickname: 'Remote' } });
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(f.reads, 1);
  assert.ok(f.api.get('local_user') && f.api.get('remote_user'));
});

test('reconnect does not resurrect stale profiles or deleted accounts', async () => {
  const f = fixture({ store: { users: { edited_user: { nickname: 'Old' }, removed_user: { nickname: 'Remove' } } } });
  await f.api.loadUsers();
  f.api.set('edited_user', { nickname: 'New' });
  f.api.remove('removed_user');
  await f.api.reconnectStorage();
  assert.equal(f.reads, 1);
  assert.equal(f.store.users.edited_user.nickname, 'New');
  assert.equal(f.store.users.removed_user, undefined);
});

test('failed writes share one retry and retry the newest account state', async () => {
  let failing = true;
  const f = fixture({ write: async () => { if (failing) throw new Error('Temporary outage'); } });
  await f.api.loadUsers();
  f.api.set('retry_user', { nickname: 'Old' });
  assert.equal(await f.api.saveUsers(), false);
  f.api.set('retry_user', { nickname: 'New' });
  assert.equal(await f.api.saveUsers(), false);
  assert.equal(f.timers.length, 1);
  assert.equal(f.timers[0].delay, 10000);
  failing = false;
  f.timers[0].callback();
  await nextTurn();
  assert.equal(f.store.users.retry_user.nickname, 'New');
  assert.equal(f.api.dirty, false);
});

test('watchdog flushes pending users even when the health probe already reports online', async () => {
  let failing = true;
  const f = fixture({ write: async () => { if (failing) throw new Error('Temporary outage'); } });
  await f.api.loadUsers();
  f.api.set('watchdog_user', { nickname: 'Pending' });
  await f.api.saveUsers();
  f.api.online = true;
  failing = false;
  await f.api.storageWatchdog();
  assert.ok(f.store.users.watchdog_user);
  assert.equal(f.api.dirty, false);
});

test('R2 account loading reads the signed URL rather than the B2 provider', async () => {
  const f = fixture({ r2: true, store: { users: { r2_user: { nickname: 'R2' } } } });
  assert.equal(await f.api.loadUsers(), true);
  assert.equal(f.api.get('r2_user').nickname, 'R2');
  assert.equal(f.reads, 1);
});

test('registration reports rejected email without losing the account or accepting an unsent code', async () => {
  const email = 'recipient@example.test';
  const f = fixture({ sendVerifyEmail: async () => { throw new Error('Brevo 401'); } });
  await f.api.loadUsers();
  const result = await f.auth('mail_rejected', 'register', undefined, email);
  assert.equal(result.body.success, true);
  assert.equal(result.body.emailSendFailed, true);
  assert.equal(result.body.needsEmailVerify, false);
  assert.equal(f.emailVerifyCodes.has('mail_rejected'), false);
  assert.equal((await f.auth('mail_rejected', 'login')).body.success, true);
});

test('registration waits for the provider before activating the verification code', async () => {
  const email = 'recipient@example.test';
  let accept, sent;
  const f = fixture({ sendVerifyEmail: (to, code) => new Promise(resolve => {
    sent = { to, code };
    accept = resolve;
  }) });
  await f.api.loadUsers();
  const pending = f.auth('mail_ok', 'register', undefined, email);
  await nextTurn();
  assert.equal(sent.to, email);
  assert.equal(f.emailVerifyCodes.has('mail_ok'), false);
  accept();
  const result = await pending;
  assert.equal(result.body.needsEmailVerify, true);
  assert.equal(result.body.emailSendFailed, false);
  assert.equal(f.emailVerifyCodes.get('mail_ok').code, sent.code);
});
