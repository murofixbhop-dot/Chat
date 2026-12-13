'use strict';

// Exercise the actual fullscreen API and decoded video, without production services.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { Server } = require('socket.io');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname, '..');
const publicDir = path.join(root, 'public');
const outputDir = path.join(root, 'test-results');
const policy = fs.readFileSync(path.join(root, 'server.js'), 'utf8')
  .match(/res\.setHeader\('Content-Security-Policy', (\[[\s\S]*?\])\.join\('; '\)\);/);
assert.ok(policy, 'The test must use the application Content-Security-Policy');
const csp = JSON.parse(policy[1]).join('; ');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };

async function startFixture() {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const url = new URL(req.url, 'http://localhost');
    const json = data => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
    if (url.pathname === '/api/session') return json({ success: true, csrfToken: 'video-test-csrf', user: { username: 'video_tester', nickname: 'Вы', avatar: null, theme: 'dark' } });
    if (url.pathname === '/api/get-user-data') return json({ friends: [], groups: [], friendRequests: [], sentFriendRequests: [] });
    if (url.pathname === '/api/get-avatar') return json({ avatar: null, nickname: 'Александр' });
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
    async close() { await new Promise(resolve => io.close(resolve)); server.closeAllConnections(); }
  };
}

async function makeVideo(page, portrait) {
  return page.evaluate(async portrait => {
    const canvas = document.createElement('canvas');
    canvas.width = portrait ? 360 : 640;
    canvas.height = portrait ? 640 : 360;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
    const chunks = [];
    const finished = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = event => reject(event.error);
      recorder.onstop = () => resolve(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })));
    });
    recorder.start();
    for (let frame = 0; frame < 16; frame++) {
      ctx.fillStyle = '#337ecc';
      ctx.fillRect(0, 0, canvas.width / 2, canvas.height);
      ctx.fillStyle = '#d9933b';
      ctx.fillRect(canvas.width / 2, 0, canvas.width / 2, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = '32px sans-serif';
      ctx.fillText(`${portrait ? 'Portrait' : 'Landscape'} ${frame}`, 20, canvas.height / 2);
      await new Promise(resolve => setTimeout(resolve, 85));
    }
    recorder.stop();
    try { return await finished; }
    finally { stream.getTracks().forEach(track => track.stop()); }
  }, portrait);
}

async function geometry(player) {
  return player.evaluate(wrap => {
    const video = wrap.querySelector('video');
    const box = element => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    };
    return { wrap: box(wrap), video: box(video), objectFit: getComputedStyle(video).objectFit,
      time: video.currentTime, paused: video.paused, fullscreen: document.fullscreenElement === wrap };
  });
}

async function checkControls(player) {
  const speed = player.locator('.cvp-speed-btn');
  assert.equal(await speed.textContent(), '1x');
  for (const rate of [1.25, 1.5, 2, 0.5, 0.75, 1]) {
    await speed.click();
    await player.getByText(rate + 'x', { exact: true }).waitFor();
    assert.equal(await player.locator('video').evaluate(video => video.playbackRate), rate);
    const clipped = await player.evaluate(wrap => {
      const bounds = wrap.getBoundingClientRect();
      const controls = wrap.querySelectorAll('.cvp-controls button, .cvp-vol-slider, .cvp-time');
      return [...controls].filter(control => {
        const rect = control.getBoundingClientRect();
        return !rect.width || !rect.height || rect.left < bounds.left || rect.right > bounds.right ||
          rect.top < bounds.top || rect.bottom > bounds.bottom;
      }).map(control => control.className);
    });
    assert.deepEqual(clipped, [], 'All video controls must fit at ' + rate + 'x');
  }
}

