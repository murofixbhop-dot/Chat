'use strict';

const assert = require('node:assert/strict');
const http = require('node:http');
const { PassThrough } = require('node:stream');
const { test } = require('node:test');
const { createSelfClient } = require('../server/self-client');

const endpoint = 'https://storage.example.test:8443';
const reset = () => Object.assign(new Error('TLS connection reset'), { code: 'ECONNRESET' });

function client(t, axios, options = {}) {
  const delays = [], logs = [];
  const request = createSelfClient({ axios, url: endpoint, fallbackIPs: ['192.0.2.10', '192.0.2.20'],
    logger: { error: message => logs.push(message) }, sleep: async delay => { delays.push(delay); }, ...options });
  t.after(request.close);
  return { request, delays, logs };
}

function lookup(agent, host, options) {
  return new Promise((resolve, reject) => agent.options.lookup(host, options, (error, address, family) => {
    if (error) reject(error); else resolve({ address, family });
  }));
}

test('a TLS reset switches the PUT to the exact candidate while preserving URL, SNI and Host', async t => {
  const calls = [];
  const body = Buffer.from('[{"id":1}]');
  const { request, delays } = client(t, {
    put: async (url, data, cfg) => {
      calls.push({ url, data, cfg });
      if (calls.length === 1) throw reset();
      return { status: 200 };
    }
  }, { dns: { lookup: (host, options, callback) => callback(null, '192.0.2.99', 4) } });
  await request('put', 'history.json', { data: body, cfg: { headers: { Authorization: 'Bearer test-only', 'Content-Type': 'application/json' } } });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].data, body);
  assert.equal(calls[1].data, body);
  assert.equal(calls[1].url, endpoint + '/f?p=history.json');
  assert.equal(calls[1].cfg.httpsAgent.options.servername, 'storage.example.test');
  assert.equal(calls[1].cfg.headers.Host, undefined, 'Node derives the Host header including :8443 from the original URL');
  assert.equal(calls[0].cfg.httpsAgent.options.keepAlive, false);
  assert.equal(calls[1].cfg.httpsAgent.options.keepAlive, false);
  assert.notEqual(calls[0].cfg.httpsAgent, calls[1].cfg.httpsAgent);
  assert.deepEqual(await lookup(calls[1].cfg.httpsAgent, 'storage.example.test', { family: 4 }), { address: '192.0.2.10', family: 4 });
  assert.deepEqual(await lookup(calls[1].cfg.httpsAgent, 'storage.example.test', { all: true }), { address: [{ address: '192.0.2.10', family: 4 }], family: undefined });
  assert.deepEqual(await lookup(calls[1].cfg.httpsAgent, 'unrelated.example.test', { family: 4 }), { address: '192.0.2.99', family: 4 });
  assert.equal(calls[1].cfg.httpsAgent.options.rejectUnauthorized, undefined, 'TLS certificate validation stays enabled');
  assert.deepEqual(delays, [250]);
});

test('persistent resets visit every distinct IP and surface the final error without logging secrets', async t => {
  const calls = [];
  const error = Object.assign(new Error('Bearer secret-token private-body'), { code: 'ECONNRESET' });
  const { request, delays, logs } = client(t, { put: async (_url, _data, cfg) => { calls.push(cfg); throw error; } },
    { fallbackIPs: ['192.0.2.10', 'invalid', '192.0.2.10', '192.0.2.20'] });
  await assert.rejects(request('put', 'history.json', { data: Buffer.from('private-body'), cfg: { headers: { Authorization: 'Bearer secret-token' } } }), caught => caught === error);
  assert.equal(calls.length, 3);
  assert.deepEqual(await lookup(calls[2].httpsAgent, 'storage.example.test', {}), { address: '192.0.2.20', family: 4 });
  assert.deepEqual(delays, [250, 500]);
  assert.equal(logs.some(message => /secret-token|private-body/.test(message)), false);
  assert.match(logs[2], /3\/3 \(IP 192\.0\.2\.20\): ECONNRESET/);
});

test('authentication failures, missing files and certificate errors are never retried', async t => {
  for (const error of [Object.assign(new Error('unauthorized'), { response: { status: 401 } }),
    Object.assign(new Error('forbidden'), { response: { status: 403 } }),
    Object.assign(new Error('missing'), { response: { status: 404 } }),
    Object.assign(new Error('certificate'), { code: 'CERT_HAS_EXPIRED' })]) {
    let count = 0;
    const { request, delays } = client(t, { get: async () => { count++; throw error; } });
    await assert.rejects(request('get', 'history.json'), caught => caught === error);
    assert.equal(count, 1);
    assert.deepEqual(delays, []);
  }
});

test('transient HTTP errors recover, accepted HTTP errors are still surfaced', async t => {
  const responses = [{ status: 503 }, { status: 200, data: 'ok' }];
  const { request } = client(t, { get: async () => responses.shift() });
  assert.equal((await request('get', 'history.json')).data, 'ok');
  const missing = client(t, { get: async () => ({ status: 404 }) });
  await assert.rejects(missing.request('get', 'history.json'), error => error.response.status === 404);
  assert.deepEqual(missing.delays, []);
});

test('without configured fallback addresses transient DNS failures get a bounded retry', async t => {
  let count = 0;
  const { request, delays } = client(t, { get: async () => { count++; throw Object.assign(new Error('dns'), { code: 'EAI_AGAIN' }); } }, { fallbackIPs: [] });
  await assert.rejects(request('get', 'history.json'), { code: 'EAI_AGAIN' });
  assert.equal(count, 3);
  assert.deepEqual(delays, [250, 500]);
});

test('streams and non-idempotent methods are attempted once', async t => {
  let count = 0;
  const { request, delays } = client(t, {
    put: async () => { count++; throw reset(); },
    post: async () => { count++; throw reset(); }
  });
  const stream = new PassThrough();
  stream.end('data');
  await assert.rejects(request('put', 'upload.bin', { data: stream }), { code: 'ECONNRESET' });
  await assert.rejects(request('post', 'upload.bin', { data: Buffer.from('data') }), { code: 'ECONNRESET' });
  assert.equal(count, 2);
  assert.deepEqual(delays, []);
});

test('the HTTP development endpoint preserves the port and retries an actual reset', async t => {
  let count = 0;
  const bodies = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    bodies.push(Buffer.concat(chunks).toString());
    assert.equal(req.headers.host, `127.0.0.1:${server.address().port}`);
    assert.equal(req.url, '/f?p=history.json');
    if (++count === 1) req.socket.destroy(); else res.writeHead(200).end('saved');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const { request } = client(t, require('axios'), { url: `http://127.0.0.1:${server.address().port}`, fallbackIPs: [] });
  const response = await request('put', 'history.json', { data: Buffer.from('[{"id":1}]'), cfg: { proxy: false, timeout: 1000 } });
  assert.equal(response.status, 200);
  assert.deepEqual(bodies, ['[{"id":1}]', '[{"id":1}]']);
});
