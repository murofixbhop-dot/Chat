'use strict';

// Isolated browser checks: no production server, accounts, storage or external APIs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { Server } = require('socket.io');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const serverSource = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
const policy = serverSource.match(/res\.setHeader\('Content-Security-Policy', (\[[\s\S]*?\])\.join\('; '\)\);/);
assert.ok(policy, 'Test pages must use the application Content-Security-Policy');
const csp = JSON.parse(policy[1]).join('; ');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

async function startFixture() {
  const requests = [];
  const pending = [];
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const url = new URL(req.url, 'http://localhost');
    const json = data => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
    if (url.pathname === '/api/session') return json({ success: false, csrfToken: 'browser-test-csrf' });
    if (url.pathname === '/api/login') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      requests.push({ body: JSON.parse(Buffer.concat(chunks).toString()), csrf: req.headers['x-csrf-token'] });
      pending.push(json);
      return;
    }
    if (url.pathname === '/api/get-user-data') return json({ friends: [], groups: [], friendRequests: [], sentFriendRequests: [] });
    if (url.pathname.startsWith('/api/')) return json({ success: true });
    let file;
    try { file = path.resolve(publicDir, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)); }
    catch { res.writeHead(400).end(); return; }
    if (!file.startsWith(publicDir + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (error, body) => {
      if (error) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
    });
  });
  const io = new Server(server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    requests,
    respond(data) { assert.ok(pending.length, 'Expected a pending login request'); pending.shift()(data); },
    async close() {
      pending.splice(0).forEach(respond => respond({ success: false }));
      await new Promise(resolve => io.close(resolve));
      server.closeAllConnections();
    }
  };
}

