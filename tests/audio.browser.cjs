'use strict';

// Exercises the actual UI and media elements without contacting production services.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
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

function makeWav() {
  const rate = 16000;
  const duration = 12;
  const data = Buffer.alloc(rate * duration * 2);
  for (let i = 0; i < rate * duration; i++) {
    const envelope = 0.08 + 0.12 * Math.sin(i / rate * 1.7) ** 2;
    data.writeInt16LE(Math.round(32767 * envelope * Math.sin(2 * Math.PI * 440 * i / rate)), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF'); header.writeUInt32LE(data.length + 36, 4); header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

// One second of a generated 440 Hz sine wave, encoded as MP3, not downloaded media.
const mp3 = zlib.gunzipSync(Buffer.from('H4sIAAAAAAAACpXTfUwTZxzA8ed6faMvvFheOkAp7+JMdy0VCpuzhcKAFFcHIRiMFjAO5qY4CcKi4wqoEMoGgqFDdCCjKGoEnLgZsh1qQBGXFmQsmcNuzQbsJSC4rXOM33LXZVv21/z8dU/y3Pee310uXRfLRrTw7KysFISQF0K4Pr9sT5xSrlDKFYQC/QOcaurvRfq+Pfvd+5E3QpxctImRzDAwdjL2ulUwjjFaGJ1ulxlDjDHGtNu3jCUGMOjn6vPLCuOUcqX6XwdDESzSfcHJTXA4KtHTAaf0FhLzud9s1yLWCVWko5KSvuhV/fWixpuNiUJmh5fngvlc5cJ9fnA7gKQq0ESsRrPXGkRbmtlqEYhKe02mY1KE0R2uJ/nLxUct61FTeZsC5M1RumnXXYnM16ZQ2dAlsYdeHGqf8WEd1xdWumpLE42L5T2VJ3042m0+Cyt+8Ben9BbPs8j6AjaDEL12TYRKcXJNOodaT10MMIcMn7sR/Io5ab5kxJVpjhsuoh57mTQ7QxFBCDojP/xpElZda7oNMrrDF9+2bkQ5Q8aYOt9XbUHR0a32WvRl+6G5ih7HectrVY+qDMIWtMTWdiAy+5N+AHg4BwCPe2Hhd6qviLxhl1F0R+hJWgnE60s7jOv9TN43xzO2RkaUTm5MHFdhsuFs/rgHWWSj+HZFsRPgCswDwOpDuDAH8Nvzb7VqHBKWhEV3RIJcqwpxV3Sn8NDhcFs+ZufywlGaZ6dRjshyI9aEwl6/GvQzgItTEXBfgEbNqpTP6qvF5Gx8/8FmHXmZuMp01goMdGdIJyOPiFgqn66BloGNfjC7Qozdx0a3JiPbM0Qip1C4bVecpTc20e5HtHOScVs0EYwVKsibem7Iu8x7lovoDq8vDeDJFIDrSqbWSMTUCC3b++u1lsh37JYesXS6vsnUGG/SdKSi+TM6FNN+bz/9Wc4DuCKPRmXQnXjhonsuD7MaV7OdZmKEk/WmJCDWhTeW9IjxDin/hoN12hz5fjEsrOSfPl8wE4pkfIlFgh+oyZ1o6959p5XuJAkIq5qeq7bbshlXmMr9LSLUbyGd3YWSAQDXZEJKwbilKmqz9oMx48xzqXU5t3ZfjxgRUFZjGO7x/b0TKbnv0Z1sodo91xvXXeu66jIaKIdnINubvEB8h1dXLe1UNbKcIgOPyEDJmE3IItW1yD+PPwWwOhAsbUxC1/oIAd0pEMjc5xFoqI98cVxzWHzgSKNy3y5q5IuDuDCf7Y/nd5nIPoH/uvU/RrC2AMCDlxqm9wLAH5PG4np+19tDdKdUMGdVIWxFY54oHnHGxAUMbshbxkJwDesk5Ln4fWc5sgTcNwNgtCIiwePoxI75awBtwbqvjEk8eELVYDZZCd2pFqmtOiyH/i/GTGLe8cBkgF/PcgfubS7unRr8PGe6LVFZdrdV/vHtTfi5O2HpP6S+rCxYfjbn0qHAHUWGB9p+TkkW3WkI6D9jjjlVhAaCaj/llG7QazNTYuUKguj9/+hOsVg2WKMd52NPcd9//QlUP2kDhQUAAA==', 'base64'));

async function startFixture() {
  const wav = makeWav();
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const url = new URL(req.url, 'http://localhost');
    const json = data => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
    if (url.pathname === '/api/session') return json({ success: true, csrfToken: 'audio-test-csrf', user: { username: 'audio_tester', nickname: 'Вы', avatar: null, theme: 'dark' } });
    if (url.pathname === '/api/get-user-data') return json({ friends: [], groups: [], friendRequests: [], sentFriendRequests: [] });
    if (url.pathname === '/api/get-avatar') return json({ avatar: null, nickname: 'Александр' });
    if (url.pathname.startsWith('/api/')) return json({ success: true });
    if (url.pathname === '/test-audio.wav' || url.pathname === '/test-audio.mp3') {
      const body = url.pathname.endsWith('.mp3') ? mp3 : wav;
      const mime = url.pathname.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav';
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (range) {
        const start = Math.min(Number(range[1]), body.length - 1);
        const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
        return res.writeHead(206, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 }).end(body.subarray(start, end + 1));
      }
      return res.writeHead(200, { 'Content-Type': mime, 'Content-Length': body.length, 'Accept-Ranges': 'bytes' }).end(body);
    }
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

async function audioState(page, pid) {
  return page.evaluate(id => {
    const audio = _vpAudios[id];
    return audio ? { paused: audio.paused, time: audio.currentTime, duration: audio.duration, speed: audio.playbackRate } : null;
  }, pid);
}

async function addSamples(page) {
  await page.evaluate(() => {
    gotoRoom('private:audio_tester:audio_friend');
    const common = { user: 'audio_tester', room: currentRoom, time: '13:03', readBy: ['audio_friend'] };
    addMessage({ ...common, id: 'music-wav', type: 'audio', voice: false, url: '/test-audio.wav', fileName: 'Исполнитель - Название трека.wav' });
    addMessage({ ...common, id: 'voice-recording', type: 'audio', voice: true, url: '/test-audio.wav', fileName: 'voice.webm' });
    addMessage({ ...common, user: 'audio_friend', id: 'music-mp3', type: 'audio', url: '/test-audio.mp3', fileName: 'Песня.mp3' });
    addMessage({ ...common, user: 'audio_friend', id: 'legacy-voice', type: 'audio', url: '/test-audio.wav', fileName: 'voice.ogg' });
    addMessage({ ...common, id: 'voice-named-file', type: 'file', voice: false, url: '/test-audio.wav', fileName: 'voice.wav' });
    addMessage({ ...common, id: 'safe-title', type: 'audio', url: '/test-audio.wav', fileName: '<img src=x onerror=window.audioTitleInjected=1>.wav' });
    addMessage({ ...common, user: 'audio_friend', id: 'incoming-text', type: 'text', text: 'Обычное входящее сообщение' });
  });
}

async function checkPlayers(browser, fixture, mobile) {
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'ru-RU', viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 960 }, isMobile: mobile, hasTouch: mobile });
  try {
    await context.addInitScript(() => localStorage.setItem('aura_browser_notifications', '0'));
    await context.route('**/*', route => new URL(route.request().url()).origin === fixture.base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(fixture.base + '/app.html?lang=ru');
    await page.waitForFunction(() => currentUser === 'audio_tester' && getComputedStyle(document.getElementById('loadingScreen')).display === 'none');
    await addSamples(page);
    const row = id => page.locator(`.msg-row[data-id="${id}"]`);
    assert.equal(await row('music-wav').locator('.ap-track').count(), 1);
    assert.equal(await row('voice-recording').locator('.ap-voice').count(), 1);
    assert.equal(await row('music-mp3').locator('.ap-track').count(), 1);
    assert.equal(await row('legacy-voice').locator('.ap-voice').count(), 1);
    assert.equal(await row('voice-named-file').locator('.ap-track').count(), 1, 'Attached audio files must use the track card');
    assert.match(await row('music-wav').locator('.ap-title').textContent(), /Название трека/);
    assert.match(await row('music-wav').locator('.ap-artist').textContent(), /Исполнитель/);
    assert.equal(await row('safe-title').locator('img').count(), 0, 'Filenames must be rendered as text');
    assert.equal(await page.evaluate(() => window.audioTitleInjected || 0), 0);
    const music = row('music-wav').locator('.aura-audio-player');
    const voice = row('voice-recording').locator('.aura-audio-player');
    assert.equal(await voice.locator('.ap-label').count(), 0);
    assert.equal(await voice.locator('.ap-cursor').count(), 0);
    assert.equal(await voice.locator('.ap-more, .ap-menu').count(), 0, 'Voice must not include an actions menu');
    assert.equal(await music.locator('.ap-more').isVisible(), true, 'Audio file actions must remain available');
    assert.equal(await music.locator('.vp-bar').count(), 0);
    assert.equal(await music.locator('.ap-timeline').count(), 1);
    assert.equal(await music.locator('.ap-message-meta .msg-time').count(), 1);
    const size = await music.evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight }));
    assert.ok(size && Math.abs(size.width - (mobile ? 241.5 : 269.1)) <= 1 && size.height <= 140,
      `Track card must retain its requested width and compact height: ${JSON.stringify(size)}`);
    const musicId = await music.getAttribute('id');
    const voiceId = await voice.getAttribute('id');
    await page.waitForFunction(id => _vpAudios[id]?.duration > 11, musicId);
    await page.waitForFunction(id => _vpAudios[id]?.duration > 11, voiceId);
    assert.match(await music.locator('.vp-dur').textContent(), /0:12/);
    const mp3Id = await row('music-mp3').locator('.aura-audio-player').getAttribute('id');
    await page.waitForFunction(id => Number.isFinite(_vpAudios[id]?.duration) && _vpAudios[id].duration > 0, mp3Id);
    await page.waitForFunction(() => [...document.querySelectorAll('.msg-row')].every(row =>
      !row.getAnimations().some(animation => animation.playState === 'running')));
    const layout = async player => player.evaluate(card => {
      const box = element => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width };
      };
      const find = selector => box(card.querySelector(selector));
      return { card: box(card), play: find('.vp-play'), timeline: find('.vp-waveform, .ap-timeline'),
        footer: find('.ap-footer'), times: find('.ap-times'), meta: find('.ap-message-meta'),
        cover: card.querySelector('.ap-cover') ? find('.ap-cover') : null };
    });
    const voiceLayout = await layout(voice);
    assert.ok(voiceLayout.play.width >= 38 && voiceLayout.play.right <= voiceLayout.timeline.left,
      `Voice needs a large play button beside its waveform: ${JSON.stringify(voiceLayout)}`);
    assert.ok(Math.abs(voiceLayout.footer.left - voiceLayout.timeline.left) <= 1 &&
      voiceLayout.footer.top >= voiceLayout.timeline.bottom - 1 && voiceLayout.footer.bottom <= voiceLayout.card.bottom,
      `Voice time, speed and message details must sit below the waveform: ${JSON.stringify(voiceLayout)}`);
    const trackLayout = await layout(music);
    assert.ok(trackLayout.play.width >= 38 && trackLayout.cover.width >= 30 &&
      trackLayout.play.right <= trackLayout.timeline.left,
      `Track needs a larger cover and play button beside the slider: ${JSON.stringify(trackLayout)}`);
    assert.ok(Math.abs(trackLayout.times.left - trackLayout.timeline.left) <= 1 &&
      trackLayout.times.top >= trackLayout.timeline.bottom - 1 && trackLayout.meta.top >= trackLayout.times.bottom - 1,
      `Track times must sit under its slider, with message details below: ${JSON.stringify(trackLayout)}`);

    await music.locator('.vp-play').click();
    await page.waitForFunction(id => _vpAudios[id] && !_vpAudios[id].paused && _vpAudios[id].currentTime > 0.05, musicId);
    await music.locator('.vp-play').click();
    assert.equal((await audioState(page, musicId)).paused, true);
    const seek = music.locator('.ap-seek');
    await seek.focus();
    await seek.press('Home');
    await seek.press('ArrowRight');
    assert.ok((await audioState(page, musicId)).time > 0, 'Keyboard seeking must move the media time');
    const seekBox = await seek.boundingBox();
    assert.ok(seekBox && seekBox.width > 40);
    await seek.click({ position: { x: seekBox.width * 0.6, y: seekBox.height / 2 } });
    assert.ok((await audioState(page, musicId)).time > 4, 'Pointer seeking must move the media time');
    await music.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused, musicId);
    await voice.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused, voiceId);
    assert.equal((await audioState(page, musicId)).paused, true, 'Starting voice must pause the track');
    await voice.locator('.ap-speed').click();
    assert.equal((await audioState(page, voiceId)).speed, 1.5);
    await voice.locator('.ap-speed').click();
    assert.equal((await audioState(page, voiceId)).speed, 2);
    await voice.locator('.vp-play').click();
    const voiceSeek = voice.locator('.ap-seek');
    const voiceSeekBox = await voiceSeek.boundingBox();
    assert.ok(voiceSeekBox);
    await voiceSeek.click({ position: { x: voiceSeekBox.width * .25, y: voiceSeekBox.height / 2 } });
    const mp3Player = row('music-mp3').locator('.aura-audio-player');
    await mp3Player.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused && _vpAudios[id].currentTime > .02, mp3Id);
    await mp3Player.locator('.vp-play').click();
    await music.locator('.ap-more').click();
    const download = music.locator('a[download]');
    assert.equal(await download.isVisible(), true);
    assert.match(await download.getAttribute('href'), /test-audio\.wav/);
    await music.locator('.ap-more').click();

    const paletteColors = [];
    for (const theme of ['dark', 'light']) {
      const neutralStyles = [];
      for (const palette of ['violet', 'cyan', 'rose']) {
        await page.evaluate(({ theme, palette }) => { selectTheme(theme); applyPalette(palette); }, { theme, palette });
        if (theme === 'dark') paletteColors.push(await music.evaluate(el => getComputedStyle(el).backgroundImage));
        const incoming = await page.evaluate(() => {
          const text = getComputedStyle(document.querySelector('.msg-row[data-id="incoming-text"] .msg-bubble'));
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          const contrast = (foreground, background) => {
            const luminance = color => {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = background;
              ctx.fillRect(0, 0, 1, 1);
              ctx.fillStyle = color;
              ctx.fillRect(0, 0, 1, 1);
              const linear = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(channel => {
                const srgb = channel / 255;
                return srgb <= .04045 ? srgb / 12.92 : ((srgb + .055) / 1.055) ** 2.4;
              });
              return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
            };
            const a = luminance(foreground), b = luminance(background);
            return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
          };
          const cards = ['music-mp3', 'legacy-voice'].map(id => {
            const card = document.querySelector(`.msg-row[data-id="${id}"] .aura-audio-player`);
            const style = getComputedStyle(card);
            const play = getComputedStyle(card.querySelector('.vp-play'));
            const elapsed = getComputedStyle(card.querySelector('.vp-pos'));
            const progress = getComputedStyle(card.querySelector('.ap-cursor, .vp-bar'));
            return { id, background: style.backgroundColor, image: style.backgroundImage, color: style.color,
              shadow: style.boxShadow, foregroundContrast: contrast(style.color, style.backgroundColor),
              elapsedContrast: contrast(elapsed.color, style.backgroundColor),
              playContrast: contrast(play.color, play.backgroundColor),
              progressContrast: contrast(progress.backgroundColor, style.backgroundColor) };
          });
          return { textBackground: text.backgroundColor, textColor: text.color, cards };
        });
        for (const card of incoming.cards) {
          assert.equal(card.image, 'none', `Incoming ${card.id} must not use a palette gradient (${theme}/${palette})`);
          assert.equal(card.background, incoming.textBackground, `Incoming ${card.id} must match the text bubble background`);
          assert.equal(card.color, incoming.textColor, `Incoming ${card.id} must match the text bubble foreground`);
          assert.ok(card.foregroundContrast >= 4.5 && card.elapsedContrast >= 3 && card.playContrast >= 4.5 && card.progressContrast >= 1.5,
            `Incoming controls must remain readable in ${theme}/${palette}: ${JSON.stringify(card)}`);
        }
        neutralStyles.push(incoming.cards);
      }
      assert.deepEqual(neutralStyles[1], neutralStyles[0], `Incoming players must keep neutral colors across palettes in ${theme}`);
      assert.deepEqual(neutralStyles[2], neutralStyles[0], `Incoming players must keep neutral colors across palettes in ${theme}`);
    }
    assert.equal(new Set(paletteColors).size, 3, 'Outgoing cards must follow every selected accent palette');
    await page.evaluate(() => { applyPalette('violet'); selectTheme('dark'); });
    await music.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(outputDir, mobile ? 'audio-mobile-dark.png' : 'audio-desktop-dark.png'), fullPage: true });
    await music.screenshot({ path: path.join(outputDir, mobile ? 'audio-track-mobile.png' : 'audio-track-desktop.png') });
    await voice.screenshot({ path: path.join(outputDir, mobile ? 'audio-voice-mobile.png' : 'audio-voice-desktop.png') });
    for (const [id, kind] of [['music-mp3', 'track'], ['legacy-voice', 'voice']]) {
      await row(id).locator('.aura-audio-player').screenshot({ path: path.join(outputDir, `audio-incoming-${kind}-${mobile ? 'mobile' : 'desktop'}-dark.png`) });
    }
    await page.evaluate(() => { applyPalette('cyan'); selectTheme('light'); });
    await page.screenshot({ path: path.join(outputDir, mobile ? 'audio-mobile-light.png' : 'audio-desktop-light.png'), fullPage: true });
    for (const [id, kind] of [['music-mp3', 'track'], ['legacy-voice', 'voice']]) {
      await row(id).locator('.aura-audio-player').screenshot({ path: path.join(outputDir, `audio-incoming-${kind}-${mobile ? 'mobile' : 'desktop'}-light.png`) });
    }
    if (mobile) {
      const bounds = await page.locator('.aura-audio-player').evaluateAll(players => players.map(player => {
        const box = player.getBoundingClientRect();
        return { left: box.left, right: box.right, width: box.width, viewport: innerWidth };
      }));
      assert.ok(bounds.every(box => box.left >= 0 && box.right <= box.viewport + 1 && Math.abs(box.width - 241.5) <= 1), `Player must fit mobile viewport: ${JSON.stringify(bounds)}`);
      await page.setViewportSize({ width: 320, height: 740 });
      const narrowBounds = await page.locator('.aura-audio-player').evaluateAll(players => players.map(player => {
        const box = player.getBoundingClientRect();
        const controls = [...player.querySelectorAll('.vp-play, .vp-waveform, .ap-timeline, .ap-times, .ap-speed, .ap-message-meta')]
          .filter(control => control.getClientRects().length)
          .map(control => {
            const rect = control.getBoundingClientRect();
            return { left: rect.left, right: rect.right };
          });
        return { left: box.left, right: box.right, viewport: innerWidth, controls };
      }));
      assert.ok(narrowBounds.every(box => box.left >= 0 && box.right <= box.viewport + 1 &&
        box.controls.every(control => control.left >= box.left && control.right <= box.right + 1)),
        `Players and controls must also fit a narrow phone: ${JSON.stringify(narrowBounds)}`);
      await page.screenshot({ path: path.join(outputDir, 'audio-mobile-narrow.png'), fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await voice.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused, voiceId);
    await voice.evaluate(el => el.closest('.msg-row').remove());
    await page.waitForFunction(id => !_vpAudios[id], voiceId);
    await music.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused, musicId);
    await page.evaluate(() => gotoRoom('private:audio_tester:another_friend'));
    await page.waitForFunction(() => Object.keys(_vpAudios).length === 0);
    await page.evaluate(() => {
      const transient = buildAudioPlayer({ type: 'audio', fileName: 'temporary.wav' }, '/test-audio.wav');
      document.body.appendChild(transient);
      transient.remove();
    });
    await page.waitForFunction(() => Object.keys(_vpAudios).length === 0);
    await page.evaluate(() => {
      messagesDiv.replaceChildren();
      addMessage({ id: 'logout-audio', user: currentUser, room: currentRoom, type: 'audio',
        voice: false, fileName: 'logout.wav', url: '/test-audio.wav', time: '13:04' });
    });
    const logoutPlayer = row('logout-audio').locator('.aura-audio-player');
    const logoutId = await logoutPlayer.getAttribute('id');
    await logoutPlayer.locator('.vp-play').click();
    await page.waitForFunction(id => !_vpAudios[id].paused, logoutId);
    await page.evaluate(() => { window.audioBeforeLogout = Object.values(_vpAudios); doLogout(); });
    assert.equal(await page.evaluate(() => Object.keys(_vpAudios).length), 0);
    assert.equal(await page.evaluate(() => window.audioBeforeLogout.every(audio => audio.paused)), true);
    assert.deepEqual(errors, [], 'Audio cards must not throw browser errors');
    console.log(`PASS audio players: ${mobile ? 'mobile' : 'desktop'}, WAV/MP3, voice, seek, speed, themes, cleanup`);
  } finally { await context.close(); }
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const fixture = await startFixture();
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
    await checkPlayers(browser, fixture, false);
    await checkPlayers(browser, fixture, true);
  } finally { if (browser) await browser.close(); await fixture.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
