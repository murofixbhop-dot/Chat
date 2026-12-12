'use strict';

// Both message styles share one playback controller.
const _vpAudios = Object.create(null);
const _apPlayers = new Map();
let _apSequence = 0;
let _apActive = null;

function isVoiceMessage(msg) {
  if (msg.voice === false) return false;
  if (msg.voice === true || msg.type === 'voice') return true;
  const name = String(msg.fileName || '').split(/[\\/]/).pop();
  return /^voice(?:[._-]).*\.(?:webm|ogg|opus|m4a|mp4)$/i.test(name) || /^voice\.(?:webm|ogg|opus|m4a|mp4)$/i.test(name);
}

function _apElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function _apIcon(name) {
  const paths = {
    play: '<path d="M9 5v14l11-7z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5h3v14H8zM15 5h3v14h-3z" fill="currentColor" stroke="none"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3" fill="currentColor" stroke="none"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
    more: '<circle cx="4" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="20" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M5 16v5h14v-5"/>'
  };
  const holder = document.createElement('template');
  holder.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.play}</svg>`;
  return holder.content.firstElementChild;
}

function _apFormatTime(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function _apSafeUrl(value) {
  if (!String(value || '').trim()) return '';
  try {
    const url = new URL(String(value || ''), location.href);
    if (/^https?:$/.test(url.protocol) || url.protocol === 'blob:' || /^data:audio\//i.test(url.href)) return url.href;
  } catch {}
  return '';
}

function _apPreference(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}

function _apTrackInfo(msg) {
  const name = String(msg.fileName || 'Аудиофайл').split(/[\\/]/).pop();
  const extension = (name.match(/\.([a-z0-9]{1,8})$/i)?.[1] || '').toUpperCase();
  const stem = name.replace(/\.[a-z0-9]{1,8}$/i, '');
  const parts = stem.split(/\s+[–—-]\s+/);
  return {
    title: String(msg.title || (parts.length > 1 ? parts.slice(1).join(' — ') : stem) || 'Аудиофайл'),
    artist: String(msg.artist || (parts.length > 1 ? parts[0] : `Аудиофайл${extension ? ' · ' + extension : ''}`)),
    name
  };
}

function _apCover(pid) {
  const cover = _apElement('div', 'ap-cover');
  cover.setAttribute('aria-hidden', 'true');
  cover.innerHTML = `<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="${pid}_sky" x2="0" y2="64" gradientUnits="userSpaceOnUse"><stop stop-color="var(--accent2)"/><stop offset=".62" stop-color="#ef8db5"/><stop offset="1" stop-color="#fdc6a7"/></linearGradient></defs><rect width="64" height="64" rx="13" fill="url(#${pid}_sky)"/><circle cx="43" cy="36" r="10" fill="#ffd7be"/><path d="m0 40 13 4 17-7 18 6 16-5v26H0z" fill="#7b5299"/><path d="m0 55 17-8 20 5 27-9v21H0z" fill="#443466"/><path d="m0 52 14-1 20 8 30-9v14H0z" fill="#2c244c"/></svg>`;
  return cover;
}

function buildAudioPlayer(msg, url) {
  const voice = isVoiceMessage(msg);
  const pid = 'vp_' + (++_apSequence);
  const card = _apElement('div', `aura-audio-player ${voice ? 'voice-player ap-voice' : 'music-player ap-track'}`);
  card.id = pid;
  card.dataset.noTranslate = '';
  card.dataset.audioKind = voice ? 'voice' : 'track';
  card.setAttribute('aria-label', voice ? 'Голосовое сообщение' : 'Аудиофайл');
  card.style.setProperty('--ap-progress', '0%');
  const source = _apSafeUrl(url);
  const info = _apTrackInfo(msg);
  const header = _apElement('div', 'ap-header');
  if (!voice) {
    const heading = _apElement('div', 'ap-heading');
    const title = _apElement('div', 'ap-title', info.title);
    title.title = info.title;
    const artist = _apElement('div', 'ap-artist', info.artist);
    artist.title = info.artist;
    heading.append(title, artist);
    header.append(_apCover(pid), heading);
  }

  const more = _apElement('button', 'ap-more');
  more.type = 'button';
  more.title = 'Действия с аудио';
  more.setAttribute('aria-label', more.title);
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-controls', pid + '_menu');
  more.append(_apIcon('more'));
  const menu = _apElement('div', 'ap-menu');
  menu.id = pid + '_menu';
  menu.hidden = true;
  const download = _apElement('a', 'ap-download');
  download.href = source;
  download.download = info.name;
  download.target = '_blank';
  download.rel = 'noopener';
  download.append(_apIcon('download'), _apElement('span', '', 'Скачать'));
  menu.append(download);
  if (!voice) header.append(more, menu);

  const main = _apElement('div', 'ap-main');
  const play = _apElement('button', 'vp-play');
  play.type = 'button';
  play.setAttribute('aria-label', 'Воспроизвести');
  play.setAttribute('aria-pressed', 'false');
  play.append(_apIcon('play'));
  const body = _apElement('div', 'vp-body');
  const waveform = _apElement('div', voice ? 'vp-waveform' : 'ap-timeline');
  waveform.setAttribute('aria-hidden', 'false');
  const bars = Array.from({ length: voice ? 44 : 0 }, (_, i) => {
    const bar = _apElement('span', 'vp-bar');
    const height = 18 + Math.abs(Math.sin(i * .52) * Math.cos(i * .19)) * 78;
    bar.style.height = height.toFixed(1) + '%';
    bar.setAttribute('aria-hidden', 'true');
    waveform.append(bar);
    return bar;
  });
  if (!voice) {
    const cursor = _apElement('span', 'ap-cursor');
    cursor.setAttribute('aria-hidden', 'true');
    waveform.append(cursor);
  }
  const seek = _apElement('input', 'ap-seek');
  seek.type = 'range';
  seek.min = '0';
  seek.max = '1000';
  seek.step = '1';
  seek.value = '0';
  seek.disabled = true;
  seek.setAttribute('aria-label', 'Позиция воспроизведения');
  waveform.append(seek);
  body.append(waveform);
  main.append(play, body);

  const footer = _apElement('div', 'ap-footer');
  const times = _apElement('div', 'ap-times');
  const pos = _apElement('span', 'vp-pos', '0:00');
  const duration = _apElement('span', 'vp-dur', '0:00');
  times.append(pos);
  if (voice) times.append(_apElement('span', 'ap-time-separator', ' / '));
  times.append(duration);
  footer.append(times);
  const speed = voice ? _apElement('button', 'ap-speed', '1x') : null;
  if (speed) {
    speed.type = 'button';
    speed.title = 'Скорость воспроизведения';
    speed.setAttribute('aria-label', 'Скорость воспроизведения: 1x');
    footer.append(speed);
  }
  footer.append(_apElement('div', 'ap-message-meta'));
  const error = _apElement('div', 'ap-error');
  error.setAttribute('role', 'status');
  error.hidden = true;
  body.append(footer);
  if (!voice) card.append(header);
  card.append(main, error);

  const state = { card, source, play, waveform, bars, seek, pos, duration, speed, error, more, menu,
    pending: false, pendingSeek: null, token: 0, raf: null, seen: false, disposed: false, waveformStarted: false, abort: null };
  _apPlayers.set(pid, state);
  for (const control of [play, seek, more, download, speed].filter(Boolean)) {
    for (const event of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'touchend', 'keydown']) control.addEventListener(event, e => e.stopPropagation());
  }
  play.addEventListener('click', e => { e.stopPropagation(); vpToggle(pid, source); });
  seek.addEventListener('click', e => e.stopPropagation());
  seek.addEventListener('input', () => {
    const audio = _vpGetOrCreate(pid, source);
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      _apSeekTo(state, audio, Number(seek.value) / 1000);
      _vpUpdate(pid, audio);
    }
  });
  more.addEventListener('click', e => {
    e.stopPropagation();
    const willOpen = menu.hidden;
    _apPlayers.forEach(other => { other.menu.hidden = true; other.more.setAttribute('aria-expanded', 'false'); });
    menu.hidden = !willOpen;
    more.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) download.focus();
  });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); more.focus(); }
  }, true);
  download.addEventListener('click', e => { e.stopPropagation(); menu.hidden = true; more.setAttribute('aria-expanded', 'false'); });
  speed?.addEventListener('click', e => {
    e.stopPropagation();
    const audio = _vpGetOrCreate(pid, source);
    const speeds = [1, 1.5, 2];
    audio.playbackRate = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length];
    speed.textContent = audio.playbackRate + 'x';
    speed.setAttribute('aria-label', 'Скорость воспроизведения: ' + speed.textContent);
  });
  _vpGetOrCreate(pid, source);
  return card;
}

function _apSetPlaying(state, playing) {
  state.card.classList.toggle('is-playing', playing);
  state.play.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести');
  state.play.setAttribute('aria-pressed', String(playing));
  const current = state.play.firstElementChild;
  if (current?.dataset.state !== String(playing)) {
    const icon = _apIcon(playing ? 'pause' : 'play');
    icon.dataset.state = String(playing);
    state.play.replaceChildren(icon);
  }
}

function _apFailure(state, message) {
  state.pending = false;
  state.card.classList.remove('is-loading');
  state.card.classList.add('has-error');
  state.error.hidden = false;
  state.error.textContent = message;
  _apSetPlaying(state, false);
}

function _vpGetOrCreate(pid, url) {
  if (_vpAudios[pid]) return _vpAudios[pid];
  const state = _apPlayers.get(pid);
  const audio = new Audio();
  _vpAudios[pid] = audio;
  audio.preload = 'metadata';
  const volume = Number(_apPreference('aura_vol', '100')) / 100;
  audio.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  const speaker = _apPreference('aura_spk', 'default');
  if (speaker !== 'default' && audio.setSinkId) audio.setSinkId(speaker).catch(() => {});
  if (!state) { audio.src = _apSafeUrl(url); return audio; }
  const stopFrame = () => { cancelAnimationFrame(state.raf); state.raf = null; };
  const tick = () => {
    state.raf = null;
    if (audio.paused || state.disposed || !state.card.isConnected) return;
    _vpUpdate(pid, audio);
    state.raf = requestAnimationFrame(tick);
  };
  audio.addEventListener('loadedmetadata', () => _vpUpdate(pid, audio));
  audio.addEventListener('durationchange', () => _vpUpdate(pid, audio));
  audio.addEventListener('timeupdate', () => _vpUpdate(pid, audio));
  audio.addEventListener('seeked', () => _vpUpdate(pid, audio));
  for (const event of ['loadeddata', 'canplay', 'progress']) {
    audio.addEventListener(event, () => {
      if (state.pendingSeek !== null) _apSeekTo(state, audio, state.pendingSeek);
    });
  }
  audio.addEventListener('play', () => {
    _apSetPlaying(state, true);
    stopFrame();
    state.raf = requestAnimationFrame(tick);
  });
  audio.addEventListener('playing', () => { state.card.classList.remove('is-loading'); });
  audio.addEventListener('waiting', () => { if (!audio.paused) state.card.classList.add('is-loading'); });
  audio.addEventListener('pause', () => {
    stopFrame();
    state.card.classList.remove('is-loading');
    _apSetPlaying(state, false);
    _vpUpdate(pid, audio);
  });
  audio.addEventListener('ended', () => { stopFrame(); _vpReset(pid, audio); });
  audio.addEventListener('error', () => {
    stopFrame();
    if (!state.disposed) _apFailure(state, 'Не удалось загрузить аудио. Попробуйте ещё раз или скачайте файл.');
  });
  audio.src = state.source;
  return audio;
}

async function vpToggle(pid, url) {
  const state = _apPlayers.get(pid);
  if (!state || state.disposed) return;
  const audio = _vpGetOrCreate(pid, url);
  const token = ++state.token;
  if (state.pending || !audio.paused) {
    state.pending = false;
    audio.pause();
    state.card.classList.remove('is-loading');
    _apSetPlaying(state, false);
    if (_apActive === pid) _apActive = null;
    return;
  }
  _apPlayers.forEach((other, id) => {
    if (id === pid) return;
    other.token++;
    other.pending = false;
    _vpAudios[id]?.pause();
    other.card.classList.remove('is-loading');
    _apSetPlaying(other, false);
  });
  _apActive = pid;
  state.pending = true;
  state.card.classList.add('is-loading');
  state.card.classList.remove('has-error');
  state.error.hidden = true;
  if (audio.error) audio.load();
  try {
    await audio.play();
    if (state.disposed || _apActive !== pid) {
      audio.pause();
      return;
    }
    if (token !== state.token) return;
    _apSetPlaying(state, true);
    _apLoadWaveform(state, audio).catch(() => {});
  } catch (error) {
    if (!state.disposed && token === state.token) {
      _apFailure(state, error.name === 'NotAllowedError' ? 'Нажмите ещё раз, чтобы включить звук.' : 'Не удалось воспроизвести аудио. Можно скачать файл.');
    }
  } finally {
    if (token === state.token) { state.pending = false; state.card.classList.remove('is-loading'); }
  }
}

function vpSeek(event, pid, url) {
  const audio = _vpGetOrCreate(pid, url);
  const rect = event.currentTarget.getBoundingClientRect();
  if (rect.width && Number.isFinite(audio.duration) && audio.duration > 0) {
    const state = _apPlayers.get(pid);
    if (state) _apSeekTo(state, audio, (event.clientX - rect.left) / rect.width);
    _vpUpdate(pid, audio);
  }
}

function _apSeekTo(state, audio, fraction) {
  const target = Math.max(0, Math.min(1, fraction)) * audio.duration;
  let available = false;
  for (let i = 0; i < audio.seekable.length; i++) {
    if (target >= audio.seekable.start(i) && target <= audio.seekable.end(i)) available = true;
  }
  if (!available) {
    state.pendingSeek = Math.max(0, Math.min(1, fraction));
    audio.preload = 'auto';
    return;
  }
  state.pendingSeek = null;
  audio.currentTime = target;
}

function _vpUpdate(pid, audio) {
  const state = _apPlayers.get(pid);
  if (!state || state.disposed) return;
  const duration = audio.duration;
  const finite = Number.isFinite(duration) && duration > 0;
  const percentage = state.pendingSeek !== null ? state.pendingSeek : finite ? Math.max(0, Math.min(1, audio.currentTime / duration)) : 0;
  state.card.style.setProperty('--ap-progress', (percentage * 100).toFixed(3) + '%');
  state.seek.value = String(Math.round(percentage * 1000));
  state.seek.disabled = !finite;
  const elapsed = _apFormatTime(audio.currentTime);
  const total = finite ? _apFormatTime(duration) : '0:00';
  if (state.pos.textContent !== elapsed) state.pos.textContent = elapsed;
  if (state.duration.textContent !== total) state.duration.textContent = total;
  state.seek.setAttribute('aria-valuetext', elapsed + ' из ' + total);
  const played = Math.floor(percentage * state.bars.length);
  state.bars.forEach((bar, index) => bar.classList.toggle('played', index < played));
}

function _vpReset(pid, audio) {
  const state = _apPlayers.get(pid);
  if (!state) return;
  state.pending = false;
  state.pendingSeek = null;
  state.card.classList.remove('is-loading');
  _apSetPlaying(state, false);
  if (_apActive === pid) _apActive = null;
  audio.currentTime = 0;
  _vpUpdate(pid, audio);
}

async function _apLoadWaveform(state, audio) {
  if (!state.bars.length || state.waveformStarted || audio.duration > 600) return;
  state.waveformStarted = true;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const controller = new AbortController();
  state.abort = controller;
  let context;
  try {
    const response = await fetch(state.source, { signal: controller.signal });
    const limit = 10 * 1024 * 1024;
    if (!response.ok || Number(response.headers.get('content-length')) > limit) {
      await response.body?.cancel();
      return;
    }
    const chunks = [];
    let size = 0;
    const reader = response.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); return; }
      chunks.push(value);
    }
    if (state.disposed) return;
    const bytes = new Uint8Array(size);
    let offset = 0;
    chunks.forEach(chunk => { bytes.set(chunk, offset); offset += chunk.byteLength; });
    context = new AudioContext();
    const decoded = await context.decodeAudioData(bytes.buffer);
    if (state.disposed) return;
    const samples = decoded.getChannelData(0);
    const section = Math.max(1, Math.floor(samples.length / state.bars.length));
    const peaks = state.bars.map((_, index) => {
      let peak = 0;
      const end = Math.min(samples.length, (index + 1) * section);
      const stride = Math.max(1, Math.floor(section / 160));
      for (let i = index * section; i < end; i += stride) peak = Math.max(peak, Math.abs(samples[i]));
      return peak;
    });
    const maximum = Math.max(.01, ...peaks);
    state.bars.forEach((bar, index) => { bar.style.height = (15 + 85 * Math.sqrt(peaks[index] / maximum)).toFixed(1) + '%'; });
  } finally {
    if (context) await context.close().catch(() => {});
    if (state.abort === controller) state.abort = null;
  }
}

document.addEventListener('click', () => {
  _apPlayers.forEach(state => { state.menu.hidden = true; state.more.setAttribute('aria-expanded', 'false'); });
});

function _apDispose(pid, state) {
  state.disposed = true;
  state.token++;
  state.abort?.abort();
  cancelAnimationFrame(state.raf);
  const audio = _vpAudios[pid];
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  delete _vpAudios[pid];
  _apPlayers.delete(pid);
  if (_apActive === pid) _apActive = null;
}

function stopAudioPlayers() {
  _apPlayers.forEach((state, pid) => _apDispose(pid, state));
}

// Release detached media on chat changes and message deletion.
const _apObserver = new MutationObserver(records => {
  // A card can be added and removed before the observer's first callback.
  for (const record of records) {
    for (const node of record.removedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches('.aura-audio-player')) {
        const state = _apPlayers.get(node.id);
        if (state) state.seen = true;
      }
      node.querySelectorAll('.aura-audio-player').forEach(card => {
        const state = _apPlayers.get(card.id);
        if (state) state.seen = true;
      });
    }
  }
  _apPlayers.forEach((state, pid) => {
    if (state.card.isConnected) { state.seen = true; return; }
    if (!state.seen) return;
    _apDispose(pid, state);
  });
});
_apObserver.observe(document.documentElement, { subtree: true, childList: true });