async function checkFullscreen(browser, fixture, mobile) {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'ru-RU',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 960 }, isMobile: mobile, hasTouch: mobile });
  try {
    await context.addInitScript(() => localStorage.setItem('aura_browser_notifications', '0'));
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(fixture.base + '/app.html?lang=ru');
    await page.waitForFunction(() => currentUser === 'video_tester' && getComputedStyle(document.getElementById('loadingScreen')).display === 'none');
    await page.evaluate(() => gotoRoom('private:video_tester:video_friend'));
    for (const portrait of [false, true]) {
      const source = await makeVideo(page, portrait);
      const id = portrait ? 'portrait-video' : 'landscape-video';
      await page.evaluate(({ source, id }) => addMessage({ id, user: currentUser, room: currentRoom,
        type: 'video', url: source, fileName: id + '.webm', time: '13:03' }), { source, id });
      const player = page.locator(`.msg-row[data-id="${id}"] .cvp-wrap`);
      await player.waitFor();
      await player.locator('video').evaluate(video => new Promise((resolve, reject) => {
        if (video.readyState >= 2) return resolve();
        video.addEventListener('loadeddata', resolve, { once: true });
        video.addEventListener('error', () => reject(new Error('Test video could not decode')), { once: true });
      }));
      await page.waitForFunction(() => [...document.querySelectorAll('.msg-row')].every(row =>
        !row.getAnimations().some(animation => animation.playState === 'running')));
      await checkControls(player);
      const inline = await geometry(player);
      assert.ok(inline.video.width > 100 && inline.video.height > 100, 'Inline video must have usable dimensions');
      const play = player.locator('.cvp-controls > button').first();
      const fullscreen = player.locator('.cvp-controls > button').last();
      await play.click();
      await player.locator('video').evaluate(video => new Promise(resolve => {
        const check = () => video.currentTime > .15 ? resolve() : requestAnimationFrame(check);
        check();
      }));
      await play.click();
      const paused = await geometry(player);
      assert.equal(paused.paused, true);
      await fullscreen.click();
      await page.waitForFunction(() => !!document.fullscreenElement);
      await page.screenshot({ path: path.join(outputDir, `video-${mobile ? 'mobile' : 'desktop'}-${portrait ? 'portrait' : 'landscape'}-fullscreen.png`) });
      const expanded = await geometry(player);
      assert.equal(expanded.fullscreen, true, 'The selected player must enter actual fullscreen');
      assert.ok(Math.abs(expanded.video.width - expanded.wrap.width) <= 1 &&
        Math.abs(expanded.video.height - expanded.wrap.height) <= 1 &&
        Math.abs(expanded.video.x - expanded.wrap.x) <= 1 && Math.abs(expanded.video.y - expanded.wrap.y) <= 1,
        `Fullscreen video must fill and center within its container: ${JSON.stringify(expanded)}`);
      assert.equal(expanded.objectFit, 'contain', 'Fullscreen must preserve the entire frame without cropping');
      assert.equal(await player.locator('.cvp-bar').isVisible(), true, 'Playback controls must remain available');
      assert.ok(Math.abs(expanded.time - paused.time) < .05, 'Entering fullscreen must preserve playback position');
      assert.equal(await fullscreen.locator('.ti-arrows-minimize').count(), 1);
      await fullscreen.click();
      await page.waitForFunction(() => !document.fullscreenElement);
      const restored = await geometry(player);
      assert.ok(Math.abs(restored.video.width - inline.video.width) <= 1 &&
        Math.abs(restored.video.height - inline.video.height) <= 1,
        `Exiting fullscreen must restore inline dimensions: ${JSON.stringify({ inline, restored })}`);
      assert.ok(Math.abs(restored.time - paused.time) < .05, 'Exiting fullscreen must preserve playback position');
      assert.equal(await fullscreen.locator('.ti-arrows-maximize').count(), 1);
      await player.evaluate(wrap => { wrap.querySelector('video').pause(); wrap.closest('.msg-row').remove(); });
      await page.evaluate(source => URL.revokeObjectURL(source), source);
    }
    assert.deepEqual(errors, [], 'Video players must not throw browser errors');
    console.log(`PASS video fullscreen: ${mobile ? 'mobile' : 'desktop'}, landscape/portrait, controls, restore`);
  } finally { await context.close(); }
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const fixture = await startFixture();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    await checkFullscreen(browser, fixture, false);
    await checkFullscreen(browser, fixture, true);
  } finally { if (browser) await browser.close(); await fixture.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
