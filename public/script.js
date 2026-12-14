// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// AURA MESSENGER вЂ” script.js
// Principal Engineer / UI Lead  2026
// ← КРАСОТА: код как архитектура
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ

'use strict';

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// CUSTOM VIDEO PLAYER
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ

function buildCustomVideoPlayer(src) {
  const wrap = document.createElement('div');
  wrap.className = 'cvp-wrap';

  const vid = document.createElement('video');
  vid.src = src;
  vid.preload = 'metadata';
  vid.setAttribute('playsinline', '');
  vid.setAttribute('webkit-playsinline', '');
  wrap.appendChild(vid);

  const bigPlay = document.createElement('div');
  bigPlay.className = 'cvp-big-play';
  bigPlay.innerHTML = `<div class="cvp-big-play-btn"><i class="ti ti-player-play"></i></div>`;
  wrap.appendChild(bigPlay);

  const badge = document.createElement('div');
  badge.className = 'cvp-badge';
  badge.innerHTML = `<i class="ti ti-video"></i><span class="cvp-badge-dur">—</span>`;
  wrap.appendChild(badge);

  const bar = document.createElement('div');
  bar.className = 'cvp-bar';

  const prog = document.createElement('div');
  prog.className = 'cvp-progress';
  const fill = document.createElement('div');
  fill.className = 'cvp-progress-fill';
  const thumb = document.createElement('div');
  thumb.className = 'cvp-progress-thumb';
  prog.appendChild(fill); prog.appendChild(thumb);

  const ctrl = document.createElement('div');
  ctrl.className = 'cvp-controls';

  const playBtn = document.createElement('button');
  playBtn.className = 'cvp-btn';
  playBtn.innerHTML = `<i class="ti ti-player-play"></i>`;

  const timeEl = document.createElement('span');
  timeEl.className = 'cvp-time';
  timeEl.textContent = '0:00 / 0:00';

  const spacer = document.createElement('div');
  spacer.className = 'cvp-spacer';

  const speedBtn = document.createElement('button');
  speedBtn.className = 'cvp-btn cvp-speed-btn';
  const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const syncSpeed = () => {
    speedBtn.textContent = vid.playbackRate + 'x';
  };
  syncSpeed();
  vid.addEventListener('ratechange', syncSpeed);

  const volWrap = document.createElement('div');
  volWrap.className = 'cvp-vol-wrap';
  const muteBtn = document.createElement('button');
  muteBtn.className = 'cvp-btn';
  muteBtn.innerHTML = `<i class="ti ti-volume"></i>`;
  const volSlider = document.createElement('input');
  volSlider.type = 'range'; volSlider.className = 'cvp-vol-slider';
  volSlider.min = 0; volSlider.max = 1; volSlider.step = 0.05; volSlider.value = 1;
  volWrap.appendChild(muteBtn); volWrap.appendChild(volSlider);

  const fsBtn = document.createElement('button');
  fsBtn.className = 'cvp-btn cvp-fullscreen-btn';
  fsBtn.type = 'button';
  fsBtn.setAttribute('aria-label', 'На весь экран');
  fsBtn.title = 'На весь экран';
  fsBtn.innerHTML = `<i class="ti ti-arrows-maximize"></i>`;

  ctrl.append(playBtn, timeEl, spacer, speedBtn, volWrap, fsBtn);
  bar.appendChild(prog); bar.appendChild(ctrl);
  wrap.appendChild(bar);

  const fmt = s => { const m = Math.floor(s/60), sc = Math.floor(s%60); return `${m}:${sc.toString().padStart(2,'0')}`; };

  let hideTimer = null;
  const showCtrls = () => {
    wrap.classList.remove('controls-hidden');
    clearTimeout(hideTimer);
    if (!vid.paused) hideTimer = setTimeout(() => wrap.classList.add('controls-hidden'), 2800);
  };

  vid.addEventListener('loadedmetadata', () => {
    const d = fmt(vid.duration);
    timeEl.textContent = `0:00 / ${d}`;
    badge.querySelector('.cvp-badge-dur').textContent = d;

    // Определяем ориентацию и задаём правильные размеры
    const vw = vid.videoWidth  || 1;
    const vh = vid.videoHeight || 1;
    const isPortrait = vh > vw;
    const ratio = vh / vw;

    if (isPortrait) {
      // Вертикальное видео — ширина 220px, высота пропорционально, но не больше 400px
      const w = 220;
      const h = Math.min(Math.round(w * ratio), 400);
      wrap.style.width    = w + 'px';
      wrap.style.maxWidth = w + 'px';
      vid.style.width     = '100%';
      vid.style.height    = h + 'px';
      vid.style.maxHeight = h + 'px';
      vid.style.objectFit = 'cover';
    } else {
      // Горизонтальное — стандартная ширина, ограничиваем высоту
      wrap.style.maxWidth = '340px';
      vid.style.maxHeight = '260px';
      vid.style.objectFit = 'contain';
    }
  });
  vid.addEventListener('timeupdate', () => {
    if (!vid.duration) return;
    const p = (vid.currentTime / vid.duration) * 100;
    fill.style.width = p + '%';
    thumb.style.right = (100 - p) + '%';
    timeEl.textContent = `${fmt(vid.currentTime)} / ${fmt(vid.duration)}`;
  });
  vid.addEventListener('play',  () => { playBtn.innerHTML = `<i class="ti ti-player-pause"></i>`; bigPlay.classList.add('hidden'); showCtrls(); });
  vid.addEventListener('pause', () => { playBtn.innerHTML = `<i class="ti ti-player-play"></i>`;  bigPlay.classList.remove('hidden'); showCtrls(); });
  vid.addEventListener('ended', () => { playBtn.innerHTML = `<i class="ti ti-player-play"></i>`;  bigPlay.classList.remove('hidden'); wrap.classList.remove('controls-hidden'); });
  vid.addEventListener('volumechange', () => {
    muteBtn.innerHTML = vid.muted || vid.volume === 0
      ? `<i class="ti ti-volume-off"></i>`
      : vid.volume < 0.4 ? `<i class="ti ti-volume-2"></i>` : `<i class="ti ti-volume"></i>`;
    if (!vid.muted) volSlider.value = vid.volume;
  });

  vid.addEventListener('click', e => { e.stopPropagation(); vid.paused ? vid.play() : vid.pause(); showCtrls(); });
  vid.addEventListener('dblclick', e => { e.stopPropagation(); fsBtn.click(); });
  bigPlay.addEventListener('click', e => { e.stopPropagation(); vid.play(); });
  wrap.addEventListener('mousemove', showCtrls);
  wrap.addEventListener('touchstart', showCtrls, { passive: true });

  playBtn.addEventListener('click', e => { e.stopPropagation(); vid.paused ? vid.play() : vid.pause(); });

  prog.addEventListener('click', e => {
    e.stopPropagation();
    if (!vid.duration) return;
    const r = prog.getBoundingClientRect();
    vid.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * vid.duration;
  });
  prog.addEventListener('touchstart', e => {
    e.stopPropagation();
    const doSeek = ev => {
      const r = prog.getBoundingClientRect();
      const t = ev.touches[0] || ev.changedTouches[0];
      if (vid.duration) vid.currentTime = Math.max(0, Math.min(1, (t.clientX - r.left) / r.width)) * vid.duration;
    };
    doSeek(e);
    prog.addEventListener('touchmove', doSeek, { passive: true });
    prog.addEventListener('touchend', () => prog.removeEventListener('touchmove', doSeek), { once: true });
  }, { passive: true });

  volSlider.addEventListener('input', e => { e.stopPropagation(); vid.volume = parseFloat(volSlider.value); vid.muted = vid.volume === 0; });
  muteBtn.addEventListener('click', e => { e.stopPropagation(); vid.muted = !vid.muted; if (!vid.muted) volSlider.value = vid.volume || 0.7; });

  speedBtn.addEventListener('click', e => {
    e.stopPropagation();
    const next = (speeds.indexOf(vid.playbackRate) + 1) % speeds.length;
    vid.playbackRate = speeds[next];
  });

  const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement;
  const syncFullscreen = () => {
    const active = fullscreenElement();
    const isFullscreen = active === wrap || active === vid || !!vid.webkitDisplayingFullscreen;
    fsBtn.innerHTML = isFullscreen
      ? `<i class="ti ti-arrows-minimize"></i>`
      : `<i class="ti ti-arrows-maximize"></i>`;
    fsBtn.title = isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран';
    fsBtn.setAttribute('aria-label', fsBtn.title);
    showCtrls();
  };
  fsBtn.addEventListener('click', async e => {
    e.stopPropagation();
    try {
      if (vid.webkitDisplayingFullscreen && vid.webkitExitFullscreen) {
        vid.webkitExitFullscreen();
      } else if (fullscreenElement()) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
        if (exit) await exit.call(document);
      } else {
        const enter = wrap.requestFullscreen || wrap.webkitRequestFullscreen || wrap.mozRequestFullScreen;
        if (enter) await enter.call(wrap);
        else if (vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
        else throw new Error('Fullscreen is unavailable');
      }
    } catch {
      if (typeof toast === 'function') toast('Не удалось открыть полноэкранный режим', 'error');
    } finally {
      syncFullscreen();
    }
  });
  wrap.addEventListener('fullscreenchange', syncFullscreen);
  wrap.addEventListener('webkitfullscreenchange', syncFullscreen);
  vid.addEventListener('webkitbeginfullscreen', syncFullscreen);
  vid.addEventListener('webkitendfullscreen', syncFullscreen);

  return wrap;
}

// Авто-патч: заменяем все video.msg-video на кастомный плеер
(function patchVideoPlayer() {
  function upgradeVideos(root) {
    root.querySelectorAll('video.msg-video').forEach(v => {
      if (v.dataset.cvpDone) return;
      v.dataset.cvpDone = '1';
      const src = v.src || v.getAttribute('src') || '';
      if (!src) return;
      v.parentNode.insertBefore(buildCustomVideoPlayer(src), v.nextSibling);
    });
  }
  const obs = new MutationObserver(muts => {
    muts.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.matches?.('video.msg-video')) upgradeVideos(n.parentNode);
      else upgradeVideos(n);
    }));
  });
  document.addEventListener('DOMContentLoaded', () => {
    upgradeVideos(document);
    obs.observe(document.body, { childList: true, subtree: true });
  });
  if (document.readyState !== 'loading') {
    upgradeVideos(document);
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SMART FILE TYPE DETECTION
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const _FILE_CAT = {
  // images
  jpg:'image',jpeg:'image',png:'image',gif:'image',webp:'image',avif:'image',
  svg:'image',ico:'image',bmp:'image',tiff:'image',tif:'image',heic:'image',heif:'image',
  // video
  mp4:'video',webm:'video',mov:'video',avi:'video',mkv:'video',
  flv:'video',wmv:'video',m4v:'video',ogv:'video',ts:'video',
  // audio
  mp3:'audio',ogg:'audio',wav:'audio',flac:'audio',aac:'audio',
  m4a:'audio',opus:'audio',wma:'audio',amr:'audio',
  // docs
  pdf:'pdf',
  doc:'doc',docx:'doc',odt:'doc',rtf:'doc',pages:'doc',
  xls:'sheet',xlsx:'sheet',csv:'sheet',ods:'sheet',numbers:'sheet',
  ppt:'slide',pptx:'slide',odp:'slide',key:'slide',
  // archives
  zip:'arch',rar:'arch','7z':'arch',tar:'arch',gz:'arch',bz2:'arch',xz:'arch',iso:'arch',
  // code
  js:'code',ts:'code',jsx:'code',tsx:'code',html:'code',css:'code',
  py:'code',java:'code',c:'code',cpp:'code',cs:'code',go:'code',
  rs:'code',php:'code',rb:'code',swift:'code',kt:'code',dart:'code',
  sh:'code',bat:'code',yml:'code',yaml:'code',json:'code',xml:'code',
  sql:'code',vue:'code',svelte:'code',
  // text
  txt:'text',md:'text',log:'text',ini:'text',conf:'text',
  // apps
  apk:'apk',ipa:'apk',exe:'apk',dmg:'apk',pkg:'apk',deb:'apk',
  // fonts
  ttf:'font',otf:'font',woff:'font',woff2:'font',
  // 3d / design
  obj:'3d',fbx:'3d',gltf:'3d',glb:'3d',stl:'3d',blend:'3d',
  psd:'3d',ai:'3d',sketch:'3d',fig:'3d',
};
const _FILE_META = {
  image:{ icon:'ti-photo',         cls:'mft-image',  label:'Изображение' },
  video:{ icon:'ti-video',         cls:'mft-video',  label:'Видео'       },
  audio:{ icon:'ti-music',         cls:'mft-audio',  label:'Аудио'       },
  pdf:  { icon:'ti-file-type-pdf', cls:'mft-pdf',    label:'PDF'         },
  doc:  { icon:'ti-file-word',     cls:'mft-doc',    label:'Документ'    },
  sheet:{ icon:'ti-table',         cls:'mft-sheet',  label:'Таблица'     },
  slide:{ icon:'ti-presentation',  cls:'mft-slide',  label:'Презентация' },
  arch: { icon:'ti-file-zip',      cls:'mft-arch',   label:'Архив'       },
  code: { icon:'ti-code',          cls:'mft-code',   label:'Код'         },
  text: { icon:'ti-file-text',     cls:'mft-text',   label:'Текст'       },
  apk:  { icon:'ti-device-mobile', cls:'mft-apk',    label:'Приложение'  },
  font: { icon:'ti-letter-case',   cls:'mft-font',   label:'Шрифт'       },
  '3d': { icon:'ti-box',           cls:'mft-3d',     label:'3D/Дизайн'   },
  file: { icon:'ti-file',          cls:'mft-file',   label:'Файл'        },
};
function _detectFileCat(name, mime) {
  const m = (mime || '').toLowerCase();
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('video/')) return 'video';
  if (m.startsWith('audio/')) return 'audio';
  if (m === 'application/pdf') return 'pdf';
  const ext = (name || '').split('.').pop().toLowerCase();
  return _FILE_CAT[ext] || 'file';
}
function _buildFileIconHtml(name, mime) {
  const cat  = _detectFileCat(name, mime);
  const meta = _FILE_META[cat] || _FILE_META.file;
  const ext  = (name || '').split('.').pop().toUpperCase().slice(0, 6) || 'FILE';
  return `<div class="msg-file-ico-wrap ${meta.cls}"><i class="ti ${meta.icon}"></i></div>`;
}



// в”Ђв”Ђ Socket (must be first) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const socket = io({ reconnectionAttempts: Infinity, timeout: 20000, reconnectionDelay: 1000, reconnectionDelayMax: 5000 });

let csrfToken = '';

function readCookie(name) {
  const prefix = `${name}=`;
  return document.cookie
    .split(';')
    .map(v => v.trim())
    .find(v => v.startsWith(prefix))
    ?.slice(prefix.length) || '';
}

function setCsrfToken(token) {
  csrfToken = token === undefined ? (readCookie('aura_csrf') || '') : (token || '');
}

function getCsrfToken() {
  if (!csrfToken) setCsrfToken();
  return csrfToken;
}

setCsrfToken();

(function installCsrfFetchGuard() {
  const nativeFetch = window.fetch.bind(window);
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    const method = String(init.method || input?.method || 'GET').toUpperCase();
    let path = '';
    let sameOrigin = false;
    try {
      const parsed = new URL(url, window.location.href);
      path = parsed.pathname;
      sameOrigin = parsed.origin === window.location.origin;
    } catch {}
    if (sameOrigin && !safeMethods.has(method) && (path.startsWith('/api/') || path === '/upload')) {
      const headers = new Headers(init.headers || input?.headers || undefined);
      if (!headers.has('X-CSRF-Token')) headers.set('X-CSRF-Token', getCsrfToken());
      init = { ...init, headers };
    }
    return nativeFetch(input, init);
  };
})();

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SPLASH / LOADING  ← КРАСОТА
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const splash     = document.getElementById('loadingScreen');
const splashText = document.getElementById('loadingText');
const splashFill = document.getElementById('splashFill');

let splashProgress = 0;
const splashInterval = setInterval(() => {
  splashProgress = Math.min(splashProgress + Math.random() * 18, 85);
  if (splashFill) splashFill.style.width = splashProgress + '%';
}, 200);

let _splashHidden = false;
function hideSplash() {
  if (_splashHidden) return;
  _splashHidden = true;
  clearInterval(splashInterval);
  if (!splash) return;
  if (splashFill) splashFill.style.width = '100%';
  setTimeout(() => {
    splash.classList.add('fade-out');
    splash.style.opacity = '0';
    setTimeout(() => {
      splash.classList.remove('active');
      splash.style.display = 'none';
    }, 420);
  }, 250);
}

socket.on('connect', () => {
  if (splashText) splashText.textContent = 'Подключено ✓';
  if (currentUser) {
    socket.emit('identify');
    if (currentRoom) socket.emit('join-room', currentRoom);
    loadUserData();
  }
});

// Reconnect and refresh when tab becomes visible (phone screen on)
document.addEventListener('visibilitychange', () => {
  if (!currentUser) return;
  if (document.visibilityState === 'visible') {
    // Вернулись — переподключаемся если нужно и обновляем данные
    if (!socket.connected) {
      socket.connect();
    } else {
      socket.emit('identify');
      if (currentRoom) socket.emit('join-room', currentRoom);
    }
    if (!_inCall) loadUserData();
    if (currentRoom) _sendReadReceipt(currentRoom);
  } else {
    // Уходим на другую вкладку — явно говорим серверу что онлайн
    // (таймеры в фоне throttle-ятся, поэтому шлём identify сразу)
    if (socket.connected) socket.emit('identify');
  }
});
socket.on('connect_error', () => {
  if (splashText) splashText.textContent = 'Ошибка соединения…';
  setTimeout(hideSplash, 1200);
});
socket.on('reconnect_failed', () => hideSplash());

// Hide splash after max 2500ms regardless (covers slow B2 response)
setTimeout(hideSplash, 2500);

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// PALETTE / THEME BOOTSTRAP  ← КРАСОТА
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
(function bootstrap() {
  const theme  = localStorage.getItem('aura_theme')  || 'dark';
  const accent = localStorage.getItem('aura_accent') || '#6366f1';
  const pal    = localStorage.getItem('aura_pal')    || 'violet';
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.setAttribute('data-pal', pal);
  document.documentElement.style.setProperty('--accent', accent);
  const secondMap = { '#6366f1':'#8b5cf6','#06b6d4':'#0891b2','#f43f5e':'#e11d48','#10b981':'#059669','#f59e0b':'#d97706','#ec4899':'#db2777' };
  document.documentElement.style.setProperty('--accent2', secondMap[accent] || '#8b5cf6');
  const glow = accent + '59'; // ~35% opacity
  document.documentElement.style.setProperty('--accent-glow', glow);
  // Sync palette buttons once DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.pal').forEach(b => {
      b.classList.toggle('active', b.dataset.pal === pal);
    });
  });
})();

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// STATE  в†ђ single source of truth
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
let currentUser    = null;
let _historyLoading = false; // true while loading history — подавляем уведомления
let userData       = { nickname:'', avatar:null, theme:'dark' };
let currentRoom    = null;
let _chatPartner    = null;
const onlineUsersSet = new Set(); // кто сейчас онлайн
const humanBotPresence = new Map(); // room -> reading|typing|online
const HUMAN_BOT_LABELS = { mira_ai: 'Mira', max_ai: 'Max' };
const isHumanBotUser = (u) => !!HUMAN_BOT_LABELS[u];
const unreadCounts      = new Map(); // username -> кол-во непрочитанных
const groupUnreadCounts = new Map(); // groupId -> кол-во непрочитанных
const _chatOrder        = [];        // порядок чатов по активности
const _groupOrder       = [];        // порядок групп по активности
let friends        = [];
let groups         = [];
let friendRequests = [];
let sentFriendRequests = [];
// Время последнего real-time события по заявкам — защита от stale-ответа loadUserData,
// который может вернуть снимок, снятый ДО сохранения заявки сервером (медленный Render).
let _lastReqSocketAt = 0;
// Аватарки и ники — загружаем из localStorage для мгновенной отрисовки
let userAvatars   = {};
let userNicknames = {};
const _avatarOk = new Set();
const _avatarBad = new Set();
const _avatarPending = new Map();
try {
  const cached = JSON.parse(localStorage.getItem('aura_avatars') || '{}');
  const cachedN = JSON.parse(localStorage.getItem('aura_nicknames') || '{}');
  userAvatars   = cached && typeof cached === 'object' && !Array.isArray(cached) ? cached : {};
  userNicknames = cachedN && typeof cachedN === 'object' && !Array.isArray(cachedN) ? cachedN : {};
} catch(e) { userAvatars = {}; userNicknames = {}; }
Object.keys(userAvatars).forEach(u => {
  const v = userAvatars[u];
  if (typeof v === 'string' && v.startsWith('/api/dl/')) {
    try {
      userAvatars[u] = '/api/dl?f=' + encodeURIComponent(decodeURIComponent(v.slice('/api/dl/'.length)));
    } catch { delete userAvatars[u]; }
  }
});

function _saveAvatarCache() {
  try {
    localStorage.setItem('aura_avatars',   JSON.stringify(userAvatars));
    localStorage.setItem('aura_nicknames', JSON.stringify(userNicknames));
  } catch(e) {} // если localStorage переполнен — молча пропускаем
}

function _setAvatar(username, avatarUrl, nickname) {
  if (typeof avatarUrl === 'string' && avatarUrl.startsWith('/api/dl/')) {
    try {
      avatarUrl = '/api/dl?f=' + encodeURIComponent(decodeURIComponent(avatarUrl.slice('/api/dl/'.length)));
    } catch { avatarUrl = null; }
  }
  let changed = false;
  if (avatarUrl !== undefined && userAvatars[username] !== avatarUrl) {
    userAvatars[username] = avatarUrl;
    changed = true;
  }
  if (nickname !== undefined && userNicknames[username] !== nickname) {
    userNicknames[username] = nickname;
    changed = true;
  }
  if (changed) _saveAvatarCache();
}
let selectedFiles  = [];

// Recording state
let mediaRecorder  = null;
let audioChunks    = [];
let recStream      = null;
let recTimer       = null;
let recSeconds     = 0;
let isRecording    = false;
let voiceVersion   = 0;

// Circle state
let circleRecording = null;

// Peer / call
let peer           = null;
let currentCall    = null;
let localStream    = null;

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// DOM REFS  в†ђ keep it clean
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const $ = id => document.getElementById(id);

const msgInput      = $('msgInput');
const sendBtn       = $('sendBtn');
const sendIco       = $('sendIco');
const messagesDiv   = $('messages');
const msgsEmpty     = $('msgsEmpty');
const attachBtn     = $('attachBtn');
const attachMenu    = $('attachMenu');
const fpBar         = $('fpBar');
const recBar        = $('recBar');
const recTimer_el   = $('recTimer');
const recType_el    = $('recType');
const onlineCount   = $('onlineCount');
const onlinePill    = $('onlinePill');
const roomName      = $('roomName');
const roomSub       = $('roomSub');
const roomAvatar    = $('roomAvatar');
const hdrRight      = $('hdrRight');
const friendsList   = $('friendsList');
const groupsList    = $('groupsList');
const requestsList  = $('requestsList');
const reqBadge      = $('reqBadge');
const profileAvatar = $('profileAvatar');
const profileNick   = $('profileNickname');
const profileUser   = $('profileUsername');
const sidebar       = $('sidebar');
const searchBox     = $('searchBox');
const app           = $('app');
const loginScreen   = $('loginScreen');

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// TOAST  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const _recentToasts = new Map();
function closeToast(el) {
  if (!el || el.dataset.closing === '1') return;
  el.dataset.closing = '1';
  el.style.animation = 'toastOut .3s ease forwards';
  setTimeout(() => el.remove(), 300);
}

function hideAllToasts() {
  document.querySelectorAll('#toastContainer .toast').forEach(closeToast);
}
function toast(msg, type = 'info', dur = 3500) {
  const key = `${type}|${String(msg || '').trim()}`;
  const lastAt = Number(_recentToasts.get(key) || 0);
  if (Date.now() - lastAt < 1200) return;
  _recentToasts.set(key, Date.now());
  const icons = { info:'ti-info-circle', success:'ti-circle-check', error:'ti-circle-x', warning:'ti-alert-triangle' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="ti ${icons[type] || icons.info}"></i><span class="toast-text">${msg}</span><button class="toast-close" type="button" aria-label="Скрыть"><i class="ti ti-x"></i></button>`;
  $('toastContainer').appendChild(el);
  const close = () => closeToast(el);
  el.querySelector('.toast-close')?.addEventListener('click', close);
  setTimeout(close, dur);
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// DIALOG  ← УДОБСТВО: кастомные окна (no alert!)
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function dialog({ icon = 'ti-info-circle', iconType = 'info', title, msg, input = false, placeholder = '', ok = 'OK', cancel = null, danger = false }) {
  return new Promise(resolve => {
    const overlay = $('dialogOverlay');
    const box     = $('dialogBox');
    box.innerHTML = `
      <div class="dlg-ico ${iconType}"><i class="ti ${icon}"></i></div>
      <h3>${title}</h3>
      ${msg ? `<p>${msg}</p>` : ''}
      ${input ? `<input type="text" id="dlgIn" class="field" placeholder="${placeholder}" autocomplete="off" style="margin-bottom:16px"/>` : ''}
      <div class="dlg-btns">
        ${cancel ? `<button class="btn-secondary" id="dlgNo">${cancel}</button>` : ''}
        <button class="${danger ? 'btn-danger' : 'btn-primary'}" id="dlgOk">${ok}</button>
      </div>`;
    overlay.classList.add('open');
    if (input) setTimeout(() => $('dlgIn')?.focus(), 60);
    $('dlgIn')?.addEventListener('keydown', e => { if (e.key === 'Enter') $('dlgOk').click(); });
    const close = v => { overlay.classList.remove('open'); resolve(v); };
    $('dlgOk').onclick  = () => close(input ? $('dlgIn')?.value?.trim() || null : true);
    if (cancel) $('dlgNo').onclick = () => close(null);
    overlay.onclick = e => { if (e.target === overlay) close(null); };
  });
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// PALETTE / ACCENT  ← КРАСОТА
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const accentSecond = { '#6366f1':'#8b5cf6','#06b6d4':'#0891b2','#f43f5e':'#e11d48','#10b981':'#059669','#f59e0b':'#d97706','#ec4899':'#db2777' };
const palMap       = { violet:'#6366f1', cyan:'#06b6d4', rose:'#f43f5e' };

function applyAccent(hex) {
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--accent2', accentSecond[hex] || '#8b5cf6');
  // Update glow and dim so logo, buttons and orbs all update instantly
  document.documentElement.style.setProperty('--accent-glow', hex + '59');
  document.documentElement.style.setProperty('--accent-dim',  hex + '2e');
}

function applyPalette(name) {
  const hex = palMap[name] || '#6366f1';
  document.documentElement.setAttribute('data-pal', name);
  applyAccent(hex);
  localStorage.setItem('aura_pal', name);
  localStorage.setItem('aura_accent', hex);
  document.querySelectorAll('.pal').forEach(b => b.classList.toggle('active', b.dataset.pal === name));
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// LOGIN  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function showLogin() {
  hideSplash(); // ← ИСПРАВЛЕНИЕ: всегда прячем splash перед показом логина
  loginScreen.style.display = 'flex';
  loginScreen.classList.add('open');
  setTimeout(() => $('loginInput')?.focus(), 100);
}

async function doLogin() {
  const username = $('loginInput').value.trim();
  const password = $('loginPassInput')?.value?.trim() || '';
  const email = _isRegisterMode ? ($('loginEmailInput')?.value?.trim() || '') : '';
  const errEl    = $('loginErr');
  errEl.textContent = '';

  if (!username) {
    errEl.textContent = 'Введите имя пользователя';
    $('loginInput').focus();
    return;
  }
  if (!password || (_isRegisterMode && password.length < 8)) {
    errEl.textContent = _isRegisterMode ? 'Пароль должен быть не менее 8 символов' : 'Введите пароль';
    $('loginPassInput').focus();
    return;
  }
  if (_isRegisterMode && email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errEl.textContent = 'Введите корректный email';
    $('loginEmailInput').focus();
    return;
  }

  const btn = $('loginBtn');
  if (btn.disabled) return;
  btn.disabled = true;
  btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>';

  try {
    const r = await fetch('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, email, mode: _isRegisterMode ? 'register' : 'login' })
    });
    const d = await r.json();
    if (d.csrfToken) setCsrfToken(d.csrfToken);
    if (d.success) {
      localStorage.setItem('aura_user', d.user.username);
      localStorage.removeItem('aura_pass');
      if (d.isNew) {
        toast(`Добро пожаловать, ${d.user.username}!`, 'success');
        if (d.needsEmailVerify || d.emailSendFailed) {
          setTimeout(() => openEmailVerifyModal(email, d.emailSendFailed), 500);
        }
      }
      // Reset register mode
      _isRegisterMode = false;
      const emailWrap = $('loginEmailWrap');
      if (emailWrap) emailWrap.style.display = 'none';
      const subText = $('loginSubText');
      if (subText) subText.textContent = 'Введите имя и пароль';
      const registerLink = $('registerLinkText');
      if (registerLink) registerLink.textContent = 'Регистрация';
      const forgotLink = $('forgotLink');
      if (forgotLink) forgotLink.style.display = '';
      const loginBtnEl = $('loginBtn');
      if (loginBtnEl) loginBtnEl.innerHTML = 'Войти <i class="ti ti-arrow-right"></i>';
      startSession(d.user);
    } else {
      errEl.textContent = d.error || 'Ошибка входа';
      $('loginPassInput').focus();
      $('loginPassInput').select();
    }
  } catch {
    errEl.textContent = 'Нет соединения с сервером';
  } finally {
    btn.disabled = false;
    btn.innerHTML = _isRegisterMode ? 'Зарегистрироваться <i class="ti ti-user-plus"></i>' : 'Войти <i class="ti ti-arrow-right"></i>';
  }
}

function togglePassVisibility() {
  const input = $('loginPassInput');
  const icon  = $('passEyeIcon');
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  icon.className = input.type === 'password' ? 'ti ti-eye' : 'ti ti-eye-off';
}

let _isRegisterMode = false;

function toggleRegisterMode() {
  if ($('loginBtn').disabled) return;
  _isRegisterMode = !_isRegisterMode;
  const emailWrap  = $('loginEmailWrap');
  const subText    = $('loginSubText');
  const btn        = $('loginBtn');
  const regText    = $('registerLinkText');
  const forgotLink = $('forgotLink');

  if (_isRegisterMode) {
    emailWrap.style.display = 'flex';
    subText.textContent = 'Создайте аккаунт';
    btn.innerHTML = 'Зарегистрироваться <i class="ti ti-user-plus"></i>';
    if (regText) regText.textContent = 'Войти';
    forgotLink.style.display = 'none';
    $('loginEmailInput')?.focus();
  } else {
    emailWrap.style.display = 'none';
    subText.textContent = 'Введите имя и пароль';
    btn.innerHTML = 'Войти <i class="ti ti-arrow-right"></i>';
    if (regText) regText.textContent = 'Регистрация';
    forgotLink.style.display = '';
  }
}

// в”Ђв”Ђ FORGOT PASSWORD вЂ” РєСЂР°СЃРёРІС‹Р№ РјРѕРґР°Р» в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
let _forgotUsername = '';
let _forgotCode     = '';

function openForgotPass() {
  _forgotUsername = '';
  _forgotCode     = '';
  // Reset to step 1
  ['forgotStep1','forgotStep2','forgotStep3'].forEach((id, i) => {
    const el = $(id);
    if (el) el.classList.toggle('active', i === 0);
  });
  const un = $('forgotUsername');
  if (un) un.value = '';
  ['forgotErr1','forgotErr2','forgotErr3'].forEach(id => {
    const el = $(id); if (el) el.textContent = '';
  });
  const m = $('forgotModal');
  if (m) m.classList.add('open');
  setTimeout(() => $('forgotUsername')?.focus(), 80);
}

function closeForgotPass() {
  const m = $('forgotModal');
  if (m) m.classList.remove('open');
}

// Закрытие по клику на фон
document.addEventListener('DOMContentLoaded', () => {
  const m = $('forgotModal');
  if (m) m.addEventListener('click', e => { if (e.target === m) closeForgotPass(); });
  const ev = $('emailVerifyModal');
  if (ev) ev.addEventListener('click', e => { if (e.target === ev) closeEmailVerifyModal(); });
  const ai = $('aiChatModal');
  if (ai) ai.addEventListener('click', e => { if (e.target === ai) closeAiChat(); });
});

async function sendForgotCode() {
  const username = $('forgotUsername')?.value?.trim();
  const err = $('forgotErr1');
  if (!username) { if (err) err.textContent = 'Введите имя пользователя'; return; }
  if (err) err.textContent = '';

  const btn = document.querySelector('#forgotStep1 .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i> Отправка…'; }

  try {
    const r = await fetch('/api/request-password-reset', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });
    const d = await r.json();
    if (d.success) {
      _forgotUsername = username;
      // Switch to step 2
      $('forgotStep1').classList.remove('active');
      $('forgotStep2').classList.add('active');
      setTimeout(() => document.querySelector('.code-digit')?.focus(), 80);
      toast('Код отправлен на email', 'success');
    } else {
      if (err) err.textContent = d.error || 'Ошибка. Проверьте имя пользователя.';
    }
  } catch {
    if (err) err.textContent = 'Нет соединения с сервером';
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-send"></i> Отправить код'; }
  }
}

// Автопереход между цифрами кода
function codeDigit(input, idx) {
  const digits = document.querySelectorAll('.code-digit');
  const val = input.value.replace(/\D/g, '');
  input.value = val.slice(-1);
  if (val && idx < 5) digits[idx + 1]?.focus();
  // Если все заполнены — автосабмит
  const code = [...digits].map(d => d.value).join('');
  if (code.length === 6) verifyForgotCode();
}

function codeBack(e, input, idx) {
  if (e.key === 'Backspace' && !input.value && idx > 0) {
    const digits = document.querySelectorAll('.code-digit');
    digits[idx - 1].value = '';
    digits[idx - 1].focus();
  }
}

async function verifyForgotCode() {
  const digits = document.querySelectorAll('.code-digit');
  const code = [...digits].map(d => d.value).join('');
  const err = $('forgotErr2');
  if (code.length < 6) { if (err) err.textContent = 'Введите все 6 цифр'; return; }
  if (err) err.textContent = '';
  _forgotCode = code;
  // Go to step 3
  $('forgotStep2').classList.remove('active');
  $('forgotStep3').classList.add('active');
  setTimeout(() => $('forgotNewPass')?.focus(), 80);
}

function toggleForgotPass() {
  const inp = $('forgotNewPass');
  const ico = $('forgotEyeIco');
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
  if (ico) ico.className = inp.type === 'password' ? 'ti ti-eye' : 'ti ti-eye-off';
}

async function resetPassword() {
  const newPass = $('forgotNewPass')?.value?.trim();
  const err = $('forgotErr3');
  if (!newPass || newPass.length < 8) {
    if (err) err.textContent = 'Пароль должен быть не менее 8 символов';
    return;
  }
  if (err) err.textContent = '';

  const btn = document.querySelector('#forgotStep3 .btn-primary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>'; }

  try {
    const r = await fetch('/api/reset-password', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: _forgotUsername, code: _forgotCode, newPassword: newPass })
    });
    const d = await r.json();
    if (d.success) {
      closeForgotPass();
      toast('Пароль изменён! Войдите с новым паролем.', 'success');
      // Prefill username
      const inp = $('loginInput');
      if (inp) { inp.value = _forgotUsername; $('loginPassInput')?.focus(); }
    } else {
      if (err) err.textContent = d.error || 'Неверный или просроченный код';
      // Go back to step 2
      $('forgotStep3').classList.remove('active');
      $('forgotStep2').classList.add('active');
      document.querySelectorAll('.code-digit').forEach(d => d.value = '');
      document.querySelector('.code-digit')?.focus();
    }
  } catch {
    if (err) err.textContent = 'Нет соединения с сервером';
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-lock-check"></i> Сменить пароль'; }
  }
}

function startSession(user) {
  hideSplash(); // ← ИСПРАВЛЕНИЕ: прячем splash при старте сессии
  currentUser = user.username;
  userData    = user;
  if (user.avatar) userAvatars[user.username] = user.avatar;
  loginScreen.classList.remove('open');
  loginScreen.style.display = 'none';
  app.classList.remove('hidden');
  app.style.display = 'flex';
  updateProfileUI();
  switchTab('friends'); // явно инициализируем таб без мигания
  if (socket.connected) socket.disconnect();
  socket.connect();
  socket.emit('identify');
  // Загружаем данные, затем восстанавливаем последний чат
  loadUserData().then(() => {
    const lastRoom = localStorage.getItem('aura_last_room');
    if (lastRoom && lastRoom.startsWith('private:')) {
      // Проверяем что собеседник всё ещё в друзьях
      const parts = lastRoom.split(':');
      const other = parts.slice(1).find(p => p !== currentUser) || parts[1];
      if (friends.includes(other)) {
        gotoRoom(lastRoom);
        return;
      }
    } else if (lastRoom && lastRoom.startsWith('group:')) {
      const gid = lastRoom.replace('group:', '');
      if (groups.find(g => g.id === gid)) {
        gotoRoom(lastRoom);
        return;
      }
    }
    // Нет сохранённого чата или друг удалён — открываем первый чат из списка
    if (friends.length > 0) {
      gotoRoom(getRoomId(friends[0]));
    } else {
      currentRoom = null;
      if (roomName)  roomName.textContent  = 'Выберите чат';
      if (roomSub)   roomSub.textContent   = '';
      if (hdrRight)  hdrRight.innerHTML    = '';
      if (messagesDiv) messagesDiv.innerHTML = '';
      if (msgsEmpty) { msgsEmpty.style.display = 'flex'; msgsEmpty.innerHTML = '<i class="ti ti-message-circle" style="font-size:48px;opacity:.2"></i><p>Добавьте друга чтобы начать общение</p>'; }
      if (onlinePill) onlinePill.style.display = 'none';
    }
  });
  enableInput();
  initCallDOM();
  setupDragDrop();
  setupKeyboardShortcuts();
  requestNotificationPermission();
}

async function requestNotificationPermission() {
  if (!notificationsEnabled()) return;
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    // Ask after small delay so it doesn't feel abrupt
    setTimeout(async () => {
      await Notification.requestPermission();
    }, 3000);
  }
  // Subscribe to push if SW and permission granted
  if (Notification.permission === 'granted' && 'serviceWorker' in navigator) {
    const sw = await navigator.serviceWorker.ready.catch(() => null);
    if (sw) {
      socket.emit('sw-ready', { username: currentUser });
    }
  }
}

function notificationsEnabled() {
  return localStorage.getItem('aura_browser_notifications') !== '0';
}

function loadNotificationPrefs() {
  const toggle = $('notifBrowserToggle');
  if (toggle) toggle.checked = notificationsEnabled();
}

function saveNotificationPrefs() {
  const toggle = $('notifBrowserToggle');
  const enabled = !!toggle?.checked;
  localStorage.setItem('aura_browser_notifications', enabled ? '1' : '0');
  if (enabled) requestNotificationPermission();
}

function showPushNotification(title, body, tag) {
  if (!notificationsEnabled()) return;
  if (Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible') return; // only when tab hidden
  new Notification(title, {
    body,
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    tag: tag || 'aura',
    silent: false,
  });
}

// Auto-restore session
const savedUser = localStorage.getItem('aura_user');
localStorage.removeItem('aura_pass');
{
  // Timeout: если B2 / сервер не отвечает за 4с — показываем логин
  const restoreTimeout = setTimeout(() => showLogin(), 4000);
  fetch('/api/session')
  .then(r => r.json())
  .then(d => {
    clearTimeout(restoreTimeout);
    if (d.csrfToken) setCsrfToken(d.csrfToken);
    if (d.success) { startSession(d.user); }
    else {
      // Password changed or account deleted вЂ” show login
      localStorage.removeItem('aura_user');
      localStorage.removeItem('aura_pass');
      localStorage.removeItem('aura_last_room');
      // НЕ удаляем aura_avatars/nicknames — они полезны для любого пользователя на этом устройстве
      showLogin();
    }
  })
  .catch(() => { clearTimeout(restoreTimeout); showLogin(); });
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// USER DATA  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
async function loadUserData() {
  const revision = groupRevision;
  try {
    const r = await fetch('/api/get-user-data', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser })
    });
    const d = await r.json();
    friends        = d.friends        || [];
    // Если недавно (до 10с) приходило real-time событие 'friend-request'/'friend-requests-sync',
    // а серверный ответ пуст — это устаревший снимок (заявка ещё не сохранилась в момент запроса).
    // Не даём ему затереть свежеполученную заявку.
    if (!(Date.now() - _lastReqSocketAt < 10000 && friendRequests.length && !(d.friendRequests || []).length)) {
      friendRequests = d.friendRequests || [];
    }
    sentFriendRequests = d.sentFriendRequests || [];
    syncGroupList(d.groups, revision);
    // Сохраняем email восстановления если вернулся с сервера
    if (d.recoveryEmail !== undefined) {
      userData.recoveryEmail = d.recoveryEmail;
    }
    if (d.emailVerified !== undefined) {
      userData.emailVerified = d.emailVerified;
    }
    renderFriends();
    renderRequests();
    updateReqBadge();

    // Обновляем поле email в настройках если открыты
    const emailField = $('stRecoveryEmail');
    if (emailField && document.activeElement !== emailField) {
      emailField.value = userData.recoveryEmail || '';
    }

    // Загружаем аватарки только тех кто ещё не был загружен
    friends.forEach(f => {
      if (userAvatars[f] === undefined || userNicknames[f] === undefined) fetchUserAvatar(f);
    });
  } catch(e) {
    console.warn('loadUserData error:', e);
  }
}

function updateProfileUI() {
  profileNick.textContent = userData.nickname || currentUser;
  profileUser.textContent = '@' + currentUser;
  setAvatar(profileAvatar, currentUser, userData.avatar);
}

function setAvatar(el, name, url) {
  if (!el) return;
  const applyFallback = () => {
    el.style.backgroundImage = '';
    el.style.background = `linear-gradient(135deg, var(--accent), var(--accent2))`;
    el.textContent = (name || '?').charAt(0).toUpperCase();
  };
  const applyUrl = () => {
    el.style.backgroundImage = `url(${url})`;
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    el.textContent = '';
  };
  if (!url || _avatarBad.has(url)) {
    applyFallback();
    return;
  }
  if (_avatarOk.has(url) || String(url).startsWith('data:image/')) {
    applyUrl();
    return;
  }
  applyFallback();
  if (!_avatarPending.has(url)) {
    _avatarPending.set(url, new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        _avatarOk.add(url);
        _avatarPending.delete(url);
        resolve(true);
      };
      img.onerror = () => {
        _avatarBad.add(url);
        _avatarPending.delete(url);
        resolve(false);
      };
      img.src = url;
    }));
  }
  _avatarPending.get(url).then(ok => {
    if (!el || !document.body.contains(el)) return;
    if (ok) applyUrl();
    else applyFallback();
  });
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// RENDER LISTS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// Двигаем чат собеседника на первое место в списке
function _moveChatToTop(username) {
  const idx = _chatOrder.indexOf(username);
  if (idx > -1) _chatOrder.splice(idx, 1);
  _chatOrder.unshift(username);
}

function _moveGroupToTop(gid) {
  const idx = _groupOrder.indexOf(gid);
  if (idx > -1) _groupOrder.splice(idx, 1);
  _groupOrder.unshift(gid);
}

function renderFriends(filter = '') {
  const ul = friendsList;
  const list = filter
    ? friends.filter(f => {
        const nick = (userNicknames[f] || f).toLowerCase();
        return nick.includes(filter.toLowerCase()) || f.toLowerCase().includes(filter.toLowerCase());
      })
    : friends;

  // Сортируем: сначала с непрочитанными/последними сообщениями
  const sortedList = [...list].sort((a, b) => {
    const ai = _chatOrder.indexOf(a);
    const bi = _chatOrder.indexOf(b);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  const list2 = filter ? list : sortedList;

  // ── Smart diff: не перерисовываем если список не изменился ──
  const unreadKey = [...unreadCounts.entries()].map(([k,v])=>k+':'+v).join(',');
  const onlineKey = list2.filter(f => onlineUsersSet.has(f)).join(',');
  const newKey = list2.join('|') + '|' + (currentRoom || '') + '|' + unreadKey + '|' + onlineKey;
  if (ul._lastKey === newKey && !filter) return;
  ul._lastKey = newKey;

  if (!list.length) {
    ul.innerHTML = `<li class="msgs-empty" style="padding:24px;font-size:13px;">
      <i class="ti ti-user-off"></i><p>${filter ? 'Не найдено' : 'Нет друзей'}</p></li>`;
    return;
  }

  // Строим map существующих элементов
  const existing = {};
  ul.querySelectorAll('li[data-friend]').forEach(li => {
    existing[li.dataset.friend] = li;
  });

  // Добавляем/обновляем без удаления — просто переставляем порядок
  list2.forEach((f, idx) => {
    const room     = getRoomId(f);
    const dispName = userNicknames[f] || f;
    const isActive = currentRoom === room;

    let li = existing[f];
    if (!li) {
      // Новый элемент
      li = document.createElement('li');
      li.dataset.friend = f;
      li.className = 'chat-item' + (isActive ? ' active' : '');
      const avaEl = document.createElement('div');
      avaEl.className = 'ci-ava';
      avaEl.dataset.user = f;
      setAvatar(avaEl, f, userAvatars[f]);
      const isOnNow = onlineUsersSet.has(f);
      const subText = isOnNow
        ? '<span style="color:#22c55e;font-weight:500">● онлайн</span>'
        : (dispName !== f ? '<span style="color:var(--text3)">@' + esc(f) + '</span>' : 'Личный чат');
      li.innerHTML = `<div class="ci-body">
        <span class="ci-name">${esc(dispName)}</span>
        <span class="ci-sub">${subText}</span>
      </div>
      <div class="ci-badge" id="badge_${f}" style="display:none"></div>`;
      // Онлайн-точка на аватарке
      const avaWrap = li.querySelector('.ci-ava');
      if (avaWrap && !avaWrap.querySelector('.online-dot')) {
        const dot = document.createElement('span');
        dot.className = 'online-dot';
        dot.dataset.onlineFor = f;
        dot.style.cssText = 'position:absolute;bottom:1px;right:1px;width:10px;height:10px;border-radius:50%;border:2px solid var(--surface);background:#6b7280;';
        dot.title = 'Не в сети';
        avaWrap.style.position = 'relative';
        avaWrap.appendChild(dot);
      }
      li.prepend(avaEl);
      li.onclick = () => { gotoPrivate(f); closeSidebarMobile(); };
      li.addEventListener('contextmenu', e => { e.preventDefault(); showCtxFriend(e, f); });
      // Long press mobile
      let _lptF = null;
      li.addEventListener('touchstart', e => {
        _lptF = setTimeout(() => { _lptF=null; const t=e.touches[0]; showCtxFriend({clientX:t.clientX,clientY:t.clientY,preventDefault:()=>{}},f); }, 600);
      }, { passive:true });
      li.addEventListener('touchend', () => { if(_lptF){clearTimeout(_lptF);_lptF=null;} }, { passive:true });
      li.addEventListener('touchmove', () => { if(_lptF){clearTimeout(_lptF);_lptF=null;} }, { passive:true });
    } else {
      // Обновляем существующий без мигания
      li.classList.toggle('active', isActive);
      const nameEl = li.querySelector('.ci-name');
      if (nameEl && nameEl.textContent !== dispName) nameEl.textContent = dispName;
      // Обновляем статус онлайн в подписи
      const subEl = li.querySelector('.ci-sub');
      if (subEl) {
        const isOnNow2 = onlineUsersSet.has(f);
        subEl.innerHTML = isOnNow2
          ? '<span style="color:#22c55e;font-weight:500">● онлайн</span>'
          : (dispName !== f ? `<span style="color:var(--text3)">@${esc(f)}</span>` : 'Личный чат');
      }
    }
    // Обновляем бейдж непрочитанных
    const badge = li.querySelector('.ci-badge') || document.getElementById('badge_' + f);
    if (badge) {
      const cnt = unreadCounts.get(f) || 0;
      if (cnt > 0 && currentRoom !== getRoomId(f)) {
        badge.textContent = cnt > 99 ? '99+' : cnt;
        badge.style.display = 'flex';
        li.classList.add('has-unread');
      } else {
        badge.style.display = 'none';
        li.classList.remove('has-unread');
      }
    }

    // Убеждаемся что порядок правильный
    const atIdx = ul.children[idx];
    if (atIdx !== li) ul.insertBefore(li, atIdx || null);
  });

  // Удаляем исчезнувших друзей
  ul.querySelectorAll('li[data-friend]').forEach(li => {
    if (!list2.includes(li.dataset.friend)) li.remove();
  });

  // Убираем пустой-стейт li если он есть
  ul.querySelectorAll('li.msgs-empty').forEach(li => li.remove());

  // Загружаем аватарки только для тех кто ещё не загружен
  list.forEach(f => {
    if (userAvatars[f] === undefined || userNicknames[f] === undefined) fetchUserAvatar(f);
  });
}

function renderGroups() {
  const ul = groupsList;
  if (!groups.length) {
    ul.innerHTML = `<li class="msgs-empty" style="padding:24px;font-size:13px;">
      <i class="ti ti-users"></i><p>Нет групп</p></li>`;
    return;
  }
  const existing = {};
  ul.querySelectorAll('li[data-group]').forEach(li => { existing[li.dataset.group] = li; });

  // Сортируем группы по активности
  const sortedGroups = [...groups].sort((a, b) => {
    const ai = _groupOrder.indexOf(a.id);
    const bi = _groupOrder.indexOf(b.id);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  // Обновляем ключ с учётом непрочитанных
  const gUnreadKey = [...groupUnreadCounts.entries()].map(([k,v])=>k+':'+v).join(',');
  const newGKey = JSON.stringify(sortedGroups.map(g => [g.id, g.name, g.avatar, (g.members || []).length])) + '|' + (currentRoom||'') + '|' + gUnreadKey;
  if (ul._lastKey === newGKey) return;
  ul._lastKey = newGKey;
  sortedGroups.forEach((g, idx) => {
    const isActive = currentRoom === `group:${g.id}`;
    let li = existing[g.id];
    if (!li) {
      li = document.createElement('li');
      li.dataset.group = g.id;
      li.className = 'chat-item' + (isActive ? ' active' : '');
      const avaEl = document.createElement('div');
      avaEl.className = 'ci-ava';
      avaEl.style.borderRadius = '12px';
      avaEl.dataset.groupAva = g.id;
      if (g.avatar) {
        setAvatar(avaEl, `group:${g.id}`, g.avatar);
      } else {
        avaEl.innerHTML = '<i class="ti ti-users"></i>';
      }
      li.innerHTML = `<div class="ci-body">
        <span class="ci-name">${esc(g.name)}</span>
        <span class="ci-sub">${groupMemberCount((g.members || []).length)}</span>
      </div>
      <div class="ci-badge" id="gbadge_${g.id}" style="display:none"></div>`;
      li.prepend(avaEl);
      li.onclick = () => {
      if (groupUnreadCounts.has(g.id)) {
        groupUnreadCounts.delete(g.id);
        // Обновим бейдж немедленно
        const badge = li.querySelector('.ci-badge');
        if (badge) { badge.style.display = 'none'; }
        li.classList.remove('has-unread');
      }
      gotoRoom(`group:${g.id}`);
      closeSidebarMobile();
    };
    } else {
      li.classList.toggle('active', isActive);
      const avaEl = li.querySelector('[data-group-ava]');
      if (avaEl) {
        if (g.avatar) setAvatar(avaEl, `group:${g.id}`, g.avatar);
        else { avaEl.style.backgroundImage = ''; avaEl.innerHTML = '<i class="ti ti-users"></i>'; }
      }
      const nameEl = li.querySelector('.ci-name');
      if (nameEl) nameEl.textContent = g.name;
      const subEl = li.querySelector('.ci-sub');
      if (subEl) subEl.textContent = groupMemberCount((g.members || []).length);
    }
    // Обновляем бейдж (и для новых и для существующих li)
    const badge2 = document.getElementById('gbadge_' + g.id) || li.querySelector('.ci-badge');
    const cnt2 = groupUnreadCounts.get(g.id) || 0;
    if (badge2) {
      if (cnt2 > 0 && !isActive) {
        badge2.textContent = cnt2 > 99 ? '99+' : cnt2;
        badge2.style.display = 'flex';
        li.classList.add('has-unread');
      } else {
        badge2.style.display = 'none';
        li.classList.remove('has-unread');
      }
    }
    const at = ul.children[idx];
    if (at !== li) ul.insertBefore(li, at || null);
  });
  ul.querySelectorAll('li[data-group]').forEach(li => {
    if (!groups.find(g => g.id === li.dataset.group)) li.remove();
  });
  ul.querySelectorAll('li.msgs-empty').forEach(li => li.remove());
}

function renderRequests() {
  const ul = requestsList;
  ul.innerHTML = '';
  if (!friendRequests.length && !sentFriendRequests.length) {
    ul.innerHTML = `<li class="msgs-empty" style="padding:24px;font-size:13px;">
      <i class="ti ti-bell-off"></i><p>Нет заявок</p></li>`;
    updateReqBadge();
    return;
  }
  const addSection = (title) => {
    const li = document.createElement('li');
    li.className = 'req-section';
    li.textContent = title;
    ul.appendChild(li);
  };
  if (friendRequests.length) {
    addSection('Входящие');
    friendRequests.forEach(req => {
      const li = document.createElement('li');
      li.className = 'req-item';
      const ava = document.createElement('div');
      ava.className = 'ci-ava';
      setAvatar(ava, req, userAvatars[req]);
      li.appendChild(ava);
      li.innerHTML += `
        <div class="ci-body"><span class="ci-name">${req}</span><span class="ci-sub">Хочет добавить вас</span></div>
        <div class="req-btns">
          <button class="req-acc" onclick="acceptReq('${req}')"><i class="ti ti-check"></i></button>
          <button class="req-rej" onclick="rejectReq('${req}')"><i class="ti ti-x"></i></button>
        </div>`;
      ul.appendChild(li);
    });
  }
  if (sentFriendRequests.length) {
    addSection('Исходящие');
    sentFriendRequests.forEach(req => {
      const li = document.createElement('li');
      li.className = 'req-item req-item-out';
      const ava = document.createElement('div');
      ava.className = 'ci-ava';
      setAvatar(ava, req, userAvatars[req]);
      li.appendChild(ava);
      li.innerHTML += `
        <div class="ci-body"><span class="ci-name">${req}</span><span class="ci-sub">Вы отправили заявку</span></div>
        <div class="req-btns">
          <button class="req-cancel" onclick="cancelSentReq('${req}')"><i class="ti ti-x"></i><span>Убрать</span></button>
        </div>`;
      ul.appendChild(li);
    });
  }
  updateReqBadge();
}

function updateReqBadge() {
  let el = document.getElementById('reqBadge');
  if (!el) {
    // Страховка: если кто-то пересоздал DOM вкладок — воссоздаём бейдж.
    const wrap = document.getElementById('reqTabWrap') || document.getElementById('stReqs');
    if (!wrap) return;
    el = document.createElement('span');
    el.className = 'nb';
    el.id = 'reqBadge';
    wrap.appendChild(el);
  }
  if (friendRequests.length) {
    el.textContent = friendRequests.length > 9 ? '9+' : friendRequests.length;
    el.style.display = 'flex';
    el.style.visibility = 'visible';
  } else {
    el.textContent = '';
    el.style.display = 'none';
  }
}

// ← УДОБСТВО: live search
function filterChats(q) {
  renderFriends(q);
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SIDEBAR TABS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const tabMap = {
  friends:  { tab: 'stFriends', pane: 'pFriends'  },
  groups:   { tab: 'stGroups',  pane: 'pGroups'   },
  requests: { tab: 'stReqs',    pane: 'pReqs'     },
};

function switchTab(name) {
  Object.keys(tabMap).forEach(k => {
    const { tab, pane } = tabMap[k];
    const active = k === name;
    $(tab)?.classList.toggle('active', active);
    const p = $(pane);
    if (p) p.classList.toggle('hidden', !active);
  });
  // Badge (if any) is managed by updateReqBadge() — stays visible while requests are pending
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// ROOMS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function getRoomId(friend) {
  return 'private:' + [currentUser, friend].sort().join(':');
}

function gotoPrivate(friend) {
  // Сброс бейджа напрямую в DOM
  unreadCounts.delete(friend);
  const badge = document.getElementById('badge_' + friend)
             || friendsList?.querySelector(`li[data-friend="${friend}"] .ci-badge`);
  if (badge) { badge.style.display = 'none'; badge.textContent = ''; }
  const li = friendsList?.querySelector(`li[data-friend="${friend}"]`);
  if (li) li.classList.remove('has-unread');
  gotoRoom(getRoomId(friend));
  if (window.innerWidth <= 768) closeSidebarMobile();
}

const groupPlurals = new Intl.PluralRules('ru');

function groupMemberCount(count) {
  const forms = { one: 'участник', few: 'участника', many: 'участников' };
  return `${count} ${forms[groupPlurals.select(count)]}`;
}

function renderGroupHeader(group) {
  roomName.textContent = group?.name || 'Группа';
  roomSub.textContent = group ? groupMemberCount((group.members || []).length) : 'Группа';
  if (group?.avatar) {
    setAvatar(roomAvatar, group.name, group.avatar);
  } else {
    roomAvatar.innerHTML = '<i class="ti ti-users" style="font-size:14px"></i>';
    roomAvatar.style.background = 'linear-gradient(135deg,var(--accent),var(--accent2))';
  }
  roomAvatar.style.borderRadius = '12px';
  if (onlinePill) onlinePill.style.display = 'none';
  roomAvatar.style.cursor = roomName.style.cursor = 'pointer';
  roomAvatar.onclick = roomName.onclick = () => {
    const latest = groups.find(g => g.id === group?.id);
    if (latest) openGroupProfile(latest);
  };
  const edit = hdrRight.querySelector('.group-edit');
  if (group?.creator !== currentUser) {
    edit?.remove();
  } else if (!edit) {
    const button = document.createElement('button');
    button.className = 'icon-btn group-edit';
    button.title = 'Редактировать группу';
    button.innerHTML = '<i class="ti ti-settings"></i>';
    button.onclick = () => openGroupEdit(group.id);
    hdrRight.prepend(button);
  }
}

function gotoRoom(room) {
  if (currentRoom === room) return;
  stopAudioPlayers();
  currentRoom = room;
  // Запоминаем последний чат
  try { localStorage.setItem('aura_last_room', room); } catch(e) {}
  // Сбрасываем кэш рендера чтобы обновить выделение активного чата
  if (friendsList) friendsList._lastKey = '';
  if (groupsList)  groupsList._lastKey  = '';

  const callBtnsHtml = `
    <button class="icon-btn" title="Аудиозвонок" onclick="startCall(false)"><i class="ti ti-phone"></i></button>
    <button class="icon-btn" title="Видеозвонок" onclick="startCall(true)"><i class="ti ti-video"></i></button>`;

  if (room.startsWith('private:')) {
    const parts = room.split(':');
    const other = parts.slice(1).find(p => p !== currentUser) || parts[1];
    _chatPartner = other;
    const dispName = userNicknames[other] || other;
    roomName.textContent = dispName;
    // Онлайн-статус в подзаголовке
    const isOnlineNow = onlineUsersSet.has(other);
    roomSub.innerHTML = `<span id="chatOnlineStatus" style="color:${isOnlineNow?'#22c55e':'var(--text3)'}">
      ${isOnlineNow ? 'онлайн' : 'не в сети'}</span>`;
    setAvatar(roomAvatar, other, userAvatars[other]);
    if (onlinePill) onlinePill.style.display = 'none';
    hdrRight.innerHTML = callBtnsHtml;
    // Клик по аватарке/нику → профиль
    roomAvatar.style.cursor = 'pointer';
    roomAvatar.onclick = () => openUserProfile(other);
    roomName.style.cursor = 'pointer';
    roomName.onclick = () => openUserProfile(other);
  } else if (room.startsWith('group:')) {
    const g = groups.find(g => g.id === room.replace('group:', ''));
    hdrRight.innerHTML = callBtnsHtml;
    renderGroupHeader(g);
  }

  socket.emit('join-room', room);
  _sendReadReceipt(room); // сообщаем что прочитали
  renderFriends();
  renderGroups();
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// MESSAGES  ← КРАСОТА + УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
socket.on('online-count', n => { if (onlineCount) onlineCount.textContent = n; });
let _onlineUpdateTimer = null;
socket.on('online-users', users => {
  onlineUsersSet.clear();
  users.forEach(u => onlineUsersSet.add(u));
  
  // Обновляем точки на аватарках сразу
  document.querySelectorAll('[data-online-for]').forEach(dot => {
    const u = dot.dataset.onlineFor;
    const isOn = onlineUsersSet.has(u);
    dot.style.background = isOn ? '#22c55e' : '#6b7280';
    dot.title = isOn ? 'Онлайн' : 'Не в сети';
  });

  // renderFriends обновит ci-sub через cache key (включает onlineKey)
  if (friendsList) friendsList._lastKey = '';
  renderFriends();
  _updateChatOnlineStatus();
});

function _updateChatOnlineStatus() {
  if (!_chatPartner || !roomSub) return;
  const isOnline = onlineUsersSet.has(_chatPartner);
  const color = isOnline ? '#22c55e' : 'var(--text3)';
  const text = isOnline ? 'онлайн' : 'не в сети';
  // Обновляем или пересоздаём span
  let statusEl = document.getElementById('chatOnlineStatus');
  if (statusEl) {
    statusEl.textContent = text;
    statusEl.style.color = color;
  } else {
    // span не существует — пересоздаём roomSub
    roomSub.innerHTML = `<span id="chatOnlineStatus" style="color:${color}">${text}</span>`;
  }
}

socket.on('human-bot-presence', ({ room, username, nickname, state }) => {
  if (!room) return;
  humanBotPresence.set(room, { username, nickname: nickname || HUMAN_BOT_LABELS[username] || username, state: state || 'online' });
});

socket.on('history', msgs => {
  _historyLoading = true;
  messagesDiv.innerHTML = '';
  _lastMsgDate = null;
  if (msgsEmpty) msgsEmpty.style.display = msgs.length ? 'none' : 'flex';
  msgs.forEach(addMessage);
  // После отрисовки истории — разрешаем уведомления для новых сообщений
  requestAnimationFrame(() => {
    _historyLoading = false;
    _applyHiddenMessages(); // скрываем удалённые у себя
    // Синхронизируем _lastMsgDate с последним видимым разделителем в DOM
    const seps = messagesDiv?.querySelectorAll('.msg-day-sep');
    const lastSep = seps?.length ? seps[seps.length - 1] : null;
    if (lastSep) {
      // Обратно конвертируем текст разделителя в дату
      const txt = lastSep.textContent.trim();
      const today = new Date().toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' });
      const yesterday = new Date(Date.now()-86400000).toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' });
      if (txt === 'Сегодня') _lastMsgDate = today;
      else if (txt === 'Вчера') _lastMsgDate = yesterday;
      else _lastMsgDate = txt;
    } else {
      _lastMsgDate = null; // нет разделителей — сбрасываем
    }
  });
});

socket.on('message', msg => {
  const room = msg.room || '';
  const isOwn = msg.user === currentUser;
  const isActive = room === currentRoom;

  if (!isOwn && !isActive && !_historyLoading) {
    if (room.startsWith('private:')) {
      const partner = room.split(':').slice(1).find(p => p !== currentUser);
      if (partner) {
        // Обновляем счётчик
        const cnt = (unreadCounts.get(partner) || 0) + 1;
        unreadCounts.set(partner, cnt);
        _moveChatToTop(partner);

        // Обновляем бейдж НАПРЯМУЮ в DOM — без renderFriends
        const badge = document.getElementById('badge_' + partner)
                   || friendsList?.querySelector(`li[data-friend="${partner}"] .ci-badge`);
        if (badge) {
          badge.textContent = cnt > 99 ? '99+' : cnt;
          badge.style.display = 'flex';
          badge.closest('li')?.classList.add('has-unread');
        }

        // Поднимаем чат наверх — переставляем li
        const li = friendsList?.querySelector(`li[data-friend="${partner}"]`);
        if (li && friendsList?.firstChild !== li) {
          friendsList.prepend(li);
        }

        // Звук уведомления
        playNotifSound();

        // Push-уведомление если вкладка скрыта
        if (document.hidden) {
          const senderNick = userNicknames?.[msg.user] || msg.user || '';
          const preview = msg.text ? plainMsgText(msg.text).slice(0, 60) : '📎 Вложение';
          showPushNotification(senderNick, preview, room);
        }
      }
    } else if (room.startsWith('group:')) {
      const gid = room.slice(6);
      const cnt2 = (groupUnreadCounts.get(gid) || 0) + 1;
      groupUnreadCounts.set(gid, cnt2);
      _moveGroupToTop(gid);

      // Обновляем бейдж группы НАПРЯМУЮ
      const gbadge = document.getElementById('gbadge_' + gid)
                  || groupsList?.querySelector(`li[data-group="${gid}"] .ci-badge`);
      if (gbadge) {
        gbadge.textContent = cnt2 > 99 ? '99+' : cnt2;
        gbadge.style.display = 'flex';
        gbadge.closest('li')?.classList.add('has-unread');
      }

      // Поднимаем группу наверх
      const gli = groupsList?.querySelector(`[data-group="${gid}"]`);
      if (gli && groupsList?.firstChild !== gli) {
        groupsList.prepend(gli);
      }

      // Звук уведомления
      playNotifSound();

      // Push-уведомление если вкладка скрыта
      if (document.hidden) {
        const grp = groups?.find(g => g.id === gid);
        const grpName = grp?.name || 'Группа';
        const senderNick = userNicknames?.[msg.user] || msg.user || '';
        const preview = msg.text
          ? (senderNick ? `${senderNick}: ${plainMsgText(msg.text).slice(0,60)}` : plainMsgText(msg.text).slice(0,60))
          : `${senderNick}: 📎 Вложение`;
        showPushNotification(grpName, preview, `group:${gid}`);
      }
    }
  }
  // Рендерим только если сообщение из текущей комнаты
  if (isActive) {
    addMessage(msg);
    // Если мы уже в этом чате — сразу отмечаем прочитанным
    if (!document.hidden) {
      _sendReadReceipt(room);
    }
  }
});
socket.on('system', addSystem);

// Конвертирует URL файла в рабочий src
function fileUrl(url) {
  if (!url) return url;
  if (url.startsWith('/api/dl')) return url;         // уже прокси
  if (url.startsWith('data:'))   return url;         // data URI
  if (url.startsWith('/'))       return url;         // относительный
  if (url.includes('.supabase.co/storage/')) return url; // Supabase public — напрямую
  // B2: /file/BUCKET/path в†’ /api/dl?f=path
  const m = url.match(/\/file\/[^/]+\/(.+?)(\?|$)/);
  if (m) return '/api/dl?f=' + encodeURIComponent(m[1]);
  return url; // любой другой внешний URL
}


// в”Ђв”Ђ Read receipts в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Когда партнёр открывает чат — помечаем наши сообщения как прочитанные
socket.on('messages-read', ({ room, by }) => {
  if (room !== currentRoom) return;
  // Обновляем точки только для сообщений в этой комнате
  document.querySelectorAll(`.msg-status[data-room="${room}"]`).forEach(el => {
    const dots = el.querySelectorAll('.msg-dot');
    dots.forEach(d => { d.className = 'msg-dot msg-dot-2'; });
  });
  // Также обновляем сообщения без data-room (старые)
  document.querySelectorAll('.msg-status:not([data-room])').forEach(el => {
    const dots = el.querySelectorAll('.msg-dot');
    dots.forEach(d => { d.className = 'msg-dot msg-dot-2'; });
  });
});

// Когда МЫ открываем чат — сообщаем отправителю что прочитали
function _sendReadReceipt(room) {
  if (!room || !currentUser) return;
  socket.emit('messages-read', { room, by: currentUser });
}

// Звонок от сервера (из истории или реалтайм)
socket.on('call-record', msg => {
  if (msg.room !== currentRoom) return;
  // cr_to = кому звонили. Если я — callee, показываем свою метку
  const isCallee = msg.cr_to === currentUser;
  if (isCallee && msg.cr_label_callee) {
    msg = Object.assign({}, msg, {
      cr_label: msg.cr_label_callee,
      cr_extra: msg.cr_extra_callee || msg.cr_extra
    });
  }
  addMessage(msg);
});

let _lastMsgDate = null; // Для разделителей по дням

function addMessage(msg) {
  if (msgsEmpty) msgsEmpty.style.display = 'none';

  // ── День-разделитель ──
  const msgDate = msg.date || (msg.ts
    ? new Date(msg.ts).toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' })
    : null);
  if (msgDate && msgDate !== _lastMsgDate) {
    _lastMsgDate = msgDate;
    const sep = document.createElement('div');
    sep.className = 'msg-day-sep';
    const today    = new Date().toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' });
    const yesterday = new Date(Date.now()-86400000).toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' });
    sep.textContent = msgDate === today ? 'Сегодня' : msgDate === yesterday ? 'Вчера' : msgDate;
    messagesDiv?.appendChild(sep);
  }

  const own = msg.user === currentUser;
  const row = document.createElement('div');
  row.className = `msg-row${own ? ' own' : ''}${_historyLoading ? ' no-anim' : ''}`;
  row.dataset.id = msg.id;
  _replyStore.set(String(msg.id), msg);

  // Avatar вЂ” mark with data-user so avatar-updated can refresh it
  const ava = document.createElement('div');
  ava.className = 'avatar sm msg-ava';
  ava.dataset.user = msg.user;
  setAvatar(ava, msg.user, userAvatars[msg.user]);

  // Fetch avatar+nickname if we don't have it cached
  if (!own && (!userAvatars[msg.user] || !userNicknames[msg.user])) {
    fetchUserAvatar(msg.user);
  }

  // Bubble
  const bub = document.createElement('div');
  bub.className = 'msg-bubble';

  // В личных чатах не показываем ник и аватарку собеседника
  const isPrivateChat = currentRoom?.startsWith('private:');
  let inner = (!own && !isPrivateChat) ? `<div class="msg-sender" data-user="${esc(msg.user)}">${esc(userNicknames[msg.user] || msg.user)}</div>` : '';

  // ── Цитата ответа ──
  // Метка "Переслано" над сообщением
  if (msg.forwarded || msg.mediaData?.forwarded) {
    const fwdFrom = msg.fwdFrom || msg.mediaData?.fwdFrom || '';
    const fwdNick = fwdFrom ? (userNicknames?.[fwdFrom] || fwdFrom) : '';
    inner += `<div class="fwd-label"><i class="ti ti-share"></i> Переслано${fwdNick ? ' от <b>' + esc(fwdNick) + '</b>' : ''}</div>`;
  }

  if (msg.replyTo) {
    const rt = msg.replyTo;
    const rNick = esc(userNicknames?.[rt.user] || rt.user || '?');
    const rText = rt.text
      ? esc(plainMsgText(rt.text).slice(0, 80))
      : ((rt.type === 'audio' || rt.type === 'voice') ? (isVoiceMessage(rt) ? '🎤 Голосовое' : '♫ Аудиофайл')
        : rt.type === 'video_circle' ? '📹 Видео'
        : '📎 Вложение');
    const rtId = String(rt.id || '').replace(/'/g, '');
    inner += `<div class="reply-quote" onclick="scrollToMsg('${rtId}')">
      <span class="rq-name">${rNick}</span>
      <span class="rq-text">${rText}</span>
    </div>`;
  }

  // в”Ђв”Ђ Р—Р°РїРёСЃСЊ Рѕ Р·РІРѕРЅРєРµ (РёР· РёСЃС‚РѕСЂРёРё) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  if (msg.type === 'call_record') {
    const crLabel = msg.cr_label || 'Звонок';
    const crExtra = msg.cr_extra || '';
    bub.classList.add('call-rec-bub');
    inner = `<div class="call-rec-wrap">
      <div class="cr-info">
        <div class="cr-lbl">${esc(crLabel)}</div>
        <div class="cr-sub">${esc(crExtra)}</div>
      </div>
    </div>`;
    bub.innerHTML = inner;
    // Контекстное меню для записи звонка (удалить у себя / выбрать)
    bub.addEventListener('contextmenu', e => {
        e.preventDefault();
        // Правая кнопка не должна добавлять в выделение
        showCtxMsg(e, msg);
      });
    row.appendChild(bub);
    messagesDiv?.appendChild(row);
    if (messagesDiv) messagesDiv.scrollTop = messagesDiv.scrollHeight;
    return;
  }

  if (msg.type === 'image') {
    const u = fileUrl(msg.url);
    inner += `<div class="msg-img-wrap"><img class="msg-img" src="${u}" loading="lazy" onclick="viewMedia('${u}','image')" alt="фото" onerror="this.dataset.retry=(+this.dataset.retry||0)+1;if(this.dataset.retry<4){const t=this;setTimeout(()=>{t.src=t.src.split('?')[0]+'?r='+Date.now()},2000*+this.dataset.retry)}else{this.classList.add('img-broken')}"></div>`;
    if (msg.text) inner += `<div class="msg-text">${renderMsgText(msg.text)}</div>`;
  } else if (msg.type === 'video') {
    const u = fileUrl(msg.url);
    inner += `<video class="msg-video" controls preload="auto" playsinline src="${u}"></video>`;
    if (msg.text) inner += `<div class="msg-text">${renderMsgText(msg.text)}</div>`;
  } else if (msg.type === 'video_circle') {
    const u = fileUrl(msg.url);
    const vid_id = 'vc_' + (msg.id || Math.random().toString(36).slice(2,9));
    inner += `<div class="msg-square-wrap" id="${vid_id}_wrap">
      <video class="msg-square" id="${vid_id}" playsinline webkit-playsinline preload="metadata"
        src="${u}"
        onmousedown="event.preventDefault()"
        onclick="vcTogglePlay('${vid_id}')"
        onloadedmetadata="vcShowDuration('${vid_id}')"></video>
      <div class="vc-overlay" id="${vid_id}_ov" onclick="event.stopPropagation();vcTogglePlay('${vid_id}')">
        <i class="ti ti-player-play vc-play-ico"></i>
      </div>
      <span class="vc-dur" id="${vid_id}_dur"></span>
    </div>`;
  } else if (msg.type === 'audio' || msg.type === 'voice' || (msg.type === 'file' && _detectFileCat(msg.fileName || '', '') === 'audio')) {
    inner += '<div class="msg-audio-slot"></div>';
    if (msg.text) inner += `<div class="msg-text">${renderMsgText(msg.text)}</div>`;
  } else if (msg.type === 'file') {
    const u = fileUrl(msg.url);
    const fname = esc(msg.fileName || 'Файл');
    const ext = (msg.fileName||'').split('.').pop().toUpperCase().slice(0,6) || 'FILE';
    const iconHtml = _buildFileIconHtml(msg.fileName || '', '');
    inner += `<a class="msg-file" href="${u}" target="_blank" rel="noopener" download>
      ${iconHtml}
      <div class="msg-file-body">
        <div class="msg-file-name">${fname}</div>
        <div class="msg-file-size">${ext}</div>
      </div>
    </a>`;
  } else {
    inner += `<div class="msg-text">${renderMsgText(msg.text)}</div>`;
  }

  // Точки статуса (только для своих сообщений в личных чатах)
  const isPriv  = (msg.room||'').startsWith('private:');
  const isGroup = (msg.room||'').startsWith('group:');
  let statusHtml = '';

  if (own && (isPriv || isGroup)) {
    // Только сервер — источник истины. partnerInChat НЕ используем при рендере
    let isRead = false;
    if (isPriv) {
      const partner = (msg.room||'').split(':').slice(1).find(p => p !== currentUser);
      isRead = Array.isArray(msg.readBy) && !!partner && msg.readBy.includes(partner);
    } else {
      // Группа: хотя бы один прочитал
      isRead = Array.isArray(msg.readBy) && msg.readBy.length > 0;
    }
    statusHtml = `<span class="msg-status" data-msg-id="${msg.id}" data-room="${msg.room||''}">
      <span class="msg-dot ${isRead ? 'msg-dot-2' : 'msg-dot-1'}"></span>
      <span class="msg-dot ${isRead ? 'msg-dot-2' : 'msg-dot-grey'}"></span>
    </span>`;
  }
  const editedHtml = msg.edited ? '<span class="msg-edited">ред.</span>' : '';
  inner += `<div class="msg-meta"><span class="msg-time">${msg.time}</span>${editedHtml}${statusHtml}</div>`;
  bub.innerHTML = inner;

  const audioSlot = bub.querySelector('.msg-audio-slot');
  if (audioSlot) {
    const player = buildAudioPlayer(msg, fileUrl(msg.url));
    audioSlot.replaceWith(player);
    player.querySelector('.ap-message-meta').appendChild(bub.querySelector('.msg-meta'));
  }

  // Keep older messages with embedded audio compatible with the same controls.
  bub.querySelectorAll('audio').forEach(audio => {
    const url = audio.getAttribute('src') || '';
    if (url) audio.replaceWith(buildAudioPlayer({ ...msg, type: 'voice' }, fileUrl(url)));
  });

  // в”Ђв”Ђ РџСЂР°РІР°СЏ РєРЅРѕРїРєР° вЂ” РєРѕРЅС‚РµРєСЃС‚РЅРѕРµ РјРµРЅСЋ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  bub.addEventListener('contextmenu', e => {
      e.preventDefault();
      // Правая кнопка не должна добавлять в выделение
      showCtxMsg(e, msg);
    });

  // ── Зажатие левой кнопки мыши — начало выделения (desktop) ───
  let _mholdTimer = null;
  bub.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('.aura-audio-player')) return;
    _mholdTimer = setTimeout(() => {
      _mholdTimer = null;
      // Зажатие левой кнопки — начинаем/добавляем к выделению (тихо, без меню)
      if (_selectMode) {
        _toggleMsgSelect(String(msg.id), row);
      } else {
        startMsgSelect(String(msg.id));
      }
    }, 500);
  });
  bub.addEventListener('mouseup',   () => { clearTimeout(_mholdTimer); _mholdTimer = null; });
  bub.addEventListener('mouseleave',() => { clearTimeout(_mholdTimer); _mholdTimer = null; });

  // в”Ђв”Ђ РљР»РёРє РІ СЂРµР¶РёРјРµ РІС‹РґРµР»РµРЅРёСЏ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  bub.addEventListener('click', e => {
    if (_selectMode) {
      e.stopPropagation();
      _toggleMsgSelect(String(msg.id), row);
    }
  });

  // ── Touch: long-press (mobile) + swipe-right → ответить ──────
  let _lpt = null, _tx0 = 0, _ty0 = 0, _didSwipe = false;
  bub.addEventListener('touchstart', e => {
    if (e.target.closest('.aura-audio-player')) return;
    _tx0 = e.touches[0].clientX; _ty0 = e.touches[0].clientY; _didSwipe = false;
    _lpt = setTimeout(() => {
      if (!_didSwipe) {
        _lpt = null;
        const t = e.touches[0];
        navigator.vibrate?.(30);
        // Зажатие на мобиле = правая кнопка: открываем контекстное меню
        showCtxMsg({ clientX: t.clientX, clientY: t.clientY, preventDefault: ()=>{} }, msg);
      }
    }, 500);
  }, { passive: true });
  bub.addEventListener('touchmove', e => {
    if (e.target.closest('.aura-audio-player')) return;
    const dx = e.touches[0].clientX - _tx0;
    const dy = Math.abs(e.touches[0].clientY - _ty0);
    if (dx > 55 && dy < 40 && !_didSwipe && !_selectMode) {
      _didSwipe = true;
      clearTimeout(_lpt); _lpt = null;
      _replyStore.set(String(msg.id), msg);
      startReply(msg);
      bub.style.transition = 'transform .18s cubic-bezier(.16,1,.3,1)';
      bub.style.transform = 'translateX(36px)';
      setTimeout(() => { bub.style.transition = 'transform .2s'; bub.style.transform = ''; }, 200);
    }
    if (dx > 8 || dy > 8) { clearTimeout(_lpt); _lpt = null; }
  }, { passive: true });
  bub.addEventListener('touchend', () => { clearTimeout(_lpt); _lpt = null; }, { passive: true });

  // В личных чатах не показываем аватарку собеседника
  if (!own && !isPrivateChat) row.appendChild(ava);
  row.appendChild(bub);
  messagesDiv.appendChild(row);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
  // Уведомление только для реально новых сообщений (не при загрузке истории)
  if (!_historyLoading && msg.user !== currentUser && msg.room !== currentRoom) {
    playCallSound('message');
  }
  if (!_historyLoading && msg.user !== currentUser && document.visibilityState !== 'visible') {
    const nick = userNicknames[msg.user] || msg.user;
    const txt  = msg.type === 'text' ? plainMsgText(msg.text) : ((msg.type === 'audio' || msg.type === 'voice') ? (isVoiceMessage(msg) ? 'Голосовое сообщение' : (msg.fileName || 'Аудиофайл')) : 'Медиафайл');
    showPushNotification(nick, txt, 'msg-' + msg.user);
  }
}

function addSystem(text) {
  const d = document.createElement('div');
  d.className = 'msg-system';
  d.textContent = text;
  messagesDiv.appendChild(d);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
}

// Рендер текста сообщения: markdown + автоссылки
function plainMsgText(s) {
  return String(s || '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/\[([^\]]+)\]\{(https?:\/\/[^}\s]+)\}/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/(?<![_])__(?!_)(.+?)__(?![_])/g, '$1')
    .replace(/(?<![_*])_(?!_)(.+?)_(?![_*])/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeLinkHref(raw) {
  try {
    const u = new URL(String(raw), location.origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
  } catch {
    return '';
  }
}

function renderMsgText(s) {
  let src = String(s ?? '');
  const links = [];
  const makeLink = (label, url) => {
    const href = safeLinkHref(url);
    if (!href) return String(label || '');
    const html = `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" class="msg-link">${escapeHtml(label || url)}</a>`;
    const idx = links.push(html) - 1;
    return `\u0000LINK${idx}\u0000`;
  };

  src = src
    .replace(/\[([^\]\n]{1,120})\]\((https?:\/\/[^)\s"']{1,2048})\)/g, (_, label, url) => makeLink(label, url))
    .replace(/\[([^\]\n]{1,120})\]\{(https?:\/\/[^}\s"']{1,2048})\}/g, (_, label, url) => makeLink(label, url))
    .replace(/(^|[\s])(https?:\/\/[^\s<>"']{1,2048})/g, (_, prefix, url) => prefix + makeLink(url, url));

  let t = escapeHtml(src)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/(?<![_])__(?!_)(.+?)__(?![_])/g, '<u>$1</u>')
    .replace(/(?<![_*])_(?!_)(.+?)_(?![_*])/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code class="msg-code">$1</code>');

  t = t.replace(/\u0000LINK(\d+)\u0000/g, (_, i) => links[Number(i)] || '');
  return t.replace(/\n/g, '<br>');
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SENDING  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function enableInput() {
  msgInput.disabled = false;
  attachBtn.disabled = false;
  refreshSendBtn();
}

function refreshSendBtn() {
  const hasText  = msgInput.value.trim().length > 0;
  const hasFiles = selectedFiles.length > 0;
  const canSend  = hasText || hasFiles;
  sendBtn.disabled = false; // always enabled вЂ” mic when empty
  if (canSend) {
    sendIco.className = 'ti ti-send';
    sendBtn.classList.remove('mic-mode');
  } else {
    sendIco.className = 'ti ti-microphone';
    sendBtn.classList.add('mic-mode');
  }
}


// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// MESSAGE SELECTION
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
let _selectedMsgs = new Set();
let _selectMode = false;

function startMsgSelect(id) {
  _selectMode = true;
  _selectedMsgs.clear();
  _selectedMsgs.add(String(id));
  _renderSelectMode();
  // Показываем панель выделения
  _showSelectBar();
}

function _renderSelectMode() {
  // Каждое сообщение — кликабельно для выделения
  document.querySelectorAll('.msg-row').forEach(row => {
    const id = row.dataset.id;
    if (!id) return;
    row.classList.toggle('msg-selected', _selectedMsgs.has(id));
    row.onclick = _selectMode ? (e) => { e.stopPropagation(); _toggleMsgSelect(id, row); } : null;
  });
}

function _toggleMsgSelect(id, row) {
  if (_selectedMsgs.has(id)) {
    _selectedMsgs.delete(id);
    row.classList.remove('msg-selected');
  } else {
    _selectedMsgs.add(id);
    row.classList.add('msg-selected');
  }
  _updateSelectCount();
  if (_selectedMsgs.size === 0) cancelMsgSelect();
}

function _showSelectBar() {
  // Панель не нужна — действия через правую кнопку мыши / контекстное меню
  // Показываем лёгкий счётчик в заголовке чата
  const sub = document.getElementById('roomSub');
  if (sub) sub.dataset.origText = sub.dataset.origText || sub.textContent;
  _updateSelectCount();
}

function _updateSelectCount() {
  const sub = document.getElementById('roomSub');
  if (!sub) return;
  if (_selectMode && _selectedMsgs.size > 0) {
    sub.textContent = `Выбрано: ${_selectedMsgs.size}`;
    sub.style.color = 'var(--accent)';
  } else if (!_selectMode) {
    sub.textContent = sub.dataset.origText || '';
    sub.style.color = '';
    delete sub.dataset.origText;
  }
}

function cancelMsgSelect() {
  _selectMode = false;
  _selectedMsgs.clear();
  document.querySelectorAll('.msg-row').forEach(row => {
    row.classList.remove('msg-selected');
    row.onclick = null;
  });
  _updateSelectCount();
}

function copySelectedMsgs() {
  const texts = [];
  _selectedMsgs.forEach(id => {
    const row = document.querySelector(`[data-id="${id}"]`);
    const bub = row?.querySelector('.msg-text,.msg-bubble');
    if (bub) texts.push(bub.innerText.trim());
  });
  navigator.clipboard?.writeText(texts.join('\n---\n')).then(() => toast('Скопировано', 'success', 1500));
  cancelMsgSelect();
}

async function deleteSelectedMsgsAll() {
  const ids = [..._selectedMsgs];
  cancelMsgSelect();
  // Delete for all вЂ” only own messages
  for (const id of ids) {
    const row = document.querySelector(`[data-id="${id}"]`);
    const isOwn = row?.classList.contains('own');
    if (isOwn) {
      try {
        await fetch('/api/delete-message', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ messageId: id, username: currentUser, forAll: true })
        });
      } catch {}
    }
  }
}

async function deleteSelectedMsgs() {
  const ids = [..._selectedMsgs];
  cancelMsgSelect();
  // Delete for me (local only)
  const key = 'aura_hidden:' + (currentRoom || 'all');
  try {
    const hidden = JSON.parse(localStorage.getItem(key) || '[]');
    const newHidden = [...new Set([...hidden, ...ids])].slice(-2000);
    localStorage.setItem(key, JSON.stringify(newHidden));
  } catch {}
  ids.forEach(id => {
    const row = document.querySelector(`[data-id="${id}"]`);
    if (row) { row.style.transition = 'opacity .2s'; row.style.opacity = '0'; setTimeout(() => row.remove(), 200); }
  });
  toast(`Удалено ${ids.length} сообщений`, 'success', 2000);
}

function showForwardPicker() {
  return new Promise(res => {
    let resolved = false;
    let modal = document.getElementById('forwardModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'forwardModal';
      modal.className = 'modal-bg';
      modal.innerHTML = `
        <div class="modal-card forward-card">
          <div class="modal-hd">
            <span style="display:flex;align-items:center;gap:8px"><i class="ti ti-share" style="color:var(--accent)"></i> Переслать</span>
            <button class="icon-btn" id="fwCloseBtn"><i class="ti ti-x"></i></button>
          </div>
          <div class="fw-search-wrap">
            <i class="ti ti-search" style="color:var(--text3);font-size:14px"></i>
            <input id="fwSearchInput" class="fw-search" placeholder="Поиск" autocomplete="off">
          </div>
          <div class="forward-list" id="fwList"></div>
        </div>`;
      document.body.appendChild(modal);
      modal.addEventListener('click', e => {
        if (e.target === modal) done(null);
      });
      modal.querySelector('#fwCloseBtn')?.addEventListener('click', () => done(null));
      modal.querySelector('#fwSearchInput')?.addEventListener('input', function() {
        const q = this.value.toLowerCase();
        modal.querySelectorAll('.forward-item').forEach(row => {
          const txt = (row.querySelector('.fi-title')?.textContent || '').toLowerCase();
          row.style.display = txt.includes(q) ? '' : 'none';
        });
      });
    }

    const list = modal.querySelector('.forward-list');
    if (list) list.innerHTML = '';

    const items = [];
    // Только реальные личные чаты и группы (без "Общего чата")
    (friends || []).forEach(f => {
      const name = userNicknames?.[f] || f;
      items.push({ title: name, sub: 'Личный чат', room: getRoomId(f), av: userAvatars?.[f] || null });
    });
    (groups || []).forEach(g => {
      items.push({ title: g.name || `Группа ${g.id}`, sub: 'Группа', room: `group:${g.id}`, av: g.avatar || null });
    });

    if (!items.length && list) {
      list.innerHTML = '<div style="color:var(--text3);font-size:12px;text-align:center;padding:16px">Нет доступных чатов</div>';
    } else if (list) {
      items.forEach(it => {
        const row = document.createElement('div');
        row.className = 'forward-item';
        const avHtml = it.av
          ? `<div class="fi-av" style="background-image:url(${it.av});background-size:cover;border-radius:50%;width:36px;height:36px;flex-shrink:0"></div>`
          : `<div class="fi-av" style="border-radius:${it.sub==='Группа'?'10px':'50%'};width:36px;height:36px;flex-shrink:0;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:700">${esc(it.title[0]||'?')}</div>`;
        row.innerHTML = `${avHtml}<div class="fi-info"><div class="fi-title">${esc(it.title)}</div><div class="fi-sub">${esc(it.sub)}</div></div>`;
        row.addEventListener('click', () => done(it.room));
        list.appendChild(row);
      });
    }

    modal.classList.add('open');

    function done(value) {
      if (resolved) return;
      resolved = true;
      modal.classList.remove('open');
      res(value);
    }
  });
}

async function forwardSelectedMsgs() {
  if (!_selectedMsgs.size) return;
  closeCtx();
  const targetRoom = await showForwardPicker();
  if (!targetRoom) return;

  let sent = 0;
  let skipped = 0;

  for (const id of _selectedMsgs) {
    const msg = _replyStore.get(String(id));
    if (!msg) { skipped++; continue; }

    const type = msg.type || 'text';
    const originalUser = msg.user || '';
    const fwdMeta = { forwarded: true, fwdFrom: originalUser };
    if (type === 'text') {
      const text = String(msg.text || '').trim();
      if (!text) { skipped++; continue; }
      socket.emit('message', { text, room: targetRoom, forwarded: true, fwdFrom: originalUser });
      sent++;
    } else if (['image','video','audio','file','video_circle','voice'].includes(type)) {
      socket.emit('media-message', {
        mediaData: { type, voice: isVoiceMessage(msg), url: msg.url, fileName: msg.fileName, text: msg.text || '', forwarded: true, fwdFrom: originalUser },
        room: targetRoom
      });
      sent++;
    } else {
      skipped++;
    }
  }

  cancelMsgSelect();
  closeCtx();
  if (sent) toast(`Переслано: ${sent}`, 'success', 2000);
  if (skipped) toast(`Не переслано: ${skipped}`, 'info', 2000);
}

// в”Ђв”Ђ Р’СЃС‚Р°РІРєР° РёР· Р±СѓС„РµСЂР° РѕР±РјРµРЅР° (Ctrl+V / Command+V) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
document.addEventListener('paste', (e) => {
  if (!currentRoom || !currentUser) return;
  // Не перехватываем если фокус в чужом поле
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT') && activeEl.id !== 'msgInput') return;

  const items = Array.from(e.clipboardData?.items || []);
  const fileItems = items.filter(it => it.kind === 'file');
  if (!fileItems.length) return;

  e.preventDefault();

  // Добавляем файлы в очередь прикреплений — как при нажатии кнопки скрепки
  for (const item of fileItems) {
    const file = item.getAsFile();
    if (!file) continue;
    // Именуем файл если нет имени (скриншот из буфера)
    const named = file.name && file.name !== 'image.png'
      ? file
      : new File([file], file.type.startsWith('image/') ? `screenshot_${Date.now()}.png` : `file_${Date.now()}`, { type: file.type });
    addFile(named);
  }
});
function handleSend() {
  const visibleText = msgInput.value.trim();
  const text = window._auraBuildFormattedInput ? window._auraBuildFormattedInput(msgInput.value) : visibleText;

  if (_editMsgId) {
    if (!text) { toast('Текст не может быть пустым', 'warning', 1600); return; }
    socket.emit('edit-message', { messageId: _editMsgId, text, room: _editRoom || currentRoom });
    cancelEdit();
    msgInput.value = '';
    window._auraClearFormattedInput?.();
    autoGrow(msgInput);
    refreshSendBtn();
    return;
  }

  if (text) {
    const replySnap = _replyMsg
      ? { id: _replyMsg.id, user: _replyMsg.user, text: _replyMsg.text?.slice(0,100), type: _replyMsg.type, voice: isVoiceMessage(_replyMsg), fileName: _replyMsg.fileName }
      : undefined;
    cancelReply();
    socket.emit('message', { text, room: currentRoom, replyTo: replySnap });
    msgInput.value = '';
    window._auraClearFormattedInput?.();
    autoGrow(msgInput);
  }
  if (selectedFiles.length) sendFiles();
  refreshSendBtn();
}

// ← УДОБСТВО: Cmd+Enter sends, Enter adds newline only if Shift
function onMsgKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const text = msgInput.value.trim();
    const hasFiles = selectedFiles.length > 0;
    if (text || hasFiles) handleSend();
  }
}

// ← КРАСОТА: auto-growing textarea
function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 180) + 'px';
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// FILE HANDLING  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// Attach menu ← КРАСОТА
attachMenu.innerHTML = `
  <div class="att-item" onmousedown="event.preventDefault()" onclick="pickFiles('image/*')"><i class="ti ti-photo"></i> Фото</div>
  <div class="att-item" onmousedown="event.preventDefault()" onclick="pickFiles('video/*')"><i class="ti ti-video"></i> Видео</div>
  <div class="att-item" onmousedown="event.preventDefault()" onclick="pickFiles('audio/*')"><i class="ti ti-music"></i> Аудио</div>
  <div class="att-item" onmousedown="event.preventDefault()" onclick="pickFiles('*/*')"><i class="ti ti-file"></i> Файл</div>
  <div class="att-item" onmousedown="event.preventDefault()" onclick="startCircleRecord()"><i class="ti ti-square-rounded"></i> Квадрат</div>`;

attachBtn.addEventListener('mousedown', e => e.preventDefault()); // prevent text selection popup
attachBtn.addEventListener('click', e => {
  e.stopPropagation();
  const open = attachMenu.classList.contains('open');
  attachMenu.classList.toggle('open', !open);
  if (!open) positionMenu(attachMenu, attachBtn);
});

document.addEventListener('click', e => {
  if (!attachBtn.contains(e.target) && !attachMenu.contains(e.target))
    attachMenu.classList.remove('open');
  $('emojiPicker')?.classList.remove('open');
});

function positionMenu(menu, anchor) {
  // Make visible off-screen to measure
  menu.style.visibility = 'hidden';
  menu.style.display = 'block';
  const mh = menu.offsetHeight, mw = menu.offsetWidth;
  menu.style.display = '';
  menu.style.visibility = '';

  const r = anchor.getBoundingClientRect();
  let left = r.left;
  if (left + mw > window.innerWidth - 8) left = window.innerWidth - mw - 8;
  if (left < 8) left = 8;
  const top = r.top - mh - 8 >= 10 ? r.top - mh - 8 : r.bottom + 8;
  menu.style.left = left + 'px';
  menu.style.top  = top  + 'px';
}

function pickFiles(accept) {
  attachMenu.classList.remove('open');
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept; inp.multiple = true; inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', e => {
    [...e.target.files].forEach(addFile);
    inp.remove();
  });
  inp.click();
}

function addFile(file) {
  if (file.size > 50 * 1024 * 1024) { toast(`Файл слишком большой: ${file.name}`, 'warning'); return; }
  const cat = _detectFileCat(file.name, file.type);
  let type = 'file';
  if (cat === 'image') type = 'image';
  else if (cat === 'video') type = 'video';
  else if (cat === 'audio') type = 'audio';
  const reader = new FileReader();
  reader.onload = ev => {
    selectedFiles.push({ file, type, dataUrl: ev.target.result, name: file.name });
    renderFilePreviews();
    refreshSendBtn();
  };
  reader.readAsDataURL(file);
}

function renderFilePreviews() {
  fpBar.classList.toggle('hidden', selectedFiles.length === 0);
  fpBar.innerHTML = '';
  selectedFiles.forEach((f, i) => {
    const item = document.createElement('div');
    item.className = 'fp-item';
    let thumb = `<i class="ti ti-file" style="font-size:24px;color:var(--accent)"></i>`;
    if (f.type === 'image') thumb = `<img src="${f.dataUrl}" alt="">`;
    item.innerHTML = `${thumb}<span class="fp-item-name">${f.name}</span><button class="fp-remove" onclick="removeFile(${i})" title="Удалить"><i class="ti ti-x"></i></button>`;
    fpBar.appendChild(item);
  });
}

function removeFile(i) {
  selectedFiles.splice(i, 1);
  renderFilePreviews();
  refreshSendBtn();
}

async function sendFiles() {
  for (const f of selectedFiles) {
    const fd = new FormData();
    fd.append('file', f.file);
    try {
      const r = await fetch('/upload', { method: 'POST', body: fd });
      const d = await r.json();
      if (d.success) {
        socket.emit('media-message', {
          mediaData: { type: d.type, voice: false, url: d.url, fileName: d.name, text: '' },
          room: currentRoom
        });
      } else toast(`Ошибка загрузки: ${f.name}`, 'error');
    } catch { toast(`Ошибка загрузки: ${f.name}`, 'error'); }
  }
  selectedFiles = [];
  renderFilePreviews();
  refreshSendBtn();
}

// ← УДОБСТВО: Drag & Drop
function setupDragDrop() {
  const zone = $('dropZone');
  const main = document.querySelector('.main');
  if (!main || !zone) return;
  let dragCnt = 0;
  main.addEventListener('dragenter', e => { e.preventDefault(); dragCnt++; zone.classList.add('active'); });
  main.addEventListener('dragleave', () => { dragCnt--; if (dragCnt <= 0) { dragCnt = 0; zone.classList.remove('active'); } });
  main.addEventListener('dragover', e => e.preventDefault());
  main.addEventListener('drop', e => {
    e.preventDefault(); dragCnt = 0; zone.classList.remove('active');
    [...e.dataTransfer.files].forEach(addFile);
  });
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// RECORDING (Voice + Circle)  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const isMobile = 'ontouchstart' in window;

// ── Visual Viewport API — предотвращаем прыжок при появлении клавиатуры ──────
if (window.visualViewport && /Android/i.test(navigator.userAgent)) {
  let _lastVVH = window.visualViewport.height;
  let _kbOpen = false;

  window.visualViewport.addEventListener('resize', () => {
    const newH = window.visualViewport.height;
    const diff = _lastVVH - newH;
    _lastVVH = newH;

    if (diff > 100 && !_kbOpen) {
      // Клавиатура открылась — фиксируем нижнюю часть интерфейса
      _kbOpen = true;
      const chatApp = document.getElementById('chatApp');
      const msgs = document.getElementById('messages');
      if (chatApp) {
        chatApp.style.height = newH + 'px';
        chatApp.style.position = 'fixed';
        chatApp.style.top = window.visualViewport.offsetTop + 'px';
      }
      // Скроллим сообщения вниз после анимации клавиатуры
      if (msgs) setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 300);
    } else if (diff < -100 && _kbOpen) {
      // Клавиатура закрылась — восстанавливаем
      _kbOpen = false;
      const chatApp = document.getElementById('chatApp');
      if (chatApp) {
        chatApp.style.height = '';
        chatApp.style.position = '';
        chatApp.style.top = '';
      }
    }
  });

  // iOS/Android: при фокусе на инпуте скроллим вниз
  document.addEventListener('focusin', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
      const msgs = document.getElementById('messages');
      if (msgs) setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 350);
    }
  });
}


// Helper: get audio constraints using saved mic
function audioConstraints() {
  const mic = localStorage.getItem('aura_mic');
  const c = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl:  true,
    sampleRate:       48000,
    channelCount:     1,
    latency:          0,
  };
  if (mic && mic !== 'default') c.deviceId = { exact: mic };
  return c;
}

// в”Ђв”Ђ Desktop: hold to record, right-click for circle в”Ђв”Ђ
if (!isMobile) {
  let holdT = null, didHold = false;

  sendBtn.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (msgInput.value.trim() || selectedFiles.length) return;
    if (isRecording) return; // клик во время записи обработаем в mouseup
    didHold = false;
    holdT = setTimeout(() => { didHold = true; }, 300);
  });

  sendBtn.addEventListener('mouseup', e => {
    if (e.button !== 0) return;
    clearTimeout(holdT);
    if (msgInput.value.trim() || selectedFiles.length) return;
    if (isRecording) {
      // Повторный клик — остановить и отправить
      stopVoice();
      return;
    }
    // Одиночный клик или hold — начать запись
    startVoice();
    didHold = false;
  });

  sendBtn.addEventListener('contextmenu', e => {
    if (!msgInput.value.trim() && !selectedFiles.length) {
      e.preventDefault();
      if (isRecording) cancelRecording();
      startCircleRecord();
    }
  });
}

// в”Ђв”Ђ Mobile: hold = voice, swipe up = circle в”Ђв”Ђ
if (isMobile) {
  let ty0 = 0, holdT = null, mode = null;
  sendBtn.addEventListener('touchstart', e => {
    if (msgInput.value.trim() || selectedFiles.length) return;
    // Если уже идёт запись — следующий тап остановит в touchend
    if (isRecording) return;
    ty0 = e.touches[0].clientY; mode = null;
    holdT = setTimeout(() => { mode = 'voice'; startVoice(); }, 300);
  }, { passive: true });
  sendBtn.addEventListener('touchmove', e => {
    const dy = ty0 - e.touches[0].clientY;
    if (!mode && dy > 45) {
      clearTimeout(holdT); mode = 'circle'; startCircleRecord();
    }
    if (mode === 'voice' && dy > 70) {
      cancelRecording(); mode = 'circle'; startCircleRecord();
    }
  }, { passive: true });
  sendBtn.addEventListener('touchend', () => {
    clearTimeout(holdT);
    if (msgInput.value.trim() || selectedFiles.length) return;
    if (isRecording) {
      // Повторный тап — останавливаем запись и отправляем
      stopVoice();
      return;
    }
    if (!mode) {
      // Быстрый тап без hold — начинаем запись (toggle)
      startVoice();
    }
  });
  sendBtn.addEventListener('touchcancel', () => {
    clearTimeout(holdT);
    if (isRecording) cancelRecording();
  });
}

async function startVoice() {
  if (isRecording) return;
  const version = ++voiceVersion;
  isRecording = true;
  sendBtn.style.background = 'linear-gradient(135deg,var(--danger),#c53030)';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints() });
    if (version !== voiceVersion) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    recStream = stream;
    const mimes = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm'];
    const mime  = mimes.find(m => MediaRecorder.isTypeSupported(m)) || 'audio/webm';
    mediaRecorder = new MediaRecorder(recStream, { mimeType: mime, audioBitsPerSecond: 96000 });
    audioChunks = [];
    mediaRecorder.ondataavailable = e => e.data.size && audioChunks.push(e.data);
    mediaRecorder.onstop = async () => {
      recStream?.getTracks().forEach(t => t.stop());
      if (audioChunks.length) {
        const blob = new Blob(audioChunks, { type: mime });
        await uploadVoice(blob, mime.includes('ogg') ? 'ogg' : 'webm');
      }
      stopRecUI();
    };
    mediaRecorder.start(250);
    recBar.classList.remove('hidden');
    recType_el.textContent = 'Голосовое';
    recSeconds = 0;
    recTimer_el.textContent = '0:00';
    recTimer = setInterval(() => {
      recSeconds++;
      const m = Math.floor(recSeconds/60), s = recSeconds % 60;
      recTimer_el.textContent = `${m}:${s.toString().padStart(2,'0')}`;
    }, 1000);
  } catch {
    if (version !== voiceVersion) return;
    toast('Нет доступа к микрофону', 'error');
    isRecording = false;
    resetSendBtn();
  }
}

function stopVoice() {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') { cancelRecording(); return; }
  try { mediaRecorder.requestData(); } catch {}  // flush last chunk
  mediaRecorder.stop();  // onstop fires after all chunks collected
}

function cancelRecording() {
  ++voiceVersion;
  recStream?.getTracks().forEach(t => t.stop());
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.ondataavailable = null;
    mediaRecorder.onstop = null;
    mediaRecorder.stop();
  }
  audioChunks = [];
  stopRecUI();
}

function stopRecUI() {
  clearInterval(recTimer);
  recSeconds = 0;
  isRecording = false;
  recBar.classList.add('hidden');
  resetSendBtn();
}

function resetSendBtn() {
  sendBtn.style.background = '';
  refreshSendBtn();
}

async function uploadVoice(blob, ext) {
  const fd = new FormData();
  fd.append('file', blob, `voice.${ext}`);
  try {
    const r = await fetch('/upload', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.success) {
      socket.emit('media-message', {
        mediaData: { type: 'audio', voice: true, url: d.url, fileName: d.name, text: '' },
        room: currentRoom
      });
    } else toast('Ошибка загрузки голосового', 'error');
  } catch { toast('Ошибка загрузки голосового', 'error'); }
}

// ── Circle  ← КРАСОТА
const circleOverlay = $('circleOverlay');
const circlePreview = $('circlePreview');
const circleSwitch = $('circleSwitch');
const circleTimeEl = $('circleTimer');
const MAX_CIRCLE = 60;
const CIRCLE_SIZE = 480;
circleOverlay.style.setProperty('--circle-duration', MAX_CIRCLE + 's');

function createCircleStream(recording) {
  const canvas = document.createElement('canvas');
  if (!canvas.captureStream) return recording.stream;
  canvas.width = canvas.height = CIRCLE_SIZE;
  const ctx = canvas.getContext('2d', { alpha: false });

  // MediaRecorder должен видеть одни и те же дорожки при смене камеры.
  const output = canvas.captureStream(30);
  for (const mic of recording.stream.getAudioTracks()) output.addTrack(mic);
  recording.drawTimer = setInterval(() => {
    const { videoWidth, videoHeight, readyState } = circlePreview;
    const side = Math.min(videoWidth, videoHeight);
    if (!side || readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    ctx.drawImage(circlePreview, (videoWidth - side) / 2, (videoHeight - side) / 2,
      side, side, 0, 0, CIRCLE_SIZE, CIRCLE_SIZE);
  }, 1000 / 30);
  return output;
}

async function startCircleRecord() {
  if (!currentUser || !currentRoom || circleRecording) return;
  attachMenu.classList.remove('open');
  const recording = {
    room: currentRoom, reply: _replyMsg, chunks: [], sending: false
  };
  circleRecording = recording;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: CIRCLE_SIZE, height: CIRCLE_SIZE, facingMode: 'user' },
      audio: audioConstraints()
    });
    if (circleRecording !== recording) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    recording.stream = stream;
    recording.camera = stream.getVideoTracks()[0];
    recording.facing = recording.camera.getSettings().facingMode || 'user';
    circlePreview.srcObject = new MediaStream([recording.camera]);
    recording.stream = createCircleStream(recording);
    circleSwitch.disabled = recording.stream === stream;
    const mimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mime = mimes.find(type => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(recording.stream, {
      ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 800000
    });
    recording.recorder = recorder;
    recorder.ondataavailable = event => {
      if (event.data.size) recording.chunks.push(event.data);
    };
    recorder.onerror = () => {
      if (circleRecording !== recording) return;
      cancelCircleRecord();
      toast('Ошибка записи квадрата', 'error');
    };
    recorder.start(200);
    circleTimeEl.textContent = '0:00';
    circleOverlay.classList.add('open');
    circleOverlay.focus({ preventScroll: true });
    const started = performance.now();
    recording.timer = setInterval(() => {
      const seconds = Math.floor((performance.now() - started) / 1000);
      if (seconds >= MAX_CIRCLE) return sendCircleRecord();
      const time = '0:' + String(seconds).padStart(2, '0');
      if (circleTimeEl.textContent !== time) circleTimeEl.textContent = time;
    }, 250);
  } catch {
    if (circleRecording !== recording) return;
    cancelCircleRecord();
    toast('Не удалось начать запись. Проверьте доступ к камере и микрофону', 'error');
  }
}

async function switchCircleCamera() {
  const recording = circleRecording;
  if (circleSwitch.disabled || recording?.recorder?.state !== 'recording') return;
  circleSwitch.disabled = true;
  const previous = recording.camera;
  const { deviceId } = previous.getSettings();
  const facing = recording.facing === 'user' ? 'environment' : 'user';
  const openCamera = mode => navigator.mediaDevices.getUserMedia({
    audio: false, video: { width: CIRCLE_SIZE, height: CIRCLE_SIZE, facingMode: mode }
  });
  const active = () => circleRecording === recording && !recording.sending;
  try {
    let stream;
    try {
      stream = await openCamera({ exact: facing });
    } catch (error) {
      // На некоторых телефонах вторую камеру можно открыть только после остановки первой.
      if (!active() || !['NotReadableError', 'AbortError'].includes(error.name)) throw error;
      previous.stop();
      stream = await openCamera({ exact: facing }).catch(() => null);
      if (active() && !stream) stream = await openCamera(recording.facing);
    }
    if (!stream) return;
    const camera = stream.getVideoTracks()[0];
    if (!active()) {
      camera.stop();
      return;
    }
    const settings = camera.getSettings();
    const same = (deviceId && settings.deviceId === deviceId) ||
      (settings.facingMode && settings.facingMode !== facing);
    if (same && previous.readyState === 'live') {
      camera.stop();
    } else {
      circlePreview.srcObject = stream;
      recording.camera = camera;
      recording.facing = settings.facingMode || (same ? recording.facing : facing);
      previous.stop();
    }
    if (same) toast('Вторая камера недоступна', 'info', 2000);
  } catch {
    if (active()) {
      const message = previous.readyState === 'ended'
        ? 'Камера отключилась. Записанный фрагмент можно отправить'
        : 'Вторая камера недоступна';
      toast(message, 'error');
    }
  } finally {
    if (active()) circleSwitch.disabled = false;
  }
}

function closeCircleRecord(recording) {
  clearInterval(recording.timer);
  clearInterval(recording.drawTimer);
  const { recorder } = recording;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  recording.camera?.stop();
  recording.stream?.getTracks().forEach(track => track.stop());
  circlePreview.srcObject = null;
  circleOverlay.classList.remove('open');
}

function cancelCircleRecord() {
  if (!circleRecording) return;
  closeCircleRecord(circleRecording);
  circleRecording = null;
}

async function sendCircleRecord() {
  const recording = circleRecording;
  if (recording?.recorder?.state !== 'recording' || recording.sending) return;
  recording.sending = true;
  const { recorder, chunks, room, reply } = recording;
  const stopped = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
  closeCircleRecord(recording);
  await stopped;
  if (circleRecording !== recording) return;
  try {
    if (!chunks.length) throw new Error('Empty recording');
    const mime = recorder.mimeType || chunks[0].type || 'video/webm';
    const data = new FormData();
    data.append('file', new Blob(chunks, { type: mime }), mime.includes('mp4') ? 'circle.mp4' : 'circle.webm');
    toast('Отправка квадрата…', 'info', 2000);
    const response = await fetch('/upload', { method: 'POST', body: data });
    const result = await response.json();
    if (circleRecording !== recording) return;
    if (!result.success) throw new Error('Upload failed');
    const replyTo = reply ? { id: reply.id, user: reply.user, text: reply.text?.slice(0, 100), type: reply.type } : undefined;
    socket.emit('media-message', {
      mediaData: { type: 'video_circle', url: result.url, fileName: result.name, text: '' },
      room, replyTo
    });
    if (reply && _replyMsg === reply) cancelReply();
  } catch {
    if (circleRecording === recording) toast('Ошибка отправки квадрата', 'error');
  } finally {
    if (circleRecording === recording) circleRecording = null;
  }
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// EMOJI  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const EMOJIS = ['рџЂ','рџ‚','рџЌ','рџҐ°','рџЋ','рџ¤”','рџ…','рџҐІ','рџ­','рџ¤','рџ¤Ї','рџҐі','рџґ','рџ™„','рџЏ','рџ«Ў',
  'рџ‘Ќ','рџ‘Ћ','вќ¤пёЏ','рџ”Ґ','рџ’Ї','вњ…','рџЋ‰','рџЋЉ','рџ’Є','рџ™Џ','рџ‘Ђ','рџ’Ђ','рџ¤ќ','вњЊпёЏ','рџ«¶','рџ’«',
  'рџё','рџђ¶','рџЊџ','вљЎ','рџЊ€','рџЋµ','рџЋ®','рџЏ†','рџљЂ','рџ’»','рџ“±','рџЋЇ','рџ’Ў','рџЊ™','вЂпёЏ','рџЊЉ'];

const emojiPicker = $('emojiPicker');
emojiPicker.innerHTML = `<div class="emoji-grid">${EMOJIS.map(e =>
  `<button class="ep-btn" onclick="insertEmoji('${e}')">${e}</button>`).join('')}</div>`;

function toggleEmoji(e) {
  e?.stopPropagation();
  const open = emojiPicker.classList.contains('open');
  emojiPicker.classList.toggle('open', !open);
  if (!open) {
    const btn = $('emojiBtn');
    positionMenu(emojiPicker, btn);
  }
}

function insertEmoji(em) {
  const pos = msgInput.selectionStart;
  msgInput.value = msgInput.value.slice(0, pos) + em + msgInput.value.slice(pos);
  msgInput.focus();
  msgInput.selectionStart = msgInput.selectionEnd = pos + em.length;
  autoGrow(msgInput);
  refreshSendBtn();
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// CONTEXT MENUS  ← УДОБСТВО: Telegram Desktop feel
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const ctxMenu = $('ctxMenu');

let _replyMsg = null;
let _editMsgId = null;
let _editRoom = null;
const _replyStore = new Map(); // id -> msg snapshot для ответа

window._auraInputLinks = window._auraInputLinks || [];
window._auraClearFormattedInput = function() {
  window._auraInputLinks = [];
};
window._auraBuildFormattedInput = function(value) {
  let out = String(value || '');
  const ranges = [...(window._auraInputLinks || [])]
    .filter(r => Number.isFinite(r.start) && Number.isFinite(r.end) && r.end > r.start)
    .sort((a, b) => b.start - a.start);
  for (const r of ranges) {
    const label = out.slice(r.start, r.end);
    if (!label || label !== r.text) continue;
    out = out.slice(0, r.start) + `[${label}](${r.url})` + out.slice(r.end);
  }
  return out.trim();
};
window._auraSetFormattedInputFromText = function(ta, raw) {
  const src = String(raw || '');
  const links = [];
  let visible = '';
  let last = 0;
  src.replace(/\[([^\]]+)\][({](https?:\/\/[^)}\s]+)[)}]/g, (m, label, url, idx) => {
    visible += src.slice(last, idx) + label;
    const start = visible.length - label.length;
    links.push({ start, end: visible.length, text: label, url });
    last = idx + m.length;
    return m;
  });
  visible += src.slice(last);
  window._auraInputLinks = links;
  ta.value = visible;
};

function startReply(msg) {
  _replyMsg = msg;
  let bar = document.getElementById('replyBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'replyBar';
    // Вставляем перед input-row
    const inputRow = document.querySelector('.input-zone .input-row');
    if (inputRow) inputRow.parentElement.insertBefore(bar, inputRow);
    else document.querySelector('.input-zone')?.prepend(bar);
  }
  const nick = userNicknames?.[msg.user] || msg.user;
  const prev = msg.text
    ? plainMsgText(msg.text).slice(0, 60)
    : ((msg.type === 'audio' || msg.type === 'voice') ? (isVoiceMessage(msg) ? '🎤 Голосовое' : '♫ Аудиофайл') : msg.type === 'video_circle' ? '📹 Видео' : '📎 Вложение');
  bar.innerHTML = `
    <i class="ti ti-arrow-back-up" style="color:var(--accent);font-size:15px;flex-shrink:0"></i>
    <div style="flex:1;min-width:0;overflow:hidden">
      <div style="color:var(--accent);font-size:11px;font-weight:700;line-height:1.4">${esc(nick)}</div>
      <div style="color:var(--text2);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4">${esc(prev)}</div>
    </div>
    <button onclick="cancelReply()" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:20px;padding:0 4px;line-height:1;flex-shrink:0"><i class="ti ti-x"></i></button>`;
  bar.style.cssText = 'display:flex;align-items:center;gap:10px;padding:7px 14px;border-left:3px solid var(--accent);background:var(--surface2);';
  bar.style.display = 'flex';
  document.getElementById('msgInput')?.focus();
}

function cancelReply() {
  _replyMsg = null;
  const bar = document.getElementById('replyBar');
  if (bar) { bar.style.display = 'none'; bar.innerHTML = ''; }
}

function cancelEdit() {
  _editMsgId = null;
  _editRoom = null;
  window._auraClearFormattedInput?.();
  const bar = document.getElementById('editBar');
  if (bar) { bar.style.display = 'none'; bar.innerHTML = ''; }
}

function startMsgEdit(id) {
  const msgId = String(id);
  const cached = _replyStore.get(msgId) || {};
  const row = document.querySelector(`[data-id="${msgId}"]`);
  const text = (cached.text ?? row?.querySelector('.msg-text')?.textContent ?? '').toString();
  if (!text.trim()) { toast('Нечего редактировать', 'info', 1500); return; }
  if (cached.user && cached.user !== currentUser) return;

  _editMsgId = msgId;
  _editRoom = cached.room || currentRoom;

  cancelReply();
  if (typeof cancelMsgSelect === 'function') cancelMsgSelect();
  if (selectedFiles.length) { selectedFiles = []; renderFilePreviews(); }

  let bar = document.getElementById('editBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'editBar';
    const inputRow = document.querySelector('.input-zone .input-row');
    if (inputRow) inputRow.parentElement.insertBefore(bar, inputRow);
    else document.querySelector('.input-zone')?.prepend(bar);
  }
  const prev = plainMsgText(text).slice(0, 60);
  bar.innerHTML = `
    <i class="ti ti-edit" style="color:var(--accent);font-size:15px;flex-shrink:0"></i>
    <div style="flex:1;min-width:0;overflow:hidden">
      <div style="color:var(--accent);font-size:11px;font-weight:700;line-height:1.4">Редактирование</div>
      <div style="color:var(--text2);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.4">${esc(prev)}</div>
    </div>
    <button onclick="cancelEdit()" style="background:none;border:none;color:var(--text3);cursor:pointer;font-size:20px;padding:0 4px;line-height:1;flex-shrink:0"><i class="ti ti-x"></i></button>`;
  bar.style.cssText = 'display:flex;align-items:center;gap:10px;padding:7px 14px;border-left:3px solid var(--accent);background:var(--surface2);';
  bar.style.display = 'flex';

  if (window._auraSetFormattedInputFromText) window._auraSetFormattedInputFromText(msgInput, text);
  else msgInput.value = text;
  autoGrow(msgInput);
  msgInput.focus();
  refreshSendBtn();
}


function scrollToMsg(id) {
  const el = document.querySelector('[data-id="' + id + '"]');
  if (!el) { toast('Сообщение не найдено', 'info', 1500); return; }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const bub = el.querySelector('.msg-bubble');
  if (bub) {
    bub.style.transition = 'outline .1s';
    bub.style.outline = '2px solid var(--accent)';
    setTimeout(() => { bub.style.outline = ''; }, 1200);
  }
}

// Безопасное хранение msg для ответа (без JSON в атрибутах)
function _replyFromId(id) {
  const msg = _replyStore.get(String(id));
  if (msg) startReply(msg);
}

function showCtxMsg(e, msg) {
  // Сохраняем в Map для _replyFromId
  _replyStore.set(String(msg.id), msg);
  e.preventDefault();
  const own = msg.user === currentUser;
  const canEdit = own && (msg.type || 'text') === 'text';
  const msgId = String(msg.id).replace(/'/g,'');
  // В режиме выделения — показываем действия для всех выделенных
  if (_selectMode && _selectedMsgs.size > 0) {
    ctxMenu.innerHTML = `
      <div class="ctx-item" style="font-size:11px;color:var(--text3);pointer-events:none;padding:4px 14px">
        ${_selectedMsgs.size} выбрано
      </div>
      <div class="ctx-sep"></div>
      <div class="ctx-item" onclick="copySelectedMsgs();closeCtx()"><i class="ti ti-copy"></i> Копировать</div>
      <div class="ctx-item" onclick="forwardSelectedMsgs()"><i class="ti ti-share"></i> Переслать</div>
      <div class="ctx-sep"></div>
      <div class="ctx-item danger" onclick="deleteSelectedMsgsAll();closeCtx()"><i class="ti ti-trash"></i> Удалить у всех</div>
      <div class="ctx-item danger" onclick="deleteSelectedMsgs();closeCtx()"><i class="ti ti-trash" style="opacity:.6"></i> Удалить у себя</div>
      <div class="ctx-sep"></div>
      <div class="ctx-item" onclick="cancelMsgSelect();closeCtx()"><i class="ti ti-x"></i> Отменить выбор</div>
    `;
    showCtx(e);
    return;
  }
  ctxMenu.innerHTML = `
    <div class="ctx-item" onclick="_replyFromId('${msgId}');closeCtx()"><i class="ti ti-arrow-back-up"></i> Ответить</div>
    <div class="ctx-item" onclick="copyMsgText('${msg.id}');closeCtx()"><i class="ti ti-copy"></i> Копировать текст</div>
    ${canEdit ? `<div class="ctx-item" onclick="startMsgEdit('${msgId}');closeCtx()"><i class="ti ti-edit"></i> Редактировать</div>` : ''}
    <div class="ctx-item" onclick="startMsgSelect('${msgId}');closeCtx()"><i class="ti ti-checkbox"></i> Выбрать</div>
    <div class="ctx-sep"></div>
    ${own ? `
      <div class="ctx-item danger" onclick="deleteMsgForAll('${msgId}');closeCtx()"><i class="ti ti-trash"></i> Удалить у всех</div>
      <div class="ctx-item danger" onclick="deleteMsgForMe('${msgId}');closeCtx()"><i class="ti ti-trash" style="opacity:.6"></i> Удалить у себя</div>
    ` : `
      <div class="ctx-item danger" onclick="deleteMsgForMe('${msgId}');closeCtx()"><i class="ti ti-trash"></i> Удалить у себя</div>
    `}`;
  showCtx(e);
}

async function deleteMsgForAll(id) {
  closeCtx();
  const ok = await dialog({
    icon: 'ti-trash', iconType: 'error',
    title: 'Удалить у всех?',
    msg: 'Сообщение исчезнет у всех участников чата.',
    ok: 'Удалить', cancel: 'Отмена', danger: true
  });
  if (!ok) return;
  try {
    const r = await fetch('/api/delete-message', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: id, username: currentUser, forAll: true })
    });
    const d = await r.json();
    if (!d.success) toast(d.error || 'Ошибка удаления', 'error');
  } catch { toast('Ошибка соединения', 'error'); }
}

async function deleteMsgForMe(id) {
  closeCtx();
  // Просто скрываем из DOM локально — не отправляем на сервер
  const row = document.querySelector(`[data-id="${id}"]`);
  if (row) {
    row.style.transition = 'opacity .2s, transform .2s';
    row.style.opacity = '0';
    row.style.transform = 'scale(.95)';
    setTimeout(() => row.remove(), 200);
  }
  // Сохраняем id в localStorage чтобы не показывать после перезагрузки
  try {
    const key = 'aura_hidden:' + (currentRoom || 'all');
    const hidden = JSON.parse(localStorage.getItem(key) || '[]');
    hidden.push(String(id));
    localStorage.setItem(key, JSON.stringify(hidden.slice(-500)));
  } catch {}
}

// При загрузке истории — скрываем удалённые у себя
function _applyHiddenMessages() {
  try {
    const key = 'aura_hidden:' + (currentRoom || 'all');
    const hidden = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
    if (!hidden.size) return;
    document.querySelectorAll('[data-id]').forEach(row => {
      if (hidden.has(row.dataset.id)) row.remove();
    });
    // Удаляем осиротевшие разделители дней
    _cleanOrphanSeparators();
  } catch {}
}

function _cleanOrphanSeparators() {
  const msgs = document.getElementById('messages');
  if (!msgs) return;
  // Разделитель — сирота если после него нет сообщений до следующего разделителя
  const children = Array.from(msgs.children);
  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    if (!el.classList.contains('msg-day-sep')) continue;
    // Ищем следующий элемент который является сообщением (не разделителем)
    let hasMsg = false;
    for (let j = i + 1; j < children.length; j++) {
      if (children[j].classList.contains('msg-day-sep')) break; // следующий разделитель
      if (children[j].dataset.id || children[j].classList.contains('call-record')) {
        hasMsg = true; break;
      }
    }
    if (!hasMsg) el.remove();
  }
}

// Старая функция для совместимости
async function deleteMsg(id) { return deleteMsgForAll(id); }

// Real-time deletion from server
socket.on('group-history-cleared', ({ groupId }) => {
  const room = `group:${groupId}`;
  if (currentRoom === room) {
    const msgs = document.getElementById('messages');
    if (msgs) { msgs.innerHTML = ''; _lastMsgDate = null; }
    if (msgsEmpty) msgsEmpty.style.display = 'flex';
    toast('История группы очищена', 'info', 2500);
  }
});

socket.on('message-deleted', ({ messageId }) => {
  const row = document.querySelector(`[data-id="${messageId}"]`);
  if (row) {
    // Animate out
    row.style.transition = 'opacity .2s, transform .2s';
    row.style.opacity = '0';
    row.style.transform = 'scale(.95)';
    setTimeout(() => row.remove(), 200);
  }
});

function applyMessageEdit(messageId, text, opts = {}) {
  const row = document.querySelector(`[data-id="${messageId}"]`);
  if (!row) return;
  const textEl = row.querySelector('.msg-text');
  if (textEl) textEl.innerHTML = renderMsgText(text);

  const meta = row.querySelector('.msg-meta');
  if (meta && !opts.live) {
    let ed = meta.querySelector('.msg-edited');
    if (!ed) {
      ed = document.createElement('span');
      ed.className = 'msg-edited';
      ed.textContent = 'ред.';
      const status = meta.querySelector('.msg-status');
      if (status) meta.insertBefore(ed, status);
      else meta.appendChild(ed);
    }
  }

  const cached = _replyStore.get(String(messageId));
  if (cached) {
    cached.text = text;
    if (!opts.live) cached.edited = true;
    _replyStore.set(String(messageId), cached);
  }
}

socket.on('message-edited', ({ messageId, text, live }) => {
  applyMessageEdit(messageId, text, { live });
});


function showCtxFriend(e, friend) {
  e.preventDefault();
  ctxMenu.innerHTML = `
    <div class="ctx-item" onclick="gotoPrivate('${friend}');closeCtx()"><i class="ti ti-message-circle"></i> Написать</div>
    <div class="ctx-sep"></div>
    <div class="ctx-item danger" onclick="removeFriend('${friend}')"><i class="ti ti-user-minus"></i> Удалить из друзей</div>`;
  showCtx(e);
}

function showCtx(e) {
  // Сначала размещаем в точке клика (за экраном не видно)
  ctxMenu.style.left = '-9999px';
  ctxMenu.style.top  = '-9999px';
  ctxMenu.classList.add('open');

  requestAnimationFrame(() => {
    const W  = window.innerWidth;
    const H  = window.innerHeight;
    const mw = ctxMenu.offsetWidth  || 200;
    const mh = ctxMenu.offsetHeight || 100;

    // Мобильный: всегда у нижнего края — удобнее для пальцев
    if (isMobile || W < 600) {
      ctxMenu.style.left   = '50%';
      ctxMenu.style.top    = 'auto';
      ctxMenu.style.bottom = '8px';
      ctxMenu.style.transform = 'translateX(-50%)';
      ctxMenu.style.width  = Math.min(W - 16, 320) + 'px';
      ctxMenu.style.borderRadius = '16px';
    } else {
      ctxMenu.style.transform = '';
      ctxMenu.style.width  = '';
      ctxMenu.style.bottom = '';
      let x = e.clientX ?? 0;
      let y = e.clientY ?? 0;
      if (x + mw + 8 > W) x = Math.max(8, x - mw);
      if (y + mh + 8 > H) y = Math.max(8, y - mh);
      x = Math.max(8, Math.min(x, W - mw - 8));
      y = Math.max(8, Math.min(y, H - mh - 8));
      ctxMenu.style.left = x + 'px';
      ctxMenu.style.top  = y + 'px';
    }
  });
}

function closeCtx() { ctxMenu.classList.remove('open'); }
document.addEventListener('click', closeCtx);
document.addEventListener('touchstart', e => {
  if (ctxMenu && ctxMenu.classList.contains('open') && !ctxMenu.contains(e.target)) {
    closeCtx();
  }
}, { passive: true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeCtx(); $('emojiPicker').classList.remove('open'); closeAiChat(); } });

function copyMsgText(id) {
  const row = document.querySelector(`[data-id="${id}"]`);
  const text = row?.querySelector('.msg-text')?.textContent || '';
  navigator.clipboard.writeText(text).then(() => toast('Скопировано', 'success', 1500));
  closeCtx();
}

async function removeFriend(friend) {
  closeCtx();
  const ok = await dialog({ icon:'ti-user-minus', iconType:'warning', title:'Удалить друга?', msg:`Удалить ${friend} из друзей?`, ok:'Удалить', cancel:'Отмена', danger:true });
  if (!ok) return;
  // No API endpoint for this in original вЂ” just remove locally
  friends = friends.filter(f => f !== friend);
  renderFriends();
  toast(`${friend} удалён из друзей`, 'info');
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// MEDIA VIEWER  ← УДОБСТВО + КРАСОТА
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function viewMedia(url, type) {
  const viewer = document.createElement('div');
  viewer.className = 'media-viewer open';
  viewer.innerHTML = `
    <button class="mv-close" onclick="this.closest('.media-viewer').remove()"><i class="ti ti-x"></i></button>
    ${type === 'image'
      ? `<img src="${url}" style="max-width:92vw;max-height:92vh;border-radius:12px;object-fit:contain;">`
      : `<video src="${url}" controls autoplay playsinline webkit-playsinline style="max-width:92vw;max-height:92vh;border-radius:12px;"></video>`}`;
  viewer.onclick = e => { if (e.target === viewer) viewer.remove(); };
  document.body.appendChild(viewer);
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// FRIENDS / REQUESTS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
async function openAddFriend() {
  const ov = $('dialogOverlay');
  const box = $('dialogBox');
  if (!ov || !box) return;

  let searchTimeout = null;
  let searchResults = [];

  box.innerHTML = `
    <div class="dlg-ico info"><i class="ti ti-user-plus"></i></div>
    <h3>Добавить друга</h3>
    <div class="field-wrap" style="margin-bottom:12px">
      <i class="ti ti-search field-ico"></i>
      <input id="addFriendSearch" class="field" type="text" placeholder="Поиск по имени или nik…" autocomplete="off" style="padding-left:38px"/>
    </div>
    <div id="addFriendResults" style="max-height:220px;overflow-y:auto;margin-bottom:12px"></div>
    <div class="dlg-btns">
      <button class="btn-secondary" id="addFriendCancel">Отмена</button>
    </div>`;

  ov.classList.add('open');

  const searchInput = document.getElementById('addFriendSearch');
  const resultsEl = document.getElementById('addFriendResults');

  const doSearch = async (q) => {
    if (!q || q.length < 1) {
      resultsEl.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:12px;padding:12px">Введите имя для поиска</div>';
      return;
    }
    resultsEl.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:12px;padding:12px"><i class="ti ti-loader" style="animation:spin 1s linear infinite"></i></div>';
    try {
      const r = await fetch('/api/search-users', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, requester: currentUser })
      });
      const d = await r.json();
      searchResults = d.users || [];
      if (!searchResults.length) {
        resultsEl.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:12px;padding:12px">Ничего не найдено</div>';
        return;
      }
      resultsEl.innerHTML = searchResults.map(u => {
        const initials = (u.nickname || u.username).charAt(0).toUpperCase();
        const friendBadge = u.isFriend
          ? `<span style="font-size:10px;color:var(--success);background:rgba(34,197,94,.12);border-radius:6px;padding:2px 7px;border:1px solid rgba(34,197,94,.25)"><i class="ti ti-check"></i> Друг</span>`
          : u.hasOutgoingRequest
            ? `<button class="btn-secondary" style="padding:5px 10px;font-size:11px;flex-shrink:0" onclick="event.stopPropagation(); cancelSentReq('${u.username}')"><i class="ti ti-clock-x"></i> Убрать</button>`
            : u.hasIncomingRequest
              ? `<span style="font-size:10px;color:var(--accent);background:var(--accent-dim);border-radius:6px;padding:2px 7px;border:1px solid rgba(99,102,241,.22)"><i class="ti ti-arrow-down"></i> Входящая</span>`
              : `<button class="btn-secondary" style="padding:5px 10px;font-size:11px;flex-shrink:0" onclick="event.stopPropagation(); sendFriendReqTo('${u.username}')"><i class="ti ti-user-plus"></i> Добавить</button>`;
        return `
          <div class="af-result-item" style="cursor:default">
            <div class="avatar sm" style="flex-shrink:0">${initials}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:600;color:var(--text)">${esc(u.nickname || u.username)}</div>
              <div style="font-size:11px;color:var(--text2)">@${u.username}</div>
            </div>
            ${friendBadge}
          </div>`;
      }).join('');
    } catch {
      resultsEl.innerHTML = '<div style="text-align:center;color:var(--text3);font-size:12px;padding:12px">Ошибка поиска</div>';
    }
  };

  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => doSearch(searchInput.value.trim()), 300);
  });

  searchInput.focus();

  document.getElementById('addFriendCancel').onclick = () => ov.classList.remove('open');
  ov.onclick = (e) => { if (e.target === ov) ov.classList.remove('open'); };
}

window.sendFriendReqTo = async function(username) {
  const ov = $('dialogOverlay');
  ov.classList.remove('open');
  try {
    const r = await fetch('/api/send-friend-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: currentUser, to: username })
    });
    const d = await r.json();
    if (d.success) {
      if (d.autoAccepted) {
        if (!friends.includes(username)) friends.push(username);
        sentFriendRequests = sentFriendRequests.filter(x => x !== username);
        renderFriends();
        toast(`${username} теперь у вас в друзьях`, 'success');
      } else {
        sentFriendRequests = d.sentFriendRequests || [...new Set([...sentFriendRequests, username])];
        toast(`Заявка отправлена ${username}!`, 'success');
      }
      renderRequests();
    }
    else toast(d.message || d.error || 'Ошибка', 'error');
  } catch { toast('Ошибка', 'error'); }
};

async function cancelSentReq(req) {
  try {
    const r = await fetch('/api/cancel-friend-request', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: currentUser, to: req })
    });
    const d = await r.json();
    if (d.success) {
      sentFriendRequests = d.sentFriendRequests || sentFriendRequests.filter(x => x !== req);
      renderRequests();
      toast(`Заявка для ${req} убрана`, 'info', 2200);
    } else {
      toast(d.error || 'Ошибка', 'error');
    }
  } catch {
    toast('Ошибка', 'error');
  }
}

async function acceptReq(req) {
  const r = await fetch('/api/accept-friend-request', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser, requester: req })
  });
  const d = await r.json();
  if (d.success) {
    friendRequests = friendRequests.filter(x => x !== req);
    friends = d.friends;
    renderFriends(); renderRequests(); updateReqBadge();
    toast(`${req} теперь ваш друг!`, 'success');
  } else toast('Ошибка', 'error');
}

async function rejectReq(req) {
  const r = await fetch('/api/reject-friend-request', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser, requester: req })
  });
  const d = await r.json();
  if (d.success) {
    friendRequests = friendRequests.filter(x => x !== req);
    renderRequests(); updateReqBadge();
  }
}

// Real-time friend events
socket.on('friend-request', ({ from }) => {
  if (!currentUser) return;
  _lastReqSocketAt = Date.now();
  if (!friendRequests.includes(from)) {
    friendRequests.push(from);
    renderRequests(); updateReqBadge();
    showFriendRequestPopup(from);
  }
});

// Sync friend requests on reconnect (server sends all pending)
socket.on('friend-requests-sync', ({ requests }) => {
  if (!currentUser || !requests?.length) return;
  _lastReqSocketAt = Date.now();
  let changed = false;
  requests.forEach(from => {
    if (!friendRequests.includes(from)) {
      friendRequests.push(from);
      changed = true;
    }
  });
  if (changed) { renderRequests(); updateReqBadge(); }
});

socket.on('friends-updated', ({ friends: nf }) => {
  if (!currentUser) return;
  friends = nf || [];
  renderFriends();
});

socket.on('friend-requests-updated', ({ sentFriendRequests: nextSent }) => {
  if (!currentUser) return;
  sentFriendRequests = nextSent || [];
  renderRequests();
});

// New group created вЂ” update groups list
socket.on('group-created', () => {
  loadUserData();
});

let groupRevision = 0;

function syncGroupList(next, revision) {
  if (!Array.isArray(next) || revision !== groupRevision) return;
  const current = groups.find(group => currentRoom === `group:${group.id}`);
  if (current) {
    const updated = next.find(group => group.id === current.id);
    if (updated) applyGroupUpdate({ groupId: current.id, ...updated });
    else removeGroup({ groupId: current.id });
  }
  groups = next;
  renderGroups();
}

function applyGroupUpdate({ groupId, name, avatar, members, creator }) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  if (group.name === name && group.avatar === avatar && group.creator === creator &&
      JSON.stringify(group.members) === JSON.stringify(members)) return;
  groupRevision++;
  if (name !== undefined) group.name = name;
  if (avatar !== undefined) group.avatar = avatar;
  if (members) group.members = members;
  if (creator) group.creator = creator;

  if (currentRoom === `group:${groupId}`) {
    renderGroupHeader(group);
    const modal = $('groupProfileModal');
    if (modal?.classList.contains('open') && modal.dataset.groupId === groupId) openGroupProfile(group);
  }
  renderGroups();
}

socket.on('group-updated', applyGroupUpdate);

async function updateGroup(body) {
  let data;
  try {
    const response = await fetch('/api/update-group', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    data = await response.json();
  } catch {
    throw new Error('Ошибка соединения');
  }
  if (!data.success) throw new Error(data.error || 'Не удалось обновить группу');
  if (data.group) applyGroupUpdate({ groupId: body.groupId, ...data.group });
}

function removeGroup({ groupId, left }) {
  if (!groups.some(g => g.id === groupId) && currentRoom !== `group:${groupId}`) return;
  if ($('groupProfileModal')?.dataset.groupId === groupId) closeGroupProfile();
  groupRevision++;
  groupUnreadCounts.delete(groupId);
  // Удаляем из локального массива
  groups = groups.filter(g => g.id !== groupId);
  // Если была открыта — переходим к первому другу или пустому экрану
  if (currentRoom === `group:${groupId}`) {
    currentRoom = null;
    try { localStorage.removeItem('aura_last_room'); } catch(e) {}
    if (friends.length > 0) {
      gotoRoom(getRoomId(friends[0]));
    } else {
      roomName.onclick = roomAvatar.onclick = null;
      roomAvatar.replaceChildren();
      roomAvatar.style.background = '';
      if (roomName)    roomName.textContent = 'Выберите чат';
      if (roomSub)     roomSub.textContent  = '';
      if (hdrRight)    hdrRight.innerHTML   = '';
      if (messagesDiv) messagesDiv.innerHTML = '';
      if (msgsEmpty)   { msgsEmpty.style.display = 'flex'; }
      if (onlinePill)  onlinePill.style.display = 'none';
    }
  }
  if (groupsList) groupsList._lastKey = '';
  renderGroups();
  toast(left ? 'Вы покинули группу' : 'Группа удалена', 'info');
}

socket.on('group-deleted', removeGroup);

socket.on('avatar-updated', ({ username, avatar }) => {
  _setAvatar(username, avatar, undefined); // сохраняем в кэш
  const applyAll = (sel) => document.querySelectorAll(sel).forEach(el => setAvatar(el, username, avatar));
  applyAll(`.msg-ava[data-user="${username}"]`);
  applyAll(`.ci-ava[data-user="${username}"]`);
  // Обновляем аватарку в шапке чата ТОЛЬКО если это собеседник (не мы сами)
  if (currentRoom && currentRoom.startsWith('private:')) {
    const other = currentRoom.split(':').slice(1).find(p => p !== currentUser);
    if (other && other === username) setAvatar(roomAvatar, username, avatar);
  }
  const settingsAva = document.getElementById('settingsAvatar');
  if (settingsAva && username === currentUser) setAvatar(settingsAva, username, avatar);
});

socket.on('bot-profile-updated', ({ username, avatar, nickname }) => {
  if (!username) return;
  if (avatar !== undefined) _setAvatar(username, avatar, undefined);
  if (nickname !== undefined) _setAvatar(username, undefined, nickname);
  document.querySelectorAll(`.msg-ava[data-user="${username}"]`).forEach(el => setAvatar(el, username, userAvatars[username]));
  document.querySelectorAll(`.ci-ava[data-user="${username}"]`).forEach(el => setAvatar(el, username, userAvatars[username]));
  document.querySelectorAll(`.msg-sender[data-user="${username}"]`).forEach(el => {
    el.textContent = userNicknames[username] || nickname || username;
  });
  if (friendsList) friendsList._lastKey = '';
  if (groupsList) groupsList._lastKey = '';
  if (currentRoom?.startsWith('private:')) {
    const other = currentRoom.split(':').slice(1).find(p => p !== currentUser);
    if (other === username) {
      if (roomName) roomName.textContent = userNicknames[username] || nickname || username;
      if (roomAvatar) setAvatar(roomAvatar, username, userAvatars[username]);
    }
  }
  renderFriends();
  renderGroups();
});

// Fetch avatar + nickname — если уже есть в кэше (localStorage), не делаем запрос
const _fetchingUsers = new Set(); // дедупликация одновременных запросов
async function fetchUserAvatar(username) {
  // Уже в процессе загрузки или оба есть в кэше → ничего не делаем
  if (_fetchingUsers.has(username)) return;
  if (userAvatars[username] !== undefined && userNicknames[username] !== undefined) return;
  _fetchingUsers.add(username);
  try {
    const r = await fetch('/api/get-avatar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    });
    if (!r.ok) return;
    const d = await r.json();

    const newAvatar   = d.avatar   ?? null;
    const newNickname = d.nickname ?? username;

    // Сравниваем с кэшем — обновляем только если изменилось
    const avatarChanged   = userAvatars[username]   !== newAvatar;
    const nicknameChanged = userNicknames[username] !== newNickname;

    if (avatarChanged) {
      _setAvatar(username, newAvatar, undefined);
      document.querySelectorAll(`.msg-ava[data-user="${username}"]`).forEach(el => setAvatar(el, username, newAvatar));
      document.querySelectorAll(`.ci-ava[data-user="${username}"]`).forEach(el => setAvatar(el, username, newAvatar));
      const other = currentRoom?.startsWith('private:')
        ? currentRoom.split(':').slice(1).find(p => p !== currentUser) : null;
      if (other === username) setAvatar(roomAvatar, username, newAvatar);
    }
    if (nicknameChanged) {
      _setAvatar(username, undefined, newNickname);
      document.querySelectorAll(`.msg-sender`).forEach(el => {
        const row = el.closest('.msg-row');
        if (row && row.querySelector(`.msg-ava[data-user="${username}"]`)) el.textContent = newNickname;
      });
      if (friendsList) friendsList._lastKey = '';
    }
  } catch {}
}

function showFriendRequestPopup(from) {
  document.querySelectorAll('.frq-popup').forEach(p => p.remove());
  const pop = document.createElement('div');
  pop.className = 'frq-popup';
  pop.innerHTML = `
    <div class="frq-ava">${from.charAt(0).toUpperCase()}</div>
    <div class="frq-txt"><div class="frq-name">${from}</div><div class="frq-sub">хочет добавить вас</div></div>
    <div class="frq-btns">
      <button class="frq-y" onclick="acceptReqPop('${from}',this)"><i class="ti ti-check"></i></button>
      <button class="frq-n" onclick="this.closest('.frq-popup').remove()"><i class="ti ti-x"></i></button>
    </div>`;
  document.body.appendChild(pop);
  setTimeout(() => { pop.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => pop.remove(), 300); }, 8000);
}

async function acceptReqPop(req, btn) {
  btn.closest('.frq-popup').remove();
  await acceptReq(req);
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// GROUPS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function openGroupModal() {
  const modal = $('groupModal');
  modal.classList.add('open');
  const list = $('grpMembers');
  list.innerHTML = friends.map(f => `
    <label class="member-check">
      <input type="checkbox" value="${f}"> ${f}
    </label>`).join('');
}

function closeGroupModal() { $('groupModal').classList.remove('open'); }

async function createGroup() {
  const name = $('grpName').value.trim();
  if (!name) { toast('Введите название', 'warning'); return; }
  const members = [...document.querySelectorAll('#grpMembers input:checked')].map(i => i.value);
  const r = await fetch('/api/create-group', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creator: currentUser, name, members })
  });
  const d = await r.json();
  if (d.success) {
    toast(`Группа «${name}» создана!`, 'success');
    closeGroupModal();
    loadUserData();
  } else toast('Ошибка создания группы', 'error');
}

// ── Редактирование группы (название + аватарка) ─────────────────────────
function openGroupEdit(groupId, action) {
  const g = groups.find(g => g.id === groupId);
  if (!g || g.creator !== currentUser) { toast('Только создатель может редактировать группу', 'warning'); return; }

  const ov  = $('dialogOverlay');
  const box = $('dialogBox');
  if (!ov || !box) return;

  box.innerHTML = `
    <div class="dlg-ico info"><i class="ti ti-users"></i></div>
    <h3>Редактировать группу</h3>
    <div style="display:flex;flex-direction:column;align-items:center;gap:8px;margin-bottom:16px">
      <div class="ava-rel" style="cursor:pointer" onclick="document.getElementById('grpAvaInput').click()">
        <div class="avatar lg" id="grpEditAva" style="border-radius:16px"></div>
        <div class="ava-cam"><i class="ti ti-camera"></i></div>
      </div>
      <input type="file" id="grpAvaInput" accept="image/*" style="display:none"/>
      <span class="sub-text">Нажмите для смены фото</span>
    </div>
    <div class="field-wrap" style="margin-bottom:14px">
      <i class="ti ti-users field-ico"></i>
      <input id="grpEditName" class="field" type="text" value="${escapeHtml(g.name)}" placeholder="Название группы…" maxlength="60"/>
    </div>
    <div id="grpEditErr" class="login-err"></div>
    <div class="dlg-btns" style="flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;width:100%">
        <button class="btn-secondary" id="grpEditCancel" style="flex:1">Отмена</button>
        <button class="btn-primary" id="grpEditSave" style="flex:2"><i class="ti ti-check"></i> Сохранить</button>
      </div>
      <button class="btn-danger w-full" id="grpEditDelete"><i class="ti ti-trash"></i> Удалить группу</button>
    </div>`;

  // Показываем текущую аватарку
  const avaEl = box.querySelector('#grpEditAva');
  setAvatar(avaEl, g.name, g.avatar);

  ov.classList.add('open');

  // Выбор новой аватарки
  let newAvatarUrl = undefined;
  const avaInput = box.querySelector('#grpAvaInput');
  avaInput.addEventListener('change', async () => {
    const file = avaInput.files[0];
    if (!file) return;
    const saveBtn = box.querySelector('#grpEditSave');
    box.querySelector('#grpEditErr').textContent = '';
    saveBtn.disabled = avaInput.disabled = true;
    saveBtn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>';
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch('/upload', { method: 'POST', body: fd });
      const d = await r.json();
      if (!d.url || (d.type && d.type !== 'image')) throw new Error();
      newAvatarUrl = d.url;
      setAvatar(avaEl, g.name, newAvatarUrl);
    } catch {
      if (avaInput.isConnected) box.querySelector('#grpEditErr').textContent = 'Ошибка загрузки фото';
    }
    avaInput.value = '';
    saveBtn.disabled = avaInput.disabled = false;
    saveBtn.innerHTML = '<i class="ti ti-check"></i> Сохранить';
  });

  box.querySelector('#grpEditCancel').onclick = () => ov.classList.remove('open');
  ov.onclick = e => { if (e.target === ov) ov.classList.remove('open'); };

  box.querySelector('#grpEditDelete').onclick = async () => {
    const ok = await dialog({
      icon: 'ti-trash', iconType: 'error',
      title: 'Удалить группу?',
      msg: `Группа «${escapeHtml(g.name)}» и вся история чата будет удалена для всех участников.`,
      ok: 'Удалить', cancel: 'Отмена', danger: true
    });
    if (!ok) return;
    try {
      const r = await fetch('/api/delete-group', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUser, groupId })
      });
      const d = await r.json();
      if (d.success) {
        ov.classList.remove('open');
        toast(`Группа «${escapeHtml(g.name)}» удалена`, 'success');
      } else toast(d.error || 'Ошибка удаления', 'error');
    } catch { toast('Нет соединения', 'error'); }
  };

  box.querySelector('#grpEditSave').onclick = async () => {
    const newName = box.querySelector('#grpEditName').value.trim();
    const errEl = box.querySelector('#grpEditErr');
    if (!newName) { errEl.textContent = 'Введите название'; return; }

    const saveBtn = box.querySelector('#grpEditSave');
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>';

    const body = { groupId };
    if (newName !== nameInput.defaultValue) body.name = newName;
    if (newAvatarUrl !== undefined) body.avatar = newAvatarUrl;

    try {
      await updateGroup(body);
      if (saveBtn.isConnected) ov.classList.remove('open');
      toast('Группа обновлена', 'success');
    } catch (error) {
      errEl.textContent = error.message;
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="ti ti-check"></i> Сохранить';
    }
  };

  const nameInput = box.querySelector('#grpEditName');
  nameInput.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) box.querySelector('#grpEditSave').click();
    if (event.key === 'Escape') box.querySelector('#grpEditCancel').click();
  };
  if (action === 'photo') avaInput.click();
  if (action === 'name') {
    nameInput.focus();
    nameInput.select();
  }
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SETTINGS  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
let _pendingTheme  = localStorage.getItem('aura_theme')  || 'dark';
let _pendingAccent = localStorage.getItem('aura_accent') || '#6366f1';

function openSettings() {
  const modal = $('settingsModal');
  modal.classList.add('open');
  // Populate
  $('stNickname').value = userData.nickname || '';
  $('acLoginName').textContent = currentUser;
  const sa = $('settingsAvatar');
  setAvatar(sa, currentUser, userData.avatar);
  // Restore theme state
  $('thDark')?.classList.toggle('active', _pendingTheme === 'dark');
  $('thLight')?.classList.toggle('active', _pendingTheme === 'light');
  // Accent вЂ” restore active state and checkmark
  const acc = _pendingAccent || localStorage.getItem('aura_accent') || '#6366f1';
  document.querySelectorAll('.clr').forEach(b => {
    const active = b.dataset.accent === acc;
    b.classList.toggle('active', active);
    b.innerHTML = active ? '<i class="ti ti-check"></i>' : '';
  });
  // Volume
  const vol = localStorage.getItem('aura_vol') || '100';
  $('volRange').value = vol;
  $('volLabel').textContent = vol + '%';
  loadAudioDevices();
  // Notification sound name
  const notifData = localStorage.getItem('aura_notif_sound');
  const notifNameEl = $('notifSoundName');
  const notifResetBtn = $('notifSoundResetBtn');
  if (notifNameEl) notifNameEl.textContent = notifData ? '🎵 Кастомный звук' : 'Стандартный звук';
  if (notifResetBtn) notifResetBtn.style.display = notifData ? '' : 'none';
  loadNotificationPrefs();
  // Recovery email + verified badge
  $('stRecoveryEmail').value = userData.recoveryEmail || '';
  const badge = $('emailVerifiedBadge');
  if (badge) badge.style.display = userData.emailVerified && userData.recoveryEmail ? 'flex' : 'none';
}

async function saveRecoveryEmail() {
  const email = $('stRecoveryEmail').value.trim();
  if (!email) {
    // Удаление email
    try {
      await fetch('/api/update-recovery-email', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUser, email: '' })
      });
      userData.recoveryEmail = null;
      userData.emailVerified = false;
      toast('Email удалён', 'info');
    } catch { toast('Ошибка', 'error'); }
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    toast('Введите корректный email', 'warning');
    return;
  }

  const btn = document.querySelector('#st_account .btn-secondary');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>'; }

  try {
    const r = await fetch('/api/update-recovery-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, email })
    });
    const d = await r.json();
    if (d.success && d.needsVerify) {
      toast(d.message || 'Код отправлен', 'info');
      openEmailVerifyModal(email);
    } else if (d.success) {
      userData.recoveryEmail = email;
      toast('Email сохранён', 'success');
    } else {
      toast(d.error || 'Ошибка', 'error');
    }
  } catch { toast('Нет соединения', 'error'); }
  finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-check"></i>'; }
  }
}

// ── Email verify modal (общий для настроек и регистрации) ──────────────────
let _verifyContext = null;

function openEmailVerifyModal(email, sendFailed = false) {
  const modal = $('emailVerifyModal');
  if (!modal) return;
  _verifyContext = { email };
  $('evHint').textContent = sendFailed ? `Аккаунт создан. Подтверди адрес ${email}.` : `Код отправлен на ${email}`;
  $('evErr').textContent = sendFailed ? 'Не удалось отправить код. Попробуй ещё раз.' : '';
  modal.querySelector('.code-inputs').classList.toggle('hidden', sendFailed);
  $('evConfirmBtn').classList.toggle('hidden', sendFailed);
  modal.querySelectorAll('.ev-digit').forEach(d => { d.value = ''; });
  modal.classList.add('open');
  const target = modal.querySelector(sendFailed ? '.btn-ghost' : '.ev-digit');
  setTimeout(() => target?.focus(), 80);
}

function closeEmailVerifyModal() {
  _verifyContext = null;
  $('emailVerifyModal')?.classList.remove('open');
}

function evDigit(input, idx) {
  const digits = document.querySelectorAll('.ev-digit');
  input.value = input.value.replace(/\D/g,'').slice(-1);
  if (input.value && idx < 5) digits[idx+1]?.focus();
  const code = [...digits].map(d => d.value).join('');
  if (code.length === 6) confirmEmailCode();
}

function evBack(e, input, idx) {
  if (e.key === 'Backspace' && !input.value && idx > 0) {
    const digits = document.querySelectorAll('.ev-digit');
    digits[idx-1].value = '';
    digits[idx-1].focus();
  }
}

async function confirmEmailCode() {
  const digits = document.querySelectorAll('.ev-digit');
  const code = [...digits].map(d => d.value).join('');
  const err = $('evErr');
  if (code.length < 6) { if (err) err.textContent = 'Введите все 6 цифр'; return; }
  if (err) err.textContent = '';

  const btn = $('evConfirmBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>'; }

  try {
    const r = await fetch('/api/verify-email-code', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, code })
    });
    const d = await r.json();
    if (d.success) {
      userData.recoveryEmail = d.email;
      userData.emailVerified = true;
      closeEmailVerifyModal();
      // Update settings field with verified badge
      const f = $('stRecoveryEmail');
      if (f) f.value = d.email;
      const badge = $('emailVerifiedBadge');
      if (badge) badge.style.display = 'flex';
      toast('Email подтверждён ✓', 'success');
    } else {
      if (err) err.textContent = d.error || 'Неверный код';
      digits.forEach(d => d.value = '');
      document.querySelector('.ev-digit')?.focus();
    }
  } catch { if (err) err.textContent = 'Нет соединения'; }
  finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-check"></i> Подтвердить'; }
  }
}

function closeSettings() { $('settingsModal').classList.remove('open'); }

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
//  AI CHAT  ← Mistral AI с памятью разговора
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// ── AI ЧАТ — клиент ────────────────────────────────────────────────────────
let _aiAttachment = null; // { type:'image'|'file', data, mimeType, name, preview }

let _aiDebugMode = false;

async function openAiChat() {
  // Загружаем историю из сервера если messages пусты
  const msgs = document.getElementById('aiMessages');
  if (msgs && msgs.children.length <= 1 && currentUser) {
    try {
      const r = await fetch(`/api/ai-history/${encodeURIComponent(currentUser)}`);
      const d = await r.json();
      if (d.history?.length) {
        const welcome = msgs.querySelector('.ai-welcome');
        if (welcome) welcome.remove();
        d.history.forEach(m => {
          if (m.role === 'user') {
            _aiAddMessage('user', m.content);
          } else if (m.role === 'assistant' && m.content) {
            _aiAddMessage('assistant', m.content);
          }
        });
        // Restore file cards from saved files
        if (d.files?.length) {
          d.files.forEach(f => {
            if (!_aiShownFileIds.has(f.id)) _aiAddFileCard(f);
          });
        }
        setTimeout(() => { if (msgs) msgs.scrollTop = msgs.scrollHeight; }, 50);
      }
    } catch {}
  }

  // Добавляем выбор модели если ещё нет
  if (!document.getElementById('aiModelWrap')) {
    const sendBtn = document.getElementById('aiSendBtn');
    const parent  = sendBtn?.parentElement;
    if (parent) {
      const models = [
        { value: 'mistral',               label: 'Mistral',           icon: '*', group: 'Core' },
        { value: 'minimax',               label: 'Aura AI',           icon: '+', group: 'Core' },
        { value: 'qw/qwen3-coder-plus',   label: 'Qwen3 Coder Plus',  icon: 'Q', group: 'OmniRouter' },
        { value: 'qw/qwen3-coder-flash',  label: 'Qwen3 Coder Flash', icon: 'Q', group: 'OmniRouter' },
        { value: 'qw/coder-model',        label: 'Qwen Coder',        icon: 'C', group: 'OmniRouter' },
      ];
      let currentModel = localStorage.getItem('ai_model') || 'mistral';
      const modeState = {
        thinking: localStorage.getItem('ai_thinking') === '1',
        multiagent: localStorage.getItem('ai_multiagent') === '1',
      };

      const wrap = document.createElement('div');
      wrap.id = 'aiModelWrap';
      wrap.style.cssText = 'position:relative;flex-shrink:0;bottom:4px;';

      const btn = document.createElement('button');
      btn.id   = 'aiModelBtn';
      btn.type = 'button';
      btn.style.cssText = 'display:flex;align-items:center;gap:5px;padding:6px 10px;background:var(--surface3);border:1.5px solid var(--border);border-radius:12px;color:var(--text);font-size:12.5px;font-weight:500;font-family:inherit;cursor:pointer;white-space:nowrap;transition:all .2s;box-shadow:0 1px 4px rgba(0,0,0,.08);';
      btn.innerHTML = '<span id="aiModelIcon">*</span><span id="aiModelLabel" style="margin:0 2px">Mistral</span><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:.5;flex-shrink:0"><polyline points="6 9 12 15 18 9"/></svg>';

      // Dropdown — position:fixed чтобы не обрезался overflow модала
      const drop = document.createElement('div');
      drop.id = 'aiModelDrop';
      drop.style.cssText = 'display:none;position:fixed;background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:5px;min-width:140px;box-shadow:0 8px 32px rgba(0,0,0,.22);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);z-index:99999;';

      function updateDropPos() {
        const r = btn.getBoundingClientRect();
        drop.style.left   = r.left + 'px';
        drop.style.top    = (r.top - drop.offsetHeight - 6) + 'px';
        // если не помещается сверху — показываем снизу
        if (r.top - drop.offsetHeight - 6 < 8) {
          drop.style.top  = (r.bottom + 6) + 'px';
        }
      }

      function openDrop() {
        drop.style.display = 'block';
        // position after display:block so offsetHeight is real
        requestAnimationFrame(updateDropPos);
        drop.style.animation = 'modelDropIn .14s cubic-bezier(.16,1,.3,1)';
        btn.style.borderColor = 'var(--accent)';
        btn.style.background  = 'var(--surface2)';
        btn.style.boxShadow   = '0 2px 10px rgba(99,102,241,.18)';
      }
      function closeDrop() {
        drop.style.display = 'none';
        btn.style.borderColor = 'var(--border)';
        btn.style.background  = 'var(--surface3)';
        btn.style.boxShadow   = '0 1px 4px rgba(0,0,0,.08)';
      }

      models.forEach(m => {
        const item = document.createElement('div');
        item.dataset.val = m.value;
        item.style.cssText = 'display:flex;align-items:center;gap:9px;padding:9px 12px;border-radius:10px;cursor:pointer;font-size:13px;font-weight:500;transition:background .1s;color:var(--text);';
        item.innerHTML = '<span style="font-size:16px;line-height:1">' + m.icon + '</span><span>' + m.label + '</span>';
        if (m.value === currentModel) item.style.background = 'var(--accent-dim)';

        item.onmouseenter = () => { item.style.background = 'var(--surface2)'; };
        item.onmouseleave = () => { item.style.background = currentModel === m.value ? 'var(--accent-dim)' : ''; };
        item.onmousedown  = (e) => {
          e.preventDefault(); e.stopPropagation();
          currentModel = m.value;
          document.getElementById('aiModelIcon').textContent  = m.icon;
          document.getElementById('aiModelLabel').textContent = m.label;
          drop.querySelectorAll('[data-val]').forEach(d => { d.style.background = d.dataset.val === m.value ? 'var(--accent-dim)' : ''; });
          let sel = document.getElementById('aiModelSelect');
          if (sel) sel.value = m.value;
          localStorage.setItem('ai_model', m.value);
          closeDrop();
        };
        drop.appendChild(item);
      });

      const sep = document.createElement('div');
      sep.style.cssText = 'height:1px;background:var(--border);margin:6px 4px;';
      drop.appendChild(sep);

      function buildModeItem(id, label, key) {
        const item = document.createElement('button');
        item.type = 'button';
        item.id = id;
        item.style.cssText = 'width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border:none;background:transparent;color:var(--text);border-radius:10px;cursor:pointer;font-size:12.5px;font-family:inherit;';
        const render = () => {
          const on = !!modeState[key];
          item.innerHTML = `<span>${label}</span><span style="font-size:11px;padding:2px 8px;border-radius:999px;background:${on ? 'var(--accent)' : 'var(--surface3)'};color:${on ? '#fff' : 'var(--text2)'}">${on ? 'ON' : 'OFF'}</span>`;
        };
        render();
        item.onmouseenter = () => { item.style.background = 'var(--surface2)'; };
        item.onmouseleave = () => { item.style.background = 'transparent'; };
        item.onclick = async (e) => {
          e.preventDefault();
          e.stopPropagation();
          modeState[key] = !modeState[key];
          localStorage.setItem(`ai_${key}`, modeState[key] ? '1' : '0');
          render();
          try {
            await fetch('/api/ai-settings', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                username: currentUser,
                thinking: key === 'thinking' ? modeState[key] : undefined,
                multiagent: key === 'multiagent' ? modeState[key] : undefined
              })
            });
          } catch {}
        };
        return item;
      }

      drop.appendChild(buildModeItem('aiThinkBtn', 'Thinking', 'thinking'));
      drop.appendChild(buildModeItem('aiMultiAgentBtn', 'Multi-Agent', 'multiagent'));

      btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); e.stopPropagation();
        drop.style.display === 'block' ? closeDrop() : openDrop();
      });

      document.addEventListener('mousedown', (e) => {
        if (!wrap.contains(e.target) && e.target !== drop && !drop.contains(e.target)) {
          closeDrop();
        }
      });
      window.addEventListener('scroll', closeDrop, true);
      window.addEventListener('resize', () => { if (drop.style.display==='block') updateDropPos(); });

      // Скрытый select для получения значения
      const hidSel = document.createElement('select');
      hidSel.id = 'aiModelSelect';
      hidSel.style.display = 'none';
      models.forEach(m => {
        const o = document.createElement('option');
        o.value = m.value; o.textContent = m.label;
        hidSel.appendChild(o);
      });
      if (!models.some(m => m.value === currentModel)) currentModel = 'mistral';
      hidSel.value = currentModel;
      const cur = models.find(m => m.value === currentModel) || models[0];
      btn.querySelector('#aiModelIcon').textContent = cur.icon;
      btn.querySelector('#aiModelLabel').textContent = cur.label;
      document.body.appendChild(drop);
      wrap.appendChild(btn);
      wrap.appendChild(hidSel);
      parent.insertBefore(wrap, sendBtn);

      if (currentUser) {
        fetch('/api/ai-settings/' + encodeURIComponent(currentUser))
          .then(r => r.json())
          .then(d => {
            if (!d || !d.ok) return;
            modeState.thinking = !!d.thinking;
            modeState.multiagent = !!d.multiagent;
            localStorage.setItem('ai_thinking', modeState.thinking ? '1' : '0');
            localStorage.setItem('ai_multiagent', modeState.multiagent ? '1' : '0');
            const syncBtn = (id, key, label) => {
              const el = document.getElementById(id);
              if (!el) return;
              const on = !!modeState[key];
              el.innerHTML = `<span>${label}</span><span style="font-size:11px;padding:2px 8px;border-radius:999px;background:${on ? 'var(--accent)' : 'var(--surface3)'};color:${on ? '#fff' : 'var(--text2)'}">${on ? 'ON' : 'OFF'}</span>`;
            };
            syncBtn('aiThinkBtn', 'thinking', 'Thinking');
            syncBtn('aiMultiAgentBtn', 'multiagent', 'Multi-Agent');
          })
          .catch(() => {});
      }
    }
  }
  $('aiChatModal').classList.add('open');
  aiRefreshFileBadge();
  _aiConnectSse();
  // На мобильном не фокусируем автоматически — это вызывает прыжок клавиатуры
  if (!isMobile) setTimeout(() => $('aiInput')?.focus(), 80);
}

function closeAiChat() {
  $('aiChatModal').classList.remove('open');
  closeAiFilePanel();
}




async function aiRefreshFileBadge() {
  if (!currentUser) return;
  try {
    const r = await fetch(`/api/ai-files/${encodeURIComponent(currentUser)}`);
    const d = await r.json();
    const cnt = d.files?.length || 0;
    const badge = $('aiFilesBtn');
    if (badge) badge.innerHTML = `<i class="ti ti-files"></i>${cnt > 0 ? `<span style="position:absolute;top:-4px;right:-4px;background:var(--accent);color:#fff;border-radius:99px;font-size:10px;width:16px;height:16px;display:flex;align-items:center;justify-content:center">${cnt}</span>` : ''}`;
  } catch {}
}

// Кнопка прикрепить файл/фото в AI чате
function aiAttach() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*,.txt,.py,.js,.ts,.html,.css,.json,.csv,.md,.xml,.yaml,.yml,.log,.sh,.sql';
  inp.onchange = async () => {
    const file = inp.files[0];
    if (!file) return;
    const isImage = file.type.startsWith('image/');
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target.result.split(',')[1];
      _aiAttachment = {
        type: isImage ? 'image' : 'file',
        data: base64,
        mimeType: file.type || 'text/plain',
        name: file.name,
        preview: isImage ? e.target.result : null,
        textContent: isImage ? null : atob(base64)
      };
      _aiUpdateAttachBar();
    };
    reader.readAsDataURL(file);
  };
  inp.click();
}

function _aiUpdateAttachBar() {
  let bar = document.getElementById('aiAttachBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'aiAttachBar';
    bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 12px;background:var(--surface2);border-top:1px solid var(--border);font-size:12px;flex-shrink:0;';
    const inputZone = document.querySelector('#aiChatModal .input-box')?.parentElement;
    if (inputZone) inputZone.parentElement.insertBefore(bar, inputZone);
  }
  if (!_aiAttachment) { bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  const preview = _aiAttachment.preview
    ? `<img src="${_aiAttachment.preview}" style="width:36px;height:36px;border-radius:6px;object-fit:cover">`
    : `<i class="ti ti-file" style="font-size:18px;color:var(--accent)"></i>`;
  bar.innerHTML = `
    ${preview}
    <span style="flex:1;color:var(--text2)">рџ“Ћ ${esc(_aiAttachment.name)}</span>
    <button onclick="_aiAttachment=null;_aiUpdateAttachBar()" style="background:none;border:none;color:var(--danger);cursor:pointer;font-size:16px">
      <i class="ti ti-x"></i>
    </button>`;
}

function _aiAddMessage(role, content, attachment) {
  const msgs = $('aiMessages');
  if (!msgs) return;
  const welcome = msgs.querySelector('.ai-welcome');
  if (welcome) welcome.remove();

  const wrap = document.createElement('div');
  wrap.style.cssText = `display:flex;gap:8px;align-items:flex-end;margin-bottom:4px;${role === 'user' ? 'flex-direction:row-reverse' : ''}`;

  const ava = document.createElement('div');
  ava.style.cssText = 'width:28px;height:28px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:13px;';
  if (role === 'user') {
    // Показываем настоящую аватарку пользователя
    const userAv = userAvatars[currentUser];
    if (userAv) {
      ava.style.backgroundImage = `url('${userAv}')`;
      ava.style.backgroundSize = 'cover';
      ava.style.backgroundPosition = 'center';
    } else {
      ava.style.background = 'linear-gradient(135deg,var(--accent),var(--accent2))';
      ava.style.color = '#fff';
      ava.textContent = (userData.nickname || currentUser || '?').charAt(0).toUpperCase();
    }
  } else {
    ava.style.background = 'linear-gradient(135deg,#6366f1,#8b5cf6)';
    ava.style.color = '#fff';
    ava.innerHTML = '<i class="ti ti-robot" style="font-size:14px"></i>';
  }

  const bubble = document.createElement('div');
  const isUser = role === 'user';
  bubble.style.cssText = `max-width:82%;padding:9px 13px;border-radius:${isUser?'16px 16px 4px 16px':'16px 16px 16px 4px'};font-size:13.5px;line-height:1.55;word-break:break-word;${isUser?'background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;':'background:var(--surface3);color:var(--text);'}`;

  // Показываем прикреплённое изображение
  let bubbleHtml = '';
  if (attachment?.type === 'image' && attachment.preview) {
    bubbleHtml += `<img src="${attachment.preview}" style="max-width:220px;border-radius:10px;display:block;margin-bottom:6px;cursor:pointer" onclick="viewMedia('${attachment.preview}','image')">`;
  } else if (attachment?.type === 'file') {
    bubbleHtml += `<div style="display:flex;align-items:center;gap:6px;padding:4px 8px;background:rgba(0,0,0,.12);border-radius:8px;margin-bottom:6px;font-size:12px;"><i class="ti ti-file"></i>${esc(attachment.name)}</div>`;
  }

  // Markdown рендер
  if (content) {
    bubbleHtml += _aiRenderMarkdown(content);
  }

  bubble.innerHTML = bubbleHtml;
  wrap.appendChild(ava);
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  _aiSmartScroll();
  return wrap;
}

function _aiAddTyping() {
  const msgs = $('aiMessages');
  if (!msgs) return null;
  const wrap = document.createElement('div');
  wrap.id = 'aiTyping';
  wrap.style.cssText = 'display:flex;gap:8px;align-items:flex-end;margin-bottom:4px';
  wrap.innerHTML = `
    <div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;flex-shrink:0">
      <i class="ti ti-robot" style="font-size:14px;color:#fff"></i>
    </div>
    <div style="background:var(--surface3);border-radius:16px 16px 16px 4px;padding:10px 14px;display:flex;gap:5px;align-items:center">
      <span style="width:7px;height:7px;border-radius:50%;background:var(--text2);animation:dotBounce .8s ease-in-out infinite"></span>
      <span style="width:7px;height:7px;border-radius:50%;background:var(--text2);animation:dotBounce .8s ease-in-out .16s infinite"></span>
      <span style="width:7px;height:7px;border-radius:50%;background:var(--text2);animation:dotBounce .8s ease-in-out .32s infinite"></span>
    </div>`;
  msgs.appendChild(wrap);
  _aiSmartScroll();
  return wrap;
}

// Трекер созданных файлов в текущем ответе (для ZIP скачивания)
let _aiLastCreatedFiles = [];
const _aiShownFileIds = new Set(); // дедупликация карточек
let _aiPendingCreatedFiles = [];
let _aiDeferFileCards = false;

function _aiAddFileCard(file) {
  if (_aiShownFileIds.has(file.id)) return;
  _aiShownFileIds.add(file.id);
  _aiLastCreatedFiles.push(file);
  const msgs = $('aiMessages');
  if (!msgs) return;

  const card = document.createElement('div');
  card.className = 'ai-file-card';
  card.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);border:1px solid var(--border2);border-radius:14px;margin:4px 0 4px 36px;max-width:300px;';
  const ext = file.name.split('.').pop().toUpperCase();
  const icons = { py:'ti-brand-python', js:'ti-brand-javascript', html:'ti-brand-html5', css:'ti-brand-css3', json:'ti-json', csv:'ti-table', md:'ti-markdown', sh:'ti-terminal', sql:'ti-database' };
  const icon = icons[file.name.split('.').pop()?.toLowerCase()] || 'ti-file-code';
  card.innerHTML = `
    <i class="ti ${icon}" style="font-size:22px;color:var(--accent);flex-shrink:0"></i>
    <div style="flex:1;min-width:0">
      <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(file.name)}</div>
      <div style="font-size:11px;color:var(--text2)">${ext} • ${(file.content?.length||0).toLocaleString()} bytes • keeps 5 turns</div>
      ${file.description ? `<div style="font-size:11px;color:var(--text3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(file.description)}</div>` : ''}
    </div>
    <a class="ai-file-download" href="/api/ai-file/${encodeURIComponent(currentUser)}/${file.id}" download="${encodeURIComponent(file.name)}"
       style="padding:6px 10px;background:var(--accent);color:#fff;border-radius:8px;font-size:12px;text-decoration:none;flex-shrink:0" title="Download">
      <i class="ti ti-download"></i>
    </a>`;

  const extLower = file.name.split('.').pop().toLowerCase();
  const previewable = ['html','svg'].includes(extLower) || extLower === 'js' || extLower === 'css';
  if (previewable) {
    const previewBtn = document.createElement('button');
    previewBtn.title = 'Preview';
    previewBtn.style.cssText = 'padding:6px 10px;background:var(--surface3);border:1px solid var(--border);color:var(--text2);border-radius:8px;font-size:12px;cursor:pointer;flex-shrink:0;margin-right:4px';
    previewBtn.innerHTML = '<i class="ti ti-eye"></i>';
    previewBtn.onclick = () => _aiPreviewFile(file.id, file.name);
    const dlBtn = card.querySelector('a[download]');
    if (dlBtn) card.insertBefore(previewBtn, dlBtn);
    else card.appendChild(previewBtn);
  }

  msgs.appendChild(card);
  _aiUpdateFileCardsUi();
  _aiSmartScroll();
}

function _aiPushPendingFile(file) {
  if (!file?.id) return;
  if (_aiShownFileIds.has(file.id)) return;
  if (_aiPendingCreatedFiles.some(f => f.id === file.id)) return;
  _aiPendingCreatedFiles.push(file);
}

function _aiFlushPendingFiles() {
  if (!_aiPendingCreatedFiles.length) return;
  _aiPendingCreatedFiles.forEach(f => _aiAddFileCard(f));
  _aiPendingCreatedFiles = [];
  if (_aiFilePanelOpen) aiRenderFilePanel();
  else aiRefreshFileBadge();
}

function _aiQueueOrAddFile(file) {
  if (_aiDeferFileCards) _aiPushPendingFile(file);
  else _aiAddFileCard(file);
}

function _aiUpdateFileCardsUi() {
  const msgs = $('aiMessages');
  if (!msgs) return;
  const count = _aiLastCreatedFiles.length;
  let zipBar = $('aiZipBar');

  if (count > 1) {
    if (!zipBar) {
      zipBar = document.createElement('div');
      zipBar.id = 'aiZipBar';
      zipBar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 14px;margin:4px 0 4px 36px;max-width:300px;background:var(--accent-dim);border:1px solid var(--border2);border-radius:10px;font-size:12px;cursor:pointer';
      zipBar.onclick = _aiDownloadZip;
      msgs.appendChild(zipBar);
    }
    zipBar.innerHTML = `<i class="ti ti-archive" style="color:var(--accent)"></i><span style="color:var(--accent);font-weight:600">Download ZIP (${count})</span><i class="ti ti-download" style="color:var(--accent);margin-left:auto"></i>`;
    if (zipBar.parentElement !== msgs) msgs.appendChild(zipBar);
  } else if (zipBar) {
    zipBar.remove();
  }

  const hideSingleDownloads = count > 2;
  msgs.querySelectorAll('.ai-file-download').forEach((el) => {
    el.style.display = hideSingleDownloads ? 'none' : '';
  });
}
async function _aiPreviewFile(fileId, mainName) {
  // Загружаем файл с сервера (актуальное содержимое)
  let mainContent = '';
  try {
    const r = await fetch('/api/ai-file/' + encodeURIComponent(currentUser) + '/' + fileId);
    mainContent = await r.text();
  } catch(e) {
    toast('Ошибка загрузки файла', 'error'); return;
  }
  const allFiles = _aiLastCreatedFiles;
  const mainFile = allFiles.find(f => f.id === fileId) || { id: fileId, name: mainName || 'file', content: mainContent };
  if (!mainFile) return;

  const ext = mainFile.name.split('.').pop().toLowerCase();
  let html = '';

  if (ext === 'html') {
    // Инлайним CSS и JS из других файлов сессии
    html = mainFile.content;
    allFiles.forEach(f => {
      const fext = f.name.split('.').pop().toLowerCase();
      if (fext === 'css') {
        html = html.replace(/<link[^>]+href=["'][^"']*\.css["'][^>]*>/gi, `<style>${f.content}</style>`);
        // Если link не найден - добавляем в head
        if (!html.includes(f.content)) {
          html = html.replace('</head>', `<style>${f.content}</style></head>`);
        }
      }
      if (fext === 'js') {
        html = html.replace(/<script[^>]+src=["'][^"']*\.js["'][^>]*><\/script>/gi, `<script>${f.content}</script>`);
        if (!html.includes(f.content)) {
          html = html.replace('</body>', `<script>${f.content}</script></body>`);
        }
      }
    });
  } else if (ext === 'svg') {
    html = `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#111">${mainFile.content}</body></html>`;
  } else {
    // JS/CSS - оборачиваем в HTML
    html = ext === 'js'
      ? `<!DOCTYPE html><html><head><title>Preview</title></head><body><script>${mainFile.content}</script></body></html>`
      : `<!DOCTYPE html><html><head><style>${mainFile.content}</style></head><body><div class="demo">Превью CSS</div></body></html>`;
  }

  // Открываем в модальном окне
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.8);backdrop-filter:blur(8px);display:flex;flex-direction:column;animation:fadeIn .2s ease';
  modal.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--surface);border-bottom:1px solid var(--border);flex-shrink:0">
      <span style="font-weight:700;font-size:14px;color:var(--text)"><i class="ti ti-eye" style="color:var(--accent)"></i> Превью: ${esc(mainFile.name)}</span>
      <span style="font-size:12px;color:var(--text3)">Все связанные файлы подключены автоматически</span>
      <button onclick="this.closest('[style*=fixed]').remove()" style="margin-left:auto;background:var(--surface3);border:1px solid var(--border);color:var(--text);padding:5px 12px;border-radius:8px;cursor:pointer;font-family:inherit">✕ Закрыть</button>
    </div>
    <iframe id="aiPreviewFrame" sandbox="allow-scripts allow-forms allow-popups" referrerpolicy="no-referrer" style="flex:1;border:none;background:#fff"></iframe>`;
  document.body.appendChild(modal);

  const iframe = modal.querySelector('#aiPreviewFrame');
  // iOS Safari не поддерживает blob URL в iframe — используем srcdoc везде
  try {
    // srcdoc работает везде включая iOS
    iframe.srcdoc = html;
    // Fallback: blob URL если srcdoc не сработал
    setTimeout(() => {
      try {
        if (!iframe.contentDocument?.body?.innerHTML?.length) {
          const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
          iframe.src = URL.createObjectURL(blob);
        }
      } catch {}
    }, 1500);
  } catch(e) {
    const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
    iframe.src = URL.createObjectURL(blob);
  }
}

async function _aiDownloadZip() {
  const ids = _aiLastCreatedFiles.map(f => f.id);
  try {
    const r = await fetch('/api/ai-files-zip', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, fileIds: ids })
    });
    if (!r.ok) { toast('Ошибка создания ZIP', 'error'); return; }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'aura_ai_files.zip';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch { toast('Ошибка скачивания', 'error'); }
}

const _aiToolLabels = {
  web_search: '🔍 Поиск', get_weather: '🌤 Погода', calculate: '🔢 Калькулятор',
  get_time: '🕐 Время', convert_currency: '💱 Курс валют', translate: '🌐 Перевод',
  create_file: '📄 Создание файла', generate_data: '📊 Генерация данных',
  get_crypto: '₿ Криптовалюты', url_info: '🔗 URL', wiki_search: '📖 Wikipedia',
  get_stock: '📈 Котировки', timezone_convert: '🕐 Часовые пояса', qr_generate: '🔲 QR',
  color_palette: '🎨 Палитра', unit_convert: '📐 Единицы', dictionary: '📚 Словарь',
  analyze_archive: '📦 Архив', check_code: '🔬 Проверка кода', run_code: '▶ Запуск',
  news_search: '📰 Новости', image_generate: '🎨 Генерация картинки',
  create_presentation: '📊 Презентация', regex_test: '🔍 Regex',
  encode_decode: '🔐 Кодирование', json_format: '{} JSON',
  random: '🎲 Случайное', date_calc: '📅 Даты', text_analyze: '📊 Анализ текста',
  math_advanced: '🔢 Математика', ip_info: '🌍 IP',
  web_scrape: '🕷 Скрейпинг', api_test: '🔌 API тест',
  markdown_render: '📝 Markdown', schedule_generate: '📅 Расписание',
  country_info: '🌍 Страна', music_info: '🎵 Музыка',
  code_convert: '🔄 Конвертер кода', git_explain: '🔀 Git', pdf_to_text: '📄 PDF',
  uuid_generate: 'рџ†” UUID', slugify_text: 'рџ”— Slug',
  csv_to_json: 'рџ“„ CSVв†’JSON', json_to_csv: 'рџ“„ JSONв†’CSV'
};

// Добавляет коллапсируемый лог инструментов (как на скрине)
// в”Ђв”Ђ AI Р·Р°РґР°С‘С‚ РІРѕРїСЂРѕСЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЋ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// ── AI вопросы над баром ввода (с мультиселектом и цепочкой) ──────────────
let _aiQuestionQueue   = [];  // очередь вопросов
let _aiQuestionAnswers = {};  // ответы на вопросы { index: value }
let _aiQuestionIdx     = 0;   // текущий вопрос

function _aiRestoreMainInputHandlers() {
  const mainInput = $('aiInput');
  const mainSend = $('aiSendBtn');
  if (mainInput) {
    mainInput.placeholder = 'Спросите что-нибудь…';
    mainInput.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        aiSend();
      }
    };
  }
  if (mainSend) mainSend.onclick = () => aiSend();
}

function _aiShowQuestion(askData) {
  // Поддержка обоих форматов
  let questions = askData.questions;
  if (!questions && askData.question) {
    questions = [{ question: askData.question, options: askData.options || [], allow_custom: askData.allow_custom, required: true }];
  }
  _aiQuestionQueue   = questions || [];
  _aiQuestionAnswers = {};
  _aiQuestionIdx     = 0;
  _aiRenderQuestionBar();
}

function _aiRenderQuestionBar() {
  // Убираем старый бар если есть
  document.getElementById('aiQuestionBar')?.remove();

  if (_aiQuestionIdx >= _aiQuestionQueue.length) {
    // Все вопросы отвечены — отправляем итог
    _aiRestoreMainInputHandlers();
    _aiSubmitAnswers();
    return;
  }

  const q      = _aiQuestionQueue[_aiQuestionIdx];
  const total  = _aiQuestionQueue.length;
  const isLast = _aiQuestionIdx === total - 1;
  const multi  = q.multi_select === true;
  const canSkip = q.required === false;

  // Бар над полем ввода
  const modal = $('aiChatModal')?.querySelector('.modal-card');
  if (!modal) return;

  const bar = document.createElement('div');
  bar.id = 'aiQuestionBar';
  bar.style.cssText = `
    padding:12px 16px;background:var(--surface);border-top:1px solid var(--border);
    flex-shrink:0;animation:fadeUp .2s cubic-bezier(.16,1,.3,1);`;

  // Заголовок: прогресс + текст вопроса
  const progress = total > 1
    ? `<span style="font-size:10px;color:var(--text3);background:var(--surface3);padding:2px 8px;border-radius:99px;margin-right:6px">${_aiQuestionIdx+1}/${total}</span>`
    : '';
  const qText = document.createElement('div');
  qText.style.cssText = 'font-size:13px;font-weight:600;color:var(--text);margin-bottom:8px;display:flex;align-items:center;gap:4px';
  qText.innerHTML = `${progress}${esc(q.question)}`;
  if (multi) qText.innerHTML += `<span style="font-size:11px;color:var(--text3);font-weight:400;margin-left:4px">(можно выбрать несколько)</span>`;
  bar.appendChild(qText);

  // Выбранные варианты (для мультиселекта)
  const selected = new Set();

  // Кнопки вариантов
  if (q.options?.length) {
    const btnGrid = document.createElement('div');
    btnGrid.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px';

    q.options.forEach(opt => {
      const btn = document.createElement('button');
      btn.style.cssText = `padding:6px 14px;border-radius:20px;border:1.5px solid var(--border);
        background:var(--surface3);color:var(--text);font-size:12px;font-weight:500;
        cursor:pointer;transition:all .15s;font-family:inherit;`;
      btn.textContent = opt;

      const setActive = (active) => {
        btn.style.background = active ? 'var(--accent)' : 'var(--surface3)';
        btn.style.color      = active ? '#fff'          : 'var(--text)';
        btn.style.borderColor= active ? 'var(--accent)' : 'var(--border)';
      };

      btn.onclick = () => {
        if (multi) {
          if (selected.has(opt)) { selected.delete(opt); setActive(false); }
          else                   { selected.add(opt);    setActive(true);  }
        } else {
          // Одиночный — сразу переходим
          _aiRestoreMainInputHandlers();
          _aiQuestionAnswers[_aiQuestionIdx] = opt;
          _aiQuestionIdx++;
          _aiRenderQuestionBar();
        }
      };
      btnGrid.appendChild(btn);
    });
    bar.appendChild(btnGrid);
  }

  // ── Для мультиселекта: кнопка "Далее/Пропустить" ──────────────────────
  if (multi) {
    const actWrap = document.createElement('div');
    actWrap.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;margin-top:6px';
    if (canSkip) {
      const skipBtn = document.createElement('button');
      skipBtn.style.cssText = `padding:6px 14px;border-radius:10px;background:var(--surface3);
        border:1px solid var(--border);color:var(--text2);font-size:12px;cursor:pointer;font-family:inherit;`;
      skipBtn.textContent = 'Пропустить';
      skipBtn.onclick = () => {
        _aiRestoreMainInputHandlers();
        _aiQuestionAnswers[_aiQuestionIdx] = null;
        _aiQuestionIdx++;
        _aiRenderQuestionBar();
      };
      actWrap.appendChild(skipBtn);
    }
    const nextBtn = document.createElement('button');
    nextBtn.style.cssText = `padding:6px 16px;border-radius:10px;background:var(--accent);
      border:none;color:#fff;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit;`;
    nextBtn.textContent = isLast ? 'Готово' : 'Далее →';
    nextBtn.onclick = () => {
      const answer = [...selected];
      _aiQuestionAnswers[_aiQuestionIdx] = answer.length > 1 ? answer : answer[0] || null;
      _aiQuestionIdx++;
      _aiRenderQuestionBar();
    };
    actWrap.appendChild(nextBtn);
    bar.appendChild(actWrap);
  }

  // ── Свободный ввод: заменяет главный input bar ──────────────────────────
  let customInput = null;
  if (!multi && (q.allow_custom || !q.options?.length)) {
    // Перехватываем главный инпут чата
    const mainInput = $('aiInput');
    const mainSend  = $('aiSendBtn');
    if (mainInput) {
      const prevPlaceholder = mainInput.placeholder;
      const prevOnkeydown   = mainInput.onkeydown;
      mainInput.placeholder = q.options?.length ? 'Или введите свой вариант…' : 'Ваш ответ…';
      mainInput.value = '';
      mainInput.focus();

      const submitCustom = () => {
        const val = mainInput.value.trim();
        // Восстанавливаем инпут
        mainInput.placeholder = prevPlaceholder;
        mainInput.onkeydown   = prevOnkeydown;
        if (mainSend) mainSend.onclick = () => aiSend();
        _aiQuestionAnswers[_aiQuestionIdx] = val || null;
        _aiQuestionIdx++;
        mainInput.value = '';
        _aiRenderQuestionBar();
      };

      mainInput.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitCustom(); } };
      if (mainSend) mainSend.onclick = submitCustom;

      // Пропустить — ссылка под баром
      if (canSkip) {
        const skipLink = document.createElement('div');
        skipLink.style.cssText = 'text-align:right;margin-top:4px';
        const skipBtn = document.createElement('button');
        skipBtn.style.cssText = 'background:none;border:none;color:var(--text3);font-size:12px;cursor:pointer;font-family:inherit;padding:0';
        skipBtn.textContent = 'Пропустить →';
        skipBtn.onclick = () => {
          _aiRestoreMainInputHandlers();
          _aiQuestionAnswers[_aiQuestionIdx] = null;
          _aiQuestionIdx++;
          _aiRenderQuestionBar();
        };
        skipLink.appendChild(skipBtn);
        bar.appendChild(skipLink);
      }
    }
  }

  // Вставляем перед полем ввода
  const inputZone = modal.querySelector('.input-box')?.parentElement;
  if (inputZone) modal.insertBefore(bar, inputZone);
  else modal.appendChild(bar);
}

async function _aiSubmitAnswers() {
  document.getElementById('aiQuestionBar')?.remove();
  _aiRestoreMainInputHandlers();

  // Собираем ответы — только значения, без повторения вопросов
  const answered = _aiQuestionQueue
    .map((q, i) => {
      const ans = _aiQuestionAnswers[i];
      if (ans === null || ans === undefined) return null;
      return Array.isArray(ans) ? ans.join(', ') : String(ans);
    })
    .filter(Boolean);

  if (!answered.length) {
    // Всё пропущено — ничего не отправляем
    return;
  }

  // Если один вопрос — просто ответ. Если несколько — нумерованный список
  const summaryMsg = answered.length === 1
    ? answered[0]
    : answered.map((a, i) => `${i+1}. ${a}`).join('\n');
  _aiAddMessage('user', summaryMsg);

  const sendBtn = $('aiSendBtn');
  _aiLocked = true;
  if (sendBtn) { sendBtn.disabled = true; sendBtn.style.opacity = '0.5'; }
  const typing = _aiAddTyping();
  _aiConnectSse();
  _aiStreamingStarted = false;
  _aiDeferFileCards = true;
  _aiPendingCreatedFiles = [];

  try {
    const aiModel = document.getElementById('aiModelSelect')?.value || 'mistral';
    const r = await fetch('/api/ai-chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, message: summaryMsg, model: aiModel })
    });
    const d = await r.json();
    if (typing) typing.remove();
    if (d.success) {
      if (d.debugMode !== undefined) _aiSetDebugMode(d.debugMode);
      if (d.toolsUsed?.length) _aiAddToolLog(d.toolsUsed);
      if (d.askUser) { _aiShowQuestion(d.askUser); return; }
      if (d.reply && !_aiStreamingStarted) _aiAddMessage('assistant', d.reply);
      if (d.createdFiles?.length) {
        d.createdFiles.forEach(f => _aiQueueOrAddFile(f));
      }
    } else {
      _aiAddMessage('assistant', '⚠️ ' + (d.error || 'Ошибка'));
    }
  } catch {
    if (typing) typing.remove();
    _aiAddMessage('assistant', '⚠️ Нет соединения.');
  } finally {
    if (!_aiStreamingStarted) {
      _aiFlushPendingFiles();
      _aiDeferFileCards = false;
    }
    _aiLocked = false;
    if (sendBtn) { sendBtn.disabled = false; sendBtn.style.opacity = ''; }
    $('aiInput')?.focus();
  }
}

// Старая функция — теперь просто алиас
async function _aiSendOption(text) {
  document.getElementById('aiQuestionBar')?.remove();
  _aiRestoreMainInputHandlers();
  _aiAddMessage('user', text);
  const sendBtn = $('aiSendBtn');
  if (sendBtn) sendBtn.disabled = true;
  const typing = _aiAddTyping();
  _aiConnectSse();
  _aiStreamingStarted = false;
  _aiDeferFileCards = true;
  _aiPendingCreatedFiles = [];
  try {
    const r = await fetch('/api/ai-chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, message: text })
    });
    const d = await r.json();
    if (typing) typing.remove();
    if (d.success) {
      if (d.debugMode !== undefined) _aiSetDebugMode(d.debugMode);
      if (d.toolsUsed?.length) _aiAddToolLog(d.toolsUsed);
      if (d.askUser) { _aiShowQuestion(d.askUser); return; }
      if (d.reply && !_aiStreamingStarted) _aiAddMessage('assistant', d.reply);
      if (d.createdFiles?.length) d.createdFiles.forEach(f => _aiQueueOrAddFile(f));
    } else {
      _aiAddMessage('assistant', '⚠️ ' + (d.error || 'Ошибка'));
    }
  } catch {
    if (typing) typing.remove();
    _aiAddMessage('assistant', '⚠️ Нет соединения.');
  } finally {
    if (!_aiStreamingStarted) {
      _aiFlushPendingFiles();
      _aiDeferFileCards = false;
    }
    if (sendBtn) sendBtn.disabled = false;
    $('aiInput')?.focus();
  }
}

function _aiAddToolLog(tools) {
  const msgs = $('aiMessages');
  if (!msgs || !tools?.length) return;

  const logId = 'ailog_' + Date.now();
  const wrap = document.createElement('div');
  wrap.style.cssText = 'margin: 2px 0 6px 36px;';

  const count = tools.length;
  const summary = tools.length === 1
    ? _aiToolLabels[tools[0]] || tools[0]
    : `Запущено ${count} инструмент${count===1?'':count<5?'а':'ов'}`;

  wrap.innerHTML = `
    <div class="ai-tool-log">
      <button class="ai-tool-toggle" onclick="this.parentElement.classList.toggle('open')" style="display:flex;align-items:center;gap:6px;background:none;border:none;cursor:pointer;padding:0;color:var(--text2);font-size:12px;font-family:inherit">
        <span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;background:var(--surface2);border:1px solid var(--border);border-radius:99px;transition:background .15s">
          <i class="ti ti-adjustments-horizontal" style="font-size:11px"></i>
          ${esc(summary)}
          <i class="ti ti-chevron-down ai-log-arrow" style="font-size:10px;transition:transform .2s"></i>
        </span>
      </button>
      <div class="ai-tool-steps" style="display:none;margin-top:6px;padding:8px 10px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;font-size:12px;display:none">
        ${tools.map(t => `<div style="display:flex;align-items:center;gap:8px;padding:3px 0;color:var(--text2)">
          <i class="ti ti-check" style="font-size:12px;color:var(--success);flex-shrink:0"></i>
          ${esc(_aiToolLabels[t] || t)}
        </div>`).join('')}
      </div>
    </div>`;

  // Toggle logic
  const toggle = wrap.querySelector('.ai-tool-toggle');
  const steps  = wrap.querySelector('.ai-tool-steps');
  const arrow  = wrap.querySelector('.ai-log-arrow');
  toggle.addEventListener('click', () => {
    const open = steps.style.display === 'none' || steps.style.display === '';
    steps.style.display = open ? 'block' : 'none';
    if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : '';
  });

  msgs.appendChild(wrap);
  _aiSmartScroll();
}

// в”Ђв”Ђ SSE СЃС‚СЂРёРјРёРЅРі в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
let _aiSse = null;          // EventSource
let _aiStreamBubble = null; // текущий стримящийся bubble div
let _aiStreamContent = '';  // накопленный текст
let _aiStreamingStarted = false; // флаг — SSE стриминг уже начался

function _aiConnectSse() {
  // Переподключаем если соединение закрыто
  if (_aiSse && _aiSse.readyState !== EventSource.CLOSED) return;
  if (_aiSse) { _aiSse.close(); _aiSse = null; }
  if (!currentUser) return;
  _aiSse = new EventSource(`/api/ai-stream/${encodeURIComponent(currentUser)}`);

  _aiSse.addEventListener('log', (e) => {
    try {
      const d = JSON.parse(e.data);
      _aiAddLiveLog(d);
    } catch {}
  });

  _aiSse.addEventListener('agent_status', (e) => {
    try {
      const d = JSON.parse(e.data);
      _aiUpdateAgentStatus(d.agent, d.status, d.text);
    } catch {}
  });

  _aiSse.addEventListener('chunk', (e) => {
    try {
      let { text } = JSON.parse(e.data);
      text = String(text || '');
      // Мысли нейросети → в live log панель, не в bubble
      if (text && text.startsWith('__THINK__')) {
        // Мысли → только в live log, НЕ в bubble
        document.getElementById('aiTyping')?.remove(); // убираем анимацию пока думает
        _aiAddLiveLog({ icon: 'рџ’­', text: text.slice(9), type: 'think' });
        return;
      }
      if (/<\/?think>/i.test(text)) {
        const thinkOnly = text.replace(/<\/?think>/gi, '').trim();
        if (thinkOnly) _aiAddLiveLog({ icon: '💭', text: thinkOnly, type: 'think' });
        return;
      }
      // Первый текстовый чанк = конец размышлений, начало ответа
      if (!_aiStreamingStarted) {
        // Убираем typing indicator
        document.getElementById('aiTyping')?.remove();
      }
      _aiStreamingStarted = true;
      if (!_aiStreamBubble) {
        _aiStreamContent = '';
        const { wrap, bubble } = _aiCreateStreamBubble();
        _aiStreamBubble = bubble;
      }
      _aiStreamContent += text;
      _aiStreamBubble.innerHTML = _aiRenderMarkdown(_aiStreamContent) + '<span class="ai-cursor">в–‹</span>';
      _aiSmartScroll();
    } catch {}
  });

  // Медиа (изображение/видео) от AI
  _aiSse.addEventListener('media', (e) => {
    try {
      const d = JSON.parse(e.data);
      document.getElementById('aiTyping')?.remove();
      const sendBtn2 = $('aiSendBtn');
      if (sendBtn2) sendBtn2.disabled = false;

      if (d.type === 'image') {
        _aiAddMediaMessage(d.base64, d.prompt || '', d.fileId);
        if (d.remaining !== undefined && d.remaining <= 1) {
          setTimeout(() => _aiAddMessage('assistant', `_(Осталось изображений сегодня: ${d.remaining})_`), 300);
        }
      } else if (d.type === 'video_preview') {
        _aiAddVideoPreviewMessage(d.base64, d.prompt || '', d.fileId, d.filename, d.frameCount || 1);
      } else if (d.type === 'video_real') {
        _aiAddRealVideoMessage(d.base64, d.prompt || '', d.fileId, d.filename);
      } else if (d.type === 'image_error') {
        _aiAddMessage('assistant', '⚠️ ' + (d.error || 'Ошибка генерации'));
      }
    } catch(err) { console.error('SSE media err', err); }
  });

  _aiSse.addEventListener('ask_user', (e) => {
    try {
      const d = JSON.parse(e.data);
      document.getElementById('aiTyping')?.remove();
      _aiShowQuestion(d);
    } catch {}
  });

  // Файлы буферизуем и показываем только после полного ответа (done)
  _aiSse.addEventListener('file_created', (e) => {
    try {
      const f = JSON.parse(e.data);
      _aiQueueOrAddFile(f);
    } catch {}
  });

  _aiSse.addEventListener('done', () => {
    if (_aiStreamBubble) {
      // Убираем курсор
      _aiStreamBubble.innerHTML = _aiRenderMarkdown(_aiStreamContent);
      _aiStreamBubble = null;
      _aiStreamContent = '';
    }
    _aiFlushPendingFiles();
    _aiDeferFileCards = false;
    document.getElementById('aiTyping')?.remove();
  });

  _aiSse.onerror = () => {};
}

// Показывает изображение от AI прямо в чате
function _aiAddMediaMessage(base64url, prompt, fileId) {
  const msgs = $('aiMessages');
  if (!msgs) return;
  const welcome = msgs.querySelector('.ai-welcome');
  if (welcome) welcome.remove();

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin-bottom:8px';

  const ava = document.createElement('div');
  ava.style.cssText = 'width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px';
  ava.innerHTML = '<i class="ti ti-robot" style="font-size:14px;color:#fff"></i>';

  const bubble = document.createElement('div');
  bubble.style.cssText = 'max-width:85%;';

  // Изображение с кнопками
  const imgWrap = document.createElement('div');
  imgWrap.style.cssText = 'position:relative;display:inline-block;border-radius:14px;overflow:hidden;background:var(--surface2)';

  const img = document.createElement('img');
  img.src = base64url;
  img.alt = prompt;
  img.style.cssText = 'max-width:360px;max-height:280px;display:block;border-radius:14px;cursor:pointer;transition:filter .2s';
  img.onclick = () => viewMedia(base64url, 'image');
  img.onmouseover = () => img.style.filter = 'brightness(.85)';
  img.onmouseout  = () => img.style.filter = '';

  // Кнопка скачать
  const dl = document.createElement('a');
  dl.href = fileId ? `/api/ai-file/${encodeURIComponent(currentUser)}/${fileId}` : base64url;
  dl.download = 'ai_image.html';
  dl.style.cssText = 'position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,.6);color:#fff;padding:5px 10px;border-radius:8px;font-size:12px;text-decoration:none;backdrop-filter:blur(4px)';
  dl.innerHTML = '<i class="ti ti-download"></i>';

  imgWrap.appendChild(img);
  imgWrap.appendChild(dl);

  if (prompt) {
    const cap = document.createElement('div');
    cap.style.cssText = 'font-size:11px;color:var(--text3);margin-top:4px;padding:0 2px';
    cap.textContent = prompt;
    bubble.appendChild(imgWrap);
    bubble.appendChild(cap);
  } else {
    bubble.appendChild(imgWrap);
  }

  wrap.appendChild(ava);
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  _aiSmartScroll();
}

// Показывает видео-превью от AI в чате
// Показывает реальное MP4 видео в чате (Stability AI / Replicate)
function _aiAddRealVideoMessage(base64url, prompt, fileId, filename) {
  const msgs = $('aiMessages');
  if (!msgs) return;

  const welcome = msgs.querySelector('.ai-welcome');
  if (welcome) welcome.remove();

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin-bottom:8px';

  const ava = document.createElement('div');
  ava.style.cssText = 'width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px';
  ava.innerHTML = '<i class="ti ti-robot" style="font-size:14px;color:#fff"></i>';

  const bubble = document.createElement('div');
  bubble.style.cssText = 'max-width:min(420px,90vw)';

  const videoEl = document.createElement('video');
  videoEl.src = base64url;
  videoEl.controls = true;
  videoEl.loop = true;
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.setAttribute('playsinline', '');
  videoEl.setAttribute('webkit-playsinline', '');
  videoEl.setAttribute('x-webkit-airplay', 'allow');
  videoEl.style.cssText = 'width:100%;border-radius:14px;display:block;box-shadow:0 4px 20px rgba(0,0,0,.4);background:#000';
  // iOS requires user gesture for play вЂ” show native controls
  videoEl.addEventListener('loadedmetadata', () => { videoEl.play().catch(() => {}); });

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;gap:6px;margin-top:6px;align-items:center;flex-wrap:wrap';
  const dlLink = document.createElement('a');
  dlLink.href = base64url;
  dlLink.download = filename || 'ai_video.mp4';
  dlLink.style.cssText = 'padding:5px 12px;background:var(--accent);color:#fff;border-radius:8px;font-size:12px;text-decoration:none;flex-shrink:0';
  dlLink.innerHTML = '<i class="ti ti-download"></i> Скачать MP4';
  const caption = document.createElement('span');
  caption.style.cssText = 'font-size:11px;color:var(--text3);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  caption.textContent = prompt;
  actions.appendChild(dlLink);
  actions.appendChild(caption);

  bubble.appendChild(videoEl);
  bubble.appendChild(actions);
  wrap.appendChild(ava);
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  _aiSmartScroll();
}

function _aiAddVideoPreviewMessage(base64url, prompt, fileId, filename, frameCount) {
  const msgs = $('aiMessages');
  if (!msgs) return;
  const welcome = msgs.querySelector('.ai-welcome');
  if (welcome) welcome.remove();

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin-bottom:8px';

  const ava = document.createElement('div');
  ava.style.cssText = 'width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px';
  ava.innerHTML = '<i class="ti ti-robot" style="font-size:14px;color:#fff"></i>';

  const bubble = document.createElement('div');
  bubble.style.cssText = 'max-width:85%';

  const card = document.createElement('div');
  card.style.cssText = 'position:relative;display:inline-block;border-radius:14px;overflow:hidden;background:var(--surface2)';

  // Превью-кадр
  const img = document.createElement('img');
  img.src = base64url;
  img.style.cssText = 'max-width:min(360px,85vw);max-height:280px;display:block;border-radius:14px;opacity:.85';

  // Плашка "Видео"
  const badge = document.createElement('div');
  badge.style.cssText = 'position:absolute;top:8px;left:8px;background:rgba(0,0,0,.7);color:#fff;padding:3px 10px;border-radius:6px;font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px;backdrop-filter:blur(4px)';
  badge.innerHTML = '<i class="ti ti-video" style="font-size:12px"></i> Видео · ' + frameCount + ' кадров';

  // Кнопка открыть
  const openBtn = document.createElement('div');
  openBtn.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;cursor:pointer';
  openBtn.innerHTML = '<div style="width:52px;height:52px;border-radius:50%;background:rgba(99,102,241,.85);display:flex;align-items:center;justify-content:center"><i class="ti ti-player-play" style="font-size:22px;color:#fff;margin-left:2px"></i></div>';
  openBtn.onclick = () => {
    if (fileId) {
      // Открываем HTML видео в превью
      _aiPreviewFile(fileId, filename || 'ai_video.html');
    }
  };

  // Скачать
  const dl = document.createElement('a');
  dl.href = '/api/ai-file/' + encodeURIComponent(currentUser) + '/' + fileId;
  dl.download = filename || 'ai_video.html';
  dl.style.cssText = 'position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,.6);color:#fff;padding:5px 10px;border-radius:8px;font-size:12px;text-decoration:none;backdrop-filter:blur(4px)';
  dl.innerHTML = '<i class="ti ti-download"></i>';

  card.appendChild(img);
  card.appendChild(badge);
  card.appendChild(openBtn);
  card.appendChild(dl);

  const cap = document.createElement('div');
  cap.style.cssText = 'font-size:11px;color:var(--text3);margin-top:4px;padding:0 2px';
  cap.textContent = prompt;

  bubble.appendChild(card);
  bubble.appendChild(cap);

  wrap.appendChild(ava);
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  _aiSmartScroll();
}

// Умный скролл: прокручиваем вниз только если пользователь УЖЕ внизу
function _aiSmartScroll() {
  const msgs = $('aiMessages');
  if (!msgs) return;
  const threshold = 80; // px от низа — считаем "внизу"
  const atBottom = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < threshold;
  if (atBottom) msgs.scrollTop = msgs.scrollHeight;
}

function _aiCreateStreamBubble() {
  const msgs = $('aiMessages');
  if (!msgs) return { wrap: null, bubble: null };

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:8px;align-items:flex-start;margin-bottom:4px';

  const ava = document.createElement('div');
  ava.style.cssText = 'width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:2px';
  ava.innerHTML = '<i class="ti ti-robot" style="font-size:14px;color:#fff"></i>';

  const bubble = document.createElement('div');
  bubble.style.cssText = 'max-width:82%;padding:9px 13px;border-radius:16px 16px 16px 4px;font-size:13.5px;line-height:1.55;word-break:break-word;background:var(--surface3);color:var(--text);';
  bubble.innerHTML = '<span class="ai-cursor">в–‹</span>';

  wrap.appendChild(ava);
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  _aiSmartScroll();

  return { wrap, bubble };
}

// Живой лог инструментов — добавляется постепенно
let _aiLiveLogWrap = null;
let _aiLiveLogList = null;
let _aiLiveLogItems = [];
let _aiLiveLogQueue = [];
let _aiLiveLogFlushTimer = null;
let _aiLiveLogAgent = 'all';
let _aiAgentPanel = null;
let _aiAgentStatus = {
  aura:   { status: 'idle', text: 'Ожидаю' },
  coder:  { status: 'idle', text: 'Ожидаю' },
  visual: { status: 'idle', text: 'Ожидаю' }
};

function _aiGetAgentLabel(agent) {
  const a = String(agent || 'system');
  if (a === 'aura') return 'Aura';
  if (a === 'coder') return 'Qwen Coder';
  if (a === 'visual') return 'Visual';
  return 'System';
}

function _aiStatusColor(status) {
  if (status === 'working' || status === 'thinking') return '#f59e0b';
  if (status === 'ready') return '#22c55e';
  if (status === 'error') return '#ef4444';
  return 'var(--text3)';
}

function _aiEnsureAgentPanel() {
  if (_aiAgentPanel) return;
  const msgs = $('aiMessages');
  if (!msgs) return;
  _aiAgentPanel = document.createElement('div');
  _aiAgentPanel.id = 'aiAgentPanel';
  _aiAgentPanel.style.cssText = 'margin:2px 0 8px 36px;padding:8px 10px;background:var(--surface2);border:1px solid var(--border);border-radius:12px;display:flex;gap:8px;flex-wrap:wrap';
  msgs.appendChild(_aiAgentPanel);
  _aiRenderAgentPanel();
}

function _aiRenderAgentPanel() {
  if (!_aiAgentPanel) return;
  const make = (key) => {
    const st = _aiAgentStatus[key] || { status: 'idle', text: 'Ожидаю' };
    const c = _aiStatusColor(st.status);
    return `<button data-agent-chip="${key}" style="display:flex;align-items:center;gap:6px;padding:5px 9px;border-radius:999px;border:1px solid var(--border);background:var(--surface3);color:var(--text2);font-size:11px;cursor:pointer;font-family:inherit">
      <span style="width:7px;height:7px;border-radius:50%;background:${c}"></span>
      <span style="font-weight:600">${_aiGetAgentLabel(key)}</span>
      <span style="opacity:.82;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(st.text || '')}</span>
    </button>`;
  };
  _aiAgentPanel.innerHTML = make('aura') + make('coder') + make('visual');
  _aiAgentPanel.querySelectorAll('[data-agent-chip]').forEach((el) => {
    const agent = el.getAttribute('data-agent-chip');
    el.onclick = () => _aiSetLiveLogAgent(agent);
  });
}

function _aiUpdateAgentStatus(agent, status, text) {
  const a = String(agent || '').toLowerCase();
  if (!['aura', 'coder', 'visual'].includes(a)) return;
  _aiEnsureAgentPanel();
  _aiAgentStatus[a] = {
    status: status || _aiAgentStatus[a]?.status || 'idle',
    text: String(text || _aiAgentStatus[a]?.text || '').slice(0, 120)
  };
  _aiRenderAgentPanel();
}

function _aiSetLiveLogAgent(agent) {
  _aiLiveLogAgent = agent || 'all';
  const wrap = document.getElementById('aiLogAgents');
  if (wrap) {
    wrap.querySelectorAll('[data-agent-filter]').forEach(btn => {
      const on = btn.getAttribute('data-agent-filter') === _aiLiveLogAgent;
      btn.style.background = on ? 'var(--accent)' : 'var(--surface3)';
      btn.style.color = on ? '#fff' : 'var(--text2)';
      btn.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
    });
  }
  if (_aiLiveLogList) {
    _aiLiveLogList.querySelectorAll('[data-log-agent]').forEach(row => {
      const a = row.getAttribute('data-log-agent') || 'system';
      row.style.display = (_aiLiveLogAgent === 'all' || _aiLiveLogAgent === a) ? 'flex' : 'none';
    });
  }
}

function _aiEnsureAgentFilter(agent) {
  const wrap = document.getElementById('aiLogAgents');
  if (!wrap) return;
  if (wrap.querySelector(`[data-agent-filter="${agent}"]`)) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('data-agent-filter', agent);
  btn.style.cssText = 'padding:2px 8px;border-radius:999px;border:1px solid var(--border);background:var(--surface3);color:var(--text2);font-size:11px;cursor:pointer;font-family:inherit';
  btn.textContent = _aiGetAgentLabel(agent);
  btn.onclick = () => _aiSetLiveLogAgent(agent);
  wrap.appendChild(btn);
}

function _aiEnsureLiveLogWrap() {
  const msgs = $('aiMessages');
  if (!msgs) return false;
  if (_aiLiveLogWrap) return true;

  _aiLiveLogWrap = document.createElement('div');
  _aiLiveLogWrap.id = 'aiLiveLogWrap';
  _aiLiveLogWrap.style.cssText = 'margin:2px 0 6px 36px;';
  const toggle = document.createElement('div');
  toggle.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text2);cursor:pointer;margin-bottom:4px;user-select:none';
  toggle.innerHTML = `<i class="ti ti-adjustments-horizontal" style="font-size:11px"></i><span id="aiLogSummary">Запускаю инструменты...</span><i class="ti ti-chevron-down" id="aiLogArrow" style="font-size:10px;transition:transform .2s;margin-left:auto"></i>`;

  const agents = document.createElement('div');
  agents.id = 'aiLogAgents';
  agents.style.cssText = 'display:none;flex-wrap:wrap;gap:6px;margin:6px 0 6px;';

  _aiLiveLogList = document.createElement('div');
  _aiLiveLogList.style.cssText = 'padding:6px 10px;background:var(--surface2);border:1px solid var(--border);border-radius:10px;font-size:12px;display:none;';
  toggle.onclick = () => {
    const open = _aiLiveLogList.style.display === 'none';
    _aiLiveLogList.style.display = open ? 'block' : 'none';
    agents.style.display = open ? 'flex' : 'none';
    const arrow = document.getElementById('aiLogArrow');
    if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : '';
  };

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.setAttribute('data-agent-filter', 'all');
  allBtn.style.cssText = 'padding:2px 8px;border-radius:999px;border:1px solid var(--accent);background:var(--accent);color:#fff;font-size:11px;cursor:pointer;font-family:inherit';
  allBtn.textContent = 'Все';
  allBtn.onclick = () => _aiSetLiveLogAgent('all');
  agents.appendChild(allBtn);

  _aiLiveLogWrap.appendChild(toggle);
  _aiLiveLogWrap.appendChild(agents);
  _aiLiveLogWrap.appendChild(_aiLiveLogList);
  msgs.appendChild(_aiLiveLogWrap);
  return true;
}

function _aiFlushLiveLogQueue() {
  _aiLiveLogFlushTimer = null;
  if (!_aiLiveLogQueue.length) return;
  if (!_aiEnsureLiveLogWrap()) return;

  const batch = _aiLiveLogQueue.splice(0, 24);
  const typeColors = { search:'#6366f1', fetch:'#06b6d4', process:'#f59e0b', write:'#10b981', check:'#8b5cf6', think:'#9898b0', result:'#22c55e' };

  batch.forEach((d) => {
    const agent = String(d.agent || 'system');
    if (['aura', 'coder', 'visual'].includes(agent)) {
      if (d.type === 'result') _aiUpdateAgentStatus(agent, 'ready', d.text || 'Готово');
      else if (d.type === 'think') _aiUpdateAgentStatus(agent, 'thinking', d.text || 'Думаю');
      else if (d.type === 'process' || d.type === 'write' || d.type === 'check' || d.type === 'fetch') _aiUpdateAgentStatus(agent, 'working', d.text || 'Работаю');
    }
    _aiEnsureAgentFilter(agent);

    const item = document.createElement('div');
    item.setAttribute('data-log-agent', agent);
    item.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:3px 0;color:var(--text2);animation:fadeIn .16s ease';
    const col = typeColors[d.type] || 'var(--text3)';
    const agentLabel = _aiGetAgentLabel(agent);

    const agentBtn = document.createElement('button');
    agentBtn.type = 'button';
    agentBtn.style.cssText = 'border:none;background:none;color:var(--accent);font-size:11px;cursor:pointer;padding:0;font-weight:600;flex-shrink:0';
    agentBtn.textContent = agentLabel;
    agentBtn.onclick = () => _aiSetLiveLogAgent(agent);

    const dot = document.createElement('span');
    dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:${col};flex-shrink:0;display:inline-block;margin-top:6px`;

    const text = document.createElement('span');
    text.style.color = 'var(--text2)';
    text.textContent = String(d.text || '').slice(0, 500);

    item.appendChild(dot);
    item.appendChild(agentBtn);
    item.appendChild(text);
    if (_aiLiveLogAgent !== 'all' && _aiLiveLogAgent !== agent) item.style.display = 'none';
    _aiLiveLogList.appendChild(item);
    _aiLiveLogItems.push(item);

    const summary = document.getElementById('aiLogSummary');
    if (summary) summary.textContent = `${agentLabel}: ${String(d.text || 'Работаю...').slice(0, 120)}`;
  });

  while (_aiLiveLogItems.length > 220) {
    const old = _aiLiveLogItems.shift();
    old?.remove();
  }
  _aiSmartScroll();

  if (_aiLiveLogQueue.length) {
    _aiLiveLogFlushTimer = setTimeout(_aiFlushLiveLogQueue, 90);
  }
}

function _aiAddLiveLog(d) {
  if (!d || typeof d !== 'object') return;
  if (d.agent) _aiEnsureAgentPanel();
  _aiLiveLogQueue.push(d);
  if (!_aiLiveLogFlushTimer) _aiLiveLogFlushTimer = setTimeout(_aiFlushLiveLogQueue, 70);
}

function _aiResetLiveLog() {
  if (_aiLiveLogFlushTimer) {
    clearTimeout(_aiLiveLogFlushTimer);
    _aiLiveLogFlushTimer = null;
  }
  document.getElementById('aiLiveLogWrap')?.remove();
  document.getElementById('aiAgentPanel')?.remove();
  _aiLiveLogWrap = null;
  _aiLiveLogList = null;
  _aiLiveLogItems = [];
  _aiLiveLogQueue = [];
  _aiLiveLogAgent = 'all';
  _aiAgentPanel = null;
  _aiAgentStatus = {
    aura:   { status: 'idle', text: 'Ожидаю' },
    coder:  { status: 'idle', text: 'Ожидаю' },
    visual: { status: 'idle', text: 'Ожидаю' }
  };
}

function _aiRenderMarkdown(text) {
  return esc(text)
    .replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) =>
      `<pre style="background:rgba(0,0,0,.25);padding:10px;border-radius:10px;overflow-x:auto;font-family:monospace;font-size:12px;margin:6px 0;white-space:pre-wrap">${code}</pre>`)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,.2);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px">$1</code>')
    .replace(/^вЂў (.+)$/gm, '<li style="margin-left:12px">$1</li>')
    .replace(/\n/g, '<br>');
}

let _aiLocked = false; // блокировка пока идёт ответ

async function aiSend() {
  if (_aiLocked) return; // не отправляем пока идёт ответ
  const inp = $('aiInput');
  if (!inp) return;
  const text = inp.value.trim();
  const attach = _aiAttachment;

  if (!text && !attach) return;

  // ── Перехват запросов на изображение/видео ─────────────────────────────
  const imgKeywords  = /(нарисуй|сгенерируй|создай|сделай|покажи|draw|generate|create|make).*(картинк|изображени|фото|рисун|image|picture|photo|pic)|(image|picture|photo|img).*(of|с|кота|кот|собак|пейзаж|портрет)/i;
  const vidKeywords  = /(сделай|создай|сгенерируй|generate|create|make).*(видео|video|анимаци|animation|клип|clip)/i;
  const isImgRequest = imgKeywords.test(text) || text.toLowerCase().startsWith('нарисуй') || text.toLowerCase().startsWith('draw ') || text.toLowerCase().includes('картинку') || text.toLowerCase().includes('изображение') || /^(img|image|картинка|нарисуй|сгенерируй картинк)/i.test(text.trim());
  const isVidRequest = vidKeywords.test(text);

  if ((isImgRequest || isVidRequest) && !attach) {
    const sendBtn = $('aiSendBtn'); // объявляем здесь для перехвата
    inp.value = '';
    autoGrow(inp);
    _aiResetLiveLog();
    _aiStreamingStarted = false;
    _aiLastCreatedFiles = [];
    _aiShownFileIds.clear();
    document.getElementById('aiZipBar')?.remove();

    const userMsg = text;
    _aiAddMessage('user', userMsg);
    const typing = _aiAddTyping();
    if (sendBtn) sendBtn.disabled = true;

    // Вытаскиваем промпт из сообщения
    let prompt = userMsg
      .replace(/^(нарисуй|сгенерируй|создай|сделай|покажи|draw|generate|create|make)\s+(мне\s+)?(картинку|картинк[аеу]|изображение|фото|рисунок|image|picture|photo|видео|video|анимацию)\s*/i, '')
      .replace(/^(картинку|изображение|фото)\s+/i, '')
      .trim() || userMsg;

    const endpoint = isVidRequest ? '/api/generate-video' : '/api/generate-image';

    // КРИТИЧНО: подключаем SSE ДО запроса генерации
    _aiConnectSse();
    // Даём SSE установить соединение
    await new Promise(r => setTimeout(r, 300));

    try {
      const r = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUser, prompt, style: 'high quality, detailed, cinematic' })
      });
      const d = await r.json();

      if (d.error) {
        if (typing) typing.remove();
        _aiAddMessage('assistant', 'вљ пёЏ ' + d.error);
      } else if (d.pending) {
        // Генерация идёт в фоне — typing останется до SSE события media/done
        // typing убирается в SSE обработчике
      } else {
        if (typing) typing.remove();
        if (d.message) _aiAddMessage('assistant', d.message);
      }
    } catch {
      if (typing) typing.remove();
      _aiAddMessage('assistant', '⚠️ Нет соединения с сервером.');
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
    return;
  }
  // в”Ђв”Ђ РљРѕРЅРµС† РїРµСЂРµС…РІР°С‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

  inp.value = '';
  autoGrow(inp);
  _aiAttachment = null;
  _aiUpdateAttachBar();
  _aiResetLiveLog();
  _aiStreamingStarted = false;
  _aiLastCreatedFiles = [];
  _aiShownFileIds.clear();
  _aiPendingCreatedFiles = [];
  _aiDeferFileCards = true;
  document.getElementById('aiZipBar')?.remove();

  const sendBtn = $('aiSendBtn');
  if (sendBtn) sendBtn.disabled = true;

  _aiAddMessage('user', text, attach);
  const typing = _aiAddTyping();

  try {
    const body = { username: currentUser, message: text };
    if (attach?.type === 'image') {
      body.imageData = attach.data;
      body.imageType = attach.mimeType;
    } else if (attach?.type === 'file') {
      body.fileContent = attach.textContent || '';
      body.fileName    = attach.name;
    }

    body.model = document.getElementById('aiModelSelect')?.value || 'mistral';
    const omniUrl = localStorage.getItem('omni_url');
    if (omniUrl) body.omniUrl = omniUrl.trim();
    const r = await fetch('/api/ai-chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    // Typing убирается через SSE 'done' event, но на всякий случай
    if (typing) typing.remove();

    if (d.success) {
      if (d.debugMode !== undefined) _aiSetDebugMode(d.debugMode);
      // Вопрос от AI пользователю
      if (d.askUser) {
        _aiShowQuestion(d.askUser);
        return;
      }
      // Если ответ уже пришёл через SSE streaming — _aiStreamBubble уже готов
      // Если нет SSE клиента — добавляем обычно
      // Добавляем ответ только если SSE стриминг не начался
      if (d.reply && !_aiStreamingStarted) {
        _aiAddMessage('assistant', d.reply);
      }
      // Файлы
      if (d.createdFiles?.length) {
        d.createdFiles.forEach(f => _aiQueueOrAddFile(f));
      }
      // Лог инструментов (fallback если SSE не было)
      if (d.toolsUsed?.length && !_aiLiveLogWrap) _aiAddToolLog(d.toolsUsed);
    } else {
      _aiAddMessage('assistant', '⚠️ ' + (d.error || 'Ошибка. Попробуй ещё раз.'));
    }
  } catch {
    if (typing) typing.remove();
    _aiAddMessage('assistant', '⚠️ Нет соединения с сервером.');
  } finally {
    if (!_aiStreamingStarted) {
      _aiFlushPendingFiles();
      _aiDeferFileCards = false;
    }
    if (sendBtn) sendBtn.disabled = false;
    inp.focus();
  }
}

// ── AI Файловая база ────────────────────────────────────────────────────────
let _aiFilePanelOpen = false;
let _aiEditingFile   = null; // { id, name, content }

function toggleAiFilePanel() {
  _aiFilePanelOpen ? closeAiFilePanel() : openAiFilePanel();
}

async function openAiFilePanel() {
  _aiFilePanelOpen = true;
  let panel = $('aiFilePanel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'aiFilePanel';
    panel.style.cssText = `
      position:absolute; right:0; top:0; bottom:0; width:260px;
      background:var(--surface); border-left:1px solid var(--border);
      display:flex; flex-direction:column; z-index:10;
      animation:slideRight .2s cubic-bezier(.16,1,.3,1);`;
    panel.innerHTML = `
      <div style="padding:12px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;flex-shrink:0">
        <span style="font-size:13px;font-weight:700;display:flex;align-items:center;gap:6px">
          <i class="ti ti-files" style="color:var(--accent)"></i> База файлов
        </span>
        <button class="icon-btn sm" onclick="closeAiFilePanel()"><i class="ti ti-x"></i></button>
      </div>
      <div id="aiFilePanelList" style="flex:1;overflow-y:auto;padding:8px"></div>
      <div style="padding:10px;border-top:1px solid var(--border);font-size:11px;color:var(--text3);text-align:center;flex-shrink:0">
        Файлы хранятся 5 ответов
      </div>`;
    const modal = $('aiChatModal')?.querySelector('.modal-card');
    if (modal) { modal.style.position = 'relative'; modal.style.overflow = 'hidden'; modal.appendChild(panel); }
  }
  panel.style.display = 'flex';
  await aiRenderFilePanel();
}

function closeAiFilePanel() {
  _aiFilePanelOpen = false;
  const panel = $('aiFilePanel');
  if (panel) panel.style.display = 'none';
}

async function aiRenderFilePanel() {
  const list = $('aiFilePanelList');
  if (!list) return;
  list.innerHTML = '<div style="text-align:center;padding:16px;color:var(--text3);font-size:12px"><i class="ti ti-loader" style="animation:spin 1s linear infinite"></i></div>';
  try {
    const r = await fetch(`/api/ai-files/${encodeURIComponent(currentUser)}`);
    const d = await r.json();
    const files = d.files || [];
    if (!files.length) {
      list.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text3);font-size:12px"><i class="ti ti-file-off" style="font-size:28px;display:block;margin-bottom:6px;opacity:.3"></i>Нет файлов</div>';
      return;
    }
    list.innerHTML = '';
    files.forEach(f => {
      const ext  = f.name.split('.').pop().toUpperCase();
      const item = document.createElement('div');
      item.style.cssText = 'padding:8px 10px;border-radius:10px;margin-bottom:4px;background:var(--surface2);border:1px solid var(--border);cursor:pointer;transition:background .15s;';
      item.innerHTML = `
        <div style="display:flex;align-items:flex-start;gap:8px">
          <div style="width:32px;height:32px;border-radius:8px;background:var(--accent-dim);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:10px;font-weight:700;color:var(--accent)">${esc(ext.slice(0,4))}</div>
          <div style="flex:1;min-width:0">
            <div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(f.name)}">${esc(f.name)}</div>
            <div style="font-size:11px;color:var(--text3)">${f.size} байт · ещё ${f.ttl} отв.</div>
            ${f.description ? `<div style="font-size:11px;color:var(--text2);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.description)}</div>` : ''}
          </div>
        </div>
        <div style="display:flex;gap:4px;margin-top:6px">
          <a href="/api/ai-file/${encodeURIComponent(currentUser)}/${f.id}" download="${esc(f.name)}"
             style="flex:1;padding:4px 6px;background:var(--accent);color:#fff;border-radius:6px;font-size:11px;text-decoration:none;text-align:center" onclick="event.stopPropagation()">
            <i class="ti ti-download"></i> Скачать
          </a>
          <button onclick="aiEditFile('${f.id}','${esc(f.name).replace(/'/g,'\\\'')}')" style="padding:4px 8px;background:var(--surface3);border:1px solid var(--border);border-radius:6px;font-size:11px;cursor:pointer;color:var(--text)">
            <i class="ti ti-edit"></i>
          </button>
          <button onclick="aiDeleteFile('${f.id}')" style="padding:4px 8px;background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.2);border-radius:6px;font-size:11px;cursor:pointer;color:var(--danger)">
            <i class="ti ti-trash"></i>
          </button>
        </div>`;
      // Preview on hover
      if (f.preview) {
        item.title = f.preview;
      }
      list.appendChild(item);
    });
  } catch (e) {
    list.innerHTML = '<div style="padding:12px;color:var(--danger);font-size:12px">Ошибка загрузки</div>';
  }
  aiRefreshFileBadge();
}

async function aiEditFile(fileId, fileName) {
  // Загружаем содержимое файла
  try {
    const r = await fetch(`/api/ai-file/${encodeURIComponent(currentUser)}/${fileId}`);
    const content = await r.text();

    // Создаём редактор поверх панели
    const ov = $('dialogOverlay');
    const box = $('dialogBox');
    if (!ov || !box) return;

    box.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <h3 style="font-size:15px;font-weight:800;display:flex;align-items:center;gap:8px"><i class="ti ti-file-code" style="color:var(--accent)"></i> Редактировать файл</h3>
        <button class="icon-btn sm" onclick="$('dialogOverlay').classList.remove('open')"><i class="ti ti-x"></i></button>
      </div>
      <div class="field-wrap" style="margin-bottom:10px">
        <i class="ti ti-file field-ico"></i>
        <input id="aiEditName" class="field" type="text" value="${esc(fileName)}" placeholder="Имя файла" maxlength="80"/>
      </div>
      <textarea id="aiEditContent" style="width:100%;height:300px;background:var(--surface3);color:var(--text);border:1.5px solid var(--border);border-radius:12px;padding:12px;font-family:monospace;font-size:12px;outline:none;resize:vertical;line-height:1.5" spellcheck="false">${esc(content)}</textarea>
      <div style="display:flex;gap:8px;margin-top:12px">
        <button class="btn-secondary" style="flex:1" onclick="$('dialogOverlay').classList.remove('open')">Отмена</button>
        <button class="btn-primary" style="flex:2" onclick="aiSaveEdit('${fileId}')"><i class="ti ti-check"></i> Сохранить</button>
      </div>`;

    ov.classList.add('open');
  } catch { toast('Ошибка загрузки файла', 'error'); }
}

async function aiSaveEdit(fileId) {
  const name    = $('aiEditName')?.value?.trim();
  const content = $('aiEditContent')?.value;
  if (!name) { toast('Введите имя файла', 'warning'); return; }
  try {
    const r = await fetch('/api/ai-file-edit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, fileId, content, name })
    });
    const d = await r.json();
    if (d.success) {
      $('dialogOverlay').classList.remove('open');
      toast('Файл сохранён', 'success');
      aiRenderFilePanel();
    } else { toast(d.error || 'Ошибка', 'error'); }
  } catch { toast('Нет соединения', 'error'); }
}

async function aiDeleteFile(fileId) {
  const ok = await dialog({ icon:'ti-trash', iconType:'error', title:'Удалить файл?', msg:'Файл будет удалён из базы AI.', ok:'Удалить', cancel:'Отмена', danger:true });
  if (!ok) return;
  try {
    await fetch('/api/ai-file-delete', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, fileId })
    });
    aiRenderFilePanel();
    toast('Файл удалён', 'info');
  } catch { toast('Ошибка', 'error'); }
}

// в”Ђв”Ђ Debug mode handling в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function _aiSetDebugMode(active) {
  _aiDebugMode = active;
  const indicator = $('aiDebugIndicator');
  if (indicator) {
    indicator.style.display = active ? 'flex' : 'none';
    indicator.innerHTML = active ? '<i class="ti ti-bug" style="font-size:11px"></i> DEBUG' : '';
  }
  const hd = $('aiChatModal')?.querySelector('.modal-hd h2');
  if (hd) {
    hd.innerHTML = active
      ? '<i class="ti ti-robot"></i> Aura AI <span style="font-size:10px;background:var(--danger);color:#fff;padding:2px 7px;border-radius:99px;margin-left:4px">DEBUG</span>'
      : '<i class="ti ti-robot"></i> Aura AI';
  }
}

async function aiClearHistory() {
  try {
    await fetch('/api/ai-clear', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser })
    });
  } catch {}
  _aiAttachment = null;
  _aiUpdateAttachBar();
  const msgs = $('aiMessages');
  if (msgs) msgs.innerHTML = `
    <div class="ai-welcome">
      <i class="ti ti-robot" style="font-size:36px;color:var(--accent);display:block;text-align:center;margin-bottom:8px"></i>
      <p style="text-align:center;color:var(--text2);font-size:14px">История очищена. Чем могу помочь?</p>
    </div>`;
  toast('История очищена', 'info');
}

async function resendEmailVerify() {
  const context = _verifyContext;
  const btn = document.querySelector('#emailVerifyModal .btn-ghost');
  if (!context?.email || !btn || btn.disabled) return;
  btn.disabled = true;
  btn.innerHTML = '<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i>';
  try {
    const r = await fetch('/api/update-recovery-email', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser, email: context.email })
    });
    const d = await r.json();
    if (context !== _verifyContext) return;
    if (r.ok && d.success && d.needsVerify) {
      openEmailVerifyModal(context.email);
      toast('Код отправлен повторно', 'info');
    } else {
      $('evErr').textContent = d.error || 'Не удалось отправить код. Попробуй ещё раз.';
    }
  } catch {
    if (context === _verifyContext) $('evErr').textContent = 'Нет соединения. Попробуй ещё раз.';
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="ti ti-refresh"></i> Отправить снова';
  }
}

function openStab(name) {
  document.querySelectorAll('.mtab').forEach((b,i) => {
    const tabs = ['profile','sound','theme','account'];
    b.classList.toggle('active', tabs[i] === name);
  });
  ['profile','sound','theme','account'].forEach(n => {
    const el = $(`st_${n}`);
    if (el) el.classList.toggle('hidden', n !== name);
  });
}

async function saveProfile() {
  const nick = $('stNickname').value.trim();
  if (!nick) return;
  const r = await fetch('/api/update-profile', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser, nickname: nick, avatar: userData.avatar, theme: userData.theme })
  });
  const d = await r.json();
  if (d.success) {
    userData.nickname = nick;
    updateProfileUI();
    closeSettings();
    toast('Профиль обновлён', 'success');
  }
}

$('avaInput').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  const fd = new FormData();
  fd.append('file', file);
  const r = await fetch('/upload', { method: 'POST', body: fd });
  const d = await r.json();
  if (d.success) {
    userData.avatar = d.url;
    setAvatar($('settingsAvatar'), currentUser, d.url);
    updateProfileUI();
    socket.emit('avatar-updated', { username: currentUser, avatar: d.url });
    toast('Аватар обновлён', 'success');
  }
});

// Sound
async function loadAudioDevices() {
  try {
    await navigator.mediaDevices.getUserMedia({ audio:true }).then(s => s.getTracks().forEach(t => t.stop())).catch(() => {});
    const devs = await navigator.mediaDevices.enumerateDevices();
    const mics = devs.filter(d => d.kind === 'audioinput');
    const spks = devs.filter(d => d.kind === 'audiooutput');
    const savMic = localStorage.getItem('aura_mic') || 'default';
    const savSpk = localStorage.getItem('aura_spk') || 'default';
    const ms = $('micSel'), ss = $('spkSel');
    ms.innerHTML = '<option value="default">По умолчанию</option>';
    mics.forEach(d => { const o = new Option(d.label || `Микрофон`, d.deviceId); if (d.deviceId === savMic) o.selected = true; ms.appendChild(o); });
    if (typeof HTMLMediaElement.prototype.setSinkId === 'function' && spks.length) {
      ss.innerHTML = '<option value="default">По умолчанию</option>';
      spks.forEach(d => { const o = new Option(d.label || `Динамик`, d.deviceId); if (d.deviceId === savSpk) o.selected = true; ss.appendChild(o); });
      $('spkHint').classList.add('hidden');
    } else {
      ss.disabled = true; $('spkHint').classList.remove('hidden');
    }
  } catch {}
}

function saveSoundSettings() {
  localStorage.setItem('aura_mic', $('micSel').value);
  localStorage.setItem('aura_spk', $('spkSel').value);
  Object.values(_vpAudios).forEach(audio => {
    if (audio.setSinkId) audio.setSinkId($('spkSel').value).catch(() => {});
  });
}

function setVolume(v) {
  $('volLabel').textContent = v + '%';
  localStorage.setItem('aura_vol', v);
  document.querySelectorAll('audio, video').forEach(el => { el.volume = v / 100; });
  Object.values(_vpAudios).forEach(audio => { audio.volume = Math.max(0, Math.min(1, Number(v) / 100)); });
}

async function testMic() {
  const out = $('micTestOut');
  out.classList.remove('hidden');
  out.textContent = '🎙️ Говорите (2 сек)…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints() });
    const ctx  = new AudioContext();
    const src  = ctx.createMediaStreamSource(stream);
    const ana  = ctx.createAnalyser();
    src.connect(ana); ana.fftSize = 256;
    const buf = new Uint8Array(ana.frequencyBinCount);
    let max = 0;
    const iv = setInterval(() => { ana.getByteFrequencyData(buf); const avg = buf.reduce((a,b)=>a+b)/buf.length; if (avg > max) max = avg; }, 100);
    setTimeout(() => {
      clearInterval(iv); stream.getTracks().forEach(t=>t.stop()); ctx.close();
      out.textContent = max > 5 ? `✅ Уровень: ${Math.round(max)} / 255` : '⚠️ Звук не обнаружен';
      out.style.color = max > 5 ? 'var(--success)' : 'var(--warn)';
    }, 2000);
  } catch (e) { out.textContent = 'вќЊ ' + e.message; out.style.color = 'var(--danger)'; }
}

// Theme
function setAccent(hex, btn) {
  document.querySelectorAll('.clr').forEach(b => {
    b.classList.remove('active');
    b.innerHTML = '';
  });
  btn.classList.add('active');
  btn.innerHTML = '<i class="ti ti-check"></i>';
  _pendingAccent = hex;
  applyAccent(hex);
}

function selectTheme(t) {
  _pendingTheme = t;
  $('thDark')?.classList.toggle('active', t === 'dark');
  $('thLight')?.classList.toggle('active', t === 'light');
  // Apply instantly вЂ” no separate button needed
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('aura_theme', t);
  userData.theme = t;
  fetch('/api/update-profile', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser, theme: t })
  }).catch(() => {});
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', _pendingTheme);
  applyAccent(_pendingAccent);
  localStorage.setItem('aura_theme', _pendingTheme);
  localStorage.setItem('aura_accent', _pendingAccent);
  userData.theme = _pendingTheme;
  fetch('/api/update-profile', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser, theme: _pendingTheme })
  });
  closeSettings();
  toast('Тема сохранена', 'success');
}

// Account
async function deleteAccount() {
  const ok = await dialog({ icon:'ti-trash', iconType:'error', title:'Удалить аккаунт?', msg:'Все данные будут удалены без восстановления.', ok:'Удалить', cancel:'Отмена', danger:true });
  if (!ok) return;
  await fetch('/api/delete-account', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: currentUser })
  });
  localStorage.clear();
  location.reload();
}


// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
//  CALLS вЂ” WebRTC + Socket.IO (clean rewrite)
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// ICE / TURN — расширенный список серверов для работы за NAT/firewall
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const ICE_SERVERS_STATIC = [
  // ── Приоритет: серверы, доступные из РФ (проверено) ────────────────────
  // Cloudflare TURN-эндпоинт работает и как STUN (UDP 3478 проходит в РФ)
  { urls: 'stun:turn.cloudflare.com:3478' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.cloudflare.com:53' },
  // stun.relay.metered.ca:80 — TCP STUN, проверенно проходит из РФ (TCP-канал для строгих NAT)
  { urls: 'stun:stun.relay.metered.ca:80' },
  // Google STUN — UDP из РФ проходит (TCP заблокирован)
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.l.google.com:5349' },
  { urls: 'stun:stun1.l.google.com:5349' },
  // ── Запасные (другие регионы) ──────────────────────────────────────────
  { urls: 'stun:stun.global.twilio.com:3478' },
  { urls: 'stun:stun.stunprotocol.org:3478' },
  { urls: 'stun:stun.nextcloud.com:443' },
  // openrelay — все транспорты (может быть недоступен из РФ)
  { urls: 'turn:openrelay.metered.ca:80',                username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443',               username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:3478',              username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turns:openrelay.metered.ca:443',              username: 'openrelayproject', credential: 'openrelayproject' },
  // freeturn
  { urls: 'turn:freeturn.net:3478',                      username: 'free', credential: 'free' },
  { urls: 'turn:freeturn.net:5349?transport=tcp',        username: 'free', credential: 'free' },
  { urls: 'turns:freeturn.tel:5349',                     username: 'free', credential: 'free' },
  // numb
  { urls: 'turn:numb.viagenie.ca',                       username: 'webrtc@live.com', credential: 'muazkh' },
  { urls: 'turn:numb.viagenie.ca?transport=tcp',         username: 'webrtc@live.com', credential: 'muazkh' },
  // expressrturn
  { urls: 'turn:turn.anyfirewall.com:443?transport=tcp', username: 'webrtc', credential: 'webrtc' },
  // relay.webwormhole.it
  { urls: 'stun:stun.webwormhole.it:3478' },
  // Additional Google STUN
  { urls: 'stun:stun.services.mozilla.com' },
  { urls: 'stun:stun.sipgate.net' },
  { urls: 'stun:stun.voipstunt.com' },
];

let ICE_SERVERS = ICE_SERVERS_STATIC; // будет обновлён ниже если есть API ключ

// ── Если задан METERED_API_KEY в .env — получаем временные TURN credentials ──
// Для этого в server.js добавьте эндпоинт /api/ice-servers (уже добавлено в server.js)
async function fetchIceServers() {
  try {
    const r = await fetch('/api/ice-servers', { method: 'GET' });
    if (!r.ok) return;
    const data = await r.json();
    if (Array.isArray(data) && data.length > 0) {
      ICE_SERVERS = data;
      console.log('[ICE] Получены динамические TURN серверы:', data.length);
    }
  } catch (e) {
    console.log('[ICE] Используем статичные TURN серверы');
  }
}
// Загружаем ICE серверы при старте (не блокирует UI)
fetchIceServers();

// State
let rtcPeer      = null;
let _callTarget  = null;
let _callRoom    = null; // комната где начался звонок
let _callIsVid   = false;
let _isCaller    = false;
let _inCall      = false;  // true from invite until cleanup
let _connected   = false;  // true once ICE connected
let _muted       = false;
let _screenSharing = false;
let screenStream = null;
let _partnerSharing = false; // партнёр тоже шарит экран
let _groupCall   = false;   // true if in a group call
let _groupMembers = [];      // members in group call
let _callGroupName = null;
let _botSilentCall = false;
let _pendingBotCall = null;
let _groupBotMembers = new Set();
let _groupBotTargets = [];
let _botSpeechRec = null;
let _botSpeechRestartTimer = null;
let _lastBotSpeech = { text: '', at: 0 };
let _botSpeechDebounceTimer = null;
let _botSpeechDraft = '';
let groupPeers   = new Map(); // member -> RTCPeerConnection

// DOM
let callModal, callAva, callNm, callSt, callAct;
function initCallDOM() {
  callModal = $('callModal');
  callAva   = $('callAvatar');
  callNm    = $('callName');
  callSt    = $('callStatus');
  callAct   = $('callActions');
}

// в”Ђв”Ђ HELPERS в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function callTarget() {
  if (!currentRoom) return null;
  if (currentRoom.startsWith('private:')) {
    return currentRoom.split(':').slice(1).find(p => p !== currentUser) || null;
  }
  if (currentRoom.startsWith('group:')) {
    const g = groups.find(g => g.id === currentRoom.replace('group:', ''));
    if (!g) return null;
    return { type: 'group', groupId: g.id, name: g.name, members: g.members.filter(m => m !== currentUser) };
  }
  return null;
}

let _ringCtx = null, _ringInterval = null;
function ringBeep() {
  try {
    _ringCtx = new AudioContext();
    const beep = () => {
      if (!_ringCtx) return;
      const o = _ringCtx.createOscillator();
      const g = _ringCtx.createGain();
      o.connect(g); g.connect(_ringCtx.destination);
      o.frequency.value = 480;
      g.gain.setValueAtTime(0.2, _ringCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, _ringCtx.currentTime + 0.4);
      o.start(_ringCtx.currentTime);
      o.stop(_ringCtx.currentTime + 0.4);
    };
    beep();
    _ringInterval = setInterval(beep, 1600);
  } catch {}
}
function stopRing() {
  clearInterval(_ringInterval); _ringInterval = null;
  try { _ringCtx?.close(); } catch {}
  _ringCtx = null;
}

// в”Ђв”Ђ OUTGOING в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// USER PROFILE MODAL
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// GROUP PROFILE MODAL
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
function openGroupProfile(g) {
  let modal = document.getElementById('groupProfileModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'groupProfileModal';
    modal.className = 'user-profile-modal-bg';
    modal.onclick = (e) => { if (e.target === modal) closeGroupProfile(); };
    document.body.appendChild(modal);
  }

  // Collect media from ALL messages in this group
  const msgs = document.getElementById('messages');
  const images = [], videos = [], files = [];
  if (msgs) {
    msgs.querySelectorAll('.msg-row').forEach(row => {
      row.querySelectorAll('.msg-img').forEach(img => {
        if (img.src) images.push(img.src);
      });
      row.querySelectorAll('.msg-video, .msg-square').forEach(v => {
        const src = v.src || v.getAttribute('src');
        if (src && !src.startsWith('blob:') && src !== window.location.href) videos.push(src);
      });
      row.querySelectorAll('.msg-file').forEach(a => {
        const name = a.querySelector('.msg-file-name')?.textContent || 'Файл';
        if (a.href) files.push({ href: a.href, name });
      });
    });
  }

  const members = g.members || [];
  const membersHtml = `
    <div class="upm-members-list">
      ${members.map(m => {
        const mNick = userNicknames[m] || m;
        const mAv   = userAvatars[m];
        const mOn   = onlineUsersSet.has(m);
        const avEl  = mAv
          ? `<div class="upm-member-ava" style="background-image:url('${mAv}');background-size:cover;background-position:center;cursor:pointer" onclick="viewMedia('${mAv}','image')"></div>`
          : `<div class="upm-member-ava" style="background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-weight:700;color:#fff;font-size:15px">${mNick[0].toUpperCase()}</div>`;
        return `<div class="upm-member-row">
          <div style="position:relative;flex-shrink:0">
            ${avEl}
            <span class="upm-member-dot ${mOn ? 'upm-member-dot-on' : ''}"></span>
          </div>
          <div class="upm-member-info">
            <div class="upm-member-name">${esc(mNick)}</div>
            <div class="upm-member-status">${mOn ? 'В сети' : 'Не в сети'}</div>
          </div>
          ${m === g.creator ? '<span class="upm-creator-badge">создатель</span>' : ''}
        </div>`;
      }).join('')}
    </div>`;

  const imgGrid = images.length
    ? `<div class="upm-media-grid">${images.map(src =>
        `<div class="upm-media-item" onclick="viewMedia('${src.replace(/'/g,'')}','image')"><img src="${src}" loading="lazy"></div>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-photo-off"></i><span>Нет фото</span></div>`;

  const vidGrid = videos.length
    ? `<div class="upm-media-grid">${videos.map(src =>
        `<div class="upm-media-item upm-vid" onclick="viewMedia('${src.replace(/'/g,'')}','video')">
          <video src="${src}" muted preload="metadata"></video>
          <div class="upm-play-ico"><i class="ti ti-player-play-filled"></i></div>
        </div>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-video-off"></i><span>Нет видео</span></div>`;

  const fileList = files.length
    ? `<div class="upm-file-list">${files.map(f =>
        `<a class="upm-file-row" href="${f.href}" target="_blank" download>
          <i class="ti ti-file"></i>
          <span class="upm-file-name">${esc(f.name)}</span>
          <i class="ti ti-download" style="margin-left:auto;color:var(--text3)"></i>
        </a>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-files-off"></i><span>Нет файлов</span></div>`;

  const canEdit = g.creator === currentUser;
  const activeTab = modal.classList.contains('open') && modal.dataset.groupId === g.id
    ? modal.querySelector('.upm-tab.active')?.dataset.pane : null;
  const scrollTop = modal.firstElementChild?.scrollTop || 0;
  modal.dataset.groupId = g.id;
  modal.innerHTML = `
    <div class="user-profile-modal" role="dialog" aria-modal="true" aria-labelledby="ugm-title">
      <button class="upm-close" aria-label="Закрыть" onclick="closeGroupProfile()"><i class="ti ti-x"></i></button>
      <div class="upm-group-photo">
        ${g.avatar ? '<button class="upm-avatar" aria-label="Открыть фото группы"></button>'
          : '<div class="upm-avatar"><i class="ti ti-users"></i></div>'}
        ${canEdit ? `<button class="ava-cam upm-camera" title="Изменить фото группы" aria-label="Изменить фото группы">
          <i class="ti ti-camera"></i></button>` : ''}
      </div>
      <div class="upm-group-title">
        <div id="ugm-title" class="upm-name">${escapeHtml(g.name || 'Группа')}</div>
        ${canEdit ? `<button class="upm-edit-name" title="Изменить название группы" aria-label="Изменить название группы">
          <i class="ti ti-pencil"></i></button>` : ''}
      </div>
      <div class="upm-username">${groupMemberCount(members.length)}</div>
      ${canEdit ? `
      <button class="upm-delete-chat-btn upm-clear">
        <i class="ti ti-trash"></i> Очистить историю группы
      </button>` : ''}

      <div class="upm-tabs">
        <button class="upm-tab active" data-pane="ugm-members"><i class="ti ti-users"></i> Участники</button>
        <button class="upm-tab" data-pane="ugm-photos"><i class="ti ti-photo"></i> Фото</button>
        <button class="upm-tab" data-pane="ugm-videos"><i class="ti ti-video"></i> Видео</button>
        <button class="upm-tab" data-pane="ugm-files"><i class="ti ti-files"></i> Файлы</button>
      </div>
      <div id="ugm-members" class="upm-pane">
        ${canEdit ? `<button class="upm-add" aria-expanded="false" aria-controls="ugm-invite">
          <i class="ti ti-user-plus"></i> Добавить участника
        </button>
        <form id="ugm-invite" hidden></form>` : ''}
        ${membersHtml}
      </div>
      <div id="ugm-photos" class="upm-pane" style="display:none">${imgGrid}</div>
      <div id="ugm-videos" class="upm-pane" style="display:none">${vidGrid}</div>
      <div id="ugm-files" class="upm-pane" style="display:none">${fileList}</div>
      <button class="upm-delete-chat-btn upm-leave"><i class="ti ti-logout"></i> Покинуть группу</button>
    </div>`;

  if (g.avatar) {
    const avatar = modal.querySelector('.upm-avatar');
    setAvatar(avatar, g.name, g.avatar);
    avatar.onclick = () => viewMedia(g.avatar, 'image');
  }
  if (canEdit) {
    modal.querySelector('.upm-camera').onclick = () => openGroupEdit(g.id, 'photo');
    modal.querySelector('.upm-edit-name').onclick = () => openGroupEdit(g.id, 'name');
    modal.querySelector('.upm-clear').onclick = () => confirmClearGroup(g.id, g.name);
    modal.querySelector('.upm-add').onclick = event => toggleGroupInvite(event.currentTarget, g);
  }
  modal.querySelector('.upm-leave').onclick = event => confirmLeaveGroup(event.currentTarget, g);
  modal.querySelectorAll('.upm-tab').forEach(tab => {
    tab.onclick = () => upmGTab(tab, tab.dataset.pane);
    if (tab.dataset.pane === activeTab) tab.click();
  });
  modal.classList.add('open');
  if (activeTab) modal.firstElementChild.scrollTop = scrollTop;
}

function toggleGroupInvite(button, group) {
  const form = $('ugm-invite');
  form.hidden = !form.hidden;
  button.setAttribute('aria-expanded', String(!form.hidden));
  if (form.hidden) return;

  const available = friends.filter(friend => friend !== currentUser && !(group.members || []).includes(friend));
  if (!available.length) {
    form.textContent = 'Нет друзей, которых можно добавить';
    return;
  }
  form.innerHTML = `
    <select class="field" aria-label="Выберите друга" required>
      <option value="" disabled selected>Выберите друга</option>
    </select>
    <button class="btn-primary" type="submit">Добавить</button>`;
  const select = form.querySelector('select');
  for (const friend of available) {
    const nick = userNicknames[friend];
    select.add(new Option(nick && nick !== friend ? `${nick} (@${friend})` : friend, friend));
  }
  select.focus();
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    if (submit.disabled || !select.value) return;
    submit.disabled = button.disabled = true;
    try {
      await updateGroup({ groupId: group.id, addMember: select.value });
      toast('Участник добавлен', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      submit.disabled = button.disabled = false;
    }
  };
}

async function confirmLeaveGroup(button, group) {
  const successor = (group.members || []).find(member => member !== currentUser && !isHumanBotUser(member));
  let msg = `Вы перестанете получать сообщения из группы «${group.name}».`;
  if (!successor) {
    msg = 'После вашего выхода группа закроется, а история станет недоступна.';
  } else if (group.creator === currentUser) {
    msg += ` Права создателя перейдут к @${successor}.`;
  }
  const confirmed = await dialog({
    icon: 'ti-logout', iconType: 'error', title: 'Покинуть группу?',
    msg: escapeHtml(msg), ok: 'Покинуть', cancel: 'Отмена', danger: true
  });
  if (!confirmed || !button.isConnected) return;
  button.disabled = true;
  try {
    const response = await fetch('/api/leave-group', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId: group.id })
    });
    const data = await response.json();
    if (data.success) removeGroup({ groupId: group.id, left: true });
    else toast(data.error || 'Не удалось покинуть группу', 'error');
  } catch {
    toast('Ошибка соединения', 'error');
  } finally {
    button.disabled = false;
  }
}

async function confirmClearGroup(groupId, groupName) {
  closeGroupProfile();
  const ok = await dialog({
    icon: 'ti-trash', iconType: 'error',
    title: 'Очистить историю группы?',
    msg: `Все сообщения в группе «${esc(groupName)}» будут удалены у всех участников. Это действие нельзя отменить.`,
    ok: 'Очистить', cancel: 'Отмена', danger: true
  });
  if (!ok) return;
  try {
    const r = await fetch('/api/clear-group', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId, username: currentUser })
    });
    const d = await r.json();
    if (!d.success) toast(d.error || 'Ошибка', 'error');
    else toast('История группы очищена', 'success', 2500);
  } catch { toast('Ошибка соединения', 'error'); }
}

function closeGroupProfile() {
  document.getElementById('groupProfileModal')?.classList.remove('open');
}

function upmGTab(btn, paneId) {
  const modal = btn.closest('.user-profile-modal');
  modal.querySelectorAll('.upm-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  modal.querySelectorAll('.upm-pane').forEach(p => p.style.display = 'none');
  document.getElementById(paneId).style.display = '';
}


async function confirmDeleteChat() {
  const ok = await dialog({
    icon: 'ti-trash', iconType: 'error',
    title: 'Вы точно хотите удалить всю переписку?',
    msg: 'Переписка удалится только у вас. Это действие нельзя будет отменить.',
    ok: 'Удалить', cancel: 'Отмена', danger: true
  });
  if (!ok) return;

  // Скрываем все сообщения локально
  const msgs = document.getElementById('messages');
  if (msgs) {
    const ids = [...msgs.querySelectorAll('[data-id]')].map(r => r.dataset.id);
    try {
      const key = 'aura_hidden:' + (currentRoom || 'all');
      const hidden = JSON.parse(localStorage.getItem(key) || '[]');
      const newHidden = [...new Set([...hidden, ...ids])].slice(-2000);
      localStorage.setItem(key, JSON.stringify(newHidden));
    } catch {}
    msgs.innerHTML = '';
    _lastMsgDate = null; // сбрасываем дату чтобы следующее сообщение получило разделитель
    if (msgsEmpty) msgsEmpty.style.display = '';
  }
  toast('Переписка удалена у вас', 'success', 2500);
}

function openUserProfile(username) {
  const nick = userNicknames[username] || username;
  const av   = userAvatars[username];
  const isOn = onlineUsersSet.has(username);

  let modal = document.getElementById('userProfileModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'userProfileModal';
    modal.className = 'user-profile-modal-bg';
    modal.onclick = (e) => { if (e.target === modal) modal.classList.remove('open'); };
    document.body.appendChild(modal);
  }

  // Собираем медиа ОБОИХ сторон из DOM
  const msgs = document.getElementById('messages');
  const images = [], videos = [], files = [];
  if (msgs) {
    // Все строки (own + not own)
    msgs.querySelectorAll('.msg-row').forEach(row => {
      // Фото
      row.querySelectorAll('.msg-img').forEach(img => {
        if (img.src) images.push(img.src);
      });
      // Видео (обычное + квадратное)
      row.querySelectorAll('.msg-video, .msg-square').forEach(v => {
        const src = v.src || v.getAttribute('src');
        if (src && !src.startsWith('blob:') && src !== window.location.href) videos.push(src);
      });
      // Файлы
      row.querySelectorAll('.msg-file').forEach(a => {
        const name = a.querySelector('.msg-file-name')?.textContent || 'Файл';
        if (a.href) files.push({ href: a.href, name });
      });
    });
  }

  const imgGrid = images.length
    ? `<div class="upm-media-grid">${images.map(src =>
        `<div class="upm-media-item" onclick="viewMedia('${src.replace(/'/g,'')}','image')">
          <img src="${src}" loading="lazy">
        </div>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-photo-off"></i><span>Нет фото</span></div>`;

  const vidGrid = videos.length
    ? `<div class="upm-media-grid">${videos.map(src =>
        `<div class="upm-media-item upm-vid" onclick="viewMedia('${src.replace(/'/g,'')}','video')">
          <video src="${src}" muted preload="metadata"></video>
          <div class="upm-play-ico"><i class="ti ti-player-play-filled"></i></div>
        </div>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-video-off"></i><span>Нет видео</span></div>`;

  const fileList = files.length
    ? `<div class="upm-file-list">${files.map(f =>
        `<a class="upm-file-row" href="${f.href}" target="_blank" download>
          <i class="ti ti-file"></i>
          <span class="upm-file-name">${esc(f.name)}</span>
          <i class="ti ti-download" style="margin-left:auto;color:var(--text3)"></i>
        </a>`).join('')}</div>`
    : `<div class="upm-empty"><i class="ti ti-files-off"></i><span>Нет файлов</span></div>`;

  const avHtml = av
    ? `<div class="upm-avatar" style="background-image:url('${av}');background-size:cover;background-position:center;cursor:pointer" onclick="viewMedia('${av}','image')"></div>`
    : `<div class="upm-avatar" style="background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:700;color:#fff">${nick[0].toUpperCase()}</div>`;

  modal.innerHTML = `
    <div class="user-profile-modal">
      <button class="upm-close" onclick="document.getElementById('userProfileModal').classList.remove('open')">
        <i class="ti ti-x"></i>
      </button>
      ${avHtml}
      <div class="upm-name">${esc(nick)}</div>
      <div class="upm-username">@${esc(username)}</div>
      <div class="upm-status ${isOn ? 'upm-online' : ''}">${isOn ? '● В сети' : '● Не в сети'}</div>
      <button class="upm-delete-chat-btn" onclick="confirmDeleteChat()">
        <i class="ti ti-trash"></i> Удалить переписку
      </button>
      <div class="upm-tabs">
        <button class="upm-tab active" onclick="upmTab(this,'upm-photos')"><i class="ti ti-photo"></i> Фото</button>
        <button class="upm-tab" onclick="upmTab(this,'upm-videos')"><i class="ti ti-video"></i> Видео</button>
        <button class="upm-tab" onclick="upmTab(this,'upm-files')"><i class="ti ti-files"></i> Файлы</button>
      </div>
      <div id="upm-photos" class="upm-pane">${imgGrid}</div>
      <div id="upm-videos" class="upm-pane" style="display:none">${vidGrid}</div>
      <div id="upm-files"  class="upm-pane" style="display:none">${fileList}</div>
    </div>`;

  modal.classList.add('open');
}

function upmTab(btn, paneId) {
  btn.closest('.user-profile-modal').querySelectorAll('.upm-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  btn.closest('.user-profile-modal').querySelectorAll('.upm-pane').forEach(p => p.style.display = 'none');
  document.getElementById(paneId).style.display = '';
}

// ── Wake Lock: не даём устройству спать во время звонка ─────────────────
let _wakeLock = null;
async function _acquireWakeLock() {
  try {
    if ('wakeLock' in navigator && !_wakeLock) {
      _wakeLock = await navigator.wakeLock.request('screen');
      _wakeLock.addEventListener('release', () => { _wakeLock = null; });
    }
  } catch(e) { /* не поддерживается — игнорируем */ }
}
function _releaseWakeLock() {
  if (_wakeLock) { _wakeLock.release(); _wakeLock = null; }
}


// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// CALL SOUNDS — Web Audio API (без файлов)
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// в”Ђв”Ђ Audio system в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
let _audioCtx = null;
let _audioReady = false;

function _getAudioCtx() {
  if (!_audioCtx) {
    _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return _audioCtx;
}

// Прогреваем AudioContext при первом касании/клике — убирает задержку
function _warmAudio() {
  if (_audioReady) return;
  try {
    const ctx = _getAudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => { _audioReady = true; });
    } else {
      _audioReady = true;
    }
    // Тихий пустой буфер — активирует контекст
    const buf = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start(0);
  } catch {}
}
// Вешаем на первое взаимодействие
['touchstart','mousedown','keydown'].forEach(ev =>
  document.addEventListener(ev, _warmAudio, { once: true, passive: true })
);


// в”Ђв”Ђ Custom notification sound в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
let _notifAudio = null; // кастомный Audio объект

function _loadNotifSound() {
  const data = localStorage.getItem('aura_notif_sound');
  if (data) {
    _notifAudio = new Audio(data);
    _notifAudio.volume = 1.0;
  } else {
    _notifAudio = null;
  }
}
_loadNotifSound(); // загружаем при старте

function uploadNotifSound(input) {
  const file = input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast('Файл слишком большой (макс 2 МБ)', 'error'); return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      localStorage.setItem('aura_notif_sound', e.target.result);
      _loadNotifSound();
      // Обновляем UI
      const nameEl = document.getElementById('notifSoundName');
      const resetBtn = document.getElementById('notifSoundResetBtn');
      if (nameEl) nameEl.textContent = file.name;
      if (resetBtn) resetBtn.style.display = '';
      toast('Звук уведомления загружен', 'success', 2000);
    } catch(err) {
      toast('Не удалось сохранить звук (возможно недостаточно места)', 'error');
    }
  };
  reader.readAsDataURL(file);
  input.value = ''; // сброс input чтобы можно было загрузить тот же файл
}

function resetNotifSound() {
  localStorage.removeItem('aura_notif_sound');
  _loadNotifSound();
  const nameEl = document.getElementById('notifSoundName');
  const resetBtn = document.getElementById('notifSoundResetBtn');
  if (nameEl) nameEl.textContent = 'Стандартный звук';
  if (resetBtn) resetBtn.style.display = 'none';
  toast('Стандартный звук восстановлен', 'info', 1500);
}

function previewNotifSound() {
  playNotifSound();
}

function playNotifSound() {
  if (_notifAudio) {
    // Воспроизводим кастомный звук
    _notifAudio.currentTime = 0;
    _notifAudio.play().catch(() => {
      // Если не удалось — падаем на стандартный
      playCallSound('message');
    });
  } else {
    playCallSound('message');
  }
}

function playCallSound(type) {
  try {
    const ctx = _getAudioCtx();
    // Если suspended — resume и играем через 50мс (минимальная задержка)
    const doPlay = () => {
      const now = ctx.currentTime;
      // Компрессор для громкости и чёткости
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 6;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.1;
      comp.connect(ctx.destination);

      const tone = (freq, t, dur, vol, type = 'sine') => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(comp);
        o.type = type;
        o.frequency.value = freq;
        g.gain.setValueAtTime(0, now + t);
        g.gain.linearRampToValueAtTime(vol, now + t + 0.008); // быстрая атака
        g.gain.setValueAtTime(vol, now + t + dur * 0.7);
        g.gain.linearRampToValueAtTime(0, now + t + dur);
        o.start(now + t);
        o.stop(now + t + dur + 0.01);
      };

      if (type === 'message') {
        // Telegram-style: два быстрых тона, громко и чётко
        tone(1318, 0,     0.07, 0.55, 'sine'); // E6
        tone(1047, 0.075, 0.10, 0.45, 'sine'); // C6
      } else if (type === 'connect') {
        // Три восходящих тона — подключение
        tone(523, 0,    0.09, 0.4); // C5
        tone(659, 0.1,  0.09, 0.4); // E5
        tone(784, 0.2,  0.13, 0.5); // G5
      } else if (type === 'end') {
        // Два нисходящих — завершение
        tone(523, 0,    0.10, 0.4); // C5
        tone(392, 0.12, 0.16, 0.35); // G4
      }
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(doPlay);
    } else {
      doPlay();
    }
  } catch(e) {}
}

async function startCall(isVid) {
  const target = callTarget();
  if (!target) { toast('Открой чат для звонка', 'warning'); return; }
  if (_inCall)  { toast('Звонок уже идёт', 'warning'); return; }
  if (typeof target === 'string' && isHumanBotUser(target)) {
    _callTarget = target;
    _callRoom = currentRoom;
    _callIsVid = false;
    _isCaller = true;
    _inCall = true;
    _connected = false;
    _groupCall = false;
    _groupMembers = [];
    _botSilentCall = true;
    socket.emit('call-invite', { to: target, from: currentUser, isVid: false, room: currentRoom, botSilent: true });
    _showOutgoingUI(target, false);
    _callAutoTimeout = setTimeout(() => {
      if (_inCall && !_connected) {
        toast('Нет ответа', 'info', 3000);
        endCall();
      }
    }, 45000);
    return;
  }

  const vidConstraints = isVid ? {
    width:       { ideal: 1280, max: 1920 },
    height:      { ideal: 720,  max: 1080 },
    frameRate:   { ideal: 30,   max: 60   },
    facingMode:  'user',
  } : false;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints(), video: vidConstraints });
    localStream  = stream;
    _callIsVid   = isVid;
    _isCaller    = true;
    _inCall      = true;
    _connected   = false;

    if (typeof target === 'object' && target.type === 'group') {
      // GROUP CALL
      _groupCall = true;
      _groupBotTargets = (target.members || []).filter(m => isHumanBotUser(m));
      _groupMembers = (target.members || []).filter(m => !isHumanBotUser(m));
      _callTarget = target.name;
      _callGroupName = target.name;
      if (_groupMembers.length === 0 && _groupBotTargets.length === 0) { toast('В группе нет участников', 'warning'); _cleanup(); return; }
      // Create peer connections for each member
      _showGroupCallUI(target.name, target.members);
      ringBeep(); // гудок у звонящего в группе
      // Initiate call with each member sequentially
      for (const member of target.members) {
        if (isHumanBotUser(member)) {
          const gid = currentRoom?.startsWith('group:') ? currentRoom.replace('group:', '') : null;
          socket.emit('call-invite', { to: member, from: currentUser, isVid: false, groupId: gid, room: currentRoom, botSilent: true });
        } else {
          await _initiateGroupPeer(member);
        }
      }
    } else {
      // PRIVATE CALL
      _callTarget  = target;
      _callRoom    = currentRoom; // запоминаем комнату где начался звонок
      _groupCall = false;
      _groupMembers = [];
      socket.emit('call-invite', { to: target, from: currentUser, isVid });
      _showOutgoingUI(target, isVid);
      // Авто-сброс через 60 секунд если нет ответа
      _callAutoTimeout = setTimeout(() => {
        if (_inCall && !_connected) {
          toast('Нет ответа', 'info', 3000);
          endCall();
        }
      }, 60000);
    }
  } catch(err) {
    toast('Нет доступа к ' + (isVid ? 'камере/микрофону' : 'микрофону'), 'error');
  }
}

async function _initiateGroupPeer(member) {
  if (isHumanBotUser(member)) {
    const gid = currentRoom?.startsWith('group:') ? currentRoom.replace('group:', '') : (_callRoom?.replace('group:', '') || null);
    socket.emit('call-invite', { to: member, from: currentUser, isVid: false, groupId: gid, room: currentRoom || _callRoom, botSilent: true });
    return;
  }
  if (!localStream) return;
  const pc = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    iceTransportPolicy: 'all',       // пробуем все пути включая TURN
    iceCandidatePoolSize: 10,        // больше кандидатов = быстрее соединение
    bundlePolicy: 'max-bundle',      // объединяем аудио+видео в один поток
    rtcpMuxPolicy: 'require',        // экономим порты
    iceCandidatePoolSize: 10,
    sdpSemantics: 'unified-plan',
  });
  groupPeers.set(member, pc);

  localStream.getTracks().forEach(t => pc.addTrack(t, localStream));

  pc.onicecandidate = ({ candidate }) => {
    if (candidate) socket.emit('call-ice', { to: member, from: currentUser, candidate });
  };

  const remoteStream = new MediaStream();
  pc.ontrack = ({ track, streams }) => {
    const existing = remoteStream.getTracks().find(t => t.kind === track.kind);
    if (existing) remoteStream.removeTrack(existing);
    remoteStream.addTrack(track);
    _addGroupParticipantStream(member, remoteStream);
  };

  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if (st === 'connected') {
      // Первый участник принял — останавливаем гудок
      stopRing();
      playCallSound('connect');
    } else if (st === 'closed') {
      groupPeers.delete(member);
      _updateGroupCallStatus();
    }
    // 'failed' — не удаляем сразу, даём шанс ICE restart
  };

  let _groupIceRestarts = 0;
  pc.oniceconnectionstatechange = () => {
    const st = pc.iceConnectionState;
    if (st === 'disconnected') {
      setTimeout(() => {
        if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
          pc.restartIce?.();
        }
      }, 4000);
    }
    if (st === 'failed') {
      _groupIceRestarts++;
      if (_groupIceRestarts <= 2) {
        pc.restartIce?.();
      } else {
        // Участник недостижим — убираем его плитку
        groupPeers.delete(member);
        document.querySelector(`[data-participant="${member}"]`)?.remove();
        _updateGroupCallStatus();
        if (!_groupCallHasTargets()) endCall();
      }
    }
  };

  // Передаём groupId чтобы получатель знал что это групповой звонок
  const gid = currentRoom?.startsWith('group:') ? currentRoom.replace('group:', '') : null;
  socket.emit('call-invite', { to: member, from: currentUser, isVid: _callIsVid, groupId: gid });
}

function _addGroupParticipantStream(member, remoteStream) {
  const grid = document.getElementById('gcwGrid');
  if (!grid) return;
  _addGroupParticipantTile(grid, member, remoteStream, false);
  // Обновляем число колонок
  const count = grid.querySelectorAll('.gp-tile').length;
  _updateGcwGrid(count);
  _updateGroupCallStatus();
}

function _updateGroupCallStatus() {
  const connectedCount = Array.from(groupPeers.values()).filter(pc => pc.connectionState === 'connected').length;
  const totalCount = _groupMembers.length;
  const botCount = _groupBotMembers.size;
  const statusEl = document.getElementById('gcStatus');
  if (statusEl) {
    if (connectedCount === 0 && botCount === 0) statusEl.textContent = 'Соединение...';
    else {
      const current = connectedCount + botCount + 1;
      const total = totalCount + botCount + 1;
      statusEl.textContent = `${current} участник${current !== total ? ` из ${total}` : ''}`;
    }
  }
}

function _hasBotCallContext() {
  return !!(_botSilentCall || (_groupCall && _groupBotMembers.size > 0));
}

function _groupCallHasTargets() {
  return groupPeers.size > 0 || _groupMembers.length > 0 || _groupBotMembers.size > 0 || _groupBotTargets.length > 0;
}

function _closeGroupParticipant(from, ended = false) {
  if (!from) return;
  const pc = groupPeers.get(from);
  if (pc) {
    try { pc.close(); } catch {}
    groupPeers.delete(from);
  }
  document.querySelector(`[data-participant="${from}"]`)?.remove();
  _groupBotMembers.delete(from);
  _groupBotTargets = _groupBotTargets.filter(m => m !== from);
  _groupMembers = _groupMembers.filter(m => m !== from);
  if (_callTarget === from) _callTarget = null;
  if (ended && _groupCall && !_groupCallHasTargets()) {
    _cleanup();
    return;
  }
  const grid = document.getElementById('gcwGrid');
  if (grid) _updateGcwGrid(grid.querySelectorAll('.gp-tile').length);
  _updateGroupCallStatus();
}

function _normalizeBotSpeechTranscript(text) {
  return String(text || '')
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\b(эм|кхм|ээ+|мм+)\b/gi, ' ')
    .replace(/\b(\S+)(?:\s+\1){2,}\b/gi, '$1')
    .replace(/\s+([?!.,:;])/g, '$1')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

function _emitBotHeardTranscript(text, final = true, alternatives = []) {
  const clean = _normalizeBotSpeechTranscript(text);
  if (clean.length < 2) return;
  if (_lastBotSpeech.text === clean && (Date.now() - _lastBotSpeech.at) < 1800) return;
  _lastBotSpeech = { text: clean, at: Date.now() };
  socket.emit('human-bot-heard', {
    room: _callRoom || currentRoom,
    text: clean,
    final: !!final,
    alternatives: (alternatives || []).map(_normalizeBotSpeechTranscript).filter(Boolean).slice(0, 3)
  });
}

function _queueBotHeardTranscript(text, final = false, alternatives = []) {
  const clean = _normalizeBotSpeechTranscript(text);
  if (clean.length < (final ? 2 : 5)) return;
  _botSpeechDraft = clean;
  if (_botSpeechDebounceTimer) {
    clearTimeout(_botSpeechDebounceTimer);
    _botSpeechDebounceTimer = null;
  }
  const waitMs = final ? 0 : (clean.length < 18 ? 120 : 220);
  _botSpeechDebounceTimer = setTimeout(() => {
    if (!final && _botSpeechDraft !== clean) return;
    _emitBotHeardTranscript(clean, final, alternatives);
  }, waitMs);
}

function stopBotSpeechRecognition() {
  if (_botSpeechRestartTimer) {
    clearTimeout(_botSpeechRestartTimer);
    _botSpeechRestartTimer = null;
  }
  if (_botSpeechDebounceTimer) {
    clearTimeout(_botSpeechDebounceTimer);
    _botSpeechDebounceTimer = null;
  }
  _botSpeechDraft = '';
  if (_botSpeechRec) {
    try { _botSpeechRec.onend = null; } catch {}
    try { _botSpeechRec.stop(); } catch {}
    _botSpeechRec = null;
  }
}

function startBotSpeechRecognition() {
  if (!_hasBotCallContext()) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || _botSpeechRec) return;
  try {
    const rec = new SR();
    rec.lang = 'ru-RU';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        const best = r[0]?.transcript || '';
        const alternatives = Array.from(r).map(x => x?.transcript || '').filter(Boolean);
        if (r.isFinal) _queueBotHeardTranscript(best, true, alternatives);
        else _queueBotHeardTranscript(best, false, alternatives);
      }
    };
    rec.onerror = () => {};
    rec.onend = () => {
      _botSpeechRec = null;
      if (_hasBotCallContext()) {
        _botSpeechRestartTimer = setTimeout(() => startBotSpeechRecognition(), 250);
      }
    };
    rec.start();
    _botSpeechRec = rec;
  } catch {}
}

let _gcwTimer = null; // таймер длительности звонка
let _gcwStartTime = null;

function _gcwFormatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function _showGroupCallUI(groupName, members) {
  document.querySelectorAll('.group-call-win').forEach(w => { if(w._timer) clearInterval(w._timer); w.remove(); });
  _groupBotMembers = new Set();

  const win = document.createElement('div');
  win.className = 'group-call-win gcw-compact';
  win.id = 'groupCallWin';

  // Выводим самого пользователя + участников
  const allMembers = [currentUser, ...members];

  win.innerHTML = `
    <div class="gcw-bg" id="gcwBg"></div>
    <div class="gcw-top">
      <div class="gcw-handle" aria-hidden="true"></div>
      <div class="gcw-headline">
        <div class="gcw-title-wrap">
          <div class="gcw-group-name">${esc(groupName)}</div>
          <div class="gcw-status" id="gcStatus">соединение...</div>
        </div>
        <div class="gcw-meta">
          <div class="gcw-timer" id="gcwTimer">00:00</div>
        </div>
      </div>
    </div>
    <div class="gcw-grid gp-grid" id="gcwGrid"></div>
    <div class="gcw-bottom">
      <div class="gcw-controls">
        <button class="gcw-btn gcw-mute" id="gcwMuteBtn" onclick="toggleGroupMute()" title="Микрофон">
          <i class="ti ti-microphone"></i>
        </button>
        ${_callIsVid ? `<button class="gcw-btn gcw-vid" id="gcwVidBtn" onclick="toggleGroupCamera()" title="Камера">
          <i class="ti ti-video"></i>
        </button>` : ''}
        <button class="gcw-btn gcw-flip" onclick="flipGroupCamera()" title="Перевернуть камеру" style="${_callIsVid?'':'display:none'}">
          <i class="ti ti-rotate"></i>
        </button>
        <button class="gcw-btn gcw-screen" id="gcwScreenBtn" onclick="toggleGroupScreenShare()" title="Демонстрация экрана">
          <i class="ti ti-screen-share"></i>
        </button>
        <button class="gcw-btn gcw-end" onclick="endCall()" title="Завершить">
          <i class="ti ti-phone-off"></i>
        </button>
      </div>
    </div>`;

  document.body.appendChild(win);

  // Добавляем плитку для себя
  _addGroupParticipantTile(win.querySelector('#gcwGrid'), currentUser, localStream, true);

  // Обновляем сетку по числу участников
  _updateGcwGrid(allMembers.length);

  // Таймер звонка
  _muted = false; // сбрасываем состояние микрофона при новом звонке
  _gcwStartTime = Date.now();
  _gcwTimer = setInterval(() => {
    const el = document.getElementById('gcwTimer');
    if (el) el.textContent = _gcwFormatTime(Math.floor((Date.now() - _gcwStartTime) / 1000));
  }, 1000);
  win._timer = _gcwTimer;
  makeDraggable(win);
  _setupGroupWinLongPress(win);
}

function _updateGcwGrid(count) {
  const win = document.getElementById('groupCallWin');
  if (!win) return;
  const cols = count <= 1 ? 1 : count <= 2 ? 2 : count <= 4 ? 2 : 3;
  win.querySelector('#gcwGrid')?.style.setProperty('--gp-cols', cols) ||
  win.style.setProperty('--gp-cols', cols);
  const grid = document.getElementById('gcwGrid');
  if (grid) grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
}

function toggleGroupCallCompact() {
  const win = document.getElementById('groupCallWin');
  if (!win) return;
  if (win.classList.contains('gcw-expanded')) win.classList.remove('gcw-expanded');
  const compact = win.classList.toggle('gcw-compact');
  const btn = win.querySelector('.gcw-compact i');
  if (btn) btn.className = compact ? 'ti ti-arrows-maximize' : 'ti ti-arrows-minimize';
}

function toggleGroupCallExpand() {
  const win = document.getElementById('groupCallWin');
  if (!win) return;
  const expanded = win.classList.contains('gcw-expanded');
  if (expanded) {
    win.classList.remove('gcw-expanded');
    if (win._savedPos) {
      win.style.left = win._savedPos.left;
      win.style.top = win._savedPos.top;
      win.style.right = win._savedPos.right;
      win.style.bottom = win._savedPos.bottom;
    }
    return;
  }
  win._savedPos = {
    left: win.style.left,
    top: win.style.top,
    right: win.style.right,
    bottom: win.style.bottom,
  };
  win.classList.remove('gcw-compact');
  const btn = win.querySelector('.gcw-compact i');
  if (btn) btn.className = 'ti ti-arrows-minimize';
  win.classList.add('gcw-expanded');
}

function _setupGroupWinLongPress(win) {
  let timer = null;
  let moved = false;
  let startX = 0;
  let startY = 0;
  win.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, video')) return;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    win.classList.add('pressing');
    timer = setTimeout(() => {
      if (!moved) {
        win.classList.remove('pressing');
        toggleGroupCallExpand();
      }
    }, 500);
  });
  win.addEventListener('pointermove', (e) => {
    if (Math.abs(e.clientX - startX) > 8 || Math.abs(e.clientY - startY) > 8) {
      moved = true;
      win.classList.remove('pressing');
      clearTimeout(timer);
      timer = null;
    }
  });
  const cancel = () => {
    win.classList.remove('pressing');
    clearTimeout(timer);
    timer = null;
  };
  win.addEventListener('pointerup', cancel);
  win.addEventListener('pointerleave', cancel);
}

function _addGroupParticipantTile(grid, member, stream, isLocal) {
  const isSelf = member === currentUser;
  const nick = userNicknames[member] || member;
  const av = userAvatars[member];

  let tile = document.querySelector(`[data-participant="${member}"]`);
  if (!tile) {
    tile = document.createElement('div');
    tile.className = 'gp-tile' + (isSelf ? ' gp-self' : '');
    tile.dataset.participant = member;
    tile.innerHTML = `
      <video class="gp-vid" id="gp_vid_${member}" autoplay playsinline ${isLocal?'muted':''}></video>
      <div class="gp-ava-wrap" id="gp_ava_wrap_${member}">
        <div class="gp-ava" id="gp_ava_${member}"></div>
      </div>
      <div class="gp-info">
        <span class="gp-name-label">${esc(nick)}</span>
        <span class="gp-mic-ico" id="gp_mic_${member}"><i class="ti ti-microphone"></i></span>
      </div>
      ${isSelf ? '<div class="gp-self-label">Вы</div>' : ''}`;
    grid?.appendChild(tile);
    const avaEl = document.getElementById('gp_ava_' + member);
    if (avaEl) setAvatar(avaEl, member, av);

    // Клик → полный экран
    tile.addEventListener('click', (e) => {
      if (e.button !== 0) return;
      _toggleTileFullscreen(tile);
    });

    // Правая кнопка → громкость (только для других)
    if (!isLocal) {
      tile.addEventListener('contextmenu', e => {
        e.preventDefault();
        showUserVolumeMenu(e, member, userNicknames[member] || member);
      });
    }
  }

  const vid = document.getElementById('gp_vid_' + member);
  if (vid && stream) {
    vid.srcObject = stream;
    // Применяем сохранённую громкость
    if (!isLocal) vid.volume = Math.min(1, _userVolumes.get(member) ?? 1.0);
    vid.play().catch(()=>{});
    // Показываем видео только если есть видеодорожка
    const videoTracks = stream.getVideoTracks();
    const hasVideo = videoTracks.length > 0 && videoTracks[0].enabled && videoTracks[0].readyState !== 'ended';
    const avaWrap = document.getElementById('gp_ava_wrap_' + member);
    // Сохраняем флаг наличия камеры на плитке (не демки!)
    if (!tile._isScreenSharing) {
      tile._hasCamera = hasVideo;
    }
    if (hasVideo) {
      vid.style.display = 'block';
      if (avaWrap) avaWrap.style.display = 'none';
      // БАГ 5: определяем ориентацию когда метаданные загрузятся
      const applyOrientation = () => {
        if (vid.videoWidth && vid.videoHeight) {
          const isPortrait = vid.videoHeight > vid.videoWidth;
          vid.style.objectFit = isPortrait ? 'contain' : 'cover';
          tile.dataset.orientation = isPortrait ? 'portrait' : 'landscape';
        }
      };
      if (vid.readyState >= 1 && vid.videoWidth) {
        applyOrientation();
      } else {
        vid.addEventListener('loadedmetadata', applyOrientation, { once: true });
      }
    } else {
      vid.style.display = 'none';
      if (avaWrap) avaWrap.style.display = 'flex';
    }
  }
  return tile;
}

function toggleGroupCamera() {
  const tracks = localStream?.getVideoTracks();
  if (!tracks?.length) return;
  const enabled = !tracks[0].enabled;
  tracks[0].enabled = enabled;
  const btn = document.getElementById('gcwVidBtn');
  if (btn) { btn.querySelector('i').className = enabled ? 'ti ti-video' : 'ti ti-video-off'; btn.classList.toggle('muted', !enabled); }
  // Обновляем плитку себя
  const vid = document.getElementById('gp_vid_' + currentUser);
  const avaWrap = document.getElementById('gp_ava_wrap_' + currentUser);
  if (vid) { vid.style.display = enabled ? 'block' : 'none'; }
  if (avaWrap) avaWrap.style.display = enabled ? 'none' : 'flex';
}

let _gcwFacingMode = 'user';
async function flipGroupCamera() {
  const btn = document.querySelector('.gcw-flip');
  if (btn) btn.disabled = true;
  const nextMode = _gcwFacingMode === 'user' ? 'environment' : 'user';

  // Останавливаем старый трек и ждём освобождения камеры
  const oldTracks = localStream?.getVideoTracks() || [];
  oldTracks.forEach(t => t.stop());
  if (localStream) {
    oldTracks.forEach(t => { try { localStream.removeTrack(t); } catch {} });
  }
  await new Promise(r => setTimeout(r, 300));

  const newStream = await _tryGetCameraStream(nextMode);
  if (!newStream) {
    toast('Не удалось переключить камеру', 'error', 2000);
    if (btn) btn.disabled = false;
    return;
  }
  _gcwFacingMode = nextMode;
  const newVid = newStream.getVideoTracks()[0];
  if (localStream) localStream.addTrack(newVid);

  const replacePromises = [];
  groupPeers.forEach(pc => {
    const sender = pc.getSenders().find(s => s.track?.kind === 'video');
    if (sender) replacePromises.push(sender.replaceTrack(newVid).catch(() => {}));
  });
  await Promise.all(replacePromises);

  const vid = document.getElementById('gp_vid_' + currentUser);
  if (vid) { vid.srcObject = null; vid.srcObject = localStream; vid.play().catch(() => {}); }
  if (btn) btn.disabled = false;
}

// ── Переворот камеры в приватном видеозвонке ──────────────────────────────
let _cwFacingMode = 'user';
async function flipPrivateCamera() {
  const btn = document.getElementById('cwFlipBtn');
  if (btn) btn.disabled = true;
  const nextMode = _cwFacingMode === 'user' ? 'environment' : 'user';

  // Останавливаем старый трек ПЕРВЫМ — iOS/Android освободят камеру
  const oldTracks = localStream?.getVideoTracks() || [];
  oldTracks.forEach(t => t.stop());
  if (localStream) {
    oldTracks.forEach(t => { try { localStream.removeTrack(t); } catch {} });
  }

  // Пауза 300ms чтобы камера успела освободиться (критично на iOS)
  await new Promise(r => setTimeout(r, 300));

  const newStream = await _tryGetCameraStream(nextMode);
  if (!newStream) {
    toast('Не удалось переключить камеру', 'error', 2000);
    if (btn) btn.disabled = false;
    return;
  }

  _cwFacingMode = nextMode;
  const newVid = newStream.getVideoTracks()[0];

  if (localStream) localStream.addTrack(newVid);

  // Заменяем трек в peer-соединении
  if (rtcPeer) {
    const sender = rtcPeer.getSenders().find(s => s.track?.kind === 'video');
    if (sender) await sender.replaceTrack(newVid).catch(() => {});
  }

  // Обновляем PIP превью себя
  const lv = document.getElementById('activeCallWin')?.querySelector('#lv');
  if (lv && lv.tagName === 'VIDEO') {
    lv.srcObject = null;
    lv.srcObject = localStream;
    lv.play().catch(() => {});
  }

  if (btn) btn.disabled = false;
}

// ── Вспомогательная: получить поток нужной камеры с тремя фолбэками ──────
async function _tryGetCameraStream(facingMode) {
  // 1. exact facingMode (iOS Safari, современный Chrome)
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { exact: facingMode } }
    });
  } catch {}
  // 2. Без exact (некоторые Android WebView)
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode }
    });
  } catch {}
  // 3. По deviceId — перебираем список камер и берём не текущую
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter(d => d.kind === 'videoinput');
    if (cams.length < 2) return null;
    const curId = localStream?.getVideoTracks()[0]?.getSettings?.()?.deviceId;
    const other = cams.find(d => d.deviceId && d.deviceId !== curId);
    if (!other) return null;
    return await navigator.mediaDevices.getUserMedia({
      audio: false, video: { deviceId: { exact: other.deviceId } }
    });
  } catch {}
  return null;
}


// Входящий групповой звонок
function _showGroupIncomingUI(from, isVid, group) {
  if (_inCall) { socket.emit('call-busy', { to: from, from: currentUser }); return; }
  _callTarget = from;
  _callRoom   = `group:${group.id}`;
  _callIsVid  = isVid;
  _isCaller   = false;
  _inCall     = true;
  _groupCall  = true;
  _groupBotTargets = (group.members || []).filter(m => m !== currentUser && isHumanBotUser(m));
  _groupMembers = (group.members || []).filter(m => m !== currentUser && !isHumanBotUser(m));
  _callGroupName = group.name || 'Group';

  const fromNick = userNicknames[from] || from;
  setAvatar(callAva, `group:${group.id}`, group.avatar);
  callNm.textContent = group.name;
  callSt.textContent = `${fromNick} начал${isVid ? ' видео' : ''}звонок`;
  callAct.innerHTML = `
    <button class="call-btn call-ans" onclick="answerGroupCall()">
      <i class="ti ti-phone"></i>
    </button>
    <button class="call-btn call-end" onclick="declineCall()">
      <i class="ti ti-phone-off"></i>
    </button>`;
  callModal.classList.add('open');
  ringBeep();
}

async function answerGroupCall() {
  stopRing();
  callModal.classList.remove('open');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints(), video: _callIsVid ? { facingMode:'user' } : false });
    localStream = stream;
    _showGroupCallUI(_callGroupName || _callTarget, _groupMembers);
    // Connect back to each group member
    for (const member of _groupMembers) {
      await _initiateGroupPeer(member);
    }
    for (const bot of _groupBotTargets) {
      const gid = _callRoom?.replace('group:', '') || null;
      socket.emit('call-invite', { to: bot, from: currentUser, isVid: false, groupId: gid, room: _callRoom, botSilent: true });
    }
  } catch(e) {
    toast('Нет доступа к микрофону', 'error');
    _cleanup();
  }
}

function _showOutgoingUI(target, isVid) {
  setAvatar(callAva, target, userAvatars[target]);
  callNm.textContent = userNicknames[target] || target;
  callSt.textContent = isVid ? 'Видеозвонок…' : 'Звоним…';
  callAct.innerHTML  = `
    <button class="call-btn call-mute" id="callMuteBtn" onclick="toggleMute()">
      <i class="ti ti-microphone"></i>
    </button>
    <button class="call-btn call-end" onclick="endCall()">
      <i class="ti ti-phone-off"></i>
    </button>`;
  callModal.classList.add('open');
  ringBeep(); // гудок у звонящего
}

function _showBotSilentCallWindow() {
  document.querySelectorAll('.call-win, .call-win-float').forEach(w => { if (w._timer) clearInterval(w._timer); w.remove(); });
  const win = document.createElement('div');
  win.className = 'call-win-float';
  win.id = 'activeCallWin';
  const nick = userNicknames[_callTarget] || _callTarget;
  win.innerHTML = `
    <div class="cw-bg"></div>
    <div class="cw-audio-content" id="cwAudioContent" style="transition:opacity .3s">
      <div class="cw-ava" id="cwAva"></div>
      <div class="cw-name" id="cwName">${esc(nick)}</div>
      <div style="margin-top:8px;font-size:12px;color:var(--text3)">в звонке без микрофона</div>
    </div>
    <div class="cw-controls" style="z-index:4;">
      <span class="cw-timer" id="cwTimer">0:00</span>
      <div class="cw-btns">
        <button class="cw-btn cw-end" onclick="endCall()" title="Завершить"><i class="ti ti-phone-off"></i></button>
      </div>
    </div>`;
  document.body.appendChild(win);
  const cwAva = win.querySelector('#cwAva');
  if (cwAva) setAvatar(cwAva, _callTarget, userAvatars[_callTarget] || null);
  if (callModal) callModal.classList.remove('open');
  let secs = 0;
  win._timer = setInterval(() => {
    secs++;
    const m = Math.floor(secs/60), s = secs % 60;
    const t = win.querySelector('#cwTimer');
    if (t) t.textContent = `${m}:${s.toString().padStart(2,'0')}`;
  }, 1000);
}

// в”Ђв”Ђ INCOMING в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
socket.on('call-invite', async ({ from, isVid, resumed, groupId, group }) => {
  // Уведомление если вкладка скрыта
  if (document.hidden) {
    showPushNotification(
      isVid ? `Видеозвонок от ${userNicknames[from] || from}` : `Звонок от ${userNicknames[from] || from}`,
      'Нажмите чтобы ответить', 'call-' + from
    );
  }

  // Уже в групповом звонке — добавляем участника
  if (_groupCall) {
    if (isHumanBotUser(from)) return;
    if (groupPeers.has(from)) { _handleGroupAnswer(from, isVid); return; }
    _initiateGroupPeer(from);
    return;
  }

  // Если resumed — это восстановление звонка после навигации/перезагрузки.
  // Если уже в звонке с кем-то другим — тогда занят.
  // Если в звонке с тем же — игнорируем (дубль).
  if (_inCall) {
    if (_callTarget === from) return; // уже принимаем/отвечаем этот звонок
    socket.emit('call-busy', { to: from, from: currentUser });
    return;
  }

  // Если звонок групповой — показываем групповой UI
  const incomingGroupId = groupId;
  if (incomingGroupId) {
    let grp = group || groups.find(g => g.id === incomingGroupId);
    if (!grp) {
      await loadUserData();
      grp = groups.find(g => g.id === incomingGroupId);
    }
    if (grp) { _showGroupIncomingUI(from, isVid, grp); return; }
  }

  _callTarget = from;
  _callRoom   = currentRoom; // комната где принят звонок
  _callIsVid  = isVid;
  _isCaller   = false;
  _inCall     = true;
  _connected  = false;

  setAvatar(callAva, from, userAvatars[from]);
  callNm.textContent = userNicknames[from] || from;
  callSt.textContent = isVid ? 'Видеозвонок…' : 'Входящий звонок…';
  callAct.innerHTML  = `
    <button class="call-btn call-ans" onclick="answerCall()">
      <i class="ti ti-phone"></i>
    </button>
    <button class="call-btn call-end" onclick="declineCall()">
      <i class="ti ti-phone-off"></i>
    </button>`;
  callModal.classList.add('open');
  ringBeep();
});

socket.on('call-bot-invite', ({ from, room }) => {
  if (_inCall) return;
  _pendingBotCall = { from, room };
  _callTarget = from;
  _callRoom = room || currentRoom;
  _callIsVid = false;
  _isCaller = false;
  _inCall = true;
  _groupCall = false;
  _groupMembers = [];
  _botSilentCall = true;
  setAvatar(callAva, from, userAvatars[from]);
  callNm.textContent = userNicknames[from] || from;
  callSt.textContent = 'входящий звонок…';
  callAct.innerHTML = `
    <button class="call-btn call-ans" onclick="answerBotCall()">
      <i class="ti ti-phone"></i>
    </button>
    <button class="call-btn call-end" onclick="declineBotCall()">
      <i class="ti ti-phone-off"></i>
    </button>`;
  callModal.classList.add('open');
  ringBeep();
});

function answerBotCall() {
  if (!_pendingBotCall) return;
  stopRing();
  const { from, room } = _pendingBotCall;
  socket.emit('call-bot-accept', { to: from, from: currentUser, room });
  _connected = true;
  _callConnectedTime = Date.now();
  _showBotSilentCallWindow();
  startBotSpeechRecognition();
  _pendingBotCall = null;
}

function declineBotCall() {
  if (_pendingBotCall) socket.emit('call-bot-decline', { to: _pendingBotCall.from, from: currentUser });
  _pendingBotCall = null;
  _cleanup();
}

socket.on('call-bot-accepted', ({ from, room }) => {
  if (!_inCall || _callTarget !== from) return;
  stopRing();
  _connected = true;
  _botSilentCall = true;
  if (room) _callRoom = room;
  _callConnectedTime = Date.now();
  if (callSt) callSt.textContent = 'в звонке без микрофона';
  _showBotSilentCallWindow();
  startBotSpeechRecognition();
});

socket.on('call-bot-ended', ({ from }) => {
  if (_botSilentCall && _callTarget === from) {
    toast(`${userNicknames[from] || from} завершил звонок`, 'info', 2000);
    _cleanup();
  }
});

socket.on('call-bot-group-joined', ({ room, username }) => {
  if (!_groupCall || !_inCall || currentRoom !== room) return;
  if (_groupBotMembers.has(username)) return;
  stopRing();
  _groupBotTargets = _groupBotTargets.filter(x => x !== username);
  _groupBotMembers.add(username);
  const grid = document.getElementById('gcwGrid');
  if (grid) _addGroupParticipantTile(grid, username, null, false);
  if (grid) _updateGcwGrid(grid.querySelectorAll('.gp-tile').length);
  _updateGroupCallStatus();
  startBotSpeechRecognition();
  toast(`${userNicknames[username] || username} зашёл в звонок без микрофона`, 'info', 1800);
});

socket.on('call-bot-group-left', ({ room, username }) => {
  if (currentRoom !== room) return;
  _closeGroupParticipant(username, false);
  if (!_hasBotCallContext()) stopBotSpeechRecognition();
});

async function _handleGroupAnswer(from, isVid) {
  const pc = groupPeers.get(from);
  if (!pc) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints(), video: isVid ? { facingMode:'user' } : false });
    localStream = stream;
    _createGroupPeerAnswer(from, pc);
  } catch {
    socket.emit('call-decline', { to: from, from: currentUser });
  }
}

async function _createGroupPeerAnswer(member, pc) {
  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('call-offer', { to: member, from: currentUser, sdp: offer });
  } catch(e) { console.error('[Group Answer]', e); }
}

socket.on('call-busy', ({ from }) => {
  if (_groupCall) {
    // В групповом звонке — участник занят, пропускаем его
    const nick = userNicknames[from] || from;
    toast(`${nick} занят`, 'info', 1500);
    stopRing();
    _closeGroupParticipant(from, true);
    return;
  }
  // Личный звонок
  toast((userNicknames[from] || from) + ' занят', 'info', 2500);
  endCall();
});

// в”Ђв”Ђ ANSWER в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function answerCall() {
  stopRing();
  const vidC = _callIsVid ? { width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:30}, facingMode:'user' } : false;
  navigator.mediaDevices.getUserMedia({ audio: audioConstraints(), video: vidC })
    .then(stream => {
      localStream = stream;
      _createPeer();
      socket.emit('call-answer-ready', { to: _callTarget, from: currentUser });
      callModal.classList.remove('open');
    })
    .catch(async (err) => {
      console.log('[Call] Медиа ошибка:', err.name, err.message);
      if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError' || err.name === 'NotReadableError') {
        // Нет камеры — пробуем только аудио
        if (_callIsVid) {
          toast('Камера недоступна — звонок только с аудио', 'info', 3000);
          try {
            localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            _callIsVid = false; // помечаем что у нас нет видео
            _callNoCamera = true; // флаг — показываем аватарку вместо камеры
            _startCallAsCaller_noVideo();
            return;
          } catch(e2) {
            toast('Нет доступа к микрофону', 'error');
          }
        }
      } else {
        toast('Нет доступа к медиа', 'error');
      }
      declineCall();
    });
}

// Начинаем звонок без камеры (только аудио + аватарка)
async function _startCallAsCaller_noVideo() {
  // localStream уже получен с только аудио
  const target = _callTarget;
  _createPeer(target);
  if (localStream) {
    localStream.getTracks().forEach(t => rtcPeer.addTrack(t, localStream));
  }
  try {
    const offer = await rtcPeer.createOffer({ offerToReceiveVideo: true, offerToReceiveAudio: true });
    await rtcPeer.setLocalDescription(offer);
    socket.emit('call-offer', { to: target, from: currentUser, sdp: offer, noCamera: true });
  } catch(e) {
    console.error('[Call no-camera]', e);
    endCall();
  }
}

function declineCall() {
  stopRing();
  // Для группового звонка: groupId передаём чтобы звонящий знал — это decline от одного участника
  const gid = _groupCall ? (currentRoom?.replace('group:','') || _callRoom?.replace('group:', '') || null) : null;
  socket.emit('call-decline', { to: _callTarget, from: currentUser, groupId: gid });
  _cleanup();
}

socket.on('call-decline', ({ from, groupId } = {}) => {
  const nick = userNicknames[from] || from || '?';
  if (_groupCall && groupId) {
    // Групповой звонок — один участник отклонил, продолжаем для остальных
    toast(`${nick} отклонил звонок`, 'info', 2000);
    // Закрываем пир-соединение с этим участником
    stopRing();
    _closeGroupParticipant(from, false);
    // Если больше никого нет — завершаем
    if (!_groupCallHasTargets()) {
      toast('Все участники отклонили звонок', 'info', 2500);
      _cleanup();
    }
    return;
  }
  // Личный звонок — обычная логика
  toast(`${nick} отклонил звонок`, 'info', 2500);
  _cleanup();
});

// Адресат вернулся онлайн пока мы звоним — обновляем статус
socket.on('call-callee-online', ({ to }) => {
  if (_inCall && _callTarget === to && callSt) {
    callSt.textContent = 'Соединяемся…';
  }
});

// в”Ђв”Ђ SIGNALING в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// 1. Callee ready в†’ caller creates RTCPeer and offer
socket.on('call-answer-ready', async ({ from }) => {
  if (!_isCaller) return;
  callSt.textContent = 'Соединение…';
  _createPeer();
  try {
    const offer = await rtcPeer.createOffer();
    await rtcPeer.setLocalDescription(offer);
    socket.emit('call-offer', { to: from, from: currentUser, sdp: offer });
  } catch (e) { console.error('[SDP] offer:', e); _cleanup(); }
});

// 2. Receive offer вЂ” initial call OR renegotiation (screen share)
socket.on('call-offer', async ({ from, sdp }) => {
  // Route to group peer if this is a group call
  if (groupPeers.has(from)) {
    stopRing();
    const pc = groupPeers.get(from);
    try {
      if (pc.signalingState === 'have-local-offer') {
        await pc.setLocalDescription({ type: 'rollback' });
      }
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('call-answer', { to: from, from: currentUser, sdp: answer });
    } catch (e) { console.error('[Group SDP] answer error:', e); }
    return;
  }
  if (!rtcPeer) return;
  console.log('[SDP] offer, signalingState:', rtcPeer.signalingState);
  try {
    if (rtcPeer.signalingState === 'have-local-offer') {
      await rtcPeer.setLocalDescription({ type: 'rollback' });
    }
    await rtcPeer.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await rtcPeer.createAnswer();
    await rtcPeer.setLocalDescription(answer);
    socket.emit('call-answer', { to: from, from: currentUser, sdp: answer });
  } catch (e) { console.error('[SDP] answer error:', e); }
});

// 3. Receive answer
socket.on('call-answer', async ({ from, sdp }) => {
  // Route to group peer if this is a group call
  if (groupPeers.has(from)) {
    stopRing();
    const pc = groupPeers.get(from);
    try {
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      }
    } catch (e) { console.error('[Group SDP] set-answer error:', e); }
    return;
  }
  if (!rtcPeer) return;
  try {
    if (rtcPeer.signalingState === 'have-local-offer') {
      await rtcPeer.setRemoteDescription(new RTCSessionDescription(sdp));
    }
  } catch (e) { console.error('[SDP] set-answer error:', e); }
});

// ICE
socket.on('call-ice', async ({ from, candidate }) => {
  // Route to group peer if this is a group call
  if (groupPeers.has(from)) {
    const pc = groupPeers.get(from);
    try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
    return;
  }
  if (!rtcPeer) return;
  try { await rtcPeer.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
});

// End
socket.on('call-end', ({ from, groupId } = {}) => {
  if (_groupCall && groupId && from) {
    // Один участник группового звонка завершил — убираем только его
    const nick = userNicknames[from] || from;
    toast(`${nick} покинул звонок`, 'info', 1500);
    stopRing();
    _closeGroupParticipant(from, false);
    if (!_groupCallHasTargets()) {
      _cleanup();
    }
    return;
  }
  // Личный звонок — пропущенный или завершение
  if (_inCall && !_connected && !_isCaller && _callTarget && currentRoom) {
    socket.emit('save-call-record', {
      room: currentRoom, from: _callTarget, to: currentUser,
      isVid: _callIsVid, isCaller: false, connected: false,
      dur: 0, missed: true, timestamp: Date.now()
    });
  }
  _cleanup();
});

// Caller started screen share (replaceTrack path вЂ” no ontrack fired)
socket.on('screen-share-started', ({ from }) => {
  console.log('[SS] screen-share-started from', from);
  _partnerSharing = true; // партнёр начал шарить
  // Скрываем аватар/имя у ОБОИХ — у шарера и у смотрящего
  const cwAudio = document.getElementById('cwAudioContent');
  if (cwAudio) cwAudio.style.display = 'none';
  // The video track was already replaced in peer connection
  // Just update the video element to show the new stream
  const rv = document.querySelector('#rv');
  if (rv && rv.srcObject) {
    // Force re-read by reassigning
    const s = rv.srcObject;
    rv.srcObject = null;
    rv.srcObject = s;
    rv.play().catch(() => {});
    console.log('[SS] Refreshed #rv srcObject');
  } else if (!rv) {
    // Audio call вЂ” need to show video
    // The video track arrived via replaceTrack, receiver already has it in remoteStream
    // But we need to grab it fresh from the peer connection
    const receivers = rtcPeer?.getReceivers() || [];
    const vidReceiver = receivers.find(r => r.track?.kind === 'video');
    if (vidReceiver?.track) {
      const newStream = new MediaStream([vidReceiver.track]);
      _showScreenReceived(newStream);
      console.log('[SS] Created stream from receiver track');
    }
  }
});

// Caller stopped screen share
socket.on('screen-share-stopped', ({ from }) => {
  _partnerSharing = false; // партнёр остановил шаринг
  // Убираем видео партнёра только если МЫ ТОЖЕ не шарим
  // (если мы шарим — #rv показывает наш экран, трогать не надо)
  if (!_screenSharing) {
    const rv = document.querySelector('#rv');
    if (rv) {
      rv.remove();
      document.querySelector('#screenReceiveOverlay')?.remove();
      const win = document.getElementById('activeCallWin');
      if (win) win.style.height = '';
    }
    // Восстанавливаем cwAudioContent только если мы тоже не шарим
    const cwAudio = document.getElementById('cwAudioContent');
    if (cwAudio) cwAudio.style.display = '';
  }
  // Если мы шарим — ничего не трогаем, наша демонстрация продолжается
});

// Offline target
socket.on('call-target-offline', ({ target }) => {
  toast(`${target} не в сети — получат уведомление о пропущенном звонке`, 'info', 4000);
  _cleanup();
});

// Missed calls on reconnect
socket.on('missed-calls', ({ calls }) => {
  if (!calls?.length) return;
  calls.forEach(c => {
    const age = Math.round((Date.now() - c.time) / 60000);
    const when = age < 1 ? 'только что' : age < 60 ? `${age} мин. назад` : `${Math.round(age/60)} ч. назад`;
    const label = c.isVid ? 'видеозвонок' : 'звонок';
    const t = Object.assign(document.createElement('div'), {
      className: 'toast warning', style: 'cursor:pointer',
      innerHTML: `<i class="ti ti-phone-missed"></i><span>Пропущен ${label} от <b>${c.from}</b> · ${when}</span>`
    });
    t.onclick = () => { t.remove(); gotoPrivate(c.from); };
    $('toastContainer')?.appendChild(t);
    setTimeout(() => { t.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => t.remove(), 300); }, 10000);
  });
  if (document.hidden) showPushNotification(`Пропущен звонок от ${calls[0].from}`, `Пропущено ${calls.length}`, 'missed');
});

// в”Ђв”Ђ RTC PEER в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// ════════ MEDIA RELAY — серверный мост для строгих NAT (фолбэк после ICE-попыток) ════════
// Работает через WebSocket 443 (пробрасывается Funnel) — пробивает любые сети, включая РФ.
// P2P остаётся основным режимом (мин. задержка), релей включается только если ICE не смог.
let _relayActive = false, _relayRec = null, _relayMS = null, _relayBuf = null, _relayElem = null, _relayTimer = null;
const RELAY_MIME = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') && /Chrome/i.test(navigator.userAgent)
  ? 'video/webm;codecs=vp8,opus' : 'audio/webm;codecs=opus';

function _startRelay() {
  if (_relayActive || !_inCall || !localStream || !_callTarget) return;
  _relayActive = true;
  clearTimeout(_relayTimer);
  console.log('[RELAY] Switching to server media relay...');
  toast('Прямое соединение не пробивается — включаю серверный мост…', 'info', 4500);
  const target = _callTarget;

  // ── Приёмник: MediaSource + <video>/<audio> ──
  try {
    const isVid = RELAY_MIME.startsWith('video');
    _relayElem = document.getElementById(isVid ? 'rv' : 'remoteAudio');
    if (!_relayElem) {
      _relayElem = document.createElement(isVid ? 'video' : 'audio');
      _relayElem.id = 'relay-' + (isVid ? 'v' : 'a');
      _relayElem.autoplay = true;
      if (isVid) {
        _relayElem.controls = true;
        _relayElem.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);max-width:72vw;max-height:72vh;z-index:99999;background:#000;border-radius:12px;box-shadow:0 8px 40px rgba(0,0,0,.6)';
        const rv = document.getElementById('rv');
        if (rv) rv.style.display = 'none';
      }
      document.body.appendChild(_relayElem);
    }
    _relayMS = new MediaSource();
    _relayElem.src = URL.createObjectURL(_relayMS);
    const openMs = () => {
      try {
        _relayBuf = _relayMS.addSourceBuffer(RELAY_MIME);
        _relayBuf.mode = 'segments';
      } catch (e) { console.error('[RELAY] addSourceBuffer:', e); }
    };
    if (_relayMS.readyState === 'open') openMs();
    else _relayMS.addEventListener('sourceopen', openMs, { once: true });
    _relayElem.play().catch(() => {});
  } catch (e) { console.error('[RELAY] receiver setup:', e); }

  // ── Отправитель: MediaRecorder (чанки 500мс) ──
  try {
    const opts = { mimeType: RELAY_MIME, audioBitsPerSecond: 48000 };
    if (RELAY_MIME.startsWith('video')) opts.videoBitsPerSecond = 900000;
    _relayRec = new MediaRecorder(localStream, opts);
    _relayRec.ondataavailable = async (e) => {
      if (!_relayActive || !e.data || e.data.size === 0) return;
      const chunk = await e.data.arrayBuffer();
      socket.emit('call-relay-data', { to: target, from: currentUser, chunk });
    };
    _relayRec.start(500);
  } catch (e) {
    console.error('[RELAY] recorder failed:', e);
    _relayActive = false;
    return;
  }

  socket.emit('call-relay-on', { to: target, from: currentUser, mime: RELAY_MIME });
}

function _stopRelay() {
  if (!_relayActive) return;
  _relayActive = false;
  clearTimeout(_relayTimer);
  try { _relayRec?.stop(); } catch {}
  _relayRec = null;
  try { if (_relayBuf && _relayMS && _relayMS.readyState === 'open') _relayMS.endOfStream(); } catch {}
  if (_relayElem) {
    try { _relayElem.src = ''; } catch {}
    const rv = document.getElementById('rv');
    if (rv && _relayElem.id === 'relay-v') rv.style.display = '';
    if (_relayElem.id && _relayElem.id.startsWith('relay-')) _relayElem.remove();
    _relayElem = null;
  }
  _relayMS = null; _relayBuf = null;
  if (_callTarget) socket.emit('call-relay-off', { to: _callTarget, from: currentUser });
}

// ── Серверные события релея ──
socket.on('call-relay-on', ({ from }) => {
  if (from !== _callTarget || !_inCall) return;
  _startRelay(); // оба конца и шлют, и принимают — инициализируем вторую сторону
});
socket.on('call-relay-data', ({ from, chunk }) => {
  if (from !== _callTarget || !_relayActive || !_relayBuf) return;
  try { _relayBuf.appendBuffer(new Uint8Array(chunk)); } catch (e) { console.error('[RELAY] append:', e); }
});
socket.on('call-relay-off', ({ from }) => {
  if (from === _callTarget) _stopRelay();
});

function _createPeer() {
  if (rtcPeer) { try { rtcPeer.close(); } catch {} }
  rtcPeer = new RTCPeerConnection({
    iceServers: ICE_SERVERS,
    iceTransportPolicy: 'all',
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
    iceCandidatePoolSize: 10,
    sdpSemantics: 'unified-plan',
  });

  // Add local tracks
  if (localStream) localStream.getTracks().forEach(t => rtcPeer.addTrack(t, localStream));

  // Send ICE candidates
  rtcPeer.onicecandidate = ({ candidate }) => {
    if (candidate) socket.emit('call-ice', { to: _callTarget, from: currentUser, candidate });
  };

  // Keep ONE MediaStream and add/replace tracks in it
  let remoteStream = new MediaStream();
  rtcPeer.ontrack = ({ track, streams }) => {
    console.log('[RTC] ontrack:', track.kind, track.readyState);

    // Replace existing track of same kind, or add new
    const existing = remoteStream.getTracks().find(t => t.kind === track.kind);
    if (existing) {
      remoteStream.removeTrack(existing);
    }
    remoteStream.addTrack(track);

    // Update live video element if already shown
    const rv = document.querySelector('#rv');
    if (rv) {
      rv.srcObject = null;
      rv.srcObject = remoteStream;
      rv.play().catch(() => {});
    }

    // Update live audio element
    const ra = document.querySelector('#remoteAudio');
    if (ra && track.kind === 'audio') {
      ra.srcObject = remoteStream;
    }

    // New video track arrived = screen share from other side
    if (_connected && track.kind === 'video') {
      if (!rv) {
        // Audio call вЂ” create video element to show screen share
        _showScreenReceived(remoteStream);
      }
      // Video call вЂ” rv already updated above with new srcObject, no extra action needed
    }

    if (!_connected && track.kind === 'audio') {
      _connected = true;
      _callConnectedTime = Date.now();
      stopRing(); // останавливаем гудок
      playCallSound('connect');
      _showCallWindow(remoteStream);
    } else if (!_connected && track.kind === 'video' && _callIsVid) {
      _connected = true;
      _callConnectedTime = Date.now();
      stopRing(); // останавливаем гудок
      playCallSound('connect');
      _showCallWindow(remoteStream);
    }
  };

  // Connection state
  let _iceRestartCount = 0;
  rtcPeer.onconnectionstatechange = () => {
    const st = rtcPeer?.connectionState;
    console.log('[RTC]', st);
    if (st === 'connected') {
      _iceRestartCount = 0; // сбрасываем счётчик при успешном соединении
    }
    // НЕ делаем cleanup сразу при failed — ICE restart может восстановить соединение
    if (st === 'closed') _cleanup();
  };

  rtcPeer.oniceconnectionstatechange = () => {
    const st = rtcPeer?.iceConnectionState;
    console.log('[ICE]', st);
    if (st === 'disconnected') {
      // Временный разрыв — ждём 4с, если не восстановится — пробуем restart
      setTimeout(() => {
        if (!rtcPeer || !_inCall) return;
        const cur = rtcPeer.iceConnectionState;
        if (cur === 'disconnected' || cur === 'failed') {
          console.warn('[ICE] Still disconnected, restarting ICE...');
          rtcPeer.restartIce?.();
        }
      }, 4000);
    }
    if (st === 'failed') {
      _iceRestartCount++;
      console.warn('[ICE] failed, restart attempt', _iceRestartCount);
      if (_iceRestartCount <= 2) {
        // Первые 2 попытки — просто restartIce
        rtcPeer.restartIce?.();
        setTimeout(() => {
          if (rtcPeer?.iceConnectionState === 'failed' && _inCall && _callTarget && _iceRestartCount <= 2) {
            _recreatePeerWithTurnFallback();
          }
        }, 6000);
      } else {
        // Исчерпали ICE-попытки — переключаемся на серверный медиа-мост
        console.warn('[ICE] Exhausted restart attempts, switching to media relay');
        _startRelay();
      }
    }
  };

  // Страховка: если через 12 секунд звонок не установлен (даже без статуса failed) — включаем релей
  _relayTimer = setTimeout(() => {
    if (_inCall && _callTarget && !_connected && !_relayActive) {
      console.warn('[RELAY] Call not connected in 12s, switching to media relay');
      _startRelay();
    }
  }, 12000);
}

// в”Ђв”Ђ TURN FALLBACK вЂ” recreate peer with TURN-first config в”Ђв”Ђ
async function _recreatePeerWithTurnFallback() {
  if (!_inCall || !_callTarget || !localStream) return;
  const target = _callTarget;
  const isVid = _callIsVid;
  const wasConnected = _connected;

  // Close old peer
  rtcPeer?.close();
  rtcPeer = null;

  // TURN-first config — приоритет TURN relay для строгих NAT
  const TURN_FIRST = [
    // Cloudflare — единственный TURN, проверенно доступный из РФ (UDP/TCP/TLS)
    ...ICE_SERVERS.filter(s => s.urls?.toString().startsWith('turn') || s.urls?.toString().startsWith('turns')),
    // STUN: сначала доступные из РФ
    { urls: 'stun:turn.cloudflare.com:3478' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:openrelay.metered.ca:3478' },
  ];

  rtcPeer = new RTCPeerConnection({
    iceServers: TURN_FIRST,
    iceCandidatePoolSize: 10,
    sdpSemantics: 'unified-plan',
  });

  localStream.getTracks().forEach(t => rtcPeer.addTrack(t, localStream));

  rtcPeer.onicecandidate = ({ candidate }) => {
    if (candidate) socket.emit('call-ice', { to: target, from: currentUser, candidate });
  };

  let remoteStream = new MediaStream();
  rtcPeer.ontrack = ({ track, streams }) => {
    const existing = remoteStream.getTracks().find(t => t.kind === track.kind);
    if (existing) remoteStream.removeTrack(existing);
    remoteStream.addTrack(track);
    const rv = document.querySelector('#rv');
    if (rv) { rv.srcObject = remoteStream; rv.play().catch(() => {}); }
    const ra = document.querySelector('#remoteAudio');
    if (ra && track.kind === 'audio') { ra.srcObject = remoteStream; }
  };

  rtcPeer.onconnectionstatechange = () => {
    const st = rtcPeer?.connectionState;
    if (st === 'closed') _cleanup();
    if (st === 'failed') {
      // TURN тоже не помог — включаем серверный медиа-мост
      console.warn('[RELAY] TURN fallback failed, switching to media relay');
      _startRelay();
    }
  };
  rtcPeer.oniceconnectionstatechange = () => {
    const st = rtcPeer?.iceConnectionState;
    console.log('[ICE-TURN]', st);
    if (st === 'disconnected') {
      setTimeout(() => { if (rtcPeer?.iceConnectionState === 'disconnected') rtcPeer.restartIce?.(); }, 4000);
    }
  };

  try {
    const offer = await rtcPeer.createOffer();
    await rtcPeer.setLocalDescription(offer);
    socket.emit('call-offer', { to: target, from: currentUser, sdp: offer });
    toast('Переподключение через TURN…', 'info', 3000);
  } catch(e) {
    console.error('[TURN] Recreate peer failed:', e);
    toast('Не удалось переподключиться', 'error', 4000);
    _cleanup();
  }
}

// в”Ђв”Ђ SCREEN RECEIVED (other person sharing screen during audio call) в”Ђв”Ђ
function _showScreenReceived(remoteStream) {
  document.querySelector('#screenReceiveOverlay')?.remove();
  document.querySelector('#rv')?.remove();

  // Find or create call window
  let win = document.getElementById('activeCallWin');
  if (!win) {
    console.warn('[SS] No activeCallWin for screen receive');
    return;
  }

  // Скрываем аватарку/ник у смотрящего (как у шарера)
  const cwAudio = document.getElementById('cwAudioContent');
  if (cwAudio) cwAudio.style.display = 'none';

  const scrVid = document.createElement('video');
  scrVid.id = 'rv';
  scrVid.autoplay = true;
  scrVid.playsinline = true;
  scrVid.muted = false;
  scrVid.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#111;z-index:1;border-radius:inherit;';
  scrVid.srcObject = remoteStream;

  const badge = document.createElement('div');
  badge.id = 'screenReceiveOverlay';
  badge.style.cssText = 'position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:6;background:rgba(0,0,0,.6);backdrop-filter:blur(8px);border-radius:20px;padding:4px 12px;font-size:11px;color:#fff;display:flex;align-items:center;gap:5px;white-space:nowrap;pointer-events:none;';
  badge.innerHTML = '<i class="ti ti-screen-share" style="font-size:13px;color:var(--accent)"></i> Демонстрация экрана';

  win.insertBefore(scrVid, win.firstChild);
  win.appendChild(badge);

  // Expand call window height for screen share
  win.style.height = '260px';

  scrVid.play().catch(e => {
    console.warn('[SS] play failed:', e);
    // Try on user interaction
    document.addEventListener('click', () => scrVid.play().catch(() => {}), { once: true });
  });

  const vt = remoteStream.getVideoTracks()[0];
  if (vt) {
    vt.onended = () => {
      scrVid.remove();
      badge.remove();
      if (win) win.style.height = '';
      // Restore avatar/name for viewer when partner stops sharing
      if (!_screenSharing) {
        const cwAudio = document.getElementById('cwAudioContent');
        if (cwAudio) cwAudio.style.display = '';
      }
      console.log('[SS] Screen share ended via track.onended');
    };
  }
  console.log('[SS] Screen share video inserted, track:', vt?.readyState);
}


// в”Ђв”Ђ Per-user volume control в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const _userVolumes = new Map(); // username -> volume (0.0 - 2.0, default 1.0)

function _setUserVolume(username, vol) {
  vol = Math.max(0, Math.min(2, vol));
  _userVolumes.set(username, vol);
  // Личный звонок — audio element
  const audio = document.getElementById('remoteAudio');
  if (audio && _callTarget === username) audio.volume = Math.min(1, vol);
  // Групповой звонок — video element (audio plays through it)
  const vid = document.getElementById('gp_vid_' + username);
  if (vid) vid.volume = Math.min(1, vol); // браузер ограничивает до 1.0
}

function showUserVolumeMenu(e, username, displayName) {
  e.preventDefault();
  e.stopPropagation();
  // Убираем старое меню
  document.getElementById('userVolMenu')?.remove();

  const vol = _userVolumes.get(username) ?? 1.0;
  const pct = Math.round(vol * 100);

  const menu = document.createElement('div');
  menu.id = 'userVolMenu';
  menu.className = 'user-vol-menu';
  menu.innerHTML = `
    <div class="uvm-header">
      <span class="uvm-name">${esc(displayName)}</span>
    </div>
    <div class="uvm-section">
      <div class="uvm-label"><i class="ti ti-volume"></i> Громкость пользователя</div>
      <div class="uvm-slider-row">
        <span class="uvm-pct" id="uvmPct">${pct}%</span>
        <input type="range" class="uvm-slider" id="uvmSlider"
          min="0" max="200" step="5" value="${pct}">
      </div>
    </div>
    <div class="uvm-section" style="border-top:1px solid var(--border);padding-top:8px;margin-top:4px">
      <div class="uvm-item" id="uvmMuteBtn">
        <i class="ti ti-volume-off"></i>
        <span>${vol === 0 ? 'Включить звук' : 'Заглушить'}</span>
      </div>
    </div>`;

  // Позиция меню
  const x = Math.min(e.clientX, window.innerWidth - 220);
  const y = Math.min(e.clientY, window.innerHeight - 160);
  menu.style.cssText += `;left:${x}px;top:${y}px`;

  document.body.appendChild(menu);

  // Слайдер
  const slider = menu.querySelector('#uvmSlider');
  const pctEl  = menu.querySelector('#uvmPct');
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value) / 100;
    pctEl.textContent = slider.value + '%';
    _setUserVolume(username, v);
  });

  // Кнопка заглушить
  menu.querySelector('#uvmMuteBtn').addEventListener('click', () => {
    const curVol = _userVolumes.get(username) ?? 1.0;
    const newVol = curVol > 0 ? 0 : 1.0;
    _setUserVolume(username, newVol);
    slider.value = Math.round(newVol * 100);
    pctEl.textContent = slider.value + '%';
    menu.querySelector('#uvmMuteBtn span').textContent = newVol === 0 ? 'Включить звук' : 'Заглушить';
  });

  // Закрытие по клику вне
  const closeMenu = (ev) => {
    if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('mousedown', closeMenu); }
  };
  setTimeout(() => document.addEventListener('mousedown', closeMenu), 0);
}

// в”Ђв”Ђ CALL WINDOW в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function _showCallWindow(remoteStream) {
  document.querySelectorAll('.call-win, .call-win-float').forEach(w => { if (w._timer) clearInterval(w._timer); w.remove(); });
  const win = document.createElement('div');
  win.className = 'call-win-float';
  win.id = 'activeCallWin';

  const _isMobileUA = /Android|iPad|iPhone|iPod/.test(navigator.userAgent);
  const btns = `
    <button class="cw-btn cw-mute" onclick="toggleMuteWin(this)" title="Микрофон"><i class="ti ti-microphone"></i></button>
    ${_callIsVid && _isMobileUA ? `<button class="cw-btn cw-flip-cam" id="cwFlipBtn" onclick="flipPrivateCamera()" title="Перевернуть камеру"><i class="ti ti-rotate"></i></button>` : ''}
    <button class="cw-btn cw-screen ss-toggle" id="cwScreenBtn" title="Экран"><i class="ti ti-screen-share"></i></button>
    <button class="cw-btn cw-end" onclick="endCall()" title="Завершить"><i class="ti ti-phone-off"></i></button>`;

  if (_callIsVid || _callNoCamera) {
    // Split-screen: оба видео одинакового размера
    const lvContent = _callNoCamera
      ? `<div id="lv" class="cw-vid-half cw-vid-self" style="background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:700;color:#fff">${(currentUser||'?')[0].toUpperCase()}</div>`
      : `<video id="lv" class="cw-vid-half cw-vid-self" autoplay playsinline webkit-playsinline muted></video>`;
    win.innerHTML = `
      <div class="cw-bg"></div>
      <div class="cw-split" id="cwSplit">
        <video id="rv" class="cw-vid-half cw-vid-remote" autoplay playsinline webkit-playsinline></video>
        ${lvContent}
      </div>
      ${_callNoCamera ? '<div style="position:absolute;top:8px;left:8px;background:rgba(0,0,0,.6);color:#fff;font-size:10px;padding:3px 8px;border-radius:99px;z-index:5;backdrop-filter:blur(4px)">🎤 Только аудио</div>' : ''}
      <div class="cw-controls" style="z-index:4;">
        <span class="cw-timer" id="cwTimer">0:00</span>
        <div class="cw-btns">${btns}</div>
      </div>`;
    document.body.appendChild(win);
    const rvEl = win.querySelector('#rv');
    rvEl.srcObject = remoteStream;
    rvEl.style.cursor = 'context-menu';
    rvEl.addEventListener('contextmenu', e => showUserVolumeMenu(e, _callTarget, userNicknames[_callTarget] || _callTarget));
    if (localStream && !_callNoCamera) {
      const lvEl = win.querySelector('#lv');
      if (lvEl && lvEl.tagName === 'VIDEO') lvEl.srcObject = localStream;
    }
  } else {
    win.innerHTML = `
      <div class="cw-bg"></div>
      <div class="cw-audio-content" id="cwAudioContent" style="transition:opacity .3s">
        <div class="cw-ava" id="cwAva"></div>
        <div class="cw-name" id="cwName">${_callTarget}</div>
      </div>
      <div class="cw-controls" style="z-index:4;">
        <span class="cw-timer" id="cwTimer">0:00</span>
        <div class="cw-btns">${btns}</div>
      </div>`;
    document.body.appendChild(win);
    const cwAva = win.querySelector('#cwAva');
    if (cwAva) {
      setAvatar(cwAva, _callTarget, userAvatars[_callTarget] || null);
      // Правая кнопка → меню громкости
      const nick = userNicknames[_callTarget] || _callTarget;
      cwAva.style.cursor = 'context-menu';
      cwAva.addEventListener('contextmenu', e => showUserVolumeMenu(e, _callTarget, nick));
      win.querySelector('#cwName')?.addEventListener('contextmenu', e => showUserVolumeMenu(e, _callTarget, nick));
    }
    const audio = Object.assign(document.createElement('audio'), { id: 'remoteAudio', autoplay: true });
    audio.srcObject = remoteStream;
    audio.volume = (_userVolumes.get(_callTarget) ?? (parseInt(localStorage.getItem('aura_vol') || '100')) / 100);
    audio.play().catch(() => document.addEventListener('click', () => audio.play(), { once: true }));
    win.appendChild(audio);
  }

  // Long-press screen button в†’ quality picker
  _setupScreenBtnLongPress(win);

  // Long-press window в†’ expand/collapse
  _setupWinLongPress(win);

  makeDraggable(win);

  if (callModal) callModal.classList.remove('open');

  let secs = 0;
  win._timer = setInterval(() => {
    secs++;
    const m = Math.floor(secs/60), s = secs % 60;
    const t = win.querySelector('#cwTimer');
    if (t) t.textContent = `${m}:${s.toString().padStart(2,'0')}`;
  }, 1000);
}

function _setupScreenBtnLongPress(win) {
  const btn = win.querySelector('#cwScreenBtn');
  if (!btn) return;
  let _lpt = null;
  // Short click в†’ start/stop screen share
  btn.addEventListener('click', () => switchToScreenShare());
  // Long press (500ms) в†’ quality picker (only when sharing)
  btn.addEventListener('pointerdown', () => {
    _lpt = setTimeout(() => {
      _lpt = null;
      if (_screenSharing) {
        // Show quality picker while sharing
        showScreenQualityPicker(async (opts) => {
          if (!opts) return;
          _lastScreenShareOpts = opts;
          const q = _screenQualityProfile(opts);
          if (screenStream) {
            _screenShareRestarting = true;
            screenStream.getTracks().forEach(t => t.stop());
            _screenShareRestarting = false;
            screenStream = null;
          }
          _screenSharing = false;
          try {
            const nextStream = await navigator.mediaDevices.getDisplayMedia({
              video: { width:{ideal:q.w}, height:{ideal:q.h}, frameRate:{ideal:q.fps,max:q.fps} },
              audio: true
            });
            await _applyScreenShare(nextStream);
          } catch(e) {
            if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') {
              toast('РќРµ СѓРґР°Р»РѕСЃСЊ СЃРјРµРЅРёС‚СЊ РєР°С‡РµСЃС‚РІРѕ: ' + e.message, 'error');
            }
          }
        });
      }
    }, 500);
  });
  btn.addEventListener('pointerup',    () => { clearTimeout(_lpt); _lpt = null; });
  btn.addEventListener('pointerleave', () => { clearTimeout(_lpt); _lpt = null; });
}

function _setupWinLongPress(win) {
  let _lpt = null, _moved = false, _startX = 0, _startY = 0;
  win.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, video')) return;
    _moved = false; _startX = e.clientX; _startY = e.clientY;
    win.classList.add('pressing');
    _lpt = setTimeout(() => {
      if (!_moved) {
        win.classList.remove('pressing');
        toggleCallExpand();
      }
    }, 500);
  });
  win.addEventListener('pointermove', (e) => {
    if (Math.abs(e.clientX - _startX) > 8 || Math.abs(e.clientY - _startY) > 8) {
      _moved = true;
      win.classList.remove('pressing');
      clearTimeout(_lpt); _lpt = null;
    }
  });
  win.addEventListener('pointerup',    () => { win.classList.remove('pressing'); clearTimeout(_lpt); _lpt = null; });
  win.addEventListener('pointerleave', () => { win.classList.remove('pressing'); clearTimeout(_lpt); _lpt = null; });
}

// Make call window draggable ← УДОБСТВО
// в”Ђв”Ђ EXPAND / MINIMIZE call window в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function toggleCallExpand() {
  const win = document.getElementById('activeCallWin');
  if (!win) return;
  const isExpanded = win.classList.contains('cw-expanded');
  if (isExpanded) {
    win.classList.remove('cw-expanded');
    // Restore position
    if (win._savedPos) {
      win.style.left = win._savedPos.left;
      win.style.top  = win._savedPos.top;
      win.style.right = win._savedPos.right;
      win.style.bottom = win._savedPos.bottom;
    }
  } else {
    // Save current position
    const r = win.getBoundingClientRect();
    win._savedPos = { left: win.style.left, top: win.style.top, right: win.style.right, bottom: win.style.bottom };
    win.classList.add('cw-expanded');
  }
}

function makeDraggable(el) {
  let ox=0, oy=0;
  // Position from CSS (top-right) вЂ” let CSS handle initial position

  const onDown = (e) => {
    if (el.classList.contains('cw-expanded') || el.classList.contains('gcw-expanded')) return;
    if (e.target.closest('button, video')) return;
    e.preventDefault();
    const isTouch = e.type === 'touchstart';
    const cx = isTouch ? e.touches[0].clientX : e.clientX;
    const cy = isTouch ? e.touches[0].clientY : e.clientY;
    const rect = el.getBoundingClientRect();
    ox = cx - rect.left; oy = cy - rect.top;
    // Switch from right/top to left/top for dragging
    el.style.right = 'auto'; el.style.bottom = 'auto';
    el.style.left = rect.left + 'px'; el.style.top = rect.top + 'px';

    const onMove = (e) => {
      const mx = isTouch ? e.touches[0].clientX : e.clientX;
      const my = isTouch ? e.touches[0].clientY : e.clientY;
      const nx = Math.max(0, Math.min(window.innerWidth  - el.offsetWidth,  mx - ox));
      const ny = Math.max(0, Math.min(window.innerHeight - el.offsetHeight, my - oy));
      el.style.left = nx + 'px'; el.style.top = ny + 'px';
    };
    const onUp = () => {
      document.removeEventListener(isTouch ? 'touchmove' : 'mousemove', onMove);
      document.removeEventListener(isTouch ? 'touchend'  : 'mouseup',   onUp);
    };
    document.addEventListener(isTouch ? 'touchmove' : 'mousemove', onMove, { passive: false });
    document.addEventListener(isTouch ? 'touchend'  : 'mouseup',   onUp);
  };
  el.addEventListener('mousedown', onDown);
  el.addEventListener('touchstart', onDown, { passive: false });
}

// в”Ђв”Ђ MUTE в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function toggleMute() {
  _muted = !_muted;
  localStream?.getAudioTracks().forEach(t => t.enabled = !_muted);
  const b = $('callMuteBtn');
  if (b) { b.querySelector('i').className = _muted ? 'ti ti-microphone-off' : 'ti ti-microphone'; b.style.background = _muted ? 'var(--danger)' : ''; }
}
function toggleMuteWin(btn) {
  _muted = !_muted;
  localStream?.getAudioTracks().forEach(t => t.enabled = !_muted);
  btn.querySelector('i').className = _muted ? 'ti ti-microphone-off' : 'ti ti-microphone';
  btn.style.background = _muted ? 'var(--danger)' : '';
}


// в”Ђв”Ђ GROUP SCREEN SHARE в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
let _groupScreenSharing = false;
let _groupScreenStream  = null;
let _screenShareRestarting = false;
let _lastScreenShareOpts = { res: '720p', fps: '15' };

function _screenQualityProfile(opts = _lastScreenShareOpts) {
  const resMap = { '1080p':{w:1920,h:1080,br:2500000}, '720p':{w:1280,h:720,br:1400000}, '480p':{w:854,h:480,br:700000} };
  const rz = resMap[opts.res] || resMap['720p'];
  const fps = Math.max(10, Math.min(30, parseInt(opts.fps, 10) || 15));
  return { ...rz, fps, br: Math.round(rz.br * (fps / 15)) };
}

async function _applyScreenSenderQuality(sender, opts) {
  if (!sender?.setParameters) return;
  try {
    const p = sender.getParameters() || {};
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings[0].maxBitrate = _screenQualityProfile(opts).br;
    p.encodings[0].maxFramerate = _screenQualityProfile(opts).fps;
    await sender.setParameters(p);
  } catch {}
}

async function toggleGroupScreenShare() {
  if (!_groupCall) return;

  if (_groupScreenSharing) {
    // Остановить демку
    _screenShareRestarting = true;
    _groupScreenStream?.getTracks().forEach(t => t.stop());
    _screenShareRestarting = false;
    _groupScreenStream = null;
    _groupScreenSharing = false;

    // Восстанавливаем видеодорожку камеры (или убираем если аудио-звонок)
    groupPeers.forEach(async (pc, member) => {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video');
      if (sender) {
        if (_callIsVid && localStream) {
          const camTrack = localStream.getVideoTracks()[0];
          if (camTrack) await sender.replaceTrack(camTrack).catch(() => {});
        } else {
          await sender.replaceTrack(null).catch(() => {});
        }
      }
    });

    // Уведомляем всех участников
    groupPeers.forEach((_, member) => {
      socket.emit('group-screen-share-stopped', { to: member, from: currentUser });
    });

    // Обновляем кнопку
    const btn = document.getElementById('gcwScreenBtn');
    if (btn) { btn.style.background = ''; btn.querySelector('i').className = 'ti ti-screen-share'; }

    // Убираем большой экран из своей плитки
    const myTile = document.querySelector(`[data-participant="${currentUser}"]`);
    if (myTile) {
      const vid = myTile.querySelector('.gp-vid');
      const avaWrap = myTile.querySelector('.gp-ava-wrap');
      if (vid) {
        if (_callIsVid && localStream) {
          vid.srcObject = localStream;
          vid.style.objectFit = 'cover';
          vid.style.background = '';
          vid.style.display = 'block';
        } else {
          vid.srcObject = null;
          vid.style.objectFit = '';
          vid.style.background = '';
          vid.style.display = 'none';
        }
      }
      if (avaWrap) avaWrap.style.display = _callIsVid ? 'none' : 'flex';
    }

    toast('Демонстрация остановлена', 'info', 1500);
    return;
  }

  // Проверяем поддержку
  if (!navigator.mediaDevices?.getDisplayMedia) {
    toast('Браузер не поддерживает демонстрацию экрана', 'warning'); return;
  }

  // Выбор качества → захват
  const opts = await new Promise(res => showScreenQualityPicker(res));
  if (!opts) return;

  _lastScreenShareOpts = opts;
  const rz = _screenQualityProfile(opts);
  const fps = rz.fps;

  let captured = null;
  try {
    captured = await navigator.mediaDevices.getDisplayMedia({
      video: { width:{ideal:rz.w}, height:{ideal:rz.h}, frameRate:{ideal:fps,max:fps} },
      audio: true
    });
  } catch(e) {
    if (e.name !== 'NotAllowedError' && e.name !== 'AbortError')
      toast('Не удалось захватить экран: ' + e.message, 'error');
    return;
  }

  _groupScreenStream = captured;
  _groupScreenSharing = true;
  const vid = captured.getVideoTracks()[0];

  // Заменяем видеодорожку во всех peer-соединениях
  const peerPromises = [];
  groupPeers.forEach(async (pc, member) => {
    const sender = pc.getSenders().find(s => s.track?.kind === 'video');
    if (sender) {
      peerPromises.push(sender.replaceTrack(vid).catch(() => {}));
      peerPromises.push(_applyScreenSenderQuality(sender, opts));
    } else {
      // Аудио-звонок — добавляем новый трек + рenegotiate
      pc.addTrack(vid, captured);
      try {
        const offer = await pc.createOffer({ offerToReceiveVideo: true });
        await pc.setLocalDescription(offer);
        socket.emit('call-offer', { to: member, from: currentUser, sdp: offer });
      } catch {}
    }
    // Уведомляем участника
    socket.emit('group-screen-share-started', { to: member, from: currentUser });
  });
  await Promise.all(peerPromises);

  // Показываем свой экран в своей плитке
  const myTile = document.querySelector(`[data-participant="${currentUser}"]`);
  if (myTile) {
    myTile._isScreenSharing = true;
    const myVid = myTile.querySelector('.gp-vid');
    const myAva = myTile.querySelector('.gp-ava-wrap');
    if (myVid) {
      myVid.srcObject = captured;
      myVid.style.display = 'block';
      myVid.style.objectFit = 'contain'; // не обрезать экран
      myVid.style.background = '#000';
    }
    if (myAva) myAva.style.display = 'none';
    // Открываем свою плитку на весь экран
    _toggleTileFullscreen(myTile);
  }

  // Обновляем кнопку
  const btn = document.getElementById('gcwScreenBtn');
  if (btn) { btn.style.background = 'var(--accent)'; btn.querySelector('i').className = 'ti ti-screen-share-off'; }

  // Когда пользователь нажал "Остановить" в браузере
  vid.onended = () => { if (!_screenShareRestarting) toggleGroupScreenShare(); };

  toast('Демонстрация экрана начата', 'info', 1500);
}

// Получили сигнал что кто-то начал шарить экран в группе
socket.on('group-screen-share-started', ({ from }) => {
  if (!_groupCall) return;
  const nick = userNicknames[from] || from;
  toast(`${nick} показывает экран`, 'info', 2000);
  const tile = document.querySelector(`[data-participant="${from}"]`);
  if (tile) {
    tile._isScreenSharing = true;
    let badge = tile.querySelector('.gp-ss-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'gp-ss-badge';
      badge.innerHTML = '<i class="ti ti-screen-share"></i>';
      badge.style.cssText = 'position:absolute;top:7px;left:7px;background:rgba(99,102,241,.85);color:#fff;border-radius:8px;padding:3px 8px;font-size:11px;display:flex;align-items:center;gap:4px;z-index:5;';
      tile.appendChild(badge);
    }
    // Переключаем на contain чтобы не обрезало демку, показываем видео
    const vid = tile.querySelector('.gp-vid');
    const avaWrap = tile.querySelector('.gp-ava-wrap');
    if (vid) {
      vid.style.objectFit = 'contain';
      vid.style.background = '#000';
      vid.style.display = 'block';
    }
    if (avaWrap) avaWrap.style.display = 'none';
    // Автоматически открываем на весь экран
    _toggleTileFullscreen(tile);
  }
});

// Получили сигнал что кто-то остановил шаринг
socket.on('group-screen-share-stopped', ({ from }) => {
  if (!_groupCall) return;
  const tile = document.querySelector(`[data-participant="${from}"]`);
  if (tile) {
    tile.querySelector('.gp-ss-badge')?.remove();
    tile._isScreenSharing = false;
    // Убираем fullscreen если плитка была развёрнута
    if (_fullscreenTile === tile) _toggleTileFullscreen(tile);

    const vid = tile.querySelector('.gp-vid');
    const avaWrap = tile.querySelector('.gp-ava-wrap');

    // Получаем текущий remoteStream этого участника из peer connection
    const pc = groupPeers.get(from);
    let restored = false;
    if (pc && vid) {
      const receivers = pc.getReceivers();
      const videoReceiver = receivers.find(r => r.track?.kind === 'video');
      // Живая камера — восстанавливаем видео
      if (videoReceiver?.track && videoReceiver.track.readyState === 'live' && videoReceiver.track.enabled) {
        const newStream = new MediaStream([videoReceiver.track]);
        vid.srcObject = newStream;
        vid.style.background = '';
        vid.style.display = 'block';
        if (avaWrap) avaWrap.style.display = 'none';
        vid.play().catch(() => {});
        // Восстанавливаем ориентацию по реальному размеру кадра
        const applyOri = () => {
          if (vid.videoWidth && vid.videoHeight) {
            const isPortrait = vid.videoHeight > vid.videoWidth;
            vid.style.objectFit = isPortrait ? 'contain' : 'cover';
          } else {
            vid.style.objectFit = 'cover';
          }
        };
        if (vid.readyState >= 1 && vid.videoWidth) applyOri();
        else vid.addEventListener('loadedmetadata', applyOri, { once: true });
        tile._hasCamera = true;
        restored = true;
      }
    }
    // Нет живой камеры или нет peer — показываем аватарку
    if (!restored) {
      if (vid) {
        vid.srcObject = null;
        vid.style.objectFit = '';
        vid.style.background = '';
        vid.style.display = 'none';
      }
      if (avaWrap) avaWrap.style.display = 'flex';
      tile._hasCamera = false;
    }
  }
  toast(`${userNicknames[from] || from} остановил демонстрацию`, 'info', 1500);
});


// ── Полноэкранный режим для плитки участника ─────────────────────────────
let _fullscreenTile = null;

function _toggleTileFullscreen(tile) {
  const grid = document.getElementById('gcwGrid');
  const win  = document.getElementById('groupCallWin');
  if (!grid || !win) return;

  if (_fullscreenTile === tile) {
    // Выходим
    _fullscreenTile = null;
    tile.classList.remove('gp-tile-fullscreen');
    grid.classList.remove('has-fullscreen');
    win.classList.remove('has-fs-tile');
    _updateGcwGrid(grid.querySelectorAll('.gp-tile').length);
    return;
  }

  if (_fullscreenTile) {
    _fullscreenTile.classList.remove('gp-tile-fullscreen');
  }

  _fullscreenTile = tile;
  tile.classList.add('gp-tile-fullscreen');
  grid.classList.add('has-fullscreen');
  win.classList.add('has-fs-tile');
}

// Выход из fullscreen по Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && _fullscreenTile) {
    _toggleTileFullscreen(_fullscreenTile);
  }
}, { passive: true });

function toggleGroupMute() {
  _muted = !_muted;
  // Отключаем/включаем аудиотреки в localStream (для локального отображения и новых peer'ов)
  localStream?.getAudioTracks().forEach(t => { t.enabled = !_muted; });
  // Надёжный способ для уже установленных peer-соединений:
  // меняем enabled на треке сендера (это работает в отличие от track напрямую)
  groupPeers.forEach(pc => {
    pc.getSenders().forEach(sender => {
      if (sender.track?.kind === 'audio') {
        sender.track.enabled = !_muted;
      }
    });
  });
  // Обновляем иконку микрофона в своей плитке
  const micIco = document.getElementById('gp_mic_' + currentUser);
  if (micIco) {
    micIco.querySelector('i').className = _muted ? 'ti ti-microphone-off' : 'ti ti-microphone';
    micIco.style.color = _muted ? 'var(--danger)' : '';
  }
  const btn = document.getElementById('gcwMuteBtn');
  if (btn) {
    btn.querySelector('i').className = _muted ? 'ti ti-microphone-off' : 'ti ti-microphone';
    btn.style.background = _muted ? 'var(--danger)' : '';
    btn.classList.toggle('muted', _muted);
  }
}

// в”Ђв”Ђ SCREEN SHARE в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function _applyScreenShare(capturedStream) {
  if (!rtcPeer) { capturedStream.getTracks().forEach(t => t.stop()); return; }
  screenStream = capturedStream;
  const vid = screenStream.getVideoTracks()[0];
  if (!vid) { console.error('[SS] No video track in screen stream'); return; }

  console.log('[SS] Video track:', vid.id, vid.readyState, vid.label);

  const existingSender = rtcPeer.getSenders().find(s => s.track?.kind === 'video');

  if (existingSender) {
    // VIDEO CALL: use replaceTrack вЂ” seamless, no renegotiation needed, ontrack fires on receiver
    try {
      await existingSender.replaceTrack(vid);
      await _applyScreenSenderQuality(existingSender, _lastScreenShareOpts);
      console.log('[SS] replaceTrack done вЂ” receiver gets new video');
      // Signal to receiver via custom socket event so they know to show screen UI
      socket.emit('screen-share-started', { to: _callTarget, from: currentUser });
    } catch(e) { console.error('[SS] replaceTrack error:', e); return; }
  } else {
    // AUDIO CALL: add new video track then renegotiate
    const newSender = rtcPeer.addTrack(vid, screenStream);
    await _applyScreenSenderQuality(newSender, _lastScreenShareOpts);
    console.log('[SS] addTrack done, senders:', rtcPeer.getSenders().length);

    // Wait for stable state
    if (rtcPeer.signalingState !== 'stable') {
      await new Promise(res => {
        const iv = setInterval(() => {
          if (!rtcPeer || rtcPeer.signalingState === 'stable') { clearInterval(iv); res(); }
        }, 80);
        setTimeout(() => { clearInterval(iv); res(); }, 4000);
      });
    }
    try {
      const offer = await rtcPeer.createOffer({ offerToReceiveVideo: true });
      await rtcPeer.setLocalDescription(offer);
      console.log('[SS] Offer SDP (first 200):', offer.sdp.slice(0, 200));
      socket.emit('call-offer', { to: _callTarget, from: currentUser, sdp: offer });
      console.log('[SS] Renegotiation offer sent for audioв†’screen');
    } catch(e) { console.error('[SS] renegotiation error:', e); return; }
  }

  // При демонстрации экрана: скрываем split, показываем полноэкранный rv
  const win = document.getElementById('activeCallWin');
  const split = win?.querySelector('#cwSplit');
  if (split) split.style.display = 'none';
  // Добавляем или обновляем #rv поверх split для показа своего экрана
  let ssPreview = win?.querySelector('#ssPreview');
  if (!ssPreview && win) {
    ssPreview = document.createElement('video');
    ssPreview.id = 'ssPreview';
    ssPreview.autoplay = true; ssPreview.playsinline = true; ssPreview.muted = true;
    ssPreview.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:1;';
    win.insertBefore(ssPreview, win.querySelector('.cw-controls'));
  }
  if (ssPreview) { ssPreview.srcObject = screenStream; ssPreview.play().catch(() => {}); }
  // Маленький PIP своей камеры в углу
  const lv = win?.querySelector('#lv');
  if (lv && lv.tagName === 'VIDEO' && localStream) {
    lv.srcObject = localStream;
    lv.style.cssText = 'position:absolute;bottom:58px;right:10px;width:100px;height:75px;border-radius:8px;border:2px solid rgba(255,255,255,.25);object-fit:cover;z-index:3;display:block;';
    lv.play().catch(() => {});
  }

  _screenSharing = true;
  document.querySelectorAll('.ss-toggle').forEach(b => {
    b.style.background = 'var(--accent)';
    b.querySelector('i').className = 'ti ti-screen-share-off';
  });
  // Скрываем аватарку/имя во время демонстрации экрана
  const ac = document.getElementById('cwAudioContent');
  if (ac) { ac.style.display = 'none'; ac.style.pointerEvents = 'none'; }
  toast('Демонстрация экрана активна', 'success', 2500);

  vid.onended = () => { if (!_screenShareRestarting) switchToScreenShare(); }; // user clicks "stop sharing" in browser
}


async function switchToScreenShare() {
  if (!rtcPeer || !_connected) return;

  // Check if screen share is supported
  if (!navigator.mediaDevices?.getDisplayMedia) {
    const isMobile = /Android|iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isMobile) {
      await dialog({
        icon: 'ti-device-mobile', iconType: 'warning',
        title: 'Демонстрация экрана',
        msg: 'Мобильные браузеры не позволяют приложениям захватывать экран. Чтобы поделиться экраном, используйте Aura на компьютере или установите PWA-приложение.',
        ok: 'Понятно', cancel: null
      });
    } else {
      toast('Ваш браузер не поддерживает демонстрацию экрана', 'warning', 5000);
    }
    return;
  }
  if (_screenSharing) {
    _screenShareRestarting = true;
    screenStream?.getTracks().forEach(t => t.stop());
    _screenShareRestarting = false;
    screenStream = null; _screenSharing = false;
    socket.emit('screen-share-stopped', { to: _callTarget, from: currentUser });
    document.querySelectorAll('.ss-toggle').forEach(b => {
      b.style.background = ''; b.title = 'Экран';
      b.querySelector('i').className = 'ti ti-screen-share';
    });
    // Восстанавливаем аватарку/имя у шарера
    const ac = document.getElementById('cwAudioContent');
    if (ac) { ac.style.display = ''; ac.style.pointerEvents = ''; }
    // Убираем превью экрана и восстанавливаем split
    const win2 = document.getElementById('activeCallWin');
    if (win2) {
      win2.querySelector('#ssPreview')?.remove();
      const split2 = win2.querySelector('#cwSplit');
      if (split2) split2.style.display = '';
      // Восстанавливаем камеру в lv
      const lv = win2.querySelector('#lv');
      if (lv && lv.tagName === 'VIDEO' && localStream) {
        lv.srcObject = localStream;
        lv.style.cssText = ''; // сбрасываем inline стили — CSS класс управляет размером
        lv.play().catch(() => {});
      }
    }
    toast('Демонстрация остановлена', 'info', 2000);
    return;
  }

  // Показываем выбор качества, потом getDisplayMedia
  let _selectedOpts = await new Promise(res => showScreenQualityPicker(res));
  if (!_selectedOpts) return; // пользователь отменил

  _lastScreenShareOpts = _selectedOpts;
  const rz = _screenQualityProfile(_selectedOpts);
  const fps = rz.fps;

  let _capturedStream = null;
  try {
    _capturedStream = await navigator.mediaDevices.getDisplayMedia({
      video: { width:{ideal:rz.w}, height:{ideal:rz.h}, frameRate:{ideal:fps,max:fps} },
      audio: true
    });
  } catch(e) {
    if (e.name !== 'NotAllowedError' && e.name !== 'AbortError')
      toast('Не удалось захватить экран: ' + e.message, 'error');
    return;
  }
  if (!_capturedStream) return;

  await _applyScreenShare(_capturedStream);
}

function showScreenQualityPicker(cb) {
  const ov = $('dialogOverlay'), box = $('dialogBox');
  if (!ov || !box) { cb({ res:'720p', fps:'15' }); return; }
  box.innerHTML = `
    <div class="dlg-ico info"><i class="ti ti-screen-share"></i></div>
    <h3>Демонстрация экрана</h3>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
      <div>
        <p class="lbl mb-6">Разрешение</p>
        ${['1080p','720p','480p'].map((v,i) => `<label class="sq-opt${i===1?' sq-sel':''}"><input type="radio" name="sqr" value="${v}"${i===1?' checked':''}> ${v}</label>`).join('')}
      </div>
      <div>
        <p class="lbl mb-6">FPS</p>
        ${['30','15','10'].map((v,i) => `<label class="sq-opt${i===1?' sq-sel':''}"><input type="radio" name="sqf" value="${v}"${i===1?' checked':''}> ${v} FPS</label>`).join('')}
      </div>
    </div>
    <div class="dlg-btns">
      <button class="btn-secondary" id="dlgNo">Отмена</button>
      <button class="btn-primary" id="dlgOk"><i class="ti ti-screen-share"></i> Начать</button>
    </div>`;
  if (!document.getElementById('sqStyle')) {
    const st = document.createElement('style'); st.id='sqStyle';
    st.textContent='.sq-opt{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;cursor:pointer;font-size:13px;border:1.5px solid var(--border);margin-bottom:6px;transition:all .15s}.sq-opt:hover,.sq-opt.sq-sel{background:var(--active);border-color:var(--accent)}.sq-opt input{accent-color:var(--accent)}.mb-6{margin-bottom:6px}';
    document.head.appendChild(st);
  }
  ov.classList.add('open');
  box.querySelectorAll('input[type=radio]').forEach(r => r.addEventListener('change', () => {
    box.querySelectorAll(`[name=${r.name}]`).forEach(x => x.closest('label').classList.remove('sq-sel'));
    r.closest('label').classList.add('sq-sel');
  }));
  const close = v => { ov.classList.remove('open'); cb(v); };
  $('dlgOk').onclick = () => close({ res: box.querySelector('input[name=sqr]:checked')?.value||'720p', fps: box.querySelector('input[name=sqf]:checked')?.value||'15' });
  $('dlgNo').onclick = () => close(null);
  ov.onclick = e => { if (e.target===ov) close(null); };
}

// в”Ђв”Ђ END / CLEANUP в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function endCall(notifyPeers = true) {
  stopRing();
  if (notifyPeers && _groupCall) {
    // Групповой звонок — шлём завершение всем участникам с groupId
    const gid = currentRoom?.replace('group:','') || _callRoom?.replace('group:','') || '';
    const targets = [...new Set([
      ...groupPeers.keys(),
      ..._groupMembers,
      ...Array.from(_groupBotMembers),
      ..._groupBotTargets,
    ])];
    if (_callTarget && !targets.includes(_callTarget)) targets.push(_callTarget);
    targets.forEach(member => {
      socket.emit('call-end', { to: member, from: currentUser, groupId: gid });
    });
  } else if (notifyPeers && _callTarget) {
    socket.emit('call-end', { to: _callTarget, from: currentUser });
  }
  _cleanup();
}
function doLogout() {
  cancelCircleRecord();
  stopAudioPlayers();
  // Очищаем сессию и возвращаем на экран входа
  localStorage.removeItem('aura_user');
  localStorage.removeItem('aura_pass');
  localStorage.removeItem('aura_last_room');
  fetch('/api/logout', { method: 'POST' }).catch(() => {});
  setCsrfToken('');
  // Отключаемся от сокета
  socket.emit('logout', { username: currentUser });
  socket.disconnect();
  // Сбрасываем состояние
  currentUser = null;
  if (_inCall) endCall();
  // Показываем экран входа
  const chatApp = document.getElementById('chatApp');
  if (chatApp) chatApp.style.display = 'none';
  const loginScreen = document.getElementById('loginScreen');
  if (loginScreen) { loginScreen.style.display = 'flex'; loginScreen.classList.add('open'); }
  closeSettings();
  toast('Вы вышли из аккаунта', 'info', 2000);
}

function _cleanup() {
  _stopRelay();
  if (_connected) playCallSound('end'); // звук только если звонок был принят
  stopRing();
  // Add call record to chat if call was connected
  if (_callTarget && _callRoom && !_groupCall) {
    const dur = _callConnectedTime ? Math.floor((Date.now() - _callConnectedTime) / 1000) : 0;
    // Только звонивший (caller) сохраняет запись — сервер разошлёт обоим
    if (_isCaller) {
      socket.emit('save-call-record', {
        room: _callRoom, from: currentUser, to: _callTarget,
        isVid: _callIsVid, isCaller: true,
        connected: !!_callConnectedTime, dur,
        timestamp: Date.now()
      });
    }
  }
  _callConnectedTime = null;
  _callRoom = null;
  _partnerSharing = false;

  if (_callAutoTimeout) { clearTimeout(_callAutoTimeout); _callAutoTimeout = null; }
  _releaseWakeLock();
  stopBotSpeechRecognition();
  _inCall = false; _connected = false; _screenSharing = false; _muted = false; _callNoCamera = false; _botSilentCall = false;
  rtcPeer?.close(); rtcPeer = null;
  // Close all group peer connections
  groupPeers.forEach(pc => pc.close());
  groupPeers.clear();
  localStream?.getTracks().forEach(t => t.stop()); localStream = null;
  screenStream?.getTracks().forEach(t => t.stop()); screenStream = null;
  _groupScreenStream?.getTracks().forEach(t => t.stop()); _groupScreenStream = null;
  _groupScreenSharing = false;
  _groupCall = false;
  _groupMembers = [];
  _groupBotMembers = new Set();
  _groupBotTargets = [];
  _callGroupName = null;
  _gcwFacingMode = 'user'; // сбрасываем на фронтальную камеру
  _cwFacingMode  = 'user';
  document.querySelectorAll('.call-win-float').forEach(w => { if (w._timer) clearInterval(w._timer); w.remove(); });
  document.querySelectorAll('.group-call-win').forEach(w => w.remove());
  if (callModal) callModal.classList.remove('open');
  if (callAct) callAct.innerHTML = '';
  if (callNm)  callNm.textContent = '';
  if (callSt)  callSt.textContent = '';
  _callTarget = null;
  _pendingBotCall = null;
}

let _callConnectedTime = null;
let _callNoCamera = false;
let _callAutoTimeout = null; // авто-сброс через 60с если не ответили

function addCallRecord(label, extra, time) {
  const row = document.createElement('div');
  row.className = 'call-record';
  row.innerHTML = `
    <span class="cr-label">${label}</span>
    <span class="cr-extra">${extra}</span>
    <span class="cr-time">${time}</span>`;
  messagesDiv?.appendChild(row);
  if (messagesDiv) messagesDiv.scrollTop = messagesDiv.scrollHeight;
}


// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// VIDEO CIRCLE — fullscreen viewer  ← КРАСОТА
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// в”Ђв”Ђ Video Circle в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Одно нажатие:  expand в чате (сообщения плавно отодвигаются)
// Двойное:       fullscreen на весь экран
// Конец видео:   автоматически схлопывается обратно

let _vcExpandedId   = null;
let _vcExpandTimer  = null;
let _vcTapCount     = 0;    // счётчик тапов
let _vcTapTimer     = null; // таймер для double-tap

// ── Одно нажатие: увеличиваем на месте + скроллим к нему
// ── Двойное нажатие: fullscreen overlay
function vcTogglePlay(id) {
  event?.preventDefault?.();
  event?.stopPropagation?.();

  _vcTapCount++;
  clearTimeout(_vcTapTimer);

  if (_vcTapCount === 1) {
    // Ждём 260ms — если второго тапа нет, считаем одиночным
    _vcTapTimer = setTimeout(() => {
      _vcTapCount = 0;
      _vcSingleTap(id);
    }, 260);
  } else {
    // Double-tap в†’ fullscreen
    _vcTapCount = 0;
    clearTimeout(_vcTapTimer);
    _vcOpenFullscreen(id);
  }
}

function _vcSingleTap(id) {
  const v    = document.getElementById(id);
  const wrap = document.getElementById(id + '_wrap');
  if (!v || !wrap) return;

  const isExpanded = wrap.classList.contains('vc-expanded');

  if (isExpanded) {
    // Пауза/воспроизведение если уже расширен
    if (v.paused) v.play().catch(() => {});
    else v.pause();
    // Обновляем overlay
    const ov = document.getElementById(id + '_ov');
    if (ov) {
      ov.querySelector('i').className = v.paused ? 'ti ti-player-play vc-play-ico' : 'ti ti-player-pause vc-play-ico';
      ov.style.opacity = v.paused ? '1' : '0';
    }
    return;
  }

  // Collapse any other expanded
  if (_vcExpandedId && _vcExpandedId !== id) {
    _vcCollapse(_vcExpandedId);
  }

  _vcExpand(id);
}

function _vcExpand(id) {
  const v    = document.getElementById(id);
  const wrap = document.getElementById(id + '_wrap');
  const row  = wrap?.closest('.msg-row');
  if (!v || !wrap) return;

  _vcExpandedId = id;

  // Целевой размер — вписываем в ширину чата
  const msgs  = document.getElementById('messages');
  const msgsW = msgs ? msgs.clientWidth - 32 : window.innerWidth - 32; // 16px padding each side
  const target = Math.min(Math.floor(msgsW), window.innerWidth <= 480 ? 260 : 340);

  // Плавно увеличиваем wrap — сообщения автоматически раздвинутся вниз
  wrap.style.transition = 'width .35s cubic-bezier(.16,1,.3,1), height .35s cubic-bezier(.16,1,.3,1), box-shadow .35s, border-radius .35s';
  wrap.style.width      = target + 'px';
  wrap.style.height     = target + 'px';
  wrap.style.boxShadow  = '0 8px 32px rgba(0,0,0,.45)';
  wrap.style.zIndex     = '10';
  wrap.classList.add('vc-expanded');

  // Видео внутри
  v.style.transition = 'width .35s cubic-bezier(.16,1,.3,1), height .35s cubic-bezier(.16,1,.3,1)';
  v.style.width  = target + 'px';
  v.style.height = target + 'px';

  // Прячем иконку play
  const ov = document.getElementById(id + '_ov');
  if (ov) { ov.style.transition = 'opacity .2s'; ov.style.opacity = '0'; }

  // Запускаем
  v.play().catch(() => {});
  v.onended = () => _vcCollapse(id);

  // Скроллим чтобы квадрат был виден — после анимации
  setTimeout(() => {
    const wrapEl = document.getElementById(id + '_wrap');
    if (wrapEl && msgs) {
      const wrapRect = wrapEl.getBoundingClientRect();
      const msgsRect = msgs.getBoundingClientRect();
      // Если низ квадрата вылазит за нижний край области — скроллим вниз
      if (wrapRect.bottom > msgsRect.bottom - 20) {
        const delta = wrapRect.bottom - msgsRect.bottom + 24;
        msgs.scrollBy({ top: delta, behavior: 'smooth' });
      }
      // Если верх квадрата выше верхнего края — скроллим вверх
      else if (wrapRect.top < msgsRect.top + 10) {
        msgs.scrollBy({ top: wrapRect.top - msgsRect.top - 10, behavior: 'smooth' });
      }
    }
  }, 380); // после завершения анимации

  // При клике на расширенный — пауза/плей
  wrap._expandHandler = (e) => {
    e.stopPropagation();
    _vcSingleTap(id);
  };
  wrap.addEventListener('click', wrap._expandHandler);
}

// в”Ђв”Ђ Collapse РѕР±СЂР°С‚РЅРѕ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function _vcCollapse(id) {
  const v    = document.getElementById(id);
  const wrap = document.getElementById(id + '_wrap');
  if (!v || !wrap) return;

  const origSize = window.innerWidth <= 480 ? '160px' : '180px'; // из CSS

  wrap.style.transition = 'width .3s cubic-bezier(.16,1,.3,1), height .3s cubic-bezier(.16,1,.3,1), box-shadow .3s';
  wrap.style.width  = origSize;
  wrap.style.height = origSize;
  wrap.style.boxShadow = '';
  wrap.style.zIndex = '';
  wrap.classList.remove('vc-expanded');

  v.style.width  = origSize;
  v.style.height = origSize;

  const ov = document.getElementById(id + '_ov');
  if (ov) {
    ov.style.opacity = '1';
    ov.querySelector('i').className = 'ti ti-player-play vc-play-ico';
  }

  v.pause();
  v.onended = null;

  if (wrap._expandHandler) {
    wrap.removeEventListener('click', wrap._expandHandler);
    wrap._expandHandler = null;
  }

  if (_vcExpandedId === id) _vcExpandedId = null;
}

// в”Ђв”Ђ Double-tap в†’ fullscreen overlay в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function _vcOpenFullscreen(id) {
  const v = document.getElementById(id);
  if (!v) return;

  // Если был расширен — сначала коллапсируем
  if (_vcExpandedId === id) _vcCollapse(id);

  const src = v.src || v.currentSrc;
  const overlay = document.createElement('div');
  overlay.id = id + '_fso';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.95);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;animation:fadeIn .2s ease;touch-action:none;';

  const vSize = Math.min(window.innerWidth * 0.92, window.innerHeight * 0.78, 520);
  const vid2 = document.createElement('video');
  vid2.src = src;
  vid2.controls = true;
  vid2.autoplay = true;
  vid2.playsInline = true;
  vid2.loop = true;
  vid2.setAttribute('playsinline','');
  vid2.style.cssText = `width:${vSize}px;height:${vSize}px;object-fit:cover;border-radius:18px;display:block;box-shadow:0 8px 48px rgba(0,0,0,.6);`;

  const hint = document.createElement('div');
  hint.style.cssText = 'color:rgba(255,255,255,.45);font-size:12px;text-align:center;';
  hint.textContent = 'Дважды нажмите для закрытия';

  const closeBtn = document.createElement('button');
  closeBtn.style.cssText = 'background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);color:#fff;padding:9px 28px;border-radius:22px;font-size:14px;cursor:pointer;backdrop-filter:blur(8px);font-family:inherit;';
  closeBtn.innerHTML = '<i class="ti ti-x"></i> Закрыть';
  closeBtn.onclick = () => overlay.remove();

  overlay.appendChild(vid2);
  overlay.appendChild(hint);
  overlay.appendChild(closeBtn);

  // Закрытие по двойному тапу или клику вне видео
  let _fsoTaps = 0, _fsoTimer = null;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target === hint) {
      _fsoTaps++;
      clearTimeout(_fsoTimer);
      _fsoTimer = setTimeout(() => { _fsoTaps = 0; }, 350);
      if (_fsoTaps >= 2) overlay.remove();
    }
  });

  document.body.appendChild(overlay);
  v.pause(); // пауза оригинала
}

function _vcCloseFullscreen(id) {
  document.getElementById(id + '_fso')?.remove();
}

// Оставляем для совместимости (ondblclick="viewMedia" в старом HTML)
function closeVcFullscreen(id) { _vcCloseFullscreen(id); }

function vcShowDuration(id) {
  const v   = document.getElementById(id);
  const dur = document.getElementById(id + '_dur');
  if (!v || !dur || !isFinite(v.duration)) return;
  const m = Math.floor(v.duration / 60);
  const s = Math.floor(v.duration % 60);
  dur.textContent = `${m}:${s.toString().padStart(2,'0')}`;
}

function vcShowDuration(id) {
  const v   = document.getElementById(id);
  const dur = document.getElementById(id + '_dur');
  if (!v || !dur || !isFinite(v.duration)) return;
  const m = Math.floor(v.duration / 60);
  const s = Math.floor(v.duration % 60);
  dur.textContent = `${m}:${s.toString().padStart(2,'0')}`;
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// TEXT FORMAT BAR — панель форматирования
// Появляется при выделении мышью в поле ввода
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
(function() {
  'use strict';
  let _bar = null;
  let _skip = false;

  function removeBar() { _bar && (_bar.remove(), _bar = null); }

  function wrapSel(ta, before, after) {
    const s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) return;
    const sel = ta.value.slice(s, e);
    ta.value = ta.value.slice(0,s) + before + sel + after + ta.value.slice(e);
    ta.selectionStart = s + before.length;
    ta.selectionEnd   = e + before.length;
    ta.dispatchEvent(new Event('input', {bubbles:true}));
    ta.focus();
  }

  function makeBar(ta, x, y) {
    removeBar();
    const bar = document.createElement('div');
    bar.className = 'fmt-bar';
    _bar = bar;

    const BTNS = [
      { html:'<b>B</b>',   title:'Жирный',        fn:()=>wrapSel(ta,'**','**') },
      { html:'<i>I</i>',   title:'Курсив',         fn:()=>wrapSel(ta,'_','_') },
      { html:'<u>U</u>',   title:'Подчёркнутый',   fn:()=>wrapSel(ta,'__','__') },
      { html:'<s>S</s>',   title:'Зачёркнутый',    fn:()=>wrapSel(ta,'~~','~~') },
      { html:'<code style="font-size:11px;font-family:monospace">`·`</code>', title:'Моноширинный', fn:()=>wrapSel(ta,'`','`') },
    ];

    BTNS.forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'fmt-btn';
      btn.title = b.title;
      btn.innerHTML = b.html;
      btn.addEventListener('mousedown', e => { e.preventDefault(); b.fn(); removeBar(); });
      bar.appendChild(btn);
    });

    // Разделитель
    const sep = document.createElement('div');
    sep.className = 'fmt-sep';
    bar.appendChild(sep);

    // Кнопка ссылки
    const lBtn = document.createElement('button');
    lBtn.className = 'fmt-btn';
    lBtn.title = 'Вставить ссылку';
    lBtn.innerHTML = '<i class="ti ti-link"></i>';
    lBtn.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); showLink(ta, bar, x, y); });
    bar.appendChild(lBtn);

    // Добавляем в DOM (скрытым), потом позиционируем
    bar.style.visibility = 'hidden';
    document.body.appendChild(bar);

    requestAnimationFrame(() => {
      const bw = bar.offsetWidth || 250;
      const bh = bar.offsetHeight || 42;
      let lx = x - bw / 2;
      let ly = y - bh - 10;
      lx = Math.max(6, Math.min(lx, window.innerWidth  - bw - 6));
      ly = ly < 6 ? y + 10 : ly;
      bar.style.left = lx + 'px';
      bar.style.top  = ly + 'px';
      bar.style.visibility = '';
    });
  }

  function showLink(ta, bar, ox, oy) {
    // Сохраняем позицию выделения
    const ss = ta.selectionStart, se = ta.selectionEnd;
    bar.innerHTML = '';
    const row = document.createElement('div');
    row.className = 'fmt-link-row';
    const inp = document.createElement('input');
    inp.className = 'fmt-link-input';
    inp.placeholder = 'https://...';
    inp.type = 'text';
    const ok = document.createElement('button');
    ok.className = 'fmt-link-ok';
    ok.innerHTML = '<i class="ti ti-check"></i>';

    const apply = () => {
      let url = inp.value.trim();
      if (!url) { removeBar(); ta.focus(); return; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      const sel = ta.value.slice(ss, se) || url;
      ta.value = ta.value.slice(0, ss) + sel + ta.value.slice(se);
      window._auraInputLinks = (window._auraInputLinks || [])
        .filter(r => r.end <= ss || r.start >= se);
      window._auraInputLinks.push({ start: ss, end: ss + sel.length, text: sel, url });
      ta.selectionStart = ta.selectionEnd = ss + sel.length;
      ta.dispatchEvent(new Event('input', {bubbles:true}));
      removeBar(); ta.focus();
    };

    ok.addEventListener('mousedown', e => { e.preventDefault(); apply(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter')  { e.preventDefault(); apply(); }
      if (e.key === 'Escape') { removeBar(); ta.focus(); }
    });

    row.appendChild(inp); row.appendChild(ok);
    bar.appendChild(row);

    requestAnimationFrame(() => {
      const bw = bar.offsetWidth || 240;
      let lx = ox - bw / 2;
      lx = Math.max(6, Math.min(lx, window.innerWidth - bw - 6));
      bar.style.left = lx + 'px';
      inp.focus();
    });
  }

  // Закрытие по клику вне
  document.addEventListener('mousedown', e => {
    if (_skip) return;
    if (_bar && !_bar.contains(e.target)) removeBar();
  });

  // Инициализация — вешаем на msgInput
  function init() {
    const ta = document.getElementById('msgInput');
    if (!ta || ta._fmtOk) return;
    ta._fmtOk = true;

    // Панель появляется ТОЛЬКО по ПКМ и только если есть выделение
    ta.addEventListener('contextmenu', e => {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim();
      if (!sel) return; // нет выделения — даём браузеру показать стандартное меню
      e.preventDefault();
      e.stopPropagation();
      makeBar(ta, e.clientX, e.clientY);
    });

    ta.addEventListener('input', () => {
      const ranges = window._auraInputLinks || [];
      if (!ranges.length) return;
      const value = ta.value;
      window._auraInputLinks = ranges.map(r => {
        if (value.slice(r.start, r.end) === r.text) return r;
        const near = value.indexOf(r.text, Math.max(0, r.start - 20));
        const pos = near >= 0 ? near : value.indexOf(r.text);
        return pos >= 0 ? { ...r, start: pos, end: pos + r.text.length } : null;
      }).filter(Boolean);
    });

    // Touch: показываем после долгого нажатия/выделения
    ta.addEventListener('touchend', () => {
      setTimeout(() => {
        const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim();
        if (!sel) { removeBar(); return; }
        const r = ta.getBoundingClientRect();
        makeBar(ta, r.left + r.width / 2, r.top - 8);
      }, 200);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('load', init);
})();

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// VOICE PLAYER  ← КРАСОТА + УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// Audio playback lives in audio-player.js.

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    const meta = e.metaKey || e.ctrlKey;
    if (meta && e.key === 'k') { e.preventDefault(); searchBox?.focus(); }
    if (meta && e.key === ',') { e.preventDefault(); openSettings(); }
    if (e.key === 'Escape') {
      closeSettings(); closeGroupModal();
      $('groupModal')?.classList.remove('open');
      $('settingsModal')?.classList.remove('open');
      $('dialogOverlay')?.classList.remove('open');
    }
  });
}

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// SIDEBAR MOBILE  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
let sidebarOverlay = null;
function toggleSidebar() {
  sidebar.classList.toggle('open');
  if (sidebar.classList.contains('open')) {
    if (!sidebarOverlay) {
      sidebarOverlay = document.createElement('div');
      sidebarOverlay.className = 'sidebar-overlay open';
      sidebarOverlay.onclick = toggleSidebar;
      document.body.appendChild(sidebarOverlay);
    } else sidebarOverlay.classList.add('open');
  } else {
    sidebarOverlay?.classList.remove('open');
  }
}
function closeSidebarMobile() {
  sidebar.classList.remove('open');
  sidebarOverlay?.classList.remove('open');
}

// Swipe to close sidebar on mobile
let _swipeX = 0;
document.addEventListener('touchstart', e => { _swipeX = e.touches[0].clientX; }, { passive:true });
document.addEventListener('touchend', e => {
  if (sidebar.classList.contains('open') && _swipeX > 80 && e.changedTouches[0].clientX - _swipeX < -60)
    toggleSidebar();
}, { passive:true });

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// REALTIME POLLING  ← УДОБСТВО: fallback
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// Smart real-time polling вЂ” every 8s as fallback for socket misses
let _lastFriendsHash = '';
let _lastReqsHash    = '';
let _lastSentReqsHash = '';
setInterval(async () => {
  const revision = groupRevision;
  if (!currentUser) return;
  try {
    const r = await fetch('/api/get-user-data', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: currentUser })
    });
    const d = await r.json();
    // Only re-render if data actually changed (compare hashes)
    const newFrHash = JSON.stringify((d.friends||[]).sort());
    const newRqHash = JSON.stringify((d.friendRequests||[]).sort());
    const newSentRqHash = JSON.stringify((d.sentFriendRequests||[]).sort());
    if (newFrHash !== _lastFriendsHash) {
      _lastFriendsHash = newFrHash;
      friends = d.friends || [];
      renderFriends();
    }
    if (newRqHash !== _lastReqsHash) {
      // Тот же guard от устаревшего ответа: если недавно было real-time событие
      // по заявкам, а сервер вернул пусто — это старый снимок, не затираем.
      const stale = Date.now() - _lastReqSocketAt < 10000 && friendRequests.length && !(d.friendRequests || []).length;
      if (!stale) {
        _lastReqsHash = newRqHash;
        friendRequests = d.friendRequests || [];
        renderRequests();
        updateReqBadge();
      }
    }
    if (newSentRqHash !== _lastSentReqsHash) {
      _lastSentReqsHash = newSentRqHash;
      sentFriendRequests = d.sentFriendRequests || [];
      renderRequests();
    }
    syncGroupList(d.groups, revision);
  } catch {}
}, 8000);
// Keep-alive ping every 5s
// Увеличенный интервал — браузеры throttle-ят таймеры в фоне до ~60с
// Socket.IO сам поддерживает соединение через собственный keepalive
setInterval(() => { if (currentUser && socket.connected) socket.emit('ping'); }, 20000);

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
// ONLINE BADGE  ← УДОБСТВО
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
socket.on('online-count', count => {
  if (onlineCount) onlineCount.textContent = count;
  if (onlinePill) onlinePill.style.display = count > 0 ? '' : 'none';
});