async function waitForRequest(fixture, count) {
  const deadline = Date.now() + 3000;
  while (fixture.requests.length < count && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(fixture.requests.length, count, 'A user action should send exactly one login request');
}

async function heldClick(page, selector, mobile) {
  const element = page.locator(selector);
  await element.scrollIntoViewIfNeeded();
  const box = await element.boundingBox();
  assert.ok(box, `${selector} must be visible`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (mobile) {
    const session = await page.context().newCDPSession(page);
    try {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.waitForTimeout(180);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await session.detach(); }
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(180);
    await page.mouse.up();
  }
}

async function checkForm(browser, fixture, { mobile, lang, malformedCache }) {
  const context = await browser.newContext({
    serviceWorkers: 'block', locale: lang,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    isMobile: mobile, hasTouch: mobile
  });
  try {
    await context.addInitScript(corrupt => {
      localStorage.setItem('aura_browser_notifications', '0');
      if (corrupt) localStorage.setItem('aura_avatars', JSON.stringify({ broken: '/api/dl/%', valid: '/api/dl/folder%2Favatar.png' }));
    }, malformedCache);
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${fixture.base}/app.html?lang=${lang}`);
    await page.waitForFunction(() => getComputedStyle(document.getElementById('loginScreen')).display === 'flex');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('loadingScreen')).display === 'none');
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      window.registrationMutations = 0;
      window.registrationMutationTargets = [];
      window.registrationObserver = new MutationObserver(records => {
        window.registrationMutations += records.length;
        window.registrationMutationTargets.push(...records.map(record => ({
          type: record.type, node: record.target.id || record.target.parentElement?.id,
          text: record.target.textContent?.slice(0, 100)
        })));
      });
      window.registrationObserver.observe(document.getElementById('loginScreen'), { childList: true, subtree: true, characterData: true });
    });
    await page.waitForTimeout(500);
    const mutationResult = await page.evaluate(() => {
      window.registrationObserver.disconnect();
      return { count: window.registrationMutations, targets: window.registrationMutationTargets.slice(0, 10) };
    });
    assert.ok(mutationResult.count < 5, `Idle login form repeatedly rewrites its controls: ${JSON.stringify(mutationResult)}`);
    assert.deepEqual(errors, [], 'Opening the form must not throw JavaScript errors');
    if (malformedCache) {
      assert.equal(await page.evaluate(() => userAvatars.valid), '/api/dl?f=folder%2Favatar.png');
      assert.equal(await page.evaluate(() => userAvatars.broken), undefined);
      assert.deepEqual(await page.evaluate(() => {
        _setAvatar('updated_avatar', '/api/dl/%', 'Updated nickname');
        return { avatar: userAvatars.updated_avatar, nickname: userNicknames.updated_avatar };
      }), { avatar: null, nickname: 'Updated nickname' });
    }

    await heldClick(page, '#registerLinkText', mobile);
    await page.waitForFunction(() => _isRegisterMode && getComputedStyle(document.getElementById('loginEmailWrap')).display === 'flex');
    await page.locator('#loginScreen .pass-toggle').click();
    assert.equal(await page.locator('#loginPassInput').getAttribute('type'), 'text');
    await page.locator('#loginScreen .pass-toggle').click();
    assert.equal(await page.locator('#loginPassInput').getAttribute('type'), 'password');
    await page.locator('.pal[data-pal="cyan"]').click();
    assert.equal(await page.locator('html').getAttribute('data-pal'), 'cyan');
    await heldClick(page, '#registerLinkText', mobile);
    await page.waitForFunction(() => !_isRegisterMode);
    await heldClick(page, '#forgotLink .ti', mobile);
    await page.waitForFunction(() => document.getElementById('forgotModal').classList.contains('open'));
    await page.locator('#forgotModal .modal-hd button').click();
    await heldClick(page, '#registerLinkText', mobile);
    await page.locator('#loginBtn').click();
    assert.ok((await page.locator('#loginErr').textContent()).trim(), 'Empty form must show validation feedback');
    const start = fixture.requests.length;
    await page.locator('#loginInput').fill(`test_${lang}_${mobile ? 'mobile' : 'desktop'}`);
    await page.locator('#loginPassInput').fill('test-password');
    await page.locator('#loginEmailInput').fill('registration@example.test');
    await heldClick(page, '#loginBtn .ti', mobile);
    await waitForRequest(fixture, start + 1);
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#loginBtn').isDisabled(), true);
    assert.equal(await page.locator('#loginBtn .ti-loader').count(), 1, 'Translation must preserve the pending spinner');
    await heldClick(page, '#registerLinkText', mobile);
    assert.equal(await page.evaluate(() => _isRegisterMode), true, 'Mode must stay stable while registration is pending');
    await page.locator('#loginPassInput').press('Enter');
    await page.waitForTimeout(150);
    assert.equal(fixture.requests.length, start + 1, 'Enter must not submit a second pending registration');
    assert.deepEqual(fixture.requests[start].body, {
      username: `test_${lang}_${mobile ? 'mobile' : 'desktop'}`, password: 'test-password',
      email: 'registration@example.test', mode: 'register'
    });
    assert.equal(fixture.requests[start].csrf, 'browser-test-csrf');
    fixture.respond({ success: false, error: 'Registration failed for testing' });
    await page.waitForFunction(() => !document.getElementById('loginBtn').disabled && !document.querySelector('#loginBtn .ti-loader'));
    assert.match(await page.locator('#loginErr').textContent(), /Registration failed for testing/);
    await heldClick(page, '#loginBtn .ti', mobile);
    await waitForRequest(fixture, start + 2);
    const username = fixture.requests[start + 1].body.username;
    fixture.respond({ success: true, isNew: true, csrfToken: 'registered-csrf', user: { username, nickname: username, avatar: null, theme: 'dark' } });
    await page.waitForFunction(name => currentUser === name && getComputedStyle(document.getElementById('loginScreen')).display === 'none', username);
    assert.equal(await page.locator('#registerLinkText').count(), 1, 'A successful registration must preserve the mode link label');
    assert.equal(await page.evaluate(() => _isRegisterMode), false);
    assert.deepEqual(errors, [], 'Registration controls must not throw JavaScript errors');
    console.log(`PASS registration: ${mobile ? 'mobile' : 'desktop'}, ${lang}${malformedCache ? ', malformed cached avatar' : ''}`);
  } finally { await context.close(); }
}

async function main() {
  const fixture = await startFixture();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    await checkForm(browser, fixture, { mobile: false, lang: 'ru', malformedCache: false });
    await checkForm(browser, fixture, { mobile: true, lang: 'en', malformedCache: true });
  } finally {
    if (browser) await browser.close();
    await fixture.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
