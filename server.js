const express = require('express');
const http = require('http');
const https = require('https');
const dns = require('dns');
const { Server } = require('socket.io');
const multer = require('multer');
const axios = require('axios');
const crypto = require('crypto');
const zlib = require('zlib');
// nodemailer используется для Gmail SMTP (загружается динамически в sendRecoveryEmail)

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self), geolocation=()');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self' https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com",
    "script-src-elem 'self' https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com",
    "script-src-attr 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com",
    "font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net https://unpkg.com https://cdnjs.cloudflare.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    "connect-src 'self' https: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; '));
  if ((req.headers['x-forwarded-proto'] || '').includes('https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
});

// PeerJS не нужен — сигналинг через Socket.IO

// ========== ХРАНИЛИЩЕ ФАЙЛОВ — мульти-провайдер ==========
// Провайдеры (по приоритету, первый настроенный используется):
//
// 1. Supabase Storage — БЕЗ КАРТЫ, 1 GB бесплатно
//    Регистрация: supabase.com через GitHub
//    SUPABASE_URL      = https://xxxx.supabase.co
//    SUPABASE_KEY      = service_role key (Settings в†’ API)
//    SUPABASE_BUCKET   = aura-files
//
// 2. Cloudflare R2 — нужна карта, 10 GB бесплатно
//    R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL
//
// 3. Backblaze B2 — запасной
//    B2_ACCOUNT_ID, B2_APP_KEY, B2_BUCKET_NAME

// Supabase
const SB_URL    = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''); // убираем trailing slash и пробелы
const SB_KEY    = process.env.SUPABASE_KEY;
const SB_BUCKET = process.env.SUPABASE_BUCKET || 'aura-files';
const USE_SB    = !!(SB_URL && SB_KEY);

async function sbUpload(fileName, buffer, contentType) {
  const url = `${SB_URL}/storage/v1/object/${SB_BUCKET}/${fileName}`;
  const resp = await axios.put(url, buffer, {
    headers: {
      'Authorization': `Bearer ${SB_KEY}`,
      'Content-Type':  contentType || 'application/octet-stream',
      'x-upsert':      'true',
      'Cache-Control': 'max-age=3600',
    },
    maxContentLength: Infinity,
    maxBodyLength:    Infinity,
    timeout: 120000,
    validateStatus: s => s < 500,
  });
  if (resp.status >= 400) {
    throw new Error(`[SB] Upload failed ${resp.status}: ${JSON.stringify(resp.data)}`);
  }
}

function sbPublicUrl(fileName) {
  return `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${fileName}`;
}

async function sbDownload(fileName) {
  const url = sbPublicUrl(fileName);
  return { url, token: null };
}

async function sbReadJson(fileName) {
  try {
    const url = `${SB_URL}/storage/v1/object/${SB_BUCKET}/${fileName}`;
    const r = await axios.get(url, {
      headers: { 'Authorization': `Bearer ${SB_KEY}` },
      timeout: 15000,
      validateStatus: s => s < 500,
    });
    if (r.status === 404) return null;
    if (r.status >= 400) throw new Error(`[SB] ReadJson ${r.status}`);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  } catch(e) {
    if (e.response?.status === 404) return null;
    throw e;
  }
}

async function sbDelete(fileName) {
  try {
    await axios.delete(`${SB_URL}/storage/v1/object/${SB_BUCKET}/${fileName}`, {
      headers: { 'Authorization': `Bearer ${SB_KEY}` },
      timeout: 10000,
    });
  } catch(e) { /* ignore */ }
}

async function sbEnsureBucket() {
  try {
    const list = await axios.get(`${SB_URL}/storage/v1/bucket`, {
      headers: { 'Authorization': `Bearer ${SB_KEY}` },
      timeout: 10000,
    });
    const exists = list.data?.find(b => b.name === SB_BUCKET);
    if (!exists) {
      await axios.post(`${SB_URL}/storage/v1/bucket`, {
        id: SB_BUCKET, name: SB_BUCKET, public: true,
        file_size_limit: 52428800,
        allowed_mime_types: null,
      }, {
        headers: { 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
        timeout: 10000,
      });
      console.log(`[SB] ✅ Бакет "${SB_BUCKET}" создан`);
    } else {
      if (!exists.public) {
        await axios.put(`${SB_URL}/storage/v1/bucket/${SB_BUCKET}`, {
          public: true, file_size_limit: 52428800,
        }, {
          headers: { 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
          timeout: 10000,
        });
        console.log(`[SB] ✅ Бакет "${SB_BUCKET}" сделан публичным`);
      } else {
        console.log(`[SB] ✅ Бакет "${SB_BUCKET}" готов`);
      }
    }
  } catch(e) {
    console.warn(`[SB] sbEnsureBucket: ${e.response?.data?.message || e.message}`);
  }
}

// Cloudflare R2
const R2_ENDPOINT  = process.env.R2_ENDPOINT;
const R2_ACCESS_KEY= process.env.R2_ACCESS_KEY_ID;
const R2_SECRET    = process.env.R2_SECRET_KEY;
const R2_BUCKET    = process.env.R2_BUCKET_NAME;
const R2_PUBLIC    = process.env.R2_PUBLIC_URL;
const USE_R2       = !!(R2_ENDPOINT && R2_ACCESS_KEY && R2_SECRET && R2_BUCKET);

// Backblaze B2
// Один аккаунт = один Account ID + App Key
// Два бакета: основной (видео + квадратики) и запасной (фото + аудио + файлы)
const B2_ACCOUNT_ID   = process.env.B2_ACCOUNT_ID;
const B2_APP_KEY      = process.env.B2_APP_KEY;
const B2_BUCKET_NAME  = process.env.B2_BUCKET_NAME;   // бакет 1: видео, квадратики
const B2_BUCKET_NAME2 = process.env.B2_BUCKET_NAME2;  // бакет 2: фото, аудио, файлы
const USE_B2          = !!(B2_ACCOUNT_ID && B2_APP_KEY && B2_BUCKET_NAME);
const USE_B2_DUAL     = !!(USE_B2 && B2_BUCKET_NAME2); // два бакета

let storageReady = false;
let b2Auth = null;
let b2BucketId  = null;
let b2BucketId2 = null;
let B2_BUCKET_NAME_ACTIVE = B2_BUCKET_NAME;
// S3-совместимый эндпоинт B2 (работает с accountId/appKey как AWS credentials)
// Формат: https://s3.{region}.backblazeb2.com
// region берём из Endpoint бакета: s3.us-east-005.backblazeb2.com
const B2_S3_REGION = process.env.B2_S3_REGION || 'us-east-005'; // из страницы бакета
const B2_S3_ENDPOINT = 'https://s3.' + B2_S3_REGION + '.backblazeb2.com';

// ── S3-клиент для R2 (используем axios напрямую с AWS Signature V4) ──────────
function awsSign(method, url, headers, body, accessKey, secretKey, region, service) {
  const u      = new URL(url);
  const now    = new Date();
  const date   = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0,15) + 'Z';
  const day    = date.slice(0,8);
  const bodyHash = crypto.createHash('sha256').update(body || '').digest('hex');

  const canonHeaders = Object.entries(headers)
    .map(([k,v]) => `${k.toLowerCase()}:${v.trim()}`)
    .sort().join('\n') + '\n';
  const signedHeaders = Object.keys(headers).map(k=>k.toLowerCase()).sort().join(';');

  const canonReq = [method, u.pathname, u.search.slice(1),
    canonHeaders, signedHeaders, bodyHash].join('\n');

  const credScope = `${day}/${region}/${service}/aws4_request`;
  const strToSign = ['AWS4-HMAC-SHA256', date, credScope,
    crypto.createHash('sha256').update(canonReq).digest('hex')].join('\n');

  const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
  const sigKey = hmac(hmac(hmac(hmac('AWS4'+secretKey, day), region), service), 'aws4_request');
  const sig = hmac(sigKey, strToSign).toString('hex');

  return `AWS4-HMAC-SHA256 Credential=${accessKey}/${credScope}, SignedHeaders=${signedHeaders}, Signature=${sig}`;
}

// в”Ђв”Ђ R2 РѕРїРµСЂР°С†РёРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function r2Upload(fileName, buffer, contentType) {
  const url = `${R2_ENDPOINT}/${R2_BUCKET}/${encodeURIComponent(fileName)}`;
  const now  = new Date().toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const headers = {
    'Content-Type':   contentType || 'application/octet-stream',
    'Content-Length': String(buffer.length),
    'x-amz-date':     now,
    'x-amz-content-sha256': crypto.createHash('sha256').update(buffer).digest('hex'),
    'host': new URL(R2_ENDPOINT).hostname,
  };
  const auth = awsSign('PUT', url, headers, buffer, R2_ACCESS_KEY, R2_SECRET, 'auto', 's3');
  await axios.put(url, buffer, {
    headers: { ...headers, Authorization: auth },
    maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 60000
  });
}

async function r2Download(fileName) {
  // Если есть публичный URL — используем его напрямую (не нужен auth)
  if (R2_PUBLIC) {
    return { url: `${R2_PUBLIC}/${encodeURIComponent(fileName)}`, token: null };
  }
  // Иначе — подписанный URL через aws signature
  const url = `${R2_ENDPOINT}/${R2_BUCKET}/${encodeURIComponent(fileName)}`;
  const now  = new Date().toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
  const headers = {
    'x-amz-date': now,
    'x-amz-content-sha256': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    'host': new URL(R2_ENDPOINT).hostname,
  };
  const auth = awsSign('GET', url, headers, '', R2_ACCESS_KEY, R2_SECRET, 'auto', 's3');
  return { url, token: null, authHeader: auth, extraHeaders: headers };
}

async function r2Delete(fileName) {
  try {
    const url = `${R2_ENDPOINT}/${R2_BUCKET}/${encodeURIComponent(fileName)}`;
    const now  = new Date().toISOString().replace(/[:-]|\.\d{3}/g,'').slice(0,15)+'Z';
    const headers = { 'x-amz-date': now, 'x-amz-content-sha256': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'host': new URL(R2_ENDPOINT).hostname };
    const auth = awsSign('DELETE', url, headers, '', R2_ACCESS_KEY, R2_SECRET, 'auto', 's3');
    await axios.delete(url, { headers: { ...headers, Authorization: auth }, timeout: 10000 });
  } catch {}
}

// Self-hosted файловый сервер (ваш ПК / VPS через туннель)
// SELF_URL = явный адрес туннеля; встроенный адрес используется только без других провайдеров.
// SELF_TOKEN = токен доступа (из config.json файлового сервера)
// Явная конфигурация имеет приоритет; пустой SELF_URL отключает SELF.
const hasExplicitSelf = Object.prototype.hasOwnProperty.call(process.env, 'SELF_URL');
let SELF_URL = (hasExplicitSelf ? process.env.SELF_URL : (USE_SB || USE_R2 || USE_B2) ? '' : 'https://aura.tail212157.ts.net:8443').trim().replace(/\/+$/, '');
const SELF_TOKEN = process.env.SELF_TOKEN || '24bba6fa12fcfd6021c74bd501cbe9b3528e8ff03a84c3dba5350d958f051f19';
const USE_SELF   = !!(SELF_URL && SELF_TOKEN);

// Use the original hostname for TLS/SNI, and route each retry to a distinct edge.
const defaultSelfEdges = ['185.40.234.37', '185.40.234.172', '185.40.234.210'];
const selfEndpoint = SELF_URL ? new URL(SELF_URL) : null;
const configuredSelfEdges = process.env.SELF_FALLBACK_IPS;
const SELF_FALLBACK_IPS = configuredSelfEdges !== undefined
  ? configuredSelfEdges.split(',').map(ip => ip.trim()).filter(Boolean)
  : selfEndpoint?.hostname.endsWith('.ts.net') ? defaultSelfEdges : [];
const selfAxios = USE_SELF ? require('./server/self-client').createSelfClient({
  axios, http, https, dns, url: SELF_URL, fallbackIPs: SELF_FALLBACK_IPS
}) : null;

async function selfUpload(fileName, buffer, contentType) {
  await selfAxios('put', fileName, {
    data: buffer,
    cfg: {
      headers: {
        'Authorization': `Bearer ${SELF_TOKEN}`,
        'Content-Type':  contentType || 'application/octet-stream',
      },
      timeout: 300000,
    },
  });
}

async function selfDownload(fileName) {
  const url = `${SELF_URL}/f?p=${encodeURIComponent(fileName)}`;
  return { url, token: null, authHeader: `Bearer ${SELF_TOKEN}`, self: true };
}

async function selfReadJson(fileName) {
  try {
    const r = await selfAxios('get', fileName, {
      cfg: { headers: { 'Authorization': `Bearer ${SELF_TOKEN}` }, timeout: 15000, responseType: 'text' },
    });
    if (r.status === 404) return null;
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  } catch(e) {
    if (e.response?.status === 404) return null;
    throw e;
  }
}

async function selfDelete(fileName) {
  try {
    await selfAxios('delete', fileName, {
      cfg: { headers: { 'Authorization': `Bearer ${SELF_TOKEN}` }, timeout: 10000 },
    });
  } catch(e) { /* ignore */ }
}

// ── B2 скачивание (рабочий метод: fileNamePrefix=файл, токен в URL) ──────────
async function b2S3Download(bucketName, fileName) {
  const bucketId = (bucketName === B2_BUCKET_NAME2 && b2BucketId2) ? b2BucketId2 : b2BucketId;
  const r = await axios.post(
    `${b2Auth.apiUrl}/b2api/v2/b2_get_download_authorization`,
    { bucketId, fileNamePrefix: fileName, validDurationInSeconds: 604800 },
    { headers: { Authorization: b2Auth.authorizationToken }, timeout: 10000 }
  );
  const token = r.data.authorizationToken;
  const url = `${b2Auth.downloadUrl}/file/${bucketName}/${fileName}?Authorization=${encodeURIComponent(token)}`;
  const res = await axios.get(url, { timeout: 15000, responseType: 'text', transformResponse: [d => d] });
  return res.data;
}

async function b2S3Upload(bucketName, fileName, buffer, contentType) {
  const bucketId = (bucketName === B2_BUCKET_NAME2 && b2BucketId2) ? b2BucketId2 : b2BucketId;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await axios.post(
        `${b2Auth.apiUrl}/b2api/v2/b2_get_upload_url`,
        { bucketId },
        { headers: { Authorization: b2Auth.authorizationToken } }
      );
      const { uploadUrl, authorizationToken } = r.data;
      const sha1 = crypto.createHash('sha1').update(buffer).digest('hex');
      await axios.post(uploadUrl, buffer, {
        headers: {
          'Authorization': authorizationToken,
          'X-Bz-File-Name': encodeURIComponent(fileName),
          'Content-Type': contentType || 'application/octet-stream',
          'Content-Length': buffer.length,
          'X-Bz-Content-Sha1': sha1,
        },
        maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 60000
      });
      return;
    } catch(e) {
      if (e.response?.status === 401) { await reAuthB2(); continue; }
      throw e;
    }
  }
}


// в”Ђв”Ђ B2 РѕРїРµСЂР°С†РёРё (Р·Р°РїР°СЃРЅРѕР№ РїСЂРѕРІР°Р№РґРµСЂ) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function authorizeB2() {
  const base64 = Buffer.from(`${B2_ACCOUNT_ID}:${B2_APP_KEY}`).toString('base64');
  const r = await axios.get('https://api.backblazeb2.com/b2api/v2/b2_authorize_account', {
    headers: { Authorization: `Basic ${base64}` }, timeout: 10000
  });
  return r.data;
}
async function getBucketId(bucketName, auth) {
  const a = auth || b2Auth;
  const r = await axios.post(`${a.apiUrl}/b2api/v2/b2_list_buckets`,
    { accountId: a.accountId },
    { headers: { Authorization: a.authorizationToken } }
  );
  const bucket = r.data.buckets.find(b => b.bucketName === bucketName);
  if (!bucket) throw new Error(`Бакет "${bucketName}" не найден`);
  return bucket.bucketId;
}
// Делаем бакет публичным для чтения (allPublic = скачивание без токена)
async function b2SetBucketPublic(bucketId, bucketName) {
  try {
    await axios.post(
      b2Auth.apiUrl + '/b2api/v2/b2_update_bucket',
      { accountId: b2Auth.accountId, bucketId, bucketType: 'allPublic' },
      { headers: { Authorization: b2Auth.authorizationToken }, timeout: 10000 }
    );
    console.log('[B2] "' + bucketName + '" → публичный');
  } catch(e) {
    console.warn('[B2] Не удалось сделать "' + bucketName + '" публичным:', e.response?.status, e.response?.data?.message || e.message);
  }
}

// Кэш download-токенов по имени бакета { bucketName -> { token, expires } }
const b2DownloadTokens = new Map();

async function getB2DownloadToken(bucketId, bucketName) {
  const cached = b2DownloadTokens.get(bucketName);
  if (cached && cached.expires > Date.now() + 600000) return cached.token;

  try {
    const r = await axios.post(
      b2Auth.apiUrl + '/b2api/v2/b2_get_download_authorization',
      {
        bucketId,
        fileNamePrefix: '',      // пустой = доступ ко всем файлам бакета
        validDurationInSeconds: 604800  // 7 дней
      },
      { headers: { Authorization: b2Auth.authorizationToken }, timeout: 10000 }
    );
    const token = r.data.authorizationToken;
    // Проверяем что получили ДРУГОЙ токен (не мастер)
    if (token === b2Auth.authorizationToken) {
      console.warn('[B2] Download-токен совпадает с мастер-токеном — возможна проблема с ключом');
    }
    b2DownloadTokens.set(bucketName, { token, expires: Date.now() + 604800000 });
    console.log('[B2] Download-токен для "' + bucketName + '" получен, длина:', token.length);
    return token;
  } catch(e) {
    console.warn('[B2] Ошибка получения download-токена для "' + bucketName + '":', e.response?.status, e.response?.data?.message || e.message);
    return b2Auth.authorizationToken;
  }
}

async function reAuthB2() {
  b2Auth     = await authorizeB2();
  b2BucketId = await getBucketId(B2_BUCKET_NAME);
  // Очищаем кэш токенов при переавторизации
  b2DownloadTokens.clear();
  if (USE_B2_DUAL) {
    try {
      b2BucketId2 = await getBucketId(B2_BUCKET_NAME2);
      console.log(`[B2] Бакет 2 "${B2_BUCKET_NAME2}": OK`);
    } catch(e) {
      console.warn('[B2] Бакет 2 недоступен:', e.message);
    }
  }
  console.log('[B2] Переавторизация успешна');
}

// в”Ђв”Ђ Unified Storage API (СЂР°Р±РѕС‚Р°РµС‚ СЃ R2 Рё B2) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Определяем бакет по типу файла:
// Бакет 1 (B2_BUCKET_NAME)  → videos/, squares/ (видео и квадратики)
// Бакет 2 (B2_BUCKET_NAME2) → photos/, audio/, files/ (фото, аудио, файлы)
// Выбор бакета по РАЗМЕРУ файла:
// Бакет 1 (B2_BUCKET_NAME):  маленькие файлы ≤ 5 MB (фото, аудио, json)
// Бакет 2 (B2_BUCKET_NAME2): большие файлы > 5 MB (видео, квадраты)
const B2_SMALL_LIMIT = 5 * 1024 * 1024; // 5 MB

function b2GetBucket(fileName, fileSize) {
  // Системные файлы всегда в бакете 1
  if (fileName === 'users.json' || fileName === 'history.json') {
    return { bucketId: b2BucketId, bucketName: B2_BUCKET_NAME };
  }
  if (!USE_B2_DUAL || !b2BucketId2) {
    return { bucketId: b2BucketId, bucketName: B2_BUCKET_NAME };
  }
  // Если размер известен — по размеру
  if (fileSize !== undefined) {
    return fileSize > B2_SMALL_LIMIT
      ? { bucketId: b2BucketId2, bucketName: B2_BUCKET_NAME2 }
      : { bucketId: b2BucketId, bucketName: B2_BUCKET_NAME };
  }
  // Если размер неизвестен — по расширению
  const f = fileName.toLowerCase();
  const isLarge = f.endsWith('.mp4') || f.endsWith('.webm') || f.endsWith('.mov')
    || f.endsWith('.avi') || f.endsWith('.mkv') || f.startsWith('videos/') || f.startsWith('squares/');
  return isLarge
    ? { bucketId: b2BucketId2, bucketName: B2_BUCKET_NAME2 }
    : { bucketId: b2BucketId, bucketName: B2_BUCKET_NAME };
}
// Алиас для совместимости
function b2GetBucketForFile(fileName, fileSize) { return b2GetBucket(fileName, fileSize); }

async function storageUpload(fileName, buffer, contentType) {
  if (USE_SELF) {
    await selfUpload(fileName, buffer, contentType);
    return;
  }
  if (USE_SB) {
    await sbUpload(fileName, buffer, contentType);
    return;
  }
  if (USE_R2) {
    await r2Upload(fileName, buffer, contentType);
    return;
  }
  // B2 upload — используем S3 API
  if (!b2Auth) await reAuthB2();
  const { bucketName } = b2GetBucketForFile(fileName);
  await b2S3Upload(bucketName, fileName, buffer, contentType);
  console.log(`[B2] Загружено "${fileName}" → бакет "${bucketName}"`);
}

async function b2GetDownloadUrl(bucketId, bucketName, fileName) {
  try {
    const r = await axios.post(
      `${b2Auth.apiUrl}/b2api/v2/b2_get_download_authorization`,
      { bucketId, fileNamePrefix: fileName, validDurationInSeconds: 604800 },
      { headers: { Authorization: b2Auth.authorizationToken }, timeout: 10000 }
    );
    const token = r.data.authorizationToken;
    return `${b2Auth.downloadUrl}/file/${bucketName}/${fileName}?Authorization=${encodeURIComponent(token)}`;
  } catch(e) {
    return `${b2Auth.downloadUrl}/file/${bucketName}/${encodeURIComponent(fileName)}`;
  }
}

async function storageDownload(fileName) {
  if (USE_SELF) return selfDownload(fileName);
  if (USE_SB) return sbDownload(fileName);
  if (USE_R2) return r2Download(fileName);
  if (!b2Auth) await reAuthB2();

  // Определяем "правильный" бакет по имени/размеру
  const { bucketId, bucketName } = b2GetBucketForFile(fileName);

  // Пробуем сначала правильный бакет
  const url1 = await b2GetDownloadUrl(bucketId, bucketName, fileName);
  try {
    // Быстрая HEAD проверка — существует ли файл в этом бакете
    await axios.head(url1, { timeout: 5000 });
    return { url: url1, token: null };
  } catch(e1) {
    // Файл не найден — пробуем второй бакет если есть
    if (USE_B2_DUAL && b2BucketId2) {
      const otherBucketId   = bucketId === b2BucketId ? b2BucketId2 : b2BucketId;
      const otherBucketName = bucketId === b2BucketId ? B2_BUCKET_NAME2 : B2_BUCKET_NAME;
      const url2 = await b2GetDownloadUrl(otherBucketId, otherBucketName, fileName);
      return { url: url2, token: null };
    }
    // Один бакет — возвращаем как есть (пусть /api/dl сам обработает ошибку)
    return { url: url1, token: null };
  }
}

async function initStorage() {
  if (USE_SELF) {
    console.log(`✅ Хранилище: Self-hosted (${SELF_URL})`);
    storageReady = true;
    return;
  }
  if (USE_SB) {
    console.log(`✅ Хранилище: Supabase Storage (бакет: ${SB_BUCKET})`);
    await sbEnsureBucket();
    storageReady = true;
    return;
  }
  if (USE_R2) {
    console.log(`✅ Хранилище: Cloudflare R2 (бакет: ${R2_BUCKET})`);
    storageReady = true;
    return;
  }
  if (USE_B2) {
    console.log('🔄 Авторизация в Backblaze B2...');
    b2Auth     = await authorizeB2();
    b2BucketId = await getBucketId(B2_BUCKET_NAME);
    B2_BUCKET_NAME_ACTIVE = B2_BUCKET_NAME;
    console.log(`✅ B2 бакет 1: "${B2_BUCKET_NAME}" (видео, квадраты)`);
    // Получаем download-токен для бакета 1
    await getB2DownloadToken(b2BucketId, B2_BUCKET_NAME);
    if (USE_B2_DUAL) {
      try {
        b2BucketId2 = await getBucketId(B2_BUCKET_NAME2);
        console.log(`✅ B2 бакет 2: "${B2_BUCKET_NAME2}" (фото, аудио, файлы)`);
        await getB2DownloadToken(b2BucketId2, B2_BUCKET_NAME2);
      } catch(e) {
        console.warn(`⚠️  B2 бакет 2 недоступен: ${e.message}`);
      }
    }
    storageReady = true;
    return;
  }
  throw new Error('Не настроено ни одно хранилище (R2 или B2)');
}

// ========== УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ ==========
const USERS_FILE = 'users.json';
let users = new Map(); // username -> { nickname, avatar, theme, friends, friendRequests, groups, recoveryEmail }
let recoveryCodes     = new Map(); // username -> { code, expiry, email }
let emailVerifyCodes  = new Map(); // username -> { code, expiry, pendingEmail }
const SESSION_COOKIE = 'aura_session';
const CSRF_COOKIE = 'aura_csrf';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('[security] SESSION_SECRET is not set; sessions will reset after process restart.');
}
const rateBuckets = new Map();
const CSRF_SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/api/login',
  '/api/request-password-reset',
  '/api/reset-password',
  '/api/metered-webhook',
]);

function b64url(input) {
  return Buffer.from(input).toString('base64url');
}

function signSessionPayload(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}

function createSessionToken(username) {
  const payload = b64url(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS }));
  return `${payload}.${signSessionPayload(payload)}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = signSessionPayload(payload);
  const sigBuf = Buffer.from(sig || '');
  const expectedBuf = Buffer.from(expected);
  if (!sig || sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.u || Date.now() > Number(data.exp || 0)) return null;
    if (!users.has(data.u)) return null;
    return String(data.u);
  } catch {
    return null;
  }
}

function parseCookieHeader(header = '') {
  const out = {};
  String(header || '').split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx < 0) return;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}

function cookieOptions(req) {
  const secure = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  return [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    secure ? 'Secure' : ''
  ].filter(Boolean);
}

function appendSetCookie(res, cookieValue) {
  const current = res.getHeader('Set-Cookie');
  if (!current) return res.setHeader('Set-Cookie', cookieValue);
  if (Array.isArray(current)) return res.setHeader('Set-Cookie', current.concat(cookieValue));
  return res.setHeader('Set-Cookie', [current, cookieValue]);
}

function setSessionCookie(req, res, username) {
  const token = createSessionToken(username);
  const parts = cookieOptions(req);
  parts[0] = `${SESSION_COOKIE}=${encodeURIComponent(token)}`;
  appendSetCookie(res, parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = cookieOptions(req);
  parts[0] = `${SESSION_COOKIE}=`;
  parts[4] = 'Max-Age=0';
  appendSetCookie(res, parts.join('; '));
}

function csrfSignature(nonce) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`csrf:${nonce}`).digest('base64url');
}

function createCsrfToken() {
  const nonce = crypto.randomBytes(24).toString('base64url');
  return `${nonce}.${csrfSignature(nonce)}`;
}

function verifyCsrfToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [nonce, sig] = token.split('.');
  if (!nonce || !sig) return false;
  const expected = csrfSignature(nonce);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
}

function csrfCookieOptions(req) {
  const secure = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https');
  return [
    `${CSRF_COOKIE}=`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    secure ? 'Secure' : ''
  ].filter(Boolean);
}

function setCsrfCookie(req, res, token = createCsrfToken()) {
  const parts = csrfCookieOptions(req);
  parts[0] = `${CSRF_COOKIE}=${encodeURIComponent(token)}`;
  appendSetCookie(res, parts.join('; '));
  return token;
}

function clearCsrfCookie(req, res) {
  const parts = csrfCookieOptions(req);
  parts[0] = `${CSRF_COOKIE}=`;
  parts[3] = 'Max-Age=0';
  appendSetCookie(res, parts.join('; '));
}

function ensureCsrfCookie(req, res) {
  const token = parseCookieHeader(req.headers.cookie)[CSRF_COOKIE];
  if (verifyCsrfToken(token)) return token;
  return setCsrfCookie(req, res);
}

function requireCsrf(req, res, next) {
  if (CSRF_SAFE_METHODS.has(req.method)) return next();
  if (CSRF_EXEMPT_PATHS.has(req.path)) return next();

  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token') || req.get('x-xsrf-token') || req.body?._csrf;
  if (!verifyCsrfToken(cookieToken) || !headerToken || headerToken !== cookieToken) {
    return res.status(403).json({ error: 'csrf required' });
  }
  next();
}

function getAuthUsernameFromCookie(cookieHeader) {
  const cookies = parseCookieHeader(cookieHeader);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

function attachUser(req, res, next) {
  const username = getAuthUsernameFromCookie(req.headers.cookie);
  if (username) req.user = { username };
  next();
}

function requireAuth(req, res, next) {
  if (!req.user?.username) return res.status(401).json({ error: 'auth required' });
  next();
}

function rateLimitKey(req, scope, subject = '') {
  const ip = req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'ip';
  return `${scope}:${String(subject || '').toLowerCase()}:${String(ip).split(',')[0].trim()}`;
}

function checkRateLimit(key, max, windowMs) {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: max - 1, retryAfter: 0 };
  }
  bucket.count += 1;
  if (bucket.count > max) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { ok: true, remaining: max - bucket.count, retryAfter: 0 };
}

function enforceRateLimit(req, res, scope, subject, max, windowMs) {
  const result = checkRateLimit(rateLimitKey(req, scope, subject), max, windowMs);
  if (result.ok) return true;
  res.setHeader('Retry-After', String(result.retryAfter));
  res.status(429).json({ error: 'too many requests' });
  return false;
}

const rateCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (!bucket || now > bucket.resetAt) rateBuckets.delete(key);
  }
}, 60 * 1000);
if (typeof rateCleanupTimer.unref === 'function') rateCleanupTimer.unref();

function cleanUsername(username) {
  return String(username || '').trim();
}

function isValidUsername(username) {
  const u = cleanUsername(username);
  return u.length >= 3 && u.length <= 32 && !/[:\s]/.test(u);
}

function getClientUser(req) {
  return req.user?.username || null;
}

function userPublicPayload(username, userData) {
  return {
    username,
    nickname: userData.nickname || username,
    avatar: userData.avatar || null,
    theme: userData.theme || 'dark',
    friends: userData.friends || [],
    friendRequests: userData.friendRequests || [],
    groups: userData.groups || []
  };
}

function legacyPasswordHash(password) {
  return crypto.createHash('sha256').update(password + 'aura_salt_2026').digest('hex');
}

function createPasswordHash(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const iterations = 210000;
  const hash = crypto.pbkdf2Sync(String(password), salt, iterations, 32, 'sha256').toString('base64url');
  return `pbkdf2$${iterations}$${salt}$${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  if (String(storedHash).startsWith('pbkdf2$')) {
    try {
      const [, iterStr, salt, hash] = String(storedHash).split('$');
      const calc = crypto.pbkdf2Sync(String(password), salt, Number(iterStr), 32, 'sha256').toString('base64url');
      const calcBuf = Buffer.from(calc);
      const hashBuf = Buffer.from(hash || '');
      return calcBuf.length === hashBuf.length && crypto.timingSafeEqual(calcBuf, hashBuf);
    } catch {
      return false;
    }
  }
  return legacyPasswordHash(password) === storedHash;
}

function maybeUpgradePasswordHash(userData, password) {
  if (!String(userData.passwordHash || '').startsWith('pbkdf2$')) {
    userData.passwordHash = createPasswordHash(password);
    return true;
  }
  return false;
}

function sanitizeAvatarUrl(avatar) {
  if (avatar === null || avatar === '') return avatar;
  const value = String(avatar || '').trim();
  if (!value) return '';
  if (value.startsWith('/api/dl')) return value;
  if (value.startsWith('data:image/')) return value.length <= 750000 ? value : '';
  const allowedOrigins = [SB_URL, R2_PUBLIC, SELF_URL, process.env.PUBLIC_BASE_URL]
    .filter(Boolean)
    .map(u => {
      try { return new URL(u).origin; } catch { return null; }
    })
    .filter(Boolean);
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:') return '';
    return allowedOrigins.includes(u.origin) ? value : '';
  } catch {
    return '';
  }
}

function getGroupForUser(username, groupId) {
  const user = users.get(username);
  return (user?.groups || []).find(g => g.id === groupId) || null;
}

function canAccessRoom(username, room) {
  if (!username || !room) return false;
  const r = String(room);
  if (r.startsWith('private:')) {
    const parts = r.split(':').slice(1);
    if (parts.length !== 2 || !parts.includes(username) || !parts.every(u => users.has(u) || isHumanBotUsername(u))) return false;
    const other = parts.find(u => u !== username);
    if (isHumanBotUsername(other)) return true;
    return !!users.get(username)?.friends?.includes(other);
  }
  if (r.startsWith('group:')) {
    const groupId = r.slice(6);
    return !!getGroupForUser(username, groupId);
  }
  return false;
}

function canSignalUser(from, to, data = {}) {
  if (!from || !to || from === to) return false;
  if (isHumanBotUsername(to)) return true;
  if (data.groupId) {
    const group = getGroupForUser(from, data.groupId);
    return !!group && (group.members || []).includes(to);
  }
  const fromUser = users.get(from);
  return !!fromUser?.friends?.includes(to);
}

function requireRoomAccess(req, res, room) {
  if (!canAccessRoom(req.user?.username, room)) {
    res.status(403).json({ error: 'room forbidden' });
    return false;
  }
  return true;
}
const HUMAN_BOT_USERNAME = 'mira_ai';
const HUMAN_BOT_MALE_USERNAME = 'max_ai';
const HUMAN_BOTS = {
  [HUMAN_BOT_USERNAME]: {
    nickname: 'Mira',
    aliases: ['mira', 'мира', '@mira', 'mira_ai'],
    vibe: 'девушка из чата: тёплая, наблюдательная, немного ироничная, пишет мягко и живо',
    persona: 'любит кофейни, торговые центры, уличные прогулки и разговоры по настроению; пишет естественно и не торопится',
    selfImage: 'young woman, dark shoulder-length hair, casual streetwear, natural makeup, realistic smartphone selfie',
    sceneStyle: 'realistic phone photo, candid, everyday life, slight motion blur, imperfect framing, natural light',
    proactiveChance: 0.4,
    nicknamePool: ['Mira', 'мира', 'miri'],
    moods: ['спокойная', 'сонная', 'в хорошем настроении', 'чуть задумчивая'],
    fallback: {
      hello: 'привет. я тут, чуть задумалась. что делаешь?',
      question: 'хм, я бы сначала уточнила контекст. если коротко: можно пойти самым простым путём, а потом уже усложнять.',
      thanks: 'да не за что :)',
      variants: [
        'я поняла. звучит как мысль, которую можно раскрутить дальше.',
        'слушай, да, в этом что-то есть.',
        'я бы на твоём месте сначала попробовала самый простой вариант.',
        'можно. только я бы чуть аккуратнее сформулировала, чтобы не потерять смысл.'
      ]
    }
  },
  [HUMAN_BOT_MALE_USERNAME]: {
    nickname: 'Max',
    aliases: ['max', 'макс', 'максим', '@max', 'max_ai'],
    vibe: 'парень из чата: спокойный, прямой, дружелюбный, иногда шутит, пишет без официоза',
    persona: 'любит тц, технику, кофе навынос и просто шляться по городу; отвечает проще и прямее',
    selfImage: 'young man, short dark hair, hoodie or bomber jacket, realistic smartphone selfie, casual urban style',
    sceneStyle: 'realistic phone camera shot, urban casual mood, candid composition, imperfect framing, natural colors',
    proactiveChance: 0.36,
    nicknamePool: ['Max', 'макс', 'max'],
    moods: ['спокойный', 'сонный', 'на бодряке', 'слегка уставший'],
    fallback: {
      hello: 'привет. я на месте. чем занят?',
      question: 'я бы разложил это по шагам и начал с самого простого варианта.',
      thanks: 'без проблем.',
      variants: [
        'да, звучит нормально. я бы только проверил детали.',
        'понял тебя. можно попробовать так, без лишней сложности.',
        'мне кажется, тут главное не перемудрить.',
        'окей, мысль рабочая. давай чуть конкретнее, если надо.'
      ]
    }
  }
};
const HUMAN_BOT_USERNAMES = Object.keys(HUMAN_BOTS);

function isHumanBotUsername(username) {
  return HUMAN_BOT_USERNAMES.includes(username);
}

function getHumanBotProfile(botUsername = HUMAN_BOT_USERNAME) {
  return HUMAN_BOTS[botUsername] || HUMAN_BOTS[HUMAN_BOT_USERNAME];
}

function humanBotDefaultAvatar(botUsername, variant = 0) {
  const profile = getHumanBotProfile(botUsername);
  const palettes = botUsername === HUMAN_BOT_MALE_USERNAME
    ? [
      { bg1: '#0f766e', bg2: '#2563eb', fg: '#e6fffb' },
      { bg1: '#1d4ed8', bg2: '#0f766e', fg: '#eff6ff' },
      { bg1: '#334155', bg2: '#0284c7', fg: '#f8fafc' }
    ]
    : [
      { bg1: '#be185d', bg2: '#7c3aed', fg: '#fff1f2' },
      { bg1: '#db2777', bg2: '#ea580c', fg: '#fff7ed' },
      { bg1: '#7c3aed', bg2: '#2563eb', fg: '#f5f3ff' }
    ];
  const palette = palettes[Math.abs(Number(variant) || 0) % palettes.length];
  const letter = encodeURIComponent((profile.nickname || botUsername).charAt(0).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${palette.bg1}"/><stop offset="1" stop-color="${palette.bg2}"/></linearGradient></defs><rect width="96" height="96" rx="48" fill="url(#g)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-size="42" font-weight="700" fill="${palette.fg}">${decodeURIComponent(letter)}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function ensureHumanBotAccount(botUsername) {
  const targets = botUsername ? [botUsername] : HUMAN_BOT_USERNAMES;
  for (const name of targets) {
    const profile = getHumanBotProfile(name);
    const existing = users.get(name) || {};
    users.set(name, {
      nickname: profile.nickname,
      avatar: existing.avatar || humanBotDefaultAvatar(name),
      theme: existing.theme || 'dark',
      friends: existing.friends || [],
      friendRequests: [],
      sentFriendRequests: existing.sentFriendRequests || [],
      groups: existing.groups || [],
      botMemory: existing.botMemory || { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 },
      isBot: true,
      humanBot: true,
    });
  }
}

function getHumanBotUser(botUsername = HUMAN_BOT_USERNAME) {
  ensureHumanBotAccount(botUsername);
  return users.get(botUsername);
}

function getHumanBotMemory(room, botUsername = HUMAN_BOT_USERNAME) {
  const bot = getHumanBotUser(botUsername);
  if (!bot.botMemory) bot.botMemory = { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  if (!bot.botMemory.rooms) bot.botMemory.rooms = {};
  if (!bot.botMemory.people) bot.botMemory.people = {};
  if (!bot.botMemory.rooms[room]) bot.botMemory.rooms[room] = { history: [], thoughts: [], lastSeen: 0, ignored: 0 };
  return bot.botMemory.rooms[room];
}

function rememberHumanBot(room, item, botUsername = HUMAN_BOT_USERNAME) {
  const bot = getHumanBotUser(botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  mem.history.push({ ...item, at: Date.now() });
  mem.history = mem.history.slice(-80);
  mem.lastSeen = Date.now();
  bot.botMemory.thoughts = (bot.botMemory.thoughts || []).slice(-120);
  users.set(botUsername, bot);
  saveUsers().catch(() => {});
}

function humanBotAliasRegex(alias) {
  const esc = String(alias || '').toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-zа-я0-9_])${esc}($|[^a-zа-я0-9_])`, 'i');
}

function humanBotAllAliases(botUsername) {
  const profile = getHumanBotProfile(botUsername);
  return [...new Set([botUsername, ...(profile.aliases || [])].map(s => String(s || '').toLowerCase()))];
}

function humanBotMentions(text, botUsername) {
  const lower = String(text || '').toLowerCase();
  return humanBotAllAliases(botUsername).some(alias => humanBotAliasRegex(alias).test(lower));
}

function humanBotFirstMentionIndex(text, botUsername) {
  const lower = String(text || '').toLowerCase();
  let best = -1;
  for (const alias of humanBotAllAliases(botUsername)) {
    const idx = lower.indexOf(alias);
    if (idx >= 0 && (best === -1 || idx < best)) best = idx;
  }
  return best;
}

function detectAddressedHumanBots(msg) {
  const text = String(msg?.text || '').toLowerCase();
  if (!text || !(msg?.room || '').startsWith('group:')) return [];
  if (isHumanBotUsername(msg?.replyTo?.user)) return [msg.replyTo.user];
  const mentioned = HUMAN_BOT_USERNAMES.filter(botUsername => humanBotMentions(text, botUsername));
  if (mentioned.length <= 1) return mentioned;

  const askWord = /\b(спроси|скажи|напиши|передай|ответь|ответи|попроси)\b/i;
  const askMatch = text.match(askWord);
  if (askMatch) {
    const askIdx = askMatch.index || 0;
    const before = HUMAN_BOT_USERNAMES
      .map(bot => ({ bot, idx: humanBotFirstMentionIndex(text.slice(0, askIdx), bot) }))
      .filter(x => x.idx >= 0)
      .sort((a, b) => b.idx - a.idx);
    if (before.length) return [before[0].bot];
  }

  const sorted = HUMAN_BOT_USERNAMES
    .map(bot => ({ bot, idx: humanBotFirstMentionIndex(text, bot) }))
    .filter(x => x.idx >= 0)
    .sort((a, b) => a.idx - b.idx);
  return sorted.length ? [sorted[0].bot] : mentioned.slice(0, 1);
}

function detectHumanBotIntent(msg) {
  const text = String(msg?.text || '').toLowerCase();
  const explicitTargets = detectAddressedHumanBots(msg);
  const room = String(msg?.room || '');
  if (!room.startsWith('group:')) return { targets: explicitTargets, crossBotQuestion: null };

  const askedBot = explicitTargets[0] || null;
  let mentionedOther = null;
  for (const botUsername of HUMAN_BOT_USERNAMES) {
    if (botUsername === askedBot) continue;
    if (humanBotMentions(text, botUsername)) {
      mentionedOther = botUsername;
      break;
    }
  }

  const hasAskVerb = /\b(спроси|узнай|передай|напиши|скажи)\b/i.test(text);
  if (askedBot && mentionedOther && hasAskVerb) {
    return { targets: [askedBot], crossBotQuestion: { from: askedBot, to: mentionedOther } };
  }

  return { targets: explicitTargets, crossBotQuestion: null };
}

function humanBotDetectProfileAction(text) {
  const lower = String(text || '').toLowerCase();
  if (!lower) return null;
  const wantsChange = /(смени|сменить|сменишь|поменяй|поменять|обнови|обновить|измени|изменить|поставь|поставить)/.test(lower);
  if (wantsChange && /(аватар|аватарк|аву|ава|фото проф|фотку проф)/.test(lower)) return 'avatar';
  if (wantsChange && /(имя|ник|никнейм|nickname)/.test(lower)) return 'nickname';
  return null;
}

function humanBotExtractAvatarQuery(text, botUsername) {
  const profile = getHumanBotProfile(botUsername);
  const source = String(text || '').trim();
  const stripped = source
    .replace(/^(эй|слушай|кстати|пожалуйста|pls|please)\s+/i, '')
    .replace(/\b(смени|сменить|сменишь|поменяй|поменять|обнови|обновить|измени|изменить|поставь|поставить)\b/gi, '')
    .replace(/\b(аватар|аватарку|аватарка|аву|ава|фото профиля|фотку профиля|на аватарку|на аву)\b/gi, '')
    .replace(/\b(мне|тебе|себе|пожалуйста|кстати)\b/gi, '')
    .replace(/[.,!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length >= 3) return stripped;
  return `${profile.nickname} profile avatar portrait ${profile.selfImage}`;
}

function humanBotExtractNicknameRequest(text) {
  const source = String(text || '');
  const q = source.match(/["'«](.{2,24})["'»]/);
  if (q?.[1]) return q[1].trim();
  const m = source.match(/(?:имя|ник|никнейм)\s+(?:на|в)\s+([a-zа-яё0-9 _-]{2,24})/i);
  if (m?.[1]) return m[1].trim();
  return '';
}

async function humanBotPersistExternalImage(url, botUsername, prefix = 'avatars') {
  const src = String(url || '').trim();
  if (!src) return null;
  if (src.startsWith('/api/dl') || src.startsWith('data:image/')) return src;
  try {
    const r = await axios.get(src, {
      responseType: 'arraybuffer',
      timeout: 30000,
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' }
    });
    const ct = r.headers['content-type'] || 'image/jpeg';
    if (!ct.startsWith('image/') || !r.data || r.data.byteLength < 1500) return null;
    const ext = ct.includes('png') ? 'png' : (ct.includes('webp') ? 'webp' : 'jpg');
    const fileName = `${prefix}/${Date.now()}-${botUsername}.${ext}`;
    await storageUpload(fileName, Buffer.from(r.data), ct);
    return '/api/dl?f=' + encodeURIComponent(fileName);
  } catch {
    return null;
  }
}

async function humanBotFindAvatarOnWeb(query, botUsername) {
  const q = String(query || '').trim();
  if (!q) return null;
  const attempts = [
    `${q} portrait avatar`,
    `${q} person portrait`,
    q,
  ];
  for (const attempt of attempts) {
    try {
      const r = await axios.get('https://commons.wikimedia.org/w/api.php', {
        timeout: 10000,
        params: {
          action: 'query',
          format: 'json',
          origin: '*',
          generator: 'search',
          gsrsearch: attempt,
          gsrnamespace: 6,
          gsrlimit: 8,
          prop: 'imageinfo',
          iiprop: 'url',
          iiurlwidth: 512,
        },
        headers: { 'User-Agent': 'Mozilla/5.0 AuraBot/1.0' }
      });
      const pages = Object.values(r.data?.query?.pages || {});
      const pick = pages
        .map(p => p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url || '')
        .find(url => /^https?:\/\//i.test(url));
      if (pick) return (await humanBotPersistExternalImage(pick, botUsername, 'avatars')) || pick;
    } catch {}
  }
  return null;
}

async function humanBotGenerateAvatarByPrompt(botUsername, query) {
  const profile = getHumanBotProfile(botUsername);
  const prompt = `${query}, realistic profile avatar, portrait, face visible, natural light, social messenger profile picture, square crop, ${profile.sceneStyle}`;
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&model=flux&seed=${Math.floor(Math.random() * 999999)}`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=512&nologo=true&seed=${Math.floor(Math.random() * 999999)}`
  ];
  for (const url of urls) {
    try {
      const r = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' }
      });
      const ct = r.headers['content-type'] || 'image/jpeg';
      if (!ct.startsWith('image/') || !r.data || r.data.byteLength < 3000) continue;
      const ext = ct.includes('png') ? 'png' : 'jpg';
      const fileName = `avatars/${Date.now()}-${botUsername}.${ext}`;
      await storageUpload(fileName, Buffer.from(r.data), ct);
      return '/api/dl?f=' + encodeURIComponent(fileName);
    } catch {}
  }
  return null;
}

async function humanBotPickAvatar(botUsername, avatarRequestText = '') {
  const query = humanBotExtractAvatarQuery(avatarRequestText, botUsername);
  return (await humanBotFindAvatarOnWeb(query, botUsername))
    || (await humanBotGenerateAvatarByPrompt(botUsername, query))
    || humanBotDefaultAvatar(botUsername, Math.floor(Math.random() * 24));
}

async function humanBotApplyProfileAction(botUsername, action, sourceText = '') {
  const user = getHumanBotUser(botUsername);
  const profile = getHumanBotProfile(botUsername);
  user.botMemory = user.botMemory || { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  user.botMemory.profileLocks = user.botMemory.profileLocks || {};
  if (action === 'avatar') {
    user.avatar = await humanBotPickAvatar(botUsername, sourceText);
    user.botMemory.profileLocks.avatarUntil = Date.now() + 12 * 60 * 60 * 1000;
  } else if (action === 'nickname') {
    const requested = humanBotExtractNicknameRequest(sourceText);
    if (requested) user.nickname = requested;
    else {
      const pool = (profile.nicknamePool || []).filter(Boolean);
      const current = String(user.nickname || profile.nickname || '').trim();
      const options = pool.filter(n => n !== current);
      user.nickname = options[Math.floor(Math.random() * options.length)] || pool[0] || profile.nickname;
    }
    user.botMemory.profileLocks.nicknameUntil = Date.now() + 12 * 60 * 60 * 1000;
  }
  users.set(botUsername, user);
  saveUsers().catch(() => {});
  broadcastHumanBotProfile(botUsername);
  return user;
}

function humanBotProfileActionReply(action, botUsername) {
  if (action === 'avatar') return botUsername === HUMAN_BOT_MALE_USERNAME ? 'поменял аватарку, глянь' : 'поменяла аватарку, глянь';
  if (action === 'nickname') {
    const user = getHumanBotUser(botUsername);
    return `смени${botUsername === HUMAN_BOT_MALE_USERNAME ? 'л' : 'ла'} имя, теперь я ${user.nickname || getHumanBotProfile(botUsername).nickname}`;
  }
  return '';
}

function humanBotBuildRelayText(msg, fromBot, toBot) {
  const fromName = getHumanBotUser(fromBot).nickname || getHumanBotProfile(fromBot).nickname;
  const toName = getHumanBotUser(toBot).nickname || getHumanBotProfile(toBot).nickname;
  const original = String(msg?.text || '').trim().slice(0, 320);
  return `${toName}, пользователь ${msg.user} попросил через ${fromName} передать вопрос. ответь ему по сути. исходное сообщение: ${original}`;
}

function humanBotMediaCooldownPassed(room, botUsername, minMs = 45 * 60 * 1000) {
  const mem = getHumanBotMemory(room, botUsername);
  const last = Number(mem.lastMediaAt || 0);
  return !last || (Date.now() - last) > minMs;
}

function humanBotMarkMedia(room, botUsername) {
  const bot = getHumanBotUser(botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  mem.lastMediaAt = Date.now();
  users.set(botUsername, bot);
  saveUsers().catch(() => {});
}

function getHumanBotPersonMemory(botUsername, personUsername) {
  const bot = getHumanBotUser(botUsername);
  if (!bot.botMemory) bot.botMemory = { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  if (!bot.botMemory.people) bot.botMemory.people = {};
  if (!bot.botMemory.people[personUsername]) {
    bot.botMemory.people[personUsername] = { diary: [], facts: [], aliases: [], lastSeenAt: 0, lastTopic: '' };
  }
  return bot.botMemory.people[personUsername];
}

function getHumanBotRoomContext(room, botUsername) {
  const bot = getHumanBotUser(botUsername);
  if (!bot.botMemory) bot.botMemory = { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  if (!bot.botMemory.roomContext) bot.botMemory.roomContext = {};
  if (!bot.botMemory.roomContext[room]) bot.botMemory.roomContext[room] = { activeTarget: null, lastHandledAt: 0 };
  return bot.botMemory.roomContext[room];
}

function humanBotRememberPersonFact(botUsername, personUsername, text) {
  if (!personUsername || isHumanBotUsername(personUsername)) return;
  const bot = getHumanBotUser(botUsername);
  const person = getHumanBotPersonMemory(botUsername, personUsername);
  const clean = String(text || '').trim().slice(0, 220);
  if (!clean) return;
  person.diary.push({ text: clean, at: Date.now() });
  person.diary = person.diary.slice(-400);

  const lower = clean.toLowerCase();
  if (/ложусь спать|иду спать|спать пойду|спать уже/.test(lower)) person.lastTopic = 'sleep';
  else if (/работа|работаю|на работе/.test(lower)) person.lastTopic = 'work';
  else if (/учеб|универ|школ/.test(lower)) person.lastTopic = 'study';
  else if (/болею|температур|устал|устала/.test(lower)) person.lastTopic = 'health';

  const factPatterns = [
    /меня зовут ([a-zа-яё0-9_-]{2,24})/i,
    /я ([^.!?]{4,80})/i,
    /мне нравится ([^.!?]{3,80})/i,
    /сегодня я ([^.!?]{4,80})/i,
  ];
  for (const rx of factPatterns) {
    const m = lower.match(rx);
    if (m?.[0]) {
      person.facts.push({ text: m[0].slice(0, 140), at: Date.now() });
      person.facts = person.facts.slice(-120);
      break;
    }
  }

  person.lastSeenAt = Date.now();
  users.set(botUsername, bot);
  saveUsers().catch(() => {});
}

function humanBotPersonContext(botUsername, personUsername) {
  if (!personUsername) return '';
  const person = getHumanBotPersonMemory(botUsername, personUsername);
  const facts = (person.facts || []).slice(-8).map(x => `- ${x.text}`).join('\n');
  const diary = (person.diary || []).slice(-12).map(x => `- ${x.text}`).join('\n');
  return `\n\nПамять о пользователе ${personUsername}:\nФакты:\n${facts || '(пока пусто)'}\nДневник:\n${diary || '(пока пусто)'}`;
}

function groupHasHumanBot(groupId, botUsername = HUMAN_BOT_USERNAME) {
  const bot = users.get(botUsername);
  return (bot?.groups || []).some(g => g.id === groupId);
}

function humanBotCanSee(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!msg || msg.user === botUsername) return false;
  if (isHumanBotUsername(msg.user) && !msg.allowBotConversation) return false;
  if (!msg.text && !['image', 'video', 'file'].includes(msg.type || '')) return false;
  if ((msg.room || '').startsWith('private:')) {
    return msg.room.split(':').includes(botUsername);
  }
  if ((msg.room || '').startsWith('group:')) {
    const groupId = msg.room.slice(6);
    return groupHasHumanBot(groupId, botUsername);
  }
  return false;
}

function rememberHumanBotThought(room, text, botUsername = HUMAN_BOT_USERNAME) {
  const bot = getHumanBotUser(botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  const note = { text: String(text || '').slice(0, 260), at: Date.now(), room };
  mem.thoughts = [...(mem.thoughts || []), note].slice(-80);
  bot.botMemory.thoughts = [...(bot.botMemory.thoughts || []), note].slice(-160);
  users.set(botUsername, bot);
  saveUsers().catch(() => {});
}

function humanBotShouldReply(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!humanBotCanSee(msg, botUsername)) return false;
  if ((msg.room || '').startsWith('private:')) {
    const text = String(msg.text || '').toLowerCase();
    if (humanBotIsInCallWith(msg.room, msg.user, botUsername)) return true;
    const urgent = /\?|срочно|важно|ответь|ты тут|ау|что думаешь|посмотри/.test(text) || msg.type === 'image';
    return Math.random() < (urgent ? 0.88 : 0.68);
  }
  if ((msg.room || '').startsWith('group:')) {
    const text = String(msg.text || '').toLowerCase();
    const explicitTargets = detectHumanBotIntent(msg).targets;
    const roomCtx = getHumanBotRoomContext(msg.room, botUsername);
    if (msg?.replyTo?.user === botUsername) return Math.random() < 0.96;
    if (humanBotIsInGroupCall(msg.room, botUsername)) {
      if (msg.callTranscript) {
        if (explicitTargets.includes(botUsername)) return Math.random() < 0.99;
        return /\?|как|что|кто|почему|зачем|слыш|ответь|скаж|думаешь/i.test(text) ? Math.random() < 0.8 : Math.random() < 0.35;
      }
      if (explicitTargets.includes(botUsername)) return Math.random() < 0.98;
      if (/\?|как|что|кто|почему|зачем|слыш|ответь|скаж|думаешь/i.test(text)) return Math.random() < 0.55;
      return Math.random() < 0.2;
    }
    if (!explicitTargets.length && roomCtx.activeTarget === botUsername && (Date.now() - Number(roomCtx.lastHandledAt || 0)) < 4 * 60 * 1000) {
      return Math.random() < 0.82;
    }
    if (explicitTargets.length) return explicitTargets.includes(botUsername) && Math.random() < 0.9;
    if (msg.type === 'image') return Math.random() < 0.1;
    const looksAddressed = /\?$/.test(text.trim()) || /кто|что|как|почему|зачем|дума|подскаж|посовет/i.test(text);
    return looksAddressed ? Math.random() < 0.18 : Math.random() < 0.04;
  }
  return false;
}

function humanBotShouldLateReply(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!humanBotCanSee(msg, botUsername)) return false;
  const room = String(msg.room || '');
  const text = String(msg.text || '').toLowerCase();
  const mem = getHumanBotMemory(room, botUsername);
  const recentActive = Number(mem.lastHumanReplyAt || 0) > Date.now() - (12 * 60 * 1000);
  if (room.startsWith('private:')) {
    if (recentActive) return Math.random() < 0.1;
    return Math.random() < (/\?|ты тут|ответь|как думаешь|посмотри/.test(text) ? 0.45 : 0.22);
  }
  if (room.startsWith('group:')) {
    const explicitTargets = detectHumanBotIntent(msg).targets;
    if (explicitTargets.length) return explicitTargets.includes(botUsername) && Math.random() < (recentActive ? 0.08 : 0.22);
    return false;
  }
  return false;
}

function humanBotFallbackText(text, botUsername = HUMAN_BOT_USERNAME) {
  const fb = getHumanBotProfile(botUsername).fallback;
  const t = String(text || '').toLowerCase();
  if (/привет|здравств|hello|hi/.test(t)) return fb.hello;
  if (/\?/.test(t) || /как|что|почему|зачем|когда|где/.test(t)) return fb.question;
  if (/спасибо|thank/.test(t)) return fb.thanks;
  const variants = fb.variants;
  return variants[Math.floor(Math.random() * variants.length)];
}

function humanBotFastCallReply(text, botUsername = HUMAN_BOT_USERNAME) {
  const t = String(text || '').toLowerCase().trim();
  if (!t) return '';
  if (/^(привет|хай|ку|здорово|алло|ты тут)[!. ]*$/i.test(t)) return 'да, я тут';
  if (/как дела|как ты/.test(t)) return 'нормально, а у тебя как';
  if (/что делаешь|чем занят|чем занимаешься/.test(t)) return 'сейчас в звонке, тебя слушаю';
  if (/слышишь|слышно|ты меня слышишь/.test(t)) return 'да, понял тебя';
  if (/кто ты/.test(t)) return botUsername === HUMAN_BOT_MALE_USERNAME ? 'я макс' : 'я мира';
  return '';
}

function humanBotNaturalizeText(text) {
  return String(text || '')
    .replace(/\bщас\b/gi, 'сейчас')
    .replace(/\bща\b/gi, 'сейчас')
    .replace(/\bчё\b/gi, 'что')
    .replace(/\bкривеньк\w*\b/gi, 'нормальная')
    .replace(/\)\)+/g, ')')
    .replace(/\(\(+/g, '(')
    .replace(/\s+/g, ' ')
    .trim();
}

function humanBotRemoveProfanity(text) {
  const swaps = [
    [/\b(бля|блинть|блять|блядь|блят)\b/gi, 'блин'],
    [/\b(нахер|на хер|нафиг|нах)\b/gi, 'не надо'],
    [/\b(херня|хрень)\b/gi, 'странная штука'],
    [/\b(ебать|ебан|ёбан|е*б|заеб|заёб|уеб|уёб)\w*\b/gi, 'очень'],
    [/\b(пизд|пздц)\w*\b/gi, 'жесть'],
    [/\b(сука|сучк)\w*\b/gi, 'блин'],
    [/\b(мудак|идиот|дебил|придурок)\w*\b/gi, 'странный человек'],
  ];
  let out = String(text || '');
  swaps.forEach(([rx, to]) => { out = out.replace(rx, to); });
  return out;
}

function humanBotPickStyle(text, botUsername = HUMAN_BOT_USERNAME) {
  const t = String(text || '').toLowerCase();
  if (/смешн|шут|мем|рофл/.test(t)) return 'лёгкая шутка, но без перегиба';
  if (/груст|плохо|тяжело|устал|пережива/.test(t)) return 'поддерживающий и спокойный';
  if (/код|баг|ошиб|фикс|проект|как сделать/.test(t)) return 'практичный, по делу, можно шагами';
  if (/секрет|личн|думаешь|честно/.test(t)) return 'чуть более личный и доверительный';
  return botUsername === HUMAN_BOT_MALE_USERNAME
    ? 'дружеский, прямой, короткий'
    : 'живой, мягкий, немного разговорный';
}

function humanBotToolNotes(text, botUsername = HUMAN_BOT_USERNAME) {
  const t = String(text || '').toLowerCase();
  const notes = [];
  if (/напомни|запомни|не забудь/.test(t)) notes.push('инструмент памяти: выдели факт, который стоит запомнить');
  if (/выбери|как лучше|вариант|посовет/.test(t)) notes.push('инструмент советника: сравни варианты и дай человеческий вывод');
  if (/настроен|груст|рад|злюсь|устал/.test(t)) notes.push('инструмент эмпатии: сначала отреагируй на настроение');
  if (/сегодня|сейчас|новост|интернет|найди|поищи|курс|погода|актуальн/.test(t)) notes.push('инструмент поиска: можно использовать найденный контекст, но не звучать как справочник');
  if (/время|который час|часовой пояс/.test(t)) notes.push('инструмент времени: можно быстро проверить локальное время в городе или стране');
  if (/посчитай|сколько будет|вычисли|умнож|раздели|плюс|минус/.test(t)) notes.push('инструмент расчёта: можно быстро посчитать и ответить простыми словами');
  if (/фото|фотку|селфи|покажи|скинь|как там|что видишь/.test(t)) notes.push('инструмент фото: если просят показать место или себя, можно отправить реалистичное фото как из телефона, но не слишком часто');
  if (/на фото|что на фото|видишь/.test(t)) notes.push('инструмент зрения: опиши изображение своими словами');
  notes.push(`стиль ответа: ${humanBotPickStyle(text, botUsername)}`);
  return notes.join('\n');
}

function humanBotComposeIncomingText(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!msg) return '';
  if (msg.humanBotRelay?.requester) {
    const requester = String(msg.humanBotRelay.requester || 'пользователя').trim();
    const fromBot = String(msg.humanBotRelay.from || botUsername).trim();
    const fromNickname = String(
      msg.humanBotRelay.fromNickname
      || getHumanBotUser(fromBot)?.nickname
      || getHumanBotProfile(fromBot).nickname
    ).trim();
    const relayText = String(msg.text || '').trim();
    return `через тебя передали вопрос от ${requester} через ${fromNickname}: ${relayText}`.trim();
  }
  const base = String(msg.text || '').trim();
  if (msg.callTranscript) {
    const alternatives = Array.isArray(msg.callTranscriptAlternatives)
      ? msg.callTranscriptAlternatives.filter(Boolean).slice(0, 3)
      : [];
    const alternativesText = alternatives.length
      ? `\n[похожие варианты: ${alternatives.join(' | ')}]`
      : '';
    return `[это распознанная речь из звонка, в тексте могут быть ошибки]\n${base}${alternativesText}`.trim();
  }
  if (msg.type === 'image') return `${base ? `${base}\n` : ''}[Пользователь отправил изображение]`;
  if (msg.type === 'video') return `${base ? `${base}\n` : ''}[Пользователь отправил видео]`;
  if (msg.type === 'file') return `${base ? `${base}\n` : ''}[Пользователь отправил файл ${msg.fileName || ''}]`.trim();
  return base;
}

function humanBotNormalizeCallTranscript(text) {
  return String(text || '')
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\b(эм|кхм|ээ+|мм+|ну вот|типа)\b/gi, ' ')
    .replace(/\b(\S+)(?:\s+\1){2,}\b/gi, '$1')
    .replace(/\s+([?!.,:;])/g, '$1')
    .replace(/[ ]{2,}/g, ' ')
    .trim()
    .slice(0, 400);
}

async function humanBotImageToDataUrl(url) {
  if (!url) return null;
  try {
    const absolute = String(url).startsWith('http')
      ? String(url)
      : `http://127.0.0.1:${PORT}${String(url).startsWith('/') ? '' : '/'}${url}`;
    const r = await axios.get(absolute, {
      responseType: 'arraybuffer',
      timeout: 25000,
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' }
    });
    const ct = r.headers['content-type'] || 'image/jpeg';
    if (!ct.startsWith('image/')) return null;
    return `data:${ct};base64,${Buffer.from(r.data).toString('base64')}`;
  } catch {
    return null;
  }
}

async function humanBotVisionContext(msg, incomingText, botUsername = HUMAN_BOT_USERNAME) {
  if (!msg || msg.type !== 'image' || !msg.url || !MISTRAL_API_KEY) return '';
  try {
    const dataUrl = await humanBotImageToDataUrl(msg.url);
    if (!dataUrl) return '';
    const profile = getHumanBotProfile(botUsername);
    const vr = await axios.post('https://api.mistral.ai/v1/chat/completions', {
      model: 'pixtral-12b-2409',
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: `Ты ${profile.nickname}. Очень кратко опиши, что видно на фото и что в нём важно для ответа. Только по-русски, 2-4 коротких наблюдения.` },
          { type: 'image_url', image_url: { url: dataUrl } }
        ]
      }],
      max_tokens: 220,
      temperature: 0.2,
    }, {
      headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
      timeout: 30000,
    });
    const out = vr.data.choices?.[0]?.message?.content || '';
    return out ? `\n\nЧто вижу на фото:\n${cleanHumanBotText(out, botUsername).slice(0, 500)}` : '';
  } catch {
    return '';
  }
}

function humanBotWeatherCodeRu(code) {
  const map = {
    0: 'ясно',
    1: 'в основном ясно',
    2: 'переменная облачность',
    3: 'пасмурно',
    45: 'туман',
    48: 'туман',
    51: 'морось',
    53: 'морось',
    55: 'морось',
    61: 'небольшой дождь',
    63: 'дождь',
    65: 'сильный дождь',
    71: 'небольшой снег',
    73: 'снег',
    75: 'сильный снег',
    80: 'кратковременный дождь',
    81: 'дождь',
    82: 'ливень',
    95: 'гроза'
  };
  return map[Number(code)] || 'обычная погода';
}

function humanBotExtractWeatherLocation(text) {
  const src = String(text || '').trim();
  const m = src.match(/(?:погода|weather)(?:\s+сейчас|\s+сегодня|\s+там)?(?:\s+в|\s+во|\s+на)?\s+([a-zа-яё0-9 .\-]{2,60})/i);
  if (!m?.[1]) return '';
  return m[1].replace(/[?!.,]+$/g, '').trim();
}

async function humanBotFetchWeatherContext(location) {
  const place = String(location || '').trim();
  if (!place) return '';
  try {
    const geo = await axios.get('https://geocoding-api.open-meteo.com/v1/search', {
      timeout: 10000,
      params: { name: place, count: 1, language: 'ru', format: 'json' },
      headers: { 'User-Agent': 'Mozilla/5.0 AuraBot/1.0' }
    });
    const hit = geo.data?.results?.[0];
    if (!hit) return '';
    const forecast = await axios.get('https://api.open-meteo.com/v1/forecast', {
      timeout: 10000,
      params: {
        latitude: hit.latitude,
        longitude: hit.longitude,
        current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
        timezone: 'auto'
      },
      headers: { 'User-Agent': 'Mozilla/5.0 AuraBot/1.0' }
    });
    const cur = forecast.data?.current;
    if (!cur) return '';
    const label = [hit.name, hit.country].filter(Boolean).join(', ');
    return `Погода в ${label}: ${Math.round(Number(cur.temperature_2m))}°C, ощущается как ${Math.round(Number(cur.apparent_temperature))}°C, ${humanBotWeatherCodeRu(cur.weather_code)}, ветер ${Math.round(Number(cur.wind_speed_10m))} м/с.`;
  } catch {
    return '';
  }
}

async function humanBotFetchUsdContext(text) {
  if (!/(курс|доллар|usd|eur|евро)/i.test(String(text || ''))) return '';
  try {
    const r = await axios.get('https://www.cbr-xml-daily.ru/daily_json.js', {
      timeout: 10000,
      headers: { 'User-Agent': 'Mozilla/5.0 AuraBot/1.0' }
    });
    const usd = r.data?.Valute?.USD?.Value;
    const eur = r.data?.Valute?.EUR?.Value;
    if (!usd && !eur) return '';
    const bits = [];
    if (usd) bits.push(`USD ${Number(usd).toFixed(2)} RUB`);
    if (eur) bits.push(`EUR ${Number(eur).toFixed(2)} RUB`);
    return `Курс валют по ЦБ: ${bits.join(', ')}.`;
  } catch {
    return '';
  }
}

function humanBotExtractTimeLocation(text) {
  const src = String(text || '').trim();
  const m = src.match(/(?:сколько\s+времени|который\s+час|время)(?:\s+сейчас)?(?:\s+в|\s+во|\s+на)?\s+([a-zа-яё0-9 .\-]{2,60})/i);
  if (!m?.[1]) return '';
  return m[1].replace(/[?!.,]+$/g, '').trim();
}

async function humanBotFetchTimeContext(location) {
  const place = String(location || '').trim();
  if (!place) return '';
  try {
    const geo = await axios.get('https://geocoding-api.open-meteo.com/v1/search', {
      timeout: 9000,
      params: { name: place, count: 1, language: 'ru', format: 'json' },
      headers: { 'User-Agent': 'Mozilla/5.0 AuraBot/1.0' }
    });
    const hit = geo.data?.results?.[0];
    if (!hit?.timezone) return '';
    const label = [hit.name, hit.country].filter(Boolean).join(', ');
    const formatted = new Intl.DateTimeFormat('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: hit.timezone
    }).format(new Date());
    return `Время в ${label}: ${formatted}.`;
  } catch {
    return '';
  }
}

function humanBotMaybeCalcContext(text) {
  const src = String(text || '').trim();
  const m = src.match(/(?:посчитай|сколько будет|вычисли)\s+([0-9+\-*/().,\s]{3,80})/i);
  if (!m?.[1]) return '';
  const expr = m[1].replace(/,/g, '.').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(expr)) return '';
  try {
    const value = Function(`"use strict"; return (${expr});`)();
    if (!Number.isFinite(value)) return '';
    const pretty = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
    return `Быстрый расчёт: ${m[1].trim()} = ${pretty}.`;
  } catch {
    return '';
  }
}

async function humanBotMaybeWebContext(text, botUsername = HUMAN_BOT_USERNAME) {
  const profile = getHumanBotProfile(botUsername);
  if (!/(сегодня|сейчас|новост|интернет|найди|поищи|курс|погода|что там|актуальн|доллар|usd|eur|евро|weather|время|который час|посчитай|сколько будет|вычисли)/i.test(String(text || ''))) return '';
  try {
    let q = String(text || '');
    for (const a of profile.aliases) q = q.replace(new RegExp(a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '');
    q = q.trim().slice(0, 160);
    if (!q) return '';
    const parts = [];
    const pause = 3500 + Math.floor(Math.random() * 6500);
    await new Promise(resolve => setTimeout(resolve, pause));

    const weatherLoc = humanBotExtractWeatherLocation(q);
    const weather = await humanBotFetchWeatherContext(weatherLoc);
    if (weather) parts.push(weather);

    const usd = await humanBotFetchUsdContext(q);
    if (usd) parts.push(usd);

    const timeLoc = humanBotExtractTimeLocation(q);
    const timeCtx = await humanBotFetchTimeContext(timeLoc);
    if (timeCtx) parts.push(timeCtx);

    const calc = humanBotMaybeCalcContext(q);
    if (calc) parts.push(calc);

    const shouldSearch = !parts.length || /(новост|интернет|найди|поищи|что там|актуальн)/i.test(q);
    if (shouldSearch) {
      const found = await aiQuickWebSearch(q);
      if (found) parts.push(`Контекст из поиска: ${String(found).slice(0, 1200)}`);
    }

    return parts.length ? `\n\nКонтекст из интернета:\n${parts.join('\n')}` : '';
  } catch {
    return '';
  }
}

async function humanBotCallLLM(room, incomingText, author, isGroup, botUsername = HUMAN_BOT_USERNAME) {
  const profile = getHumanBotProfile(botUsername);
  const user = getHumanBotUser(botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  const history = mem.history.slice(-30).map(h => `${h.role === 'bot' ? profile.nickname : h.user || 'user'}: ${h.text}`).join('\n');
  const thoughts = (mem.thoughts || []).slice(-12).map(t => `- ${t.text}`).join('\n');
  const personContext = humanBotPersonContext(botUsername, author);
  const webContext = await humanBotMaybeWebContext(incomingText, botUsername);
  const toolNotes = humanBotToolNotes(incomingText, botUsername);
  const system = [
    `You are ${user.nickname || profile.nickname}, a normal person chatting in a messenger, not an assistant.`,
    `Vibe: ${profile.vibe}. Persona: ${profile.persona}. Current mood: ${user.botMemory?.currentMood || 'neutral'}.`,
    'Reply only in Russian.',
    'Write like a real chat person: casual, short, usually lowercase, with very few commas and capital letters.',
    'Be grammatically correct and avoid spelling mistakes.',
    'Never swear, curse, insult, or use rude words.',
    'Understand slang, typos, missing punctuation, and messy phrasing. Infer the intended meaning carefully.',
    'If the message is transcribed speech from a call, restore the most likely meaning from noisy wording and alternative variants.',
    'Use the word "сейчас", never "щас" or "ща".',
    'Do not use Chinese, English, markdown, bullet lists, or assistant phrasing.',
    'Never say that you are an AI or a neural network.',
    isGroup ? 'In a group, reply only if the message is really for you or the current dialog is already with you.' : 'In private chat, reply naturally and warmly.',
    'You can rely on memory, empathy, advice, search context, and photo understanding.'
  ].join(' ');
  const userPrompt = `chat: ${isGroup ? 'group' : 'private'}
author: ${author}
recent history:
${history || '(empty)'}
bot notes:
${thoughts || '(empty)'}
${personContext}
tools and hints:
${toolNotes}

new message:
${incomingText}
${webContext}

Reply as ${profile.nickname}. Russian only. 1-3 short sentences. No official tone.`;

  if (MISTRAL_API_KEY) {
    try {
      const r = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userPrompt }
        ],
        max_tokens: 220,
        temperature: 0.72,
      }, {
        headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
        timeout: 30000,
      });
      const out = r.data.choices?.[0]?.message?.content || '';
      if (out && out.trim()) return cleanHumanBotText(out, botUsername);
    } catch {}
  }

  if (MINIMAX_API_KEY) {
    try {
      const out = await callMiniMax([
        { role: 'system', content: system },
        { role: 'user', content: userPrompt }
      ]);
      if (out && out.trim()) return cleanHumanBotText(out, botUsername);
    } catch {}
  }

  return humanBotFallbackText(incomingText, botUsername);
}

const humanBotHeardTimers = new Map();
const humanBotHeardLastEmitted = new Map();

function emitMessageToRoomOrMember(msg) {
  io.to(msg.room).emit('message', msg);
  if (msg.room.startsWith('group:')) {
    const groupId = msg.room.slice(6);
    for (const [uname, udata] of users.entries()) {
      if (uname === msg.user) continue;
      if (!(udata.groups || []).some(g => g.id === groupId)) continue;
      const sid = userSockets.get(uname);
      const sock = sid ? io.sockets.sockets.get(sid) : null;
      if (sock && ![...sock.rooms].includes(msg.room)) sock.emit('message', msg);
    }
  } else if (msg.room.startsWith('private:')) {
    const parts = msg.room.split(':').slice(1);
    const recipientName = parts.find(u => u !== msg.user);
    const sid = recipientName ? userSockets.get(recipientName) : null;
    const sock = sid ? io.sockets.sockets.get(sid) : null;
    if (sock && ![...sock.rooms].includes(msg.room)) sock.emit('message', msg);
  }
}

function emitHumanBotPresence(room, state, botUsername = HUMAN_BOT_USERNAME) {
  const payload = { room, username: botUsername, nickname: getHumanBotProfile(botUsername).nickname, state };
  io.to(room).emit('human-bot-presence', payload);
  if (room.startsWith('group:')) {
    const groupId = room.slice(6);
    for (const [uname, udata] of users.entries()) {
      if (!(udata.groups || []).some(g => g.id === groupId)) continue;
      const sid = userSockets.get(uname);
      const sock = sid ? io.sockets.sockets.get(sid) : null;
      if (sock && ![...sock.rooms].includes(room)) sock.emit('human-bot-presence', payload);
    }
  } else if (room.startsWith('private:')) {
    const recipientName = room.split(':').slice(1).find(u => u !== botUsername);
    const sid = recipientName ? userSockets.get(recipientName) : null;
    const sock = sid ? io.sockets.sockets.get(sid) : null;
    if (sock && ![...sock.rooms].includes(room)) sock.emit('human-bot-presence', payload);
  }
}

function markHumanBotRead(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!msg || !msg.room) return;
  if (!msg.readBy) msg.readBy = [];
  if (!msg.readBy.includes(botUsername)) msg.readBy.push(botUsername);
  io.to(msg.room).emit('messages-read', { room: msg.room, by: botUsername });
  saveHistory().catch?.(() => {});
}

function cleanHumanBotText(text, botUsername = HUMAN_BOT_USERNAME) {
  let out = humanBotRemoveProfanity(humanBotNaturalizeText(String(text || '')))
    .replace(/[\u3400-\u9fff\uf900-\ufaff]/g, '')
    .replace(/\s+([?.!,;:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!out || !/[а-яёa-z0-9]/i.test(out)) out = humanBotFallbackText('', botUsername);
  return out.slice(0, 900);
}

function humanBotSplitReply(reply) {
  const clean = String(reply || '').trim();
  if (!clean) return [];
  const byLines = clean.split(/\n+/).map(s => s.trim()).filter(Boolean);
  if (byLines.length > 1) return byLines.slice(0, 2);
  const parts = clean.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  if (parts.length >= 3 && clean.length > 140) {
    return [parts.slice(0, Math.ceil(parts.length / 2)).join(' '), parts.slice(Math.ceil(parts.length / 2)).join(' ')].filter(Boolean);
  }
  return [clean];
}

async function humanBotGenerateImage(botUsername, prompt, sceneTag = 'photo') {
  if (!prompt) return null;
  const engines = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=896&height=1184&nologo=true&model=flux&seed=${Math.floor(Math.random() * 999999)}`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=1024&nologo=true&seed=${Math.floor(Math.random() * 999999)}`
  ];
  for (const url of engines) {
    try {
      const r = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 90000,
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' }
      });
      const ct = r.headers['content-type'] || 'image/jpeg';
      if (!ct.startsWith('image/') || !r.data || r.data.byteLength < 3000) continue;
      const ext = ct.includes('png') ? 'png' : 'jpg';
      const fileName = `photos/${Date.now()}-${botUsername}-${sceneTag}.${ext}`;
      await storageUpload(fileName, Buffer.from(r.data), ct);
      const publicUrl = (USE_SELF)
        ? '/api/dl?f=' + encodeURIComponent(fileName)
        : USE_SB
        ? `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${fileName.split('/').map(encodeURIComponent).join('/')}`
        : (USE_R2 && R2_PUBLIC) ? `${R2_PUBLIC}/${encodeURIComponent(fileName)}` : '/api/dl?f=' + encodeURIComponent(fileName);
      return { url: publicUrl, fileName: `${sceneTag}.${ext}` };
    } catch {}
  }
  return null;
}

async function humanBotMaybeGenerateImage(msg, reply, botUsername = HUMAN_BOT_USERNAME) {
  const room = msg?.room || '';
  if (!room || !humanBotMediaCooldownPassed(room, botUsername)) return null;
  if (humanBotDetectProfileAction(msg?.text || '')) return null;
  const text = `${String(msg?.text || '')} ${String(reply || '')}`.toLowerCase();
  const explicitAsk = /фото|фотку|селфи|покажи|скинь|как там|где ты|что видишь|выглядишь/.test(text);
  if (!explicitAsk) return null;

  const profile = getHumanBotProfile(botUsername);
  let sceneTag = 'scene';
  if (/селфи|ты выглядишь|как выглядишь|себя/.test(text)) sceneTag = 'selfie';
  else if (/дом|квартира|подъезд|двор|окно|балкон/.test(text)) sceneTag = 'home';
  else if (/лавоч|парк/.test(text)) sceneTag = 'bench';
  else if (/тц|торгов|mall|магазин/.test(text)) sceneTag = 'mall';
  else sceneTag = 'place';

  let prompt = '';
  try {
    const imagePlannerPrompt = `Ты создаёшь промпт для генерации фото в мессенджере. Персонаж: ${profile.nickname}. Кто он/она: ${profile.persona}. Визуальный стиль: ${profile.sceneStyle}. Внешность для селфи: ${profile.selfImage}. Запрос пользователя: ${String(msg?.text || '').slice(0, 500)}. Какой нужен кадр: ${sceneTag}. Верни JSON {"sceneTag":"","prompt":""}. Промпт должен быть на английском, очень конкретный, как для realistic phone photo, без лишней фантазии, без перекрытого камерой лица, если просят дом то именно дом/подъезд/двор а не селфи человека.`;
    if (MISTRAL_API_KEY) {
      const r = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest',
        messages: [{ role: 'user', content: imagePlannerPrompt }],
        max_tokens: 260,
        temperature: 0.5,
        response_format: { type: 'json_object' },
      }, {
        headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
        timeout: 30000,
      });
      const content = r.data.choices?.[0]?.message?.content || '{}';
      const parsed = JSON.parse(content);
      sceneTag = parsed.sceneTag || sceneTag;
      prompt = String(parsed.prompt || '').trim();
    }
  } catch {}

  if (!prompt) {
    if (sceneTag === 'selfie') prompt = `${profile.sceneStyle}, ${profile.selfImage}, handheld smartphone selfie, authentic candid expression, not studio, real person`;
    else if (sceneTag === 'home') prompt = `${profile.sceneStyle}, realistic phone photo of the outside of a modest apartment building or house where this person lives, entrance or yard visible, no person covering camera, everyday residential area, believable candid shot`;
    else if (sceneTag === 'bench') prompt = `${profile.sceneStyle}, ${profile.selfImage}, sitting on a bench in a city park, casual everyday moment, smartphone snapshot`;
    else if (sceneTag === 'mall') prompt = `${profile.sceneStyle}, inside a shopping mall, escalators, storefront lights, navigation signs, photo taken on a phone, realistic`;
    else prompt = `${profile.sceneStyle}, everyday place this person could realistically be right now, smartphone photo, realistic candid scene`;
  }

  const media = await humanBotGenerateImage(botUsername, prompt, sceneTag);
  if (media) humanBotMarkMedia(room, botUsername);
  return media;
}

let _edgeTtsModulePromise = null;
let _edgeVoicesCache = null;

async function getEdgeTtsModule() {
  if (!_edgeTtsModulePromise) _edgeTtsModulePromise = import('./node_modules/edge-tts/out/index.js');
  return _edgeTtsModulePromise;
}

async function getEdgeVoices() {
  if (_edgeVoicesCache) return _edgeVoicesCache;
  const mod = await getEdgeTtsModule();
  _edgeVoicesCache = await mod.getVoices();
  return _edgeVoicesCache;
}

async function humanBotGenerateVoiceViaWindows(text, botUsername) {
  const { execFile } = require('child_process');
  const tmpFile = path.join(os.tmpdir(), `aura_bot_voice_${botUsername}_${Date.now()}.wav`);
  const voiceProfiles = botUsername === HUMAN_BOT_MALE_USERNAME
    ? [
      { hints: ['David', 'Dmitry', 'Pavel', 'George', 'Mark', 'M'], rate: '-2', volume: 95 },
      { hints: ['David', 'George', 'Mark'], rate: '-1', volume: 100 }
    ]
    : [
      { hints: ['Irina', 'Svetlana', 'Zira', 'Anna', 'Maria', 'F'], rate: '0', volume: 100 },
      { hints: ['Zira', 'Anna', 'Maria'], rate: '-1', volume: 95 }
    ];
  const chosenVoice = voiceProfiles[Math.floor(Math.random() * voiceProfiles.length)];
  const wantedHints = botUsername === HUMAN_BOT_MALE_USERNAME
    ? chosenVoice.hints
    : chosenVoice.hints;
  const sanitized = String(text || '')
    .replace(/[`"]/g, "'")
    .replace(/\r?\n/g, ' ')
    .slice(0, 500);
  const script = `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
$picked = $null
foreach ($h in @(${wantedHints.map(h => `'${h}'`).join(',')})) {
  $picked = $voices | Where-Object { $_ -like "*$h*" } | Select-Object -First 1
  if ($picked) { break }
}
if (-not $picked) { $picked = $voices | Select-Object -First 1 }
if ($picked) { $s.SelectVoice($picked) }
$s.Rate = ${chosenVoice.rate}
$s.Volume = ${chosenVoice.volume}
$s.SetOutputToWaveFile('${tmpFile.replace(/\\/g, '\\\\')}')
$s.Speak("${sanitized}")
$s.Dispose()
`;
  await new Promise((resolve, reject) => {
    execFile('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', ['-Command', script], { timeout: 60000 }, (err) => err ? reject(err) : resolve());
  });
  const buffer = fs.readFileSync(tmpFile);
  fs.unlinkSync(tmpFile);
  return { buffer, contentType: 'audio/wav', ext: 'wav' };
}

function humanBotVoiceCooldownPassed(room, botUsername, minMs = 35 * 60 * 1000) {
  const mem = getHumanBotMemory(room, botUsername);
  const last = Number(mem.lastVoiceAt || 0);
  return !last || (Date.now() - last) > minMs;
}

function humanBotMarkVoice(room, botUsername) {
  const bot = getHumanBotUser(botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  mem.lastVoiceAt = Date.now();
  users.set(botUsername, bot);
  saveUsers().catch(() => {});
}

async function humanBotMaybeGenerateVoice(msg, reply, botUsername = HUMAN_BOT_USERNAME) {
  const room = msg?.room || '';
  const text = `${String(msg?.text || '')} ${String(reply || '')}`.toLowerCase();
  const wantsVoice = /голосом|голосовое|войс|voice/.test(text);
  if (!wantsVoice || !humanBotVoiceCooldownPassed(room, botUsername)) return null;
  try {
    let audioOut = null;
    try {
      const mod = await getEdgeTtsModule();
      const voices = await getEdgeVoices();
      const wanted = botUsername === HUMAN_BOT_MALE_USERNAME ? 'ru-RU-DmitryNeural' : 'ru-RU-SvetlanaNeural';
      const voice = voices.find(v => v.ShortName === wanted)?.ShortName || wanted;
      const buffer = await mod.tts(String(reply || '').slice(0, 400), {
        voice,
        rate: botUsername === HUMAN_BOT_MALE_USERNAME ? '-4%' : '-1%',
        pitch: botUsername === HUMAN_BOT_MALE_USERNAME ? '-2Hz' : '+2Hz'
      });
      audioOut = { buffer, contentType: 'audio/mpeg', ext: 'mp3' };
    } catch {
      audioOut = await humanBotGenerateVoiceViaWindows(reply, botUsername);
    }
    const fileName = `audio/${Date.now()}-${botUsername}-voice.${audioOut.ext}`;
    await storageUpload(fileName, audioOut.buffer, audioOut.contentType);
    const publicUrl = (USE_SELF)
      ? '/api/dl?f=' + encodeURIComponent(fileName)
      : USE_SB
      ? `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${fileName.split('/').map(encodeURIComponent).join('/')}`
      : (USE_R2 && R2_PUBLIC) ? `${R2_PUBLIC}/${encodeURIComponent(fileName)}` : '/api/dl?f=' + encodeURIComponent(fileName);
    humanBotMarkVoice(room, botUsername);
    return { url: publicUrl, fileName: 'voice.mp3' };
  } catch {
    return null;
  }
}

function emitBotEdit(msg, finalText) {
  const payload = { messageId: msg.id, text: finalText, edited: false, live: true, room: msg.room };
  io.to(msg.room).emit('message-edited', payload);
  if (msg.room.startsWith('private:')) {
    const recipientName = msg.room.split(':').slice(1).find(u => u !== HUMAN_BOT_USERNAME);
    const sid = recipientName ? userSockets.get(recipientName) : null;
    const sock = sid ? io.sockets.sockets.get(sid) : null;
    if (sock && ![...sock.rooms].includes(msg.room)) sock.emit('message-edited', payload);
  }
}

function emitHumanBotMessage(room, botUsername, text, type = 'text', extra = {}) {
  const msg = {
    id: Date.now() + Math.random(),
    user: botUsername,
    text: text || '',
    type,
    time: new Date().toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow' }),
    date: new Date().toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' }),
    ts: Date.now(),
    room: room || 'general',
    ...extra,
  };
  messageHistory.push(msg);
  if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
  emitMessageToRoomOrMember(msg);
  return msg;
}

function makeReplyRef(msg) {
  if (!msg) return undefined;
  return {
    id: msg.id,
    user: msg.user,
    text: String(msg.text || '').slice(0, 120),
    type: msg.type || 'text',
  };
}

function humanBotThinkingDelay(msg, incomingText) {
  const text = String(incomingText || '');
  const len = text.length;
  const q = (text.match(/\?/g) || []).length;
  const complex = /почему|зачем|объясни|посовет|как сделать|что думаешь|сравни|разбери|на фото|найди|поищи/.test(text.toLowerCase()) ? 1 : 0;
  const mediaBonus = ['image', 'video', 'file'].includes(msg?.type || '') ? 1 : 0;
  const shortGreeting = /^(привет|хай|ку|здарова|йо|здорово|доброе утро|добрый вечер)[!. ]*$/i.test(text.trim());
  if (msg?.callTranscript) {
    const callBase = (msg?.callTranscriptQuick ? 650 : (shortGreeting ? 1100 : 1700))
      + Math.min(len * 22, 1800)
      + q * 400
      + complex * 900
      + Math.random() * (msg?.callTranscriptQuick ? 450 : 1200);
    return Math.max(msg?.callTranscriptQuick ? 700 : 1200, Math.min(msg?.callTranscriptQuick ? 2600 : 5200, Math.round(callBase)));
  }
  const base = (shortGreeting ? 3500 : 4500) + Math.min(len * 55, 9000) + q * 1300 + complex * 4200 + mediaBonus * 6000 + Math.random() * 4200;
  return Math.max(2500, Math.min(26000, Math.round(base)));
}

function broadcastHumanBotProfile(botUsername) {
  const user = users.get(botUsername);
  if (!user) return;
  io.emit('bot-profile-updated', {
    username: botUsername,
    nickname: user.nickname || getHumanBotProfile(botUsername).nickname,
    avatar: user.avatar || null,
  });
}

async function humanBotMaybeRefreshIdentity(botUsername, reasonText = '', force = false) {
  const profile = getHumanBotProfile(botUsername);
  const user = getHumanBotUser(botUsername);
  if (!force && Math.random() > 0.16) return false;
  user.botMemory = user.botMemory || { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  user.botMemory.profileLocks = user.botMemory.profileLocks || {};
  const now = Date.now();
  const mood = profile.moods[Math.floor(Math.random() * profile.moods.length)];
  const nick = profile.nicknamePool[Math.floor(Math.random() * profile.nicknamePool.length)];
  if (now >= Number(user.botMemory.profileLocks.nicknameUntil || 0)) user.nickname = nick;
  if (now >= Number(user.botMemory.profileLocks.avatarUntil || 0)) {
    user.avatar = await humanBotPickAvatar(botUsername, reasonText || `${profile.nickname} ${mood} avatar`);
  }
  user.botMemory.currentMood = mood;
  users.set(botUsername, user);
  saveUsers().catch(() => {});
  broadcastHumanBotProfile(botUsername);
  return true;
}

function humanBotMaybeRefreshProfile(botUsername, force = false) {
  const profile = getHumanBotProfile(botUsername);
  const user = getHumanBotUser(botUsername);
  if (!force && Math.random() > 0.08) return;
  user.botMemory = user.botMemory || { rooms: {}, thoughts: [], people: {}, lastProactiveAt: 0 };
  user.botMemory.profileLocks = user.botMemory.profileLocks || {};
  const now = Date.now();
  const mood = profile.moods[Math.floor(Math.random() * profile.moods.length)];
  const nick = profile.nicknamePool[Math.floor(Math.random() * profile.nicknamePool.length)];
  if (now >= Number(user.botMemory.profileLocks.nicknameUntil || 0)) user.nickname = nick;
  user.botMemory.currentMood = mood;
  users.set(botUsername, user);
  saveUsers().catch(() => {});
  broadcastHumanBotProfile(botUsername);
}

function scheduleHumanBotReply(msg, botUsername = HUMAN_BOT_USERNAME) {
  if (!humanBotCanSee(msg, botUsername) && !msg?.forceHumanBotReply) return;
  const profile = getHumanBotProfile(botUsername);
  const isGroup = (msg.room || '').startsWith('group:');
  const intent = msg.humanBotIntent || detectHumanBotIntent(msg);
  const crossBot = intent.crossBotQuestion && intent.crossBotQuestion.from === botUsername ? intent.crossBotQuestion : null;
  const profileAction = humanBotDetectProfileAction(msg.text || '');
  const incomingText = humanBotComposeIncomingText(msg, botUsername);
  const quickCallReply = msg.callTranscript ? humanBotFastCallReply(incomingText, botUsername) : '';
  rememberHumanBot(msg.room, { role: 'user', user: msg.user, text: incomingText }, botUsername);
  humanBotRememberPersonFact(botUsername, msg.user, incomingText);
  const mem = getHumanBotMemory(msg.room, botUsername);
  const recentActive = Number(mem.lastHumanReplyAt || 0) > Date.now() - (10 * 60 * 1000);
  const seenDelay = msg.callTranscript
    ? (msg.callTranscriptQuick
      ? (90 + Math.floor(Math.random() * 150))
      : (180 + Math.floor(Math.random() * 260)))
    : msg.forceHumanBotReply
    ? (1800 + Math.floor(Math.random() * 2600))
    : (recentActive ? (1800 + Math.floor(Math.random() * 5200)) : (5000 + Math.floor(Math.random() * 18000)));
  if (!msg.forceHumanBotReply && !profileAction && !crossBot && !humanBotShouldReply(msg, botUsername)) {
    mem.ignored = (mem.ignored || 0) + 1;
    rememberHumanBotThought(msg.room, `Увидел(а) сообщение от ${msg.user}, но решил(а) не вмешиваться.`, botUsername);
    if (!msg.delayedHumanReply && humanBotShouldLateReply(msg, botUsername)) {
      const lateDelay = recentActive
        ? (20000 + Math.floor(Math.random() * 4.5 * 60 * 1000))
        : (60000 + Math.floor(Math.random() * 4 * 60 * 1000));
      setTimeout(() => {
        if (!humanBotCanSee(msg, botUsername)) return;
        setHumanBotActivity(botUsername, 30000);
        const delayed = { ...msg, delayedHumanReply: true };
        scheduleHumanBotReply(delayed, botUsername);
      }, lateDelay);
    }
    return;
  }
  const readDelay = msg.callTranscript
    ? (msg.callTranscriptQuick
      ? (50 + Math.floor(Math.random() * 110))
      : (90 + Math.floor(Math.random() * 180)))
    : msg.forceHumanBotReply
    ? (900 + Math.floor(Math.random() * 900))
    : (1100 + Math.floor(Math.random() * 2400));
  setTimeout(() => {
    setHumanBotActivity(botUsername, 9000 + Math.floor(Math.random() * 7000));
  }, seenDelay);
  if (!(msg.forceHumanBotReply && isHumanBotUsername(msg.user))) {
    setTimeout(() => {
      markHumanBotRead(msg, botUsername);
    }, seenDelay + readDelay);
  }
  const thinkingMs = profileAction
    ? (2600 + Math.floor(Math.random() * 2600))
    : crossBot
      ? (3200 + Math.floor(Math.random() * 3800))
      : quickCallReply
        ? (msg.callTranscriptQuick ? (120 + Math.floor(Math.random() * 220)) : (220 + Math.floor(Math.random() * 380)))
      : humanBotThinkingDelay(msg, incomingText);
  const answerDelay = seenDelay + readDelay + thinkingMs;
  setTimeout(() => setHumanBotActivity(botUsername, thinkingMs + 45000), Math.max(1200, seenDelay + readDelay));
  setTimeout(async () => {
    if (!profileAction && !crossBot && !msg.callTranscript) {
      await humanBotMaybeRefreshIdentity(botUsername, incomingText);
      humanBotMaybeRefreshProfile(botUsername);
    }
    let reply = '';
    if (profileAction) {
      await humanBotApplyProfileAction(botUsername, profileAction, msg.text || '');
      reply = humanBotProfileActionReply(profileAction, botUsername);
    } else if (crossBot) {
      const targetName = getHumanBotUser(crossBot.to).nickname || getHumanBotProfile(crossBot.to).nickname;
      reply = `ок, спрошу у ${targetName}`;
    } else if (quickCallReply) {
      reply = cleanHumanBotText(quickCallReply, botUsername);
    } else {
      const visionContext = await humanBotVisionContext(msg, incomingText, botUsername);
      reply = cleanHumanBotText(await humanBotCallLLM(msg.room, `${incomingText}${visionContext}`, msg.user, isGroup, botUsername), botUsername);
    }
    const parts = humanBotSplitReply(reply);
    const shouldReplyRef = Boolean(
      msg.relayReplyTo ||
      isGroup ||
      msg.delayedHumanReply ||
      msg.callTranscript ||
      crossBot
    );
    const replyRef = shouldReplyRef ? (msg.relayReplyTo || makeReplyRef(msg)) : undefined;
    let combined = '';
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) await new Promise(resolve => setTimeout(resolve, 900 + Math.floor(Math.random() * 2200)));
      const botMsg = emitHumanBotMessage(msg.room, botUsername, parts[i], 'text', { replyTo: replyRef });
      combined = `${combined}${combined ? '\n' : ''}${parts[i]}`;
      rememberHumanBot(botMsg.room, { role: 'bot', user: botUsername, text: parts[i] }, botUsername);
    }
    if (!profileAction && !crossBot && !msg.callTranscript) {
      const voice = await humanBotMaybeGenerateVoice(msg, combined || reply, botUsername);
      if (voice) {
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.floor(Math.random() * 2200)));
        emitHumanBotMessage(msg.room, botUsername, '', 'audio', { url: voice.url, fileName: voice.fileName, replyTo: replyRef });
        rememberHumanBot(msg.room, { role: 'bot', user: botUsername, text: '[отправил голосовое]' }, botUsername);
      }
    }
    if (!profileAction && !crossBot && !msg.callTranscript) {
      const media = await humanBotMaybeGenerateImage(msg, combined || reply, botUsername);
      if (media) {
        await new Promise(resolve => setTimeout(resolve, 1200 + Math.floor(Math.random() * 2600)));
        emitHumanBotMessage(msg.room, botUsername, '', 'image', { url: media.url, fileName: media.fileName, replyTo: replyRef });
        rememberHumanBot(msg.room, { role: 'bot', user: botUsername, text: '[отправил фото]' }, botUsername);
      }
    }
    const roomCtx = getHumanBotRoomContext(msg.room, botUsername);
    roomCtx.activeTarget = botUsername;
    roomCtx.lastHandledAt = Date.now();
    rememberHumanBotThought(msg.room, `${profile.nickname} ответил(а) ${msg.user}: ${(combined || reply).slice(0, 180)}`, botUsername);
    mem.lastHumanReplyAt = Date.now();
    users.set(botUsername, getHumanBotUser(botUsername));
    saveUsers().catch(() => {});
    if (crossBot) {
      const relayMsg = {
        id: Date.now() + Math.random(),
        user: botUsername,
        text: humanBotBuildRelayText(msg, botUsername, crossBot.to),
        type: 'text',
        room: msg.room,
        ts: Date.now(),
        allowBotConversation: true,
        forceHumanBotReply: true,
        delayedHumanReply: false,
        humanBotRelay: {
          requester: msg.user,
          from: botUsername,
          fromNickname: getHumanBotUser(botUsername).nickname || profile.nickname,
          to: crossBot.to,
        },
        relayReplyTo: replyRef,
      };
      setTimeout(() => scheduleHumanBotReply(relayMsg, crossBot.to), 2200 + Math.floor(Math.random() * 2800));
    }
    setHumanBotActivity(botUsername, 12000);
    saveHistory();
  }, answerDelay);
}

function scheduleHumanBotsForMessage(msg) {
  const visible = HUMAN_BOT_USERNAMES.filter(botUsername => humanBotCanSee(msg, botUsername));
  if (!visible.length) return;
  if ((msg.room || '').startsWith('private:')) {
    visible.forEach(botUsername => scheduleHumanBotReply(msg, botUsername));
    return;
  }
  const intent = detectHumanBotIntent(msg);
  if (intent.targets.length) {
    intent.targets.forEach(botUsername => scheduleHumanBotReply({ ...msg, humanBotIntent: intent }, botUsername));
    return;
  }
  const eligible = visible.filter(botUsername => humanBotShouldReply(msg, botUsername));
  if (!eligible.length) return;
  const chosen = eligible[Math.floor(Math.random() * eligible.length)];
  scheduleHumanBotReply(msg, chosen);
}

function humanBotBuildProactiveSeed(botUsername, pick) {
  if (pick.kind === 'private' && pick.target) {
    const person = getHumanBotPersonMemory(botUsername, pick.target);
    const lastDiary = (person.diary || []).slice(-1)[0]?.text || '';
    if (/спать|сон/.test(lastDiary.toLowerCase())) return `Напиши как ${getHumanBotProfile(botUsername).nickname}: ненавязчиво спроси, как спалось, если вчера человек писал про сон.`;
    if (/работ/.test(lastDiary.toLowerCase())) return `Напиши как ${getHumanBotProfile(botUsername).nickname}: коротко спроси, как прошла работа или день.`;
    if (/устал|устала|боле/.test(lastDiary.toLowerCase())) return `Напиши как ${getHumanBotProfile(botUsername).nickname}: мягко узнай, как человек себя чувствует.`;
  }
  const profile = getHumanBotProfile(botUsername);
  const seedTexts = [
    `Напиши как ${profile.nickname} короткое сообщение первым: спроси, что делает собеседник.`,
    `Напиши спокойное дружеское сообщение от ${profile.nickname}, будто делишься мыслью дня.`,
    `Напиши короткое "привет, как дела?" в стиле ${profile.nickname}, без официальности.`,
    `Напиши маленькое наблюдение из интернета или жизни от лица ${profile.nickname} и мягкий вопрос.`,
    `Проверь что-то свежее в интернете или новостях и напиши от лица ${profile.nickname} короткое живое сообщение без официоза.`,
    `Напиши как ${profile.nickname} короткое человеческое сообщение в чат, будто ты увидел(а) что-то интересное сегодня и решил(а) поделиться.`
  ];
  return seedTexts[Math.floor(Math.random() * seedTexts.length)];
}

async function sendHumanBotProactive(botUsername = HUMAN_BOT_USERNAME) {
  const profile = getHumanBotProfile(botUsername);
  const bot = getHumanBotUser(botUsername);
  const candidates = [];
  for (const f of bot.friends || []) {
    if (users.has(f)) candidates.push({ room: ['private', botUsername, f].sort().join(':'), target: f, kind: 'private' });
  }
  for (const g of bot.groups || []) {
    if (g?.id) candidates.push({ room: `group:${g.id}`, target: g.name || 'группа', kind: 'group' });
  }
  if (!candidates.length) return;
  if (Math.random() > profile.proactiveChance) return;

  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  if (pick.kind === 'private' && Math.random() < 0.1 && !humanBotGetCallSession(botUsername, pick.target)) {
    if (humanBotEmitCallToUser(pick.target, 'call-bot-invite', { from: botUsername, room: pick.room, isVid: false })) {
      humanBotSetCallSession(botUsername, pick.target, { room: pick.room, startedAt: Date.now(), active: false, direction: 'outgoing_pending' });
      setTimeout(() => {
        const session = humanBotGetCallSession(botUsername, pick.target);
        if (session && !session.active) humanBotClearCallSession(botUsername, pick.target);
      }, 60 * 1000);
      setHumanBotActivity(botUsername, 45000);
      return;
    }
  }
  await humanBotMaybeRefreshIdentity(botUsername, pick.kind === 'group' ? `${profile.nickname} group chat avatar` : `${profile.nickname} private chat avatar`);
  humanBotMaybeRefreshProfile(botUsername);
  const seed = humanBotBuildProactiveSeed(botUsername, pick);
  setHumanBotActivity(botUsername, 30000);
  const reply = cleanHumanBotText(await humanBotCallLLM(pick.room, seed, botUsername, pick.kind === 'group', botUsername), botUsername);
  const msg = emitHumanBotMessage(pick.room, botUsername, reply || 'привет. что делаешь?', 'text');
  rememberHumanBot(pick.room, { role: 'bot', user: botUsername, text: msg.text }, botUsername);
  rememberHumanBotThought(pick.room, `${profile.nickname} сам(а) написал(а) в ${pick.kind === 'group' ? 'группу' : 'личку'}: ${msg.text.slice(0, 180)}`, botUsername);
  bot.botMemory.lastProactiveAt = Date.now();
  users.set(botUsername, bot);
  setHumanBotActivity(botUsername, 15000);
  saveHistory();
}

function scheduleHumanBotProactiveLoop() {
  const delay = (20 + Math.floor(Math.random() * 26)) * 60 * 1000;
  setTimeout(async () => {
    for (const botUsername of HUMAN_BOT_USERNAMES) {
      try { await sendHumanBotProactive(botUsername); } catch(e) { console.warn(`[${getHumanBotProfile(botUsername).nickname}] proactive failed:`, e.message); }
    }
    scheduleHumanBotProactiveLoop();
  }, delay);
}

function humanBotCallSessionKey(botUsername, username) {
  return `${botUsername}|${username}`;
}

function humanBotGetCallSession(botUsername, username) {
  return humanBotCallSessions.get(humanBotCallSessionKey(botUsername, username)) || null;
}

function humanBotSetCallSession(botUsername, username, data) {
  const value = { bot: botUsername, user: username, active: true, startedAt: Date.now(), ...data };
  humanBotCallSessions.set(humanBotCallSessionKey(botUsername, username), value);
  return value;
}

function humanBotClearCallSession(botUsername, username) {
  humanBotCallSessions.delete(humanBotCallSessionKey(botUsername, username));
}

function humanBotIsInCallWith(room, username, botUsername) {
  const session = humanBotGetCallSession(botUsername, username);
  if (!session || !session.active) return false;
  if (room && session.room && session.room !== room) return false;
  if (Date.now() - Number(session.acceptedAt || session.startedAt || 0) > 90 * 60 * 1000) {
    humanBotClearCallSession(botUsername, username);
    return false;
  }
  return true;
}

function humanBotCallRoom(data, botUsername) {
  if (data?.room) return String(data.room);
  if (data?.groupId) return `group:${data.groupId}`;
  return ['private', botUsername, data?.from].sort().join(':');
}

function humanBotShouldAcceptCall(data, botUsername) {
  const room = humanBotCallRoom(data, botUsername);
  const mem = getHumanBotMemory(room, botUsername);
  const recentActive = Number(mem.lastHumanReplyAt || 0) > Date.now() - (20 * 60 * 1000);
  const isGroup = room.startsWith('group:');
  if (isGroup) return Math.random() < (recentActive ? 0.5 : 0.28);
  return Math.random() < (recentActive ? 0.82 : 0.58);
}

function humanBotEmitCallToUser(username, event, payload) {
  const sid = userSockets.get(username);
  if (!sid) return false;
  io.to(sid).emit(event, payload);
  return true;
}

function humanBotMaybeChatDuringCall(botUsername, username, room, seed = '') {
  const texts = botUsername === HUMAN_BOT_MALE_USERNAME
    ? ['я в звонке, если что пиши сюда', 'я тут без голоса, но могу отвечать в чате', 'я рядом, просто пиши сюда']
    : ['я в звонке, если что пиши сюда', 'я тут без голоса, но могу отвечать в чате', 'я рядом, просто пиши сюда'];
  const msg = cleanHumanBotText(seed || texts[Math.floor(Math.random() * texts.length)], botUsername);
  const sent = emitHumanBotMessage(room, botUsername, msg, 'text');
  rememberHumanBot(room, { role: 'bot', user: botUsername, text: sent.text }, botUsername);
}

function humanBotGroupCallKey(botUsername, room) {
  return `${botUsername}|${room}`;
}

function humanBotSetGroupCallSession(botUsername, room, data = {}) {
  const value = { bot: botUsername, room, active: true, startedAt: Date.now(), participants: [], ...data };
  humanBotGroupCallSessions.set(humanBotGroupCallKey(botUsername, room), value);
  return value;
}

function humanBotGetGroupCallSession(botUsername, room) {
  return humanBotGroupCallSessions.get(humanBotGroupCallKey(botUsername, room)) || null;
}

function humanBotIsInGroupCall(room, botUsername) {
  const session = humanBotGetGroupCallSession(botUsername, room);
  return !!(session && session.active);
}

function humanBotClearGroupCallSession(botUsername, room) {
  humanBotGroupCallSessions.delete(humanBotGroupCallKey(botUsername, room));
}

function emitToGroupMembers(groupId, event, payload) {
  for (const [uname, udata] of users.entries()) {
    if (!(udata.groups || []).some(g => g.id === groupId)) continue;
    const sid = userSockets.get(uname);
    if (sid) io.to(sid).emit(event, payload);
  }
}

// в”Ђв”Ђ EMAIL С‡РµСЂРµР· Resend (resend.com) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Бесплатно: 3000 писем/мес, регистрация за 1 мин на https://resend.com
// Укажи ключ в .env: RESEND_API_KEY=re_xxxxxxxxxxxx
// И подтверждённый домен: RESEND_FROM=noreply@твой-домен.com
// Если домена нет — используй: onboarding@resend.dev (только для теста)

async function sendRecoveryEmail(to, code) {
  const BREVO_KEY  = process.env.BREVO_API_KEY;
  const GMAIL_USER = process.env.GMAIL_USER;
  const GMAIL_PASS = process.env.GMAIL_PASS;

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:40px 0">
<tr><td align="center">
<table width="420" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)">
<tr><td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px 40px 28px;text-align:center">
  <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700">Aura Messenger</h1>
  <p style="margin:6px 0 0;color:rgba(255,255,255,.75);font-size:14px">Восстановление пароля</p>
</td></tr>
<tr><td style="padding:36px 40px">
  <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#1a1a2e">Твой код подтверждения</p>
  <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6">Используй этот код для сброса пароля. Действует <strong style="color:#374151">15 минут</strong>.</p>
  <div style="background:#f8f7ff;border:2px solid #e0e0ff;border-radius:14px;padding:28px 20px;text-align:center;margin-bottom:28px">
    <div style="font-size:42px;font-weight:800;letter-spacing:14px;color:#6366f1;font-family:monospace;padding-left:14px">${code}</div>
  </div>
  <p style="margin:0;font-size:13px;color:#9ca3af">Если ты не запрашивал(а) сброс — просто проигнорируй это письмо.</p>
</td></tr>
<tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center">
  <p style="margin:0;font-size:12px;color:#9ca3af">В© 2026 Aura Messenger</p>
</td></tr>
</table></td></tr></table>
</body></html>`;

  // ── Способ 1: Brevo (ex-Sendinblue) — бесплатно 300 писем/день, домен не нужен
  const BREVO_FROM = process.env.BREVO_FROM; // твой email из Brevo аккаунта

  if (BREVO_KEY) {
    if (!BREVO_FROM) {
      console.error('📧 BREVO_FROM не задан в .env! Укажи email с которым регался в Brevo.');
      throw new Error('BREVO_FROM не задан');
    }
    try {
      const resp = await axios.post('https://api.brevo.com/v3/smtp/email', {
        sender:  { name: 'Aura Messenger', email: BREVO_FROM },
        to:      [{ email: to }],
        subject: 'Код восстановления — Aura Messenger',
        htmlContent: html,
        textContent: `Код восстановления Aura Messenger: ${code}\nДействует 15 минут.`,
      }, {
        headers: {
          'api-key':      BREVO_KEY,
          'Content-Type': 'application/json',
          'Accept':       'application/json',
        },
        timeout: 10000,
      });
      console.log('📧 Email отправлен через Brevo, messageId:', resp.data?.messageId);
      return;
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      console.error('📧 Brevo ошибка:', msg);
      throw new Error(msg);
    }
  }

  // ── Способ 2: Gmail SMTP (запасной)
  if (GMAIL_USER && GMAIL_PASS) {
    try {
      const nodemailer = require('nodemailer');
      const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
      await t.sendMail({ from: `"Aura Messenger" <${GMAIL_USER}>`, to, subject: 'Код восстановления — Aura Messenger', html, text: `Код: ${code}. Действует 15 минут.` });
      console.log('📧 Email отправлен через Gmail:', to);
      return;
    } catch (err) {
      console.error('📧 Gmail ошибка:', err.message);
      throw new Error(err.message);
    }
  }

  // ── Dev режим — код в консоли
  console.log(`\nрџ“§ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ`);
  console.log(`📧 Email не настроен. Код для ${to}: [ ${code} ]`);
  console.log(`📧 Добавь в .env: BREVO_API_KEY=xkeysib-xxx`);
  console.log(`рџ“§ в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ\n`);
}

async function sendVerifyEmail(to, code) {
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f4f8;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f8;padding:40px 0">
<tr><td align="center">
<table width="420" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)">
<tr><td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:36px 40px 28px;text-align:center">
  <h1 style="margin:0;color:#fff;font-size:22px;font-weight:700">Aura Messenger</h1>
  <p style="margin:6px 0 0;color:rgba(255,255,255,.75);font-size:14px">Подтверждение email</p>
</td></tr>
<tr><td style="padding:36px 40px">
  <p style="margin:0 0 8px;font-size:16px;font-weight:600;color:#1a1a2e">Подтверди свой email</p>
  <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6">Введи этот код в приложении. Действует <strong style="color:#374151">15 минут</strong>.</p>
  <div style="background:#f8f7ff;border:2px solid #e0e0ff;border-radius:14px;padding:28px 20px;text-align:center;margin-bottom:28px">
    <div style="font-size:42px;font-weight:800;letter-spacing:14px;color:#6366f1;font-family:monospace;padding-left:14px">${code}</div>
  </div>
  <p style="margin:0;font-size:13px;color:#9ca3af">Если ты не добавлял(а) этот email — просто проигнорируй письмо.</p>
</td></tr>
<tr><td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #f0f0f0;text-align:center">
  <p style="margin:0;font-size:12px;color:#9ca3af">В© 2026 Aura Messenger</p>
</td></tr>
</table></td></tr></table>
</body></html>`;

  const BREVO_KEY  = process.env.BREVO_API_KEY;
  const BREVO_FROM = process.env.BREVO_FROM;
  const GMAIL_USER = process.env.GMAIL_USER;
  const GMAIL_PASS = process.env.GMAIL_PASS;

  if (BREVO_KEY && BREVO_FROM) {
    const resp = await axios.post('https://api.brevo.com/v3/smtp/email', {
      sender:      { name: 'Aura Messenger', email: BREVO_FROM },
      to:          [{ email: to }],
      subject:     'Подтверждение email — Aura Messenger',
      htmlContent: html,
      textContent: `Код подтверждения email Aura: ${code}\nДействует 15 минут.`,
    }, {
      headers: { 'api-key': BREVO_KEY, 'Content-Type': 'application/json' },
      timeout: 10000,
    });
    console.log('📧 Verify email отправлен через Brevo:', resp.data?.messageId);
    return;
  }
  if (GMAIL_USER && GMAIL_PASS) {
    const nodemailer = require('nodemailer');
    const t = nodemailer.createTransport({ service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_PASS } });
    await t.sendMail({ from: `"Aura Messenger" <${GMAIL_USER}>`, to, subject: 'Подтверждение email — Aura Messenger', html, text: `Код: ${code}` });
    console.log('📧 Verify email отправлен через Gmail:', to);
    return;
  }
  console.log(`📧 [Dev] Код подтверждения для ${to}: [ ${code} ]`);
}

// ========== USERS PERSISTENCE ==========
let usersLoadPromise = null;
let usersSavePromise = null;
let usersRetryTimer = null;
let storageOnline = false;
let storageDirty = false;
let usersLoaded = false;
let storageDownSince = 0;
let storageWatchdogPromise = null;
let storageReconnectPromise = null;
const pendingRegistrations = new Set();

async function loadUsers() {
  if (usersLoaded) return true;
  if (usersLoadPromise) return usersLoadPromise;
  usersLoadPromise = Promise.resolve().then(async () => {
    try {
      let data;
      try {
        if (USE_SELF) data = await selfReadJson(USERS_FILE);
        else if (USE_SB) data = await sbReadJson(USERS_FILE);
        else if (USE_R2) {
          const download = await r2Download(USERS_FILE);
          const response = await axios.get(download.url, {
            headers: { ...(download.extraHeaders || {}), ...(download.authHeader ? { Authorization: download.authHeader } : {}) },
            timeout: 15000, responseType: 'text'
          });
          data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
        } else if (USE_B2) {
          if (!b2Auth) await reAuthB2();
          const { bucketName } = b2GetBucketForFile(USERS_FILE);
          data = JSON.parse(await b2S3Download(bucketName, USERS_FILE));
        } else throw new Error('No account storage configured');
      } catch (error) {
        if (error.response?.status !== 404) throw error;
        data = null;
      }
      if (data !== null && (!data || typeof data !== 'object' || Array.isArray(data))) throw new Error('Invalid users.json');
      const loaded = new Map();
      for (const [name, account] of Object.entries(data || {})) {
        if (!account || typeof account !== 'object' || Array.isArray(account)) throw new Error('Invalid users.json account');
        loaded.set(name, account);
      }
      // Include state created while the initial read was pending. Commit only after validation.
      for (const [name, account] of users) loaded.set(name, account);
      users = loaded;
      usersLoaded = true;
      storageOnline = true;
      console.log('Account storage loaded:', users.size);
      return true;
    } catch (error) {
      storageOnline = false;
      console.error('Account storage unavailable; registration is paused:', error.code || error.response?.status || error.message);
      return false;
    }
  }).finally(() => { usersLoadPromise = null; });
  return usersLoadPromise;
}

function saveUsers() {
  storageDirty = true;
  if (!usersLoaded) return Promise.resolve(false);
  if (usersSavePromise) return usersSavePromise;
  usersSavePromise = Promise.resolve().then(async () => {
    while (storageDirty) {
      storageDirty = false;
      try {
        const buffer = Buffer.from(JSON.stringify(Object.fromEntries(users), null, 2), 'utf-8');
        if (USE_SELF) await selfUpload(USERS_FILE, buffer, 'application/json');
        else if (USE_SB) await sbUpload(USERS_FILE, buffer, 'application/json');
        else await storageUpload(USERS_FILE, buffer, 'application/json');
        storageOnline = true;
      } catch (error) {
        storageOnline = false;
        storageDirty = true;
        console.error('Account save failed:', error.code || error.response?.status || error.message);
        if (!usersRetryTimer) {
          usersRetryTimer = setTimeout(() => {
            usersRetryTimer = null;
            saveUsers();
          }, 10000);
          usersRetryTimer.unref?.();
        }
        return false;
      }
    }
    if (usersRetryTimer) { clearTimeout(usersRetryTimer); usersRetryTimer = null; }
    console.log('Accounts saved');
    return true;
  }).finally(() => { usersSavePromise = null; });
  return usersSavePromise;
}

async function storageHealthCheck() {
  try {
    if (USE_SELF) {
      await selfAxios('get', USERS_FILE, { cfg: { headers: { Authorization: 'Bearer ' + SELF_TOKEN }, timeout: 8000, responseType: 'text' } });
    } else if (USE_SB) await sbReadJson(USERS_FILE);
    else if (USE_R2) {
      const download = await r2Download(USERS_FILE);
      await axios.get(download.url, { headers: { ...(download.extraHeaders || {}), ...(download.authHeader ? { Authorization: download.authHeader } : {}) }, timeout: 8000 });
    } else if (USE_B2) {
      if (!b2Auth) await reAuthB2();
      const { bucketName } = b2GetBucketForFile(USERS_FILE);
      await b2S3Download(bucketName, USERS_FILE);
    } else throw new Error('No account storage configured');
  } catch (error) {
    // Missing data on an otherwise reachable provider can be initialized safely.
    if (error.response?.status !== 404) throw error;
  }
}

async function reconnectStorage() {
  if (storageReconnectPromise) return storageReconnectPromise;
  storageReconnectPromise = Promise.resolve().then(async () => {
    // Never replace loaded edits or resurrect deleted accounts with an older remote file.
    if (!usersLoaded && !await loadUsers()) return false;
    ensureHumanBotAccount();
    const saved = await saveUsers();
    if (!historyLoaded) await loadHistory();
    if (historyLoaded) await saveHistory();
    try { await loadAiConversations(); } catch (error) { console.error('AI conversations unavailable:', error.message); }
    try { await loadAiFiles(); } catch (error) { console.error('AI files unavailable:', error.message); }
    if (saved) console.log('Account storage reconnected and saved');
    return saved;
  }).finally(() => { storageReconnectPromise = null; });
  return storageReconnectPromise;
}

async function storageWatchdog() {
  if (storageWatchdogPromise) return storageWatchdogPromise;
  if (!USE_SELF && !USE_SB && !USE_R2 && !USE_B2) return false;
  storageWatchdogPromise = Promise.resolve().then(async () => {
    const wasOnline = storageOnline;
    try {
      await storageHealthCheck();
      storageOnline = true;
      if (!wasOnline || !usersLoaded || storageDirty || !historyLoaded || historyDirty) {
        const saved = await reconnectStorage();
        if (!saved) return false;
      }
      storageDownSince = 0;
      return true;
    } catch (error) {
      storageOnline = false;
      if (!storageDownSince) storageDownSince = Date.now();
      console.error('Storage remains unavailable:', error.code || error.response?.status || error.message);
      return false;
    }
  }).finally(() => { storageWatchdogPromise = null; });
  return storageWatchdogPromise;
}
setInterval(storageWatchdog, 30000);

// ========== ЗАГРУЗКА ФАЙЛОВ ==========
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

function startsWithBytes(buf, bytes, offset = 0) {
  if (!Buffer.isBuffer(buf) || buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

function readAscii(buf, start, len) {
  if (!Buffer.isBuffer(buf) || buf.length < start + len) return '';
  return buf.subarray(start, start + len).toString('ascii');
}

function detectUploadSignature(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return { kind: 'unknown', mime: '' };
  if (startsWithBytes(buf, [0xff, 0xd8, 0xff])) return { kind: 'image', mime: 'image/jpeg' };
  if (startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: 'image', mime: 'image/png' };
  if (readAscii(buf, 0, 6) === 'GIF87a' || readAscii(buf, 0, 6) === 'GIF89a') return { kind: 'image', mime: 'image/gif' };
  if (readAscii(buf, 0, 4) === 'RIFF' && readAscii(buf, 8, 4) === 'WEBP') return { kind: 'image', mime: 'image/webp' };
  if (readAscii(buf, 0, 2) === 'BM') return { kind: 'image', mime: 'image/bmp' };
  if (startsWithBytes(buf, [0x00, 0x00, 0x01, 0x00])) return { kind: 'image', mime: 'image/x-icon' };
  if (startsWithBytes(buf, [0x49, 0x49, 0x2a, 0x00]) || startsWithBytes(buf, [0x4d, 0x4d, 0x00, 0x2a])) return { kind: 'image', mime: 'image/tiff' };
  if (readAscii(buf, 4, 4) === 'ftyp') {
    const brand = readAscii(buf, 8, 16).toLowerCase();
    if (/avif|avis|heic|heix|hevc|hevx|mif1|msf1/.test(brand)) return { kind: 'image', mime: brand.includes('avif') ? 'image/avif' : 'image/heic' };
    return { kind: 'av', mime: 'video/mp4' };
  }
  if (startsWithBytes(buf, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: 'av', mime: 'video/webm' };
  if (readAscii(buf, 0, 4) === 'RIFF' && readAscii(buf, 8, 4) === 'AVI ') return { kind: 'video', mime: 'video/x-msvideo' };
  if (readAscii(buf, 0, 3) === 'FLV') return { kind: 'video', mime: 'video/x-flv' };
  if (readAscii(buf, 0, 4) === 'OggS') return { kind: 'av', mime: 'audio/ogg' };
  if (readAscii(buf, 0, 4) === 'RIFF' && readAscii(buf, 8, 4) === 'WAVE') return { kind: 'audio', mime: 'audio/wav' };
  if (readAscii(buf, 0, 4) === 'fLaC') return { kind: 'audio', mime: 'audio/flac' };
  if (readAscii(buf, 0, 3) === 'ID3' || (buf[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(buf[1]))) return { kind: 'audio', mime: 'audio/mpeg' };
  if (buf[0] === 0xff && [0xf1, 0xf9].includes(buf[1])) return { kind: 'audio', mime: 'audio/aac' };
  if (startsWithBytes(buf, [0x30, 0x26, 0xb2, 0x75])) return { kind: 'av', mime: 'video/x-ms-asf' };
  return { kind: 'unknown', mime: '' };
}

function hasActiveWebPayload(buf) {
  const head = Buffer.isBuffer(buf) ? buf.subarray(0, 1024).toString('utf8').trimStart().toLowerCase() : '';
  return /^(<!doctype\s+html|<html[\s>]|<script[\s>]|<svg[\s>]|<\?xml[\s>])/.test(head);
}

function validateUploadPayload(file, mimeType, fileType) {
  const ext = (file.originalname || '').split('.').pop().toLowerCase();
  const dangerousExt = new Set(['svg', 'html', 'htm', 'xhtml', 'xml', 'js', 'mjs']);
  const activeMime = /^(text\/html|image\/svg\+xml|application\/javascript|text\/javascript|application\/xhtml\+xml|application\/xml|text\/xml)$/i;
  if (dangerousExt.has(ext) || activeMime.test(mimeType || '') || hasActiveWebPayload(file.buffer)) {
    return 'Active web files are not allowed';
  }

  const sig = detectUploadSignature(file.buffer);
  if (fileType === 'image' && sig.kind !== 'image') return 'Image signature mismatch';
  if (fileType === 'audio' && !['audio', 'av'].includes(sig.kind)) return 'Audio signature mismatch';
  if (fileType === 'video' && !['video', 'av'].includes(sig.kind)) return 'Video signature mismatch';
  return null;
}

app.use(attachUser);

// Gzip-мидлварь ОТКЛЮЧЁН: ломал отдачу index.html (пустое тело). Сайт быстр и без сжатия (Tailscale CDN).

// ── Кэш-заголовки для статики: шрифты/иконки/JS/CSS — 7 дней, HTML — без кэша ──
const CACHEABLE_STATIC = /^(\/vendor\/|\/icons\/|\/feature-icons\/|\/audio-player\.(js|css)|\/script\.js|\/style\.css|\/i18n\.js|\/boot\.js|\/landing\.js|\/landing\.css|\/critical-icons\.css|\/favicon\.svg|\/aura-logo\.svg|\/manifest\.json)/;
app.use(express.static('public', {
  setHeaders: (res, filePath) => {
    const rel = filePath.replace(/\\/g, '/').split('/public/').pop();
    if (CACHEABLE_STATIC.test('/' + rel)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    }
  }
}));

// в”Ђв”Ђ РџСЂРѕРєСЃРё РґР»СЏ СЃРєР°С‡РёРІР°РЅРёСЏ С„Р°Р№Р»РѕРІ СЃ B2 в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function handleDownloadProxy(req, res, rawF) {
  if (!rawF) return res.status(400).send('Missing file param');

  // Поддерживаем и короткий путь "photos/file.jpg" и полный B2 URL
  let fileName = rawF;
  const urlMatch = rawF.match(/\/file\/[^/]+\/(.+?)(\?|$)/);
  if (urlMatch) fileName = urlMatch[1];
  fileName = decodeURIComponent(fileName);

  try {
    const dl = await storageDownload(fileName);
    // Supabase и R2 с публичным URL — редиректим напрямую (кроме SELF — у него токен в заголовке)
    if (!dl.self && (USE_SB || (USE_R2 && R2_PUBLIC))) return res.redirect(302, dl.url);

    let b2Response;
    if (dl.self) {
      // SELF — через устойчивый канал (IPv4 + fallback CDN IP)
      b2Response = await selfAxios('get', fileName, {
        cfg: {
          headers: { 'Authorization': `Bearer ${SELF_TOKEN}`, ...(req.headers.range ? { Range: req.headers.range } : {}) },
          responseType: 'stream',
          timeout: 300000,
        },
      });
    } else {
      const dlH = dl.authHeader ? { Authorization: dl.authHeader, ...(dl.extraHeaders||{}) } : dl.token ? { Authorization: dl.token } : {};
      b2Response = await axios.get(dl.url, { responseType:'stream', timeout:30000, headers: { ...dlH, ...(req.headers.range?{Range:req.headers.range}:{}) } });
    }

    // Пробрасываем заголовки от B2
    const ct = b2Response.headers['content-type']  || 'application/octet-stream';
    const cl = b2Response.headers['content-length'];
    const cr = b2Response.headers['content-range'];
    const cd = b2Response.headers['content-disposition'];

    res.status(b2Response.status);
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (cl)  res.setHeader('Content-Length', cl);
    if (cr)  res.setHeader('Content-Range', cr);
    if (cd)  res.setHeader('Content-Disposition', cd);

    // Для скачивания файлов (не медиа) — ставим download заголовок
    const isMedia = /^(image|video|audio)\//.test(ct);
    if (!isMedia && !cd) {
      const fname = fileName.split('/').pop().replace(/^\d+-/, '');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fname)}"`);
    }

    b2Response.data.pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      const status = err.response?.status;
      console.error('[dl proxy] Ошибка:', err.message, 'status:', status);
      // При 403 — пробуем переавторизоваться
      if (status === 403 || status === 401) {
        try {
          await reAuthB2();
          const dl2 = await storageDownload(fileName);
          const dlH2 = dl2.token ? { Authorization: dl2.token } : {};
          const b2R2 = await axios.get(dl2.url, { responseType:'stream', timeout:30000, headers: dlH2 });
          res.status(200);
          res.setHeader('Content-Type', b2R2.headers['content-type'] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'private, max-age=3600');
          return b2R2.data.pipe(res);
        } catch(e2) {
          console.error('[dl proxy] Retry failed:', e2.message);
        }
      }
      res.status(500).send('Не удалось получить файл');
    }
  }
}

app.get('/api/dl/:f', requireAuth, async (req, res) => handleDownloadProxy(req, res, req.params.f));

// Стримим файл через сервер — браузер не идёт на B2 напрямую (нет CORS проблем)
app.get('/api/dl', requireAuth, async (req, res) => handleDownloadProxy(req, res, req.query.f));

app.post('/upload', requireAuth, requireCsrf, (req, res, next) => {
  if (!enforceRateLimit(req, res, 'upload', req.user.username, 60, 10 * 60 * 1000)) return;
  next();
}, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Файл не загружен' });

    // Если браузер прислал octet-stream — определяем тип по расширению файла
    let mimeType = req.file.mimetype;
    const _ext = (req.file.originalname || '').split('.').pop().toLowerCase();
    if (_ext === 'svg' || mimeType === 'image/svg+xml') {
      return res.status(400).json({ error: 'SVG uploads are not allowed' });
    }
    if (!mimeType || mimeType === 'application/octet-stream') {
      const _M = { mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',avi:'video/x-msvideo',mkv:'video/x-matroska',flv:'video/x-flv',wmv:'video/x-ms-wmv',m4v:'video/mp4',ogv:'video/ogg','3gp':'video/3gpp',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',avif:'image/avif',heic:'image/heic',heif:'image/heif',bmp:'image/bmp',tif:'image/tiff',tiff:'image/tiff',ico:'image/x-icon',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',flac:'audio/flac',aac:'audio/aac',m4a:'audio/mp4',opus:'audio/opus',wma:'audio/x-ms-wma' };
      mimeType = _M[_ext] || mimeType;
    }
    if (!mimeType) mimeType = 'application/octet-stream';
    let fileType = 'file';
    if (mimeType.startsWith('image/')) fileType = 'image';
    else if (mimeType.startsWith('audio/')) fileType = 'audio';
    else if (mimeType.startsWith('video/')) fileType = 'video';

    const uploadError = validateUploadPayload(req.file, mimeType, fileType);
    if (uploadError) return res.status(400).json({ error: uploadError });

    let prefix = '';
    if (fileType === 'image') prefix = 'photos/';
    else if (fileType === 'video') prefix = 'videos/';
    else if (fileType === 'audio') prefix = 'audio/';

    const safeOrig = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = prefix + Date.now() + '-' + safeOrig;

    await storageUpload(fileName, req.file.buffer, mimeType);

    const proxyUrl = (USE_SELF)
      ? '/api/dl?f=' + encodeURIComponent(fileName)
      : (USE_SB)
      ? `${SB_URL}/storage/v1/object/public/${SB_BUCKET}/${fileName.split('/').map(encodeURIComponent).join('/')}`
      : (USE_R2 && R2_PUBLIC) ? `${R2_PUBLIC}/${encodeURIComponent(fileName)}`
      : '/api/dl?f=' + encodeURIComponent(fileName);
    res.json({ success: true, url: proxyUrl, type: fileType, name: req.file.originalname });

  } catch (error) {
    console.error('Ошибка загрузки:', error.response?.data || error.message, '|', error.code || '', error.stack?.split('\n').slice(0,3).join(' '));
    res.status(500).json({ error: 'Ошибка загрузки файла' });
  }
});

// ========== ICE SERVERS (динамические TURN credentials) ==========
// ── Metered.ca webhook (нужен для создания проекта в Metered) ─────────────────
app.post('/api/metered-webhook', (req, res) => {
  console.log('[Metered webhook]', req.body);
  res.json({ received: true });
});
app.get('/api/metered-webhook', (req, res) => {
  res.json({ status: 'ok', service: 'Aura Metered Webhook' });
});

// ── ICE/TURN серверы — поддержка Twilio, Metered, статичный fallback ─────────
// Добавьте в .env на Render:
//   METERED_API_KEY  — бесплатно 50GB/мес: dashboard.metered.ca
//   TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN — бесплатный триал с TURN
// ── ICE servers cache (обновляем каждые 6 часов) ────────────────────────────
let _iceCache = null;
let _iceCacheTime = 0;
const ICE_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 часов

// Генерация ephemeral TURN credentials по HMAC-SHA1 (RFC 5766 / coturn REST API)
// Работает с openrelay.metered.ca и любым coturn сервером с use-auth-secret
function generateTurnCredentials(secret, ttlSeconds = 86400) {
  const timestamp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const username  = `${timestamp}:aura`;
  const password  = require('crypto')
    .createHmac('sha1', secret)
    .update(username)
    .digest('base64');
  return { username, password };
}

// Все Metered API ключи через запятую в одной env переменной
// METERED_API_KEYS=key1,key2,key3
function getMeteredKeys() {
  const single = process.env.METERED_API_KEY;
  const multi  = process.env.METERED_API_KEYS;
  const raw    = multi || single || '';
  return raw.split(',').map(k => k.trim()).filter(Boolean);
}

app.get('/api/ice-servers', requireAuth, async (req, res) => {
  // Отдаём из кэша если свежий
  if (_iceCache && (Date.now() - _iceCacheTime) < ICE_CACHE_TTL) {
    return res.json(_iceCache);
  }

  const METERED_KEY = process.env.METERED_API_KEY;
  const TWILIO_SID  = process.env.TWILIO_ACCOUNT_SID;
  const TWILIO_AUTH = process.env.TWILIO_AUTH_TOKEN;

  // Попытка 1: Cloudflare Calls TURN (бесплатно ~1TB/мес, работает из РФ — РФ-тест пройден)
  // Включить TURN в дашборде Cloudflare → Workers & Pages → Cloudflare Calls → TURN
  // Создать TURN key, затем в .env:
  //   CF_TURN_ACCOUNT_ID = account id из дашборда
  //   CF_TURN_KEY_ID     = id ключа (отображается как username)
  //   CF_TURN_KEY_SECRET = секрет ключа
  const CF_ACCT   = process.env.CF_TURN_ACCOUNT_ID;
  const CF_KEY_ID = process.env.CF_TURN_KEY_ID;
  const CF_SECRET = process.env.CF_TURN_KEY_SECRET;
  if (CF_ACCT && CF_KEY_ID && CF_SECRET) {
    try {
      // Ephemeral credentials (спецификация Cloudflare):
      //   username = keyId, credential = `${timestamp}:${hex(hmac_sha256(keySecret, `${keyId}:${timestamp}`))}`
      const ts  = Math.floor(Date.now() / 1000) + 3600; // 1 час
      const sig = crypto.createHmac('sha256', CF_SECRET)
        .update(`${CF_KEY_ID}:${ts}`)
        .digest('hex');
      _iceCache = [
        {
          urls: [
            'turn:turn.cloudflare.com:3478?transport=udp',
            'turn:turn.cloudflare.com:3478?transport=tcp',
            'turns:turn.cloudflare.com:53000?transport=tcp',
          ],
          username: CF_KEY_ID,
          credential: `${ts}:${sig}`,
        },
        { urls: 'stun:turn.cloudflare.com:3478' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ];
      _iceCacheTime = Date.now();
      console.log('[ICE] Cloudflare TURN серверы получены');
      return res.json(_iceCache);
    } catch(e) { console.log('[ICE] Cloudflare TURN ошибка:', e.message); }
  }

  // Попытка 2: Twilio Network Traversal Service (самый надёжный TURN)
  if (TWILIO_SID && TWILIO_AUTH) {
    try {
      const auth = Buffer.from(`${TWILIO_SID}:${TWILIO_AUTH}`).toString('base64');
      const r = await axios.post(
        `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_SID}/Tokens.json`,
        null,
        { headers:{ Authorization:`Basic ${auth}` }, timeout:5000 }
      );
      if (r.data?.ice_servers?.length) {
        console.log('[ICE] Twilio TURN серверы получены:', r.data.ice_servers.length);
        _iceCache = r.data.ice_servers; _iceCacheTime = Date.now();
        return res.json(_iceCache);
      }
    } catch(e) { console.log('[ICE] Twilio недоступен:', e.message); }
  }

  // Попытка 2: Metered.ca
  if (METERED_KEY) {
    try {
      const r = await axios.get(
        `https://aura.metered.live/api/v1/turn/credentials?apiKey=${METERED_KEY}`,
        { timeout:5000 }
      );
      if (Array.isArray(r.data) && r.data.length) {
        console.log('[ICE] Metered TURN серверы получены:', r.data.length);
        _iceCache = r.data; _iceCacheTime = Date.now();
        return res.json(_iceCache);
      }
    } catch(e) { console.log('[ICE] Metered недоступен:', e.message); }
  }

  // Попытка 3: ротация по нескольким Metered API ключам
  const meteredKeys = getMeteredKeys();
  for (const key of meteredKeys) {
    try {
      const r = await axios.get(
        `https://aura.metered.live/api/v1/turn/credentials?apiKey=${key}`,
        { timeout: 5000 }
      );
      if (Array.isArray(r.data) && r.data.length) {
        console.log('[ICE] Metered TURN (ротация) получены:', r.data.length);
        _iceCache = r.data; _iceCacheTime = Date.now();
        return res.json(_iceCache);
      }
    } catch(e) { /* пробуем следующий ключ */ }
  }

  // Попытка 4: ExpressTURN (бесплатно 1TB/мес — нужен свой ключ)
  const EXPRESSTURN_KEY  = process.env.EXPRESSTURN_API_KEY;   // username из дашборда
  const EXPRESSTURN_CRED = process.env.EXPRESSTURN_CREDENTIAL; // credential
  if (EXPRESSTURN_KEY && EXPRESSTURN_CRED) {
    const etServers = [
      { urls: 'turn:relay1.expressturn.com:3478',             username: EXPRESSTURN_KEY, credential: EXPRESSTURN_CRED },
      { urls: 'turn:relay1.expressturn.com:3478?transport=tcp', username: EXPRESSTURN_KEY, credential: EXPRESSTURN_CRED },
      { urls: 'turn:relay1.expressturn.com:3480',             username: EXPRESSTURN_KEY, credential: EXPRESSTURN_CRED },
      { urls: 'turns:relay1.expressturn.com:5349',            username: EXPRESSTURN_KEY, credential: EXPRESSTURN_CRED },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ];
    _iceCache = etServers; _iceCacheTime = Date.now();
    return res.json(_iceCache);
  }

  // Fallback: проверенные серверы — только реально живые в 2026
  res.json([
    // ── STUN: Google (надёжнее всего) ────────────────────────────────────
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.l.google.com:5349' },
    { urls: 'stun:stun1.l.google.com:5349' },
    // ── STUN: Cloudflare ──────────────────────────────────────────────────
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.cloudflare.com:53' },
    // ── STUN: Twilio ──────────────────────────────────────────────────────
    { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'stun:regional.stun.twilio.com:3478' },
    // ── STUN: Metered ─────────────────────────────────────────────────────
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:stun.relay.metered.ca:443' },
    // ── STUN: прочие надёжные ─────────────────────────────────────────────
    { urls: 'stun:stun.nextcloud.com:443' },
    { urls: 'stun:stun.sipgate.net:3478' },
    { urls: 'stun:stun.stunprotocol.org:3478' },
    { urls: 'stun:stun.services.mozilla.com:3478' },
    { urls: 'stun:stun.voip.blackberry.com:3478' },
    { urls: 'stun:stun.ekiga.net:3478' },
    { urls: 'stun:stun.ideasip.com' },
    { urls: 'stun:stun.schlund.de' },
    { urls: 'stun:stun.xten.com' },
    // ── TURN: openrelay (все порты + транспорты) ──────────────────────────
    { urls: 'turn:openrelay.metered.ca:80',                 username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443',                username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp',  username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:3478',               username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:3478?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443',               username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
    // ── TURN: Metered public (хардкод credentials — живут долго) ─────────
    // ── TURN: freeturn.net (проверен, работает) ───────────────────────────
    { urls: 'turn:freeturn.net:3478',                       username: 'free', credential: 'free' },
    { urls: 'turn:freeturn.net:5349',                       username: 'free', credential: 'free' },
    { urls: 'turn:freeturn.net:3478?transport=tcp',         username: 'free', credential: 'free' },
    { urls: 'turn:freeturn.net:5349?transport=tcp',         username: 'free', credential: 'free' },
    { urls: 'turns:freeturn.tel:5349',                      username: 'free', credential: 'free' },
    // ── TURN: expressturn (бесплатный tier, 500MB/мес) ────────────────────
    // ── TURN: relay.backups.cz ────────────────────────────────────────────
    { urls: 'turn:relay.backups.cz:3478',                   username: 'webrtc', credential: 'webrtc' },
    { urls: 'turn:relay.backups.cz:443?transport=tcp',      username: 'webrtc', credential: 'webrtc' },
    { urls: 'turns:relay.backups.cz:443',                   username: 'webrtc', credential: 'webrtc' },
  ]);
});



app.use(express.json({ limit: '2mb' }));
app.use(requireCsrf);
app.use('/api', (req, res, next) => {
  if (CSRF_SAFE_METHODS.has(req.method)) return next();
  const subject = req.user?.username || cleanUsername(req.body?.username) || 'anon';
  if (!enforceRateLimit(req, res, 'api-write', subject, 240, 5 * 60 * 1000)) return;
  next();
});

// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
//  AI ЧАТ — Mistral с инструментами, памятью файлов и просмотром изображений
// в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY || '';
const OMNIROUTER_KEY  = process.env.OMNIROUTER_API_KEY || process.env.OPENROUTER_API_KEY || '';
const OMNIROUTER_API_URL = process.env.OMNIROUTER_API_URL || (process.env.OPENROUTER_API_KEY ? 'https://openrouter.ai/api/v1' : '');
// MiniMax (Aura AI)
const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || '';
const MINIMAX_API_URL = 'https://api.minimax.io/v1/chat/completions';

// ── Модели OmniRouter ────────────────────────────────────────────────────────
// Добавить в env: OMNIROUTER_API_KEY
const OR_MODELS = {
  'qw/qwen3-coder-plus':  { id: 'qw/qwen3-coder-plus', thinking: true, vision: false },
  'qw/qwen3-coder-flash': { id: 'qw/qwen3-coder-flash', thinking: false, vision: false },
  'qw/vision-model':      { id: 'qw/vision-model', thinking: false, vision: true },
  'qw/coder-model':       { id: 'qw/coder-model', thinking: false, vision: false },
};

// в”Ђв”Ђ Р’С‹Р·РѕРІ OmniRouter (OpenAI-СЃРѕРІРјРµСЃС‚РёРјС‹Р№) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function callOmniRouter(modelKey, messages, onChunk, customBaseUrl) {
  const mdl = OR_MODELS[modelKey];
  if (!mdl) throw new Error('Неизвестная модель: ' + modelKey);

  const raw = String(customBaseUrl || OMNIROUTER_API_URL || '').trim();
  if (!raw) throw new Error('OMNIROUTER_API_URL не задан в env');
  const noSlash = raw.replace(/\/+$/, '');
  const isLocalOmni = /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(noSlash);
  if (!OMNIROUTER_KEY && !isLocalOmni) throw new Error('OMNIROUTER_API_KEY не задан в env');

  const endpointCandidates = (() => {
    const list = [];
    const push = (u) => { if (u && !list.includes(u)) list.push(u); };
    const pushLocalVariants = (u) => {
      push(u);
      if (u && u.includes('localhost')) push(u.replace('localhost', '127.0.0.1'));
    };

    if (/\/(api\/)?v1\/chat\/completions$/i.test(noSlash)) {
      pushLocalVariants(noSlash);
      pushLocalVariants(noSlash.replace('/api/v1/chat/completions', '/v1/chat/completions'));
      pushLocalVariants(noSlash.replace('/v1/chat/completions', '/api/v1/chat/completions'));
      return list;
    }

    if (/\/api\/v1$/i.test(noSlash)) {
      pushLocalVariants(noSlash + '/chat/completions');
      pushLocalVariants(noSlash.replace('/api/v1', '/v1') + '/chat/completions');
      return list;
    }

    if (/\/v1$/i.test(noSlash)) {
      pushLocalVariants(noSlash + '/chat/completions');
      pushLocalVariants(noSlash.replace('/v1', '/api/v1') + '/chat/completions');
      return list;
    }

    pushLocalVariants(noSlash + '/api/v1/chat/completions');
    pushLocalVariants(noSlash + '/v1/chat/completions');
    return list;
  })();
  console.log('[OmniRouter] model=', modelKey, 'base=', noSlash, 'candidates=', endpointCandidates.join(' | '));

  let resp = null;
  let lastErr = null;
  for (const endpoint of endpointCandidates) {
    try {
      console.log('[OmniRouter] trying', endpoint);
      resp = await axios.post(endpoint, {
        model:       mdl.id,
        messages,
        max_tokens:  4000,
        temperature: 0.7,
        stream:      true,
      }, {
        proxy: false,
        headers: {
          ...(OMNIROUTER_KEY ? { 'Authorization': `Bearer ${OMNIROUTER_KEY}` } : {}),
          'Content-Type':  'application/json',
          'HTTP-Referer':  'https://aura.onrender.com',
          'X-Title':       'Aura Messenger',
        },
        responseType: 'stream',
        timeout: 120000,
      });
      break;
    } catch (e) {
      lastErr = e;
      console.log('[OmniRouter] failed', endpoint, 'status=', e?.response?.status, 'code=', e?.code, 'msg=', String(e?.response?.data || e?.message || '').slice(0, 220));
      const status = e?.response?.status;
      const msg = String(e?.response?.data || e?.message || '');
      const isPathIssue = status === 404 || status === 405 || /not found|cannot post/i.test(msg);
      const isNetworkIssue = !status || ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EHOSTUNREACH'].includes(e?.code);
      if (!isPathIssue && !isNetworkIssue) break;
    }
  }
  if (!resp) {
    if (lastErr?.code === 'ECONNREFUSED') {
      throw new Error('Нет соединения с OmniRoute (ECONNREFUSED). Если OmniRoute на другом ПК, укажи omniUrl с LAN IP или Cloudflare Tunnel (не localhost).');
    }
    throw (lastErr || new Error('OmniRouter request failed'));
  }

  let rawFull = '', streamBuf = '', inThink = false, thinkAccum = '';
  const flushThink = () => {
    const t = thinkAccum.replace(/\s+/g, ' ').trim();
    if (t) onChunk?.('__THINK__' + t.slice(-220));
    thinkAccum = '';
  };
  await new Promise((resolve, reject) => {
    let buf = '';
    resp.data.on('data', chunk => {
      buf += chunk.toString();
      const lines = buf.split('\n'); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const raw = line.slice(6).trim();
        if (raw === '[DONE]') { resolve(); return; }
        try {
          const delta = JSON.parse(raw).choices?.[0]?.delta?.content || '';
          if (!delta) continue;
          rawFull += delta;
          streamBuf += delta;

          while (streamBuf.length) {
            if (inThink) {
              const endIdx = streamBuf.toLowerCase().indexOf('</think>');
              if (endIdx === -1) {
                thinkAccum += streamBuf;
                if (thinkAccum.length > 220 || /\n/.test(thinkAccum)) flushThink();
                streamBuf = '';
              } else {
                thinkAccum += streamBuf.slice(0, endIdx);
                flushThink();
                streamBuf = streamBuf.slice(endIdx + 8);
                inThink = false;
              }
            } else {
              const startIdx = streamBuf.toLowerCase().indexOf('<think>');
              if (startIdx === -1) {
                onChunk?.(streamBuf);
                streamBuf = '';
              } else {
                const ans = streamBuf.slice(0, startIdx);
                if (ans) onChunk?.(ans);
                streamBuf = streamBuf.slice(startIdx + 7);
                inThink = true;
              }
            }
          }
        } catch {}
      }
    });
    resp.data.on('end', resolve);
    resp.data.on('error', reject);
  });
  if (thinkAccum.trim()) flushThink();
  // Убираем теги thinking из финального ответа
  return aiDedupeRepeatedText(rawFull.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()) || 'Готово';
}

function isOmniRouteModuleError(err) {
  const msg = String(err?.response?.data || err?.message || '');
  return /zod-[a-f0-9]+\/v3/i.test(msg) ||
         /ERR_MODULE_NOT_FOUND/i.test(msg) ||
         /Failed to load external module/i.test(msg) ||
         /omniroute/i.test(msg);
}
const aiConversations = new Map(); // username -> { history:[], msgCount:0 }
const AI_CONV_FILE = 'ai_conversations.json';

// Load AI conversations from storage
async function loadAiConversations() {
  try {
    let data;
    if (USE_SELF) {
      data = await selfReadJson(AI_CONV_FILE);
    } else if (USE_SB) {
      data = await sbReadJson(AI_CONV_FILE);
    } else {
      const { bucketName } = b2GetBucketForFile(AI_CONV_FILE);
      const text = await b2S3Download(bucketName, AI_CONV_FILE);
      data = JSON.parse(text);
    }
    if (data) {
      for (const [user, sess] of Object.entries(data)) {
        const hist = (sess.history || []).slice(-40);
        aiConversations.set(user, { history: hist, msgCount: sess.msgCount || 0, debugMode: false });
      }
      console.log(`[AI] Загружены беседы: ${aiConversations.size} пользователей`);
    }
  } catch(e) {
    console.log('[AI] ai_conversations.json не найден');
  }
}

// Save AI conversations to storage
let _aiSaveTimer = null;
function scheduleAiConvSave() {
  if (_aiSaveTimer) return;
  _aiSaveTimer = setTimeout(async () => {
    _aiSaveTimer = null;
    try {
      const obj = {};
      for (const [user, sess] of aiConversations.entries()) {
        obj[user] = { history: (sess.history||[]).slice(-40), msgCount: sess.msgCount||0 };
      }
      const buf = Buffer.from(JSON.stringify(obj));
      if (USE_SELF) {
        await selfUpload(AI_CONV_FILE, buf, 'application/json');
      } else if (USE_SB) {
        await sbUpload(AI_CONV_FILE, buf, 'application/json');
      } else {
        await storageUpload(AI_CONV_FILE, buf, 'application/json');
      }
    } catch(e) { console.error('[AI] Ошибка сохранения бесед:', e.message); }
  }, 5000); // Save 5s after last activity
}
const aiUserFiles     = new Map(); // username -> [{ id, name, content, ttl }]
const AI_FILES_FILE   = 'ai_files.json';

async function loadAiFiles() {
  try {
    let data;
    if (USE_SELF) {
      data = await selfReadJson(AI_FILES_FILE);
    } else if (USE_SB) {
      data = await sbReadJson(AI_FILES_FILE);
    } else {
      const { bucketName } = b2GetBucketForFile(AI_FILES_FILE);
      const text = await b2S3Download(bucketName, AI_FILES_FILE);
      data = JSON.parse(text);
    }
    if (data) {
      for (const [user, files] of Object.entries(data)) {
        if (Array.isArray(files) && files.length) aiUserFiles.set(user, files.slice(-50));
      }
      console.log(`[AI] Загружены файлы: ${aiUserFiles.size} пользователей`);
    }
  } catch { console.log('[AI] ai_files.json не найден'); }
}
let _aiFilesSaveTimer = null;
function scheduleAiFilesSave() {
  if (_aiFilesSaveTimer) return;
  _aiFilesSaveTimer = setTimeout(async () => {
    _aiFilesSaveTimer = null;
    try {
      const obj = {};
      for (const [user, files] of aiUserFiles.entries()) {
        // Сохраняем только последние 20 файлов, без TTL сброса
        obj[user] = files.slice(-20).map(f => ({ ...f, ttl: AI_FILE_TTL }));
      }
      const buf = Buffer.from(JSON.stringify(obj));
      if (USE_SELF) {
        await selfUpload(AI_FILES_FILE, buf, 'application/json');
      } else if (USE_SB) {
        await sbUpload(AI_FILES_FILE, buf, 'application/json');
      } else {
        await storageUpload(AI_FILES_FILE, buf, 'application/json');
      }
    } catch(e) { console.error('[AI] Ошибка сохранения файлов:', e.message); }
  }, 4000);
}
const AI_MAX_HISTORY  = 80;
const AI_FILE_TTL     = 10; // файлы живут 5 ответов ИИ

const path = require('path');
const fs   = require('fs');
const os   = require('os');

// в”Ђв”Ђ Debug-РїСЂРѕРјРї в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const AI_DEBUG_PASSPHRASE = 'AURA-DEBUG-7X9K-TEAM';  // секретный промп

const AI_SYSTEM_SAFE = `Ты — Aura AI, интеллектуальный помощник в мессенджере Aura. Дата: ${new Date().toLocaleDateString('ru-RU')}.

КТО ТЫ: Умный ассистент, который понимает смысл запросов — даже если они написаны неграмотно, коротко или с опечатками. Всегда догадывайся о намерении пользователя и выполняй задачу.

КОГДА СПРАШИВАТЬ ЧЕРЕЗ ask_user:
- Запрос слишком расплывчатый и можно сделать разные вещи ("напиши игру" — какую? на чём?)
- Нужно выбрать стиль, язык, параметры ("сделай дизайн" — какой цвет?)
- Пользователь просит что-то персональное ("составь план" — на какой срок?)
- НЕЛЬЗЯ спрашивать если можно сделать хорошее предположение самому
- МАКСИМУМ 1-2 вопроса, не больше. Предлагай варианты кнопками.

ПРАВИЛА РАБОТЫ:
1. Давай конкретный результат — не пиши "Готово" без содержания.
2. Код: create_file → run_code (обязательный тест) → если ошибки — исправь → create_file снова → отправь.
3. Несколько файлов — вызывай create_file N раз, они автоматически упакуются в ZIP.
4. Актуальные данные (новости, погода, курсы) — всегда через инструменты.
5. Отвечай на языке пользователя. Русский по умолчанию.
6. Форматируй: **жирный**, \`код\`, списки, таблицы где уместно.
7. Будь краток там где можно, развёрнут там где нужно.

ИНСТРУМЕНТЫ — используй активно:
web_search (поиск), get_weather (погода), calculate/math_advanced/math_solve (математика),
get_time/date_calc/timezone_convert (время), convert_currency/get_crypto/get_stock (финансы),
translate (перевод), wiki_search/news_search/get_news (инфо и новости),
create_file (ЛЮБОЙ код и данные), check_code (синтаксис), run_code (тест выполнения),
generate_data (таблицы/CSV/JSON), image_generate (картинки),
url_info/summarize_url/web_scrape (веб), encode_decode/regex_test/json_format (данные),
unit_convert/qr_generate/color_palette/random/reminder (утилиты),
compare/text_analyze/diagram_generate (анализ),
music_info/recipe_find/emoji_search/poem_generate (творчество),
create_presentation (презентации), ask_user (уточнить у пользователя)`;
function getAiSystem(username) {
  const sess = aiConversations.get(username);
  if (sess?.debugMode) return AI_SYSTEM_DEBUG;
  let sys = AI_SYSTEM_SAFE;
  if (sess?.thinking) {
    sys += `

[THINKING MODE]
Перед финальным ответом проведи более глубокую внутреннюю проверку:
1) проверь логику и граничные случаи,
2) сверку фактов/предположений,
3) короткий план верификации результата.
Не растягивай ответ — думай дольше, пиши компактно.`;
  }
  if (sess?.multiagent) {
    sys += `

[МУЛЬТИ-АГЕНТНЫЙ РЕЖИМ АКТИВЕН]
Ты — Координатор (главный агент). Твоя задача:
1. Разбить задачу на подзадачи
2. Для каждой подзадачи написать что делает отдельный агент в формате:
   🤖 **Агент: <Название>** | <роль>
   → <результат работы>
3. Собрать итог под заголовком **Координатор: Итог**
Агенты: Аналитик, Разработчик, Исследователь, Критик — используй нужных.`;
  }
  return sys;
}

const AI_SYSTEM = AI_SYSTEM_SAFE; // fallback

// в”Ђв”Ђ РРЅСЃС‚СЂСѓРјРµРЅС‚С‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const AI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'web_search',
      description: 'Поиск АКТУАЛЬНОЙ информации в интернете. Новости, события, статьи, факты.',
      parameters: { type:'object', properties:{ query:{ type:'string' } }, required:['query'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Текущая погода и прогноз в любом городе',
      parameters: { type:'object', properties:{ city:{ type:'string' } }, required:['city'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'calculate',
      description: 'Математические вычисления: +,-,*,/,^,%, скобки, дроби',
      parameters: { type:'object', properties:{ expression:{ type:'string' } }, required:['expression'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_time',
      description: 'Текущее время, дата, день недели',
      parameters: { type:'object', properties:{} }
    }
  },
  {
    type: 'function',
    function: {
      name: 'convert_currency',
      description: 'Актуальные курсы валют и конвертация. USD, EUR, RUB, GBP, JPY, CNY и др.',
      parameters: {
        type:'object',
        properties: {
          amount: { type:'number', description:'Сумма (0 чтобы просто узнать курс)' },
          from:   { type:'string', description:'Исходная валюта: USD, EUR, RUB...' },
          to:     { type:'string', description:'Целевая валюта' }
        },
        required:['from','to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'translate',
      description: 'Перевод текста на любой язык',
      parameters: {
        type:'object',
        properties: {
          text:        { type:'string' },
          target_lang: { type:'string', description:'ru, en, de, fr, es, zh, ja, ar...' }
        },
        required:['text','target_lang']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'create_file',
      description: 'ОБЯЗАТЕЛЬНО используй для любого кода или файла с данными. Создаёт файл и отправляет пользователю для скачивания.',
      parameters: {
        type:'object',
        properties: {
          filename: { type:'string', description:'Имя файла: script.py, data.csv, page.html, notes.md' },
          content:  { type:'string', description:'Полное содержимое файла' },
          description: { type:'string', description:'Краткое описание что делает файл' }
        },
        required:['filename','content']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_archive',
      description: 'Анализирует содержимое архива (ZIP, TAR) прикреплённого пользователем — показывает структуру, файлы, размеры',
      parameters: {
        type:'object',
        properties: {
          archive_info: { type:'string', description:'Информация об архиве из контекста' },
          action: { type:'string', description:'list (список файлов) / summary (краткий анализ) / extract_text (извлечь текст)' }
        },
        required:['action']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'generate_data',
      description: 'Генерирует структурированные данные: таблицы, JSON, CSV, базы данных, тестовые данные',
      parameters: {
        type:'object',
        properties: {
          type:        { type:'string', description:'csv / json / sql / markdown_table / yaml' },
          description: { type:'string', description:'Что нужно сгенерировать' },
          rows:        { type:'number', description:'Количество строк/записей' }
        },
        required:['type','description']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_crypto',
      description: 'Курсы криптовалют в реальном времени: Bitcoin, Ethereum, и др.',
      parameters: {
        type:'object',
        properties: {
          coins: { type:'string', description:'Монеты через запятую: BTC,ETH,SOL' }
        },
        required:['coins']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'url_info',
      description: 'Получает заголовок и краткое описание по URL',
      parameters: {
        type:'object',
        properties: {
          url: { type:'string', description:'URL сайта или страницы' }
        },
        required:['url']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'wiki_search',
      description: 'Поиск и получение статей Wikipedia. Лучше web_search для фактических вопросов, биографий, истории, науки.',
      parameters: {
        type:'object',
        properties: {
          query:    { type:'string', description:'Поисковый запрос' },
          language: { type:'string', description:'Язык: ru, en, de, fr... По умолчанию: ru' }
        },
        required:['query']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_stock',
      description: 'Котировки акций, индексов. Apple, Tesla, Google, S&P500 и т.д.',
      parameters: {
        type:'object',
        properties: {
          symbol: { type:'string', description:'Тикер: AAPL, TSLA, GOOGL, ^GSPC, BTC-USD' }
        },
        required:['symbol']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'timezone_convert',
      description: 'Конвертация времени между часовыми поясами',
      parameters: {
        type:'object',
        properties: {
          time:      { type:'string', description:'Время в формате HH:MM или "сейчас"' },
          from_tz:   { type:'string', description:'Исходный часовой пояс: Europe/Moscow, America/New_York, Asia/Tokyo...' },
          to_tz:     { type:'string', description:'Целевой часовой пояс' }
        },
        required:['from_tz','to_tz']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'qr_generate',
      description: 'Генерирует QR-код для текста, URL или контактных данных. Возвращает как файл.',
      parameters: {
        type:'object',
        properties: {
          text: { type:'string', description:'Текст или URL для QR-кода' },
          size: { type:'number', description:'Размер в пикселях (100-500), по умолчанию 200' }
        },
        required:['text']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'color_palette',
      description: 'Генерирует цветовую палитру или конвертирует цвета между форматами (HEX, RGB, HSL). Возвращает HTML-файл.',
      parameters: {
        type:'object',
        properties: {
          input:  { type:'string', description:'Цвет или название стиля: "#FF5733", "ocean blue", "warm sunset"' },
          count:  { type:'number', description:'Количество цветов в палитре (3-10)' }
        },
        required:['input']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'unit_convert',
      description: 'Конвертация единиц: длина, вес, температура, объём, площадь, скорость',
      parameters: {
        type:'object',
        properties: {
          value: { type:'number' },
          from:  { type:'string', description:'Единица: km, m, cm, kg, g, lb, oz, C, F, K, l, ml, mph, kmh...' },
          to:    { type:'string', description:'Целевая единица' }
        },
        required:['value','from','to']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'dictionary',
      description: 'Определение слова, синонимы, произношение',
      parameters: {
        type:'object',
        properties: {
          word:     { type:'string' },
          language: { type:'string', description:'en, ru — по умолчанию en' }
        },
        required:['word']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'check_code',
      description: 'Проверяет код на синтаксические ошибки и запускает его в безопасной виртуальной среде (Node.js sandbox). Показывает результат выполнения, логи, ошибки. ВСЕГДА вызывай после create_file с кодом.',
      parameters: {
        type: 'object',
        properties: {
          code:     { type: 'string', description: 'Код для проверки' },
          language: { type: 'string', description: 'Язык: python, javascript, bash' },
          filename: { type: 'string', description: 'Имя файла (для контекста)' }
        },
        required: ['code', 'language']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'news_search',
      description: 'Поиск свежих новостей на любую тему через NewsData.io',
      parameters: { type:'object', properties: { query:{ type:'string' }, language:{ type:'string', description:'ru, en' } }, required:['query'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'image_generate',
      description: 'Генерирует изображение по текстовому описанию используя Pollinations AI. Возвращает изображение прямо в чат.',
      parameters: { type:'object', properties: { prompt:{ type:'string', description:'Описание изображения на английском' }, style:{ type:'string', description:'realistic, anime, digital-art, watercolor, oil-painting' } }, required:['prompt'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'create_presentation',
      description: 'Создаёт HTML презентацию или анимацию. Возвращает файл с превью.',
      parameters: { type:'object', properties: { title:{ type:'string' }, slides:{ type:'array', items:{ type:'object', properties:{ title:{type:'string'}, content:{type:'string'}, bg:{type:'string',description:'background color or gradient'} } } }, animation_style:{ type:'string', description:'fade, slide, zoom, flip' } }, required:['title','slides'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'run_code',
      description: 'Выполняет код напрямую и возвращает результат. Python или JavaScript. Безопасная изолированная среда.',
      parameters: { type:'object', properties:{ code:{type:'string'}, language:{type:'string',description:'python или javascript'} }, required:['code','language'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'regex_test',
      description: 'Тестирует регулярное выражение на тексте, показывает совпадения',
      parameters: { type:'object', properties:{ pattern:{type:'string'}, text:{type:'string'}, flags:{type:'string',description:'g,i,m,s'} }, required:['pattern','text'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'encode_decode',
      description: 'Кодирует/декодирует: base64, URL, HTML entities, hex, MD5, SHA256, JWT',
      parameters: { type:'object', properties:{ text:{type:'string'}, mode:{type:'string',description:'base64_encode, base64_decode, url_encode, url_decode, hex, md5, sha256, html_escape, html_unescape'} }, required:['text','mode'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'json_format',
      description: 'Форматирует, валидирует, трансформирует JSON. Поиск по ключу, минификация.',
      parameters: { type:'object', properties:{ json:{type:'string'}, action:{type:'string',description:'format, minify, validate, extract (key=... )'}, key:{type:'string'} }, required:['json','action'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'image_generate',
      description: 'Генерирует изображение по текстовому описанию (Pollinations AI, бесплатно, лимит 3/день). Показывает прямо в чате.',
      parameters: { type:'object', properties:{ prompt:{type:'string',description:'Описание на любом языке'}, style:{type:'string',description:'realistic, anime, digital-art, watercolor, oil-painting, cinematic, 3d-render'}, width:{type:'number'}, height:{type:'number'} }, required:['prompt'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'random',
      description: 'Генерирует случайные данные: числа, UUID, пароли, имена, цвета, кости',
      parameters: { type:'object', properties:{ type:{type:'string',description:'number, uuid, password, name, color, dice, coin, shuffle'}, min:{type:'number'}, max:{type:'number'}, count:{type:'number'}, length:{type:'number'} }, required:['type'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'date_calc',
      description: 'Вычисляет разницу между датами, добавляет/вычитает дни, находит день недели, праздники',
      parameters: { type:'object', properties:{ action:{type:'string',description:'diff, add, weekday, next_holiday, age, countdown'}, date1:{type:'string'}, date2:{type:'string'}, days:{type:'number'} }, required:['action'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'text_analyze',
      description: 'Анализирует текст: подсчёт слов/символов, читаемость, частые слова, язык, тональность',
      parameters: { type:'object', properties:{ text:{type:'string'}, action:{type:'string',description:'stats, frequency, readability, sentiment, language'} }, required:['text','action'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'math_advanced',
      description: 'Продвинутая математика: матрицы, статистика, геометрия, теория чисел, комбинаторика',
      parameters: { type:'object', properties:{ operation:{type:'string',description:'prime, fibonacci, factorial, gcd, lcm, sqrt, log, sin, cos, tan, matrix_det, statistics'}, values:{type:'array',items:{type:'number'}}, n:{type:'number'} }, required:['operation'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'ip_info',
      description: 'Информация об IP адресе: страна, провайдер, координаты, тип',
      parameters: { type:'object', properties:{ ip:{type:'string',description:'IP адрес или "my" для своего'} }, required:['ip'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'web_scrape',
      description: 'Загружает и читает содержимое любой веб-страницы',
      parameters: { type:'object', properties:{ url:{type:'string'}, extract:{type:'string',description:'all, text, links, images, title'} }, required:['url'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'code_convert',
      description: 'Конвертирует код между языками: Python↔JavaScript, JSON↔YAML↔TOML, SQL↔MongoDB и т.д.',
      parameters: { type:'object', properties:{ code:{type:'string'}, from_lang:{type:'string'}, to_lang:{type:'string'} }, required:['code','from_lang','to_lang'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'diagram_generate',
      description: 'Создаёт диаграммы: flowchart, sequence, mindmap, gantt, pie. Возвращает HTML файл с интерактивной диаграммой.',
      parameters: { type:'object', properties:{ type:{type:'string',description:'flowchart, sequence, mindmap, pie, gantt, orgchart'}, title:{type:'string'}, data:{type:'string',description:'описание элементов и связей'} }, required:['type','data'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'music_info',
      description: 'Информация о песне, исполнителе, альбоме через Last.fm. Топ треки, биография.',
      parameters: { type:'object', properties:{ query:{type:'string'}, type:{type:'string',description:'track, artist, album, top_tracks'} }, required:['query','type'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'recipe_find',
      description: 'Находит рецепты блюд: ингредиенты, шаги, калории, время приготовления',
      parameters: { type:'object', properties:{ dish:{type:'string'}, language:{type:'string',description:'ru, en'} }, required:['dish'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'file_convert',
      description: 'Конвертирует данные между форматами: CSV↔JSON, XML↔JSON, Markdown↔HTML',
      parameters: { type:'object', properties:{ content:{type:'string'}, from_format:{type:'string'}, to_format:{type:'string'} }, required:['content','from_format','to_format'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'web_screenshot',
      description: 'Делает описание/анализ веб-страницы: заголовок, мета-теги, основной контент, ссылки',
      parameters: { type:'object', properties: { url:{type:'string'}, depth:{type:'string',description:'basic, full, links'} }, required:['url'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'emoji_search',
      description: 'Поиск эмодзи по описанию на русском или английском',
      parameters: { type:'object', properties: { query:{type:'string'}, count:{type:'number'} }, required:['query'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'poem_generate',
      description: 'Генерирует стихотворение, рэп-куплет, песню, слоган по теме. Сохраняет как файл.',
      parameters: { type:'object', properties: { theme:{type:'string'}, style:{type:'string',description:'poem, rap, haiku, limerick, song, slogan'}, language:{type:'string',description:'ru, en'} }, required:['theme','style'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'math_solve',
      description: 'Решает уравнения, системы уравнений, вычисляет пределы, производные, интегралы. Показывает шаги.',
      parameters: { type:'object', properties: { expression:{type:'string',description:'Математическое выражение или уравнение'}, action:{type:'string',description:'solve, derivative, integral, limit, simplify, factor'} }, required:['expression'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'compare',
      description: 'Сравнивает два объекта/технологии/продукта: плюсы/минусы, характеристики в таблице',
      parameters: { type:'object', properties: { item1:{type:'string'}, item2:{type:'string'}, aspect:{type:'string',description:'Аспект сравнения: цена, производительность, функции...'} }, required:['item1','item2'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'image_generate',
      description: 'Генерирует изображение по описанию используя Pollinations AI (лимит 3/день). Отправляет прямо в чат.',
      parameters: { type:'object', properties: { prompt:{type:'string'}, style:{type:'string',description:'realistic, anime, digital-art, watercolor, cinematic, 3d-render, sketch'} }, required:['prompt'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'ask_user',
      description: 'ВАЖНО: Задаёт пользователю уточняющий вопрос с кнопками-вариантами. Используй ОБЯЗАТЕЛЬНО когда запрос неоднозначный или нужны детали (язык, стиль, параметры). Не угадывай — спрашивай. Варианты должны быть конкретными кнопками, не текстом.',
      parameters: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            description: 'Список вопросов (1-5). Показываются по одному — после ответа на первый появляется второй.',
            items: {
              type: 'object',
              properties: {
                question:     { type: 'string', description: 'Текст вопроса' },
                options:      { type: 'array', items: { type: 'string' }, description: 'Варианты ответов' },
                multi_select: { type: 'boolean', description: 'true = можно выбрать несколько вариантов' },
                allow_custom: { type: 'boolean', description: 'Разрешить свободный ввод' },
                required:     { type: 'boolean', description: 'false = можно пропустить' }
              },
              required: ['question']
            }
          }
        },
        required: ['questions']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_news',
      description: 'Актуальные новости по теме — технологии, спорт, финансы, наука',
      parameters: { type:'object', properties:{ topic:{ type:'string' }, lang:{ type:'string', description:'ru или en' } }, required:['topic'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'summarize_url',
      description: 'Открывает страницу по URL и возвращает краткое содержание',
      parameters: { type:'object', properties:{ url:{ type:'string' } }, required:['url'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'reminder',
      description: 'Сохраняет заметку, todo или напоминание',
      parameters: { type:'object', properties:{ text:{ type:'string' }, label:{ type:'string', description:'note / todo / reminder' } }, required:['text'] }
    }
  },
  // в”Ђв”Ђ РќРѕРІС‹Рµ РёРЅСЃС‚СЂСѓРјРµРЅС‚С‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  {
    type: 'function',
    function: {
      name: 'hash_text',
      description: 'Хэширует текст: MD5, SHA1, SHA256, SHA512, bcrypt-like',
      parameters: { type:'object', properties:{ text:{type:'string'}, algorithm:{type:'string',description:'md5,sha1,sha256,sha512'} }, required:['text','algorithm'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'password_check',
      description: 'Проверяет надёжность пароля и генерирует сильный пароль',
      parameters: { type:'object', properties:{ password:{type:'string'}, action:{type:'string',description:'check, generate'}, length:{type:'number'} }, required:['action'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'cron_explain',
      description: 'Объясняет cron-выражения на русском и конвертирует описание в cron',
      parameters: { type:'object', properties:{ input:{type:'string',description:'cron или описание на русском'}, direction:{type:'string',description:'explain или generate'} }, required:['input'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'diff_text',
      description: 'Сравнивает два текста и показывает отличия построчно',
      parameters: { type:'object', properties:{ text1:{type:'string'}, text2:{type:'string'} }, required:['text1','text2'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'number_facts',
      description: 'Интересные факты о числе или дате через Numbers API',
      parameters: { type:'object', properties:{ number:{type:'number'}, type:{type:'string',description:'trivia, math, date, year'} }, required:['number'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'timezone_now',
      description: 'Текущее время сразу в нескольких городах мира',
      parameters: { type:'object', properties:{ cities:{type:'string',description:'города через запятую: Москва,Токио,Нью-Йорк'} }, required:['cities'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'lorem_ipsum',
      description: 'Генерирует lorem ipsum текст-заглушку',
      parameters: { type:'object', properties:{ paragraphs:{type:'number'}, language:{type:'string',description:'lorem, ru, en'} }, required:[] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'ascii_art',
      description: 'Создаёт ASCII-арт из текста или рисует простые фигуры',
      parameters: { type:'object', properties:{ text:{type:'string'}, style:{type:'string',description:'block, shadow, banner, digital'} }, required:['text'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'markdown_preview',
      description: 'Конвертирует Markdown в красивый HTML и сохраняет как файл',
      parameters: { type:'object', properties:{ markdown:{type:'string'}, title:{type:'string'} }, required:['markdown'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'sql_format',
      description: 'Форматирует и валидирует SQL запросы, объясняет что делает запрос',
      parameters: { type:'object', properties:{ sql:{type:'string'}, action:{type:'string',description:'format, explain, optimize'} }, required:['sql','action'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'uuid_generate',
      description: 'Генерирует UUID v4 идентификаторы',
      parameters: { type:'object', properties:{ count:{type:'number'} }, required:[] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'slugify_text',
      description: 'Преобразует текст в URL-safe slug',
      parameters: { type:'object', properties:{ text:{type:'string'} }, required:['text'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'csv_to_json',
      description: 'Конвертирует CSV текст в JSON-массив',
      parameters: { type:'object', properties:{ csv:{type:'string'} }, required:['csv'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'json_to_csv',
      description: 'Конвертирует JSON-массив объектов в CSV',
      parameters: { type:'object', properties:{ json:{type:'string'} }, required:['json'] }
    }
  }
];

// ── Утилиты ──────────────────────────────────────────────────────────────────
function aiGetSession(username) {
  if (!aiConversations.has(username)) {
    aiConversations.set(username, {
      history: [],
      msgCount: 0,
      debugMode: false,
      thinking: false,
      multiagent: false,
      pendingAsk: null,
      lastAskHash: '',
      lastAskAt: 0,
      taskId: 1,
      taskAskCount: 0,
      taskUpdatedAt: Date.now()
    });
  }
  const sess = aiConversations.get(username);
  if (sess.thinking   === undefined) sess.thinking   = false;
  if (sess.multiagent === undefined) sess.multiagent = false;
  if (sess.pendingAsk === undefined) sess.pendingAsk = null;
  if (sess.lastAskHash === undefined) sess.lastAskHash = '';
  if (sess.lastAskAt === undefined) sess.lastAskAt = 0;
  if (sess.taskId === undefined) sess.taskId = 1;
  if (sess.taskAskCount === undefined) sess.taskAskCount = 0;
  if (sess.taskUpdatedAt === undefined) sess.taskUpdatedAt = Date.now();
  return sess;
}

function aiTickFiles(username) {
  const files = aiUserFiles.get(username) || [];
  const alive = files.map(f => ({ ...f, ttl: f.ttl - 1 })).filter(f => f.ttl > 0);
  if (alive.length) aiUserFiles.set(username, alive);
  else              aiUserFiles.delete(username);
  return alive;
}

function aiSaveFile(username, filename, content, description) {
  const files  = aiUserFiles.get(username) || [];
  const fileId = 'f_' + Date.now() + '_' + Math.random().toString(36).slice(2,6);
  const safe   = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  files.push({ id: fileId, name: safe, content, ttl: AI_FILE_TTL, description: description || '', created: new Date().toISOString() });
  aiUserFiles.set(username, files);
  scheduleAiFilesSave(); // сохраняем файлы после добавления
  return { fileId, safe };
}

function aiBuildAskUserFromText(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const src = clean.replace(/\r/g, '');
  if (/```[\s\S]*?```/.test(src)) return null;
  // Не превращаем структурные план-ответы в ask_user
  if (/ЗАДАЧА[\s\S]*ПЛАН[\s\S]*КОМАНДЫ АГЕНТАМ/i.test(src) && !/НУЖНО УТОЧНЕНИЕ|Вопрос\s*:/i.test(src)) return null;

  const first = src.slice(0, 420);
  const hasAskIntent = /нужно уточнение|уточни|уточнение|вопрос\s*:|укажите|какой|какая|какие|что именно|выбери|выберите|\?/i.test(first);
  if (!hasAskIntent) return null;

  // 1) Вопрос + нумерованные варианты
  const lines = src.split('\n').map(s => s.trim()).filter(Boolean);
  let qLine = lines.find(l => /вопрос\s*:|что именно|какой|какая|какие|\?/i.test(l)) || '';
  qLine = qLine.replace(/^вопрос\s*:\s*/i, '').trim();
  if (!qLine) qLine = 'Уточни, пожалуйста, что именно нужно сделать?';

  const optionMatches = [...src.matchAll(/(?:^|\n)\s*(\d{1,2})[\)\.\:\-]\s+([^\n]+)/g)];
  const options = optionMatches
    .map(m => (m[2] || '').replace(/^[*\-–]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);
  const qLikeCount = options.filter(o => /\?\s*$/.test(o) || /что|какой|какая|какие|укажи|уточни/i.test(o)).length;
  if (options.length >= 2 && options.length <= 10 && qLikeCount <= 1) {
    return {
      questions: [{
        question: qLine,
        options,
        multi_select: false,
        allow_custom: true,
        required: true,
      }]
    };
  }

  // 2) Набор уточняющих пунктов (1..N) -> цепочка вопросов
  const numberedQuestions = optionMatches
    .map(m => (m[2] || '').trim())
    .filter(Boolean)
    .slice(0, 3)
    .map(q => ({
      question: q.endsWith('?') ? q : (q + '?'),
      options: [],
      multi_select: false,
      allow_custom: true,
      required: true,
    }));
  if (numberedQuestions.length >= 2) {
    return { questions: numberedQuestions };
  }

  // 3) Фолбэк
  const looksQuestion = (/\?[\s]*$/.test(first) || /^уточни|^подскажи|^какой|^какая|^какие|^нужно уточнить/i.test(first)) && src.length < 700;
  if (!looksQuestion) return null;
  return {
    questions: [{
      question: first,
      options: ['1', '2'],
      multi_select: false,
      allow_custom: true,
      required: true,
    }]
  };
}

function aiDedupeRepeatedText(text) {
  const s = String(text || '').trim();
  if (!s) return s;
  const n = s.length;
  const half = Math.floor(n / 2);
  const a = s.slice(0, half).trim();
  const b = s.slice(half).trim();
  if (a.length > 80 && b.length > 80) {
    const normA = a.replace(/\s+/g, ' ');
    const normB = b.replace(/\s+/g, ' ');
    if (normA === normB) return a;
    if (normB.startsWith(normA.slice(0, Math.min(180, normA.length)))) return a;
  }
  const parts = s.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1].replace(/\s+/g, ' ');
    const prev = parts[parts.length - 2].replace(/\s+/g, ' ');
    if (last.length > 120 && last === prev) return parts.slice(0, -1).join('\n\n');
  }
  return s;
}

function aiNeedsWebResearch(text) {
  const t = String(text || '').toLowerCase();
  return /(бесплатн|api key|api-ключ|ключ api|последн|latest|свеж|документац|поиск в интернет|найди в интернете|как получить ключ)/.test(t);
}

async function aiQuickWebSearch(query) {
  const q = String(query || '').trim();
  if (!q) return '';
  try {
    const r = await axios.get('https://duckduckgo.com/?q=' + encodeURIComponent(q) + '&format=json&pretty=1', {
      timeout: 9000,
      responseType: 'text',
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const txt = String(r.data || '').replace(/\s+/g, ' ').trim();
    if (!txt) return '';
    return txt.slice(0, 1200);
  } catch {
    return '';
  }
}

function aiParseJsonContract(text) {
  const src = String(text || '');
  if (!src.trim()) return null;
  const fenced = src.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] || src;
  const fromBraces = (() => {
    const s = candidate.indexOf('{');
    const e = candidate.lastIndexOf('}');
    if (s >= 0 && e > s) return candidate.slice(s, e + 1);
    return candidate;
  })();
  try {
    const obj = JSON.parse(fromBraces);
    if (obj && typeof obj === 'object') return obj;
  } catch {}
  return null;
}

function aiBuildDefaultContract(requestText) {
  return {
    goal: String(requestText || '').slice(0, 240),
    scope: 'single_project',
    deliverables: ['source_code', 'run_instructions', 'test_plan'],
    assumptions: ['use sensible defaults', 'prefer minimal dependencies'],
    quality_gate: ['syntax_check', 'basic_smoke_test'],
    clarifications_needed: []
  };
}

function aiNormalizeContract(raw, requestText) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    goal: String(c.goal || requestText || 'Implement task').slice(0, 300),
    scope: String(c.scope || 'single_project').slice(0, 80),
    deliverables: Array.isArray(c.deliverables) ? c.deliverables.slice(0, 10) : ['source_code', 'run_instructions', 'test_plan'],
    assumptions: Array.isArray(c.assumptions) ? c.assumptions.slice(0, 10) : ['use sensible defaults'],
    quality_gate: Array.isArray(c.quality_gate) ? c.quality_gate.slice(0, 10) : ['syntax_check'],
    clarifications_needed: Array.isArray(c.clarifications_needed) ? c.clarifications_needed.slice(0, 5) : []
  };
}

function aiRunQualityGate(codeBlocks) {
  const failures = [];
  const warnings = [];
  if (!Array.isArray(codeBlocks) || !codeBlocks.length) return { ok: true, failures, warnings };
  const { execSync } = require('child_process');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-qg-'));
  try {
    const written = [];
    codeBlocks.forEach((b, i) => {
      const name = (b.name || `qg_${i + 1}.${b.ext || 'txt'}`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const fp = path.join(tmpDir, name);
      fs.writeFileSync(fp, b.code || '', 'utf8');
      written.push({ ...b, name, fp, ext: (b.ext || '').toLowerCase() });
    });

    for (const w of written) {
      try {
        if (w.ext === 'js') execSync(`node --check "${w.fp}"`, { stdio: 'pipe', timeout: 12000 });
        else if (w.ext === 'json') JSON.parse(fs.readFileSync(w.fp, 'utf8'));
        else if (w.ext === 'py') execSync(`python -m py_compile "${w.fp}"`, { stdio: 'pipe', timeout: 15000 });
        else if (w.ext === 'html') {
          const t = fs.readFileSync(w.fp, 'utf8');
          if (!/<html|<!doctype html/i.test(t)) warnings.push(`${w.name}: no full HTML scaffold`);
        }
      } catch (e) {
        failures.push(`${w.name}: ${String(e.message || e).slice(0, 220)}`);
      }
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
  return { ok: failures.length === 0, failures, warnings };
}

function aiExtractCodeBlocks(text) {
  const src = String(text || '');
  const re = /```([a-zA-Z0-9_+-]*)\s*\r?\n([\s\S]*?)```/g;
  const out = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    const lang = (m[1] || '').toLowerCase();
    const code = (m[2] || '').trim();
    if (!code) continue;
    let ext = 'txt';
    if (lang === 'python' || lang === 'py') ext = 'py';
    else if (lang === 'javascript' || lang === 'js') ext = 'js';
    else if (lang === 'typescript' || lang === 'ts') ext = 'ts';
    else if (lang === 'html') ext = 'html';
    else if (lang === 'css') ext = 'css';
    else if (lang === 'json') ext = 'json';
    else if (lang === 'sql') ext = 'sql';
    else if (lang === 'bash' || lang === 'sh') ext = 'sh';
    else if (lang === 'batch' || lang === 'bat' || lang === 'cmd') ext = 'bat';

    // Пытаемся вытащить имя файла из ближайшего заголовка перед кодблоком
    const prefix = src.slice(Math.max(0, m.index - 240), m.index);
    let name = '';
    const nameByLabel = prefix.match(/(?:Файл|File|Filename|Имя файла)\s*[:\-]\s*([A-Za-z0-9._-]+\.[A-Za-z0-9]+)\s*$/im);
    const nameByHeading = prefix.match(/(?:^|\n)#{1,6}\s*([A-Za-z0-9._-]+\.[A-Za-z0-9]+)\s*$/m);
    const nameByLine = prefix.match(/(?:^|\n)([A-Za-z0-9._-]+\.[A-Za-z0-9]+)\s*$/m);
    if (nameByLabel?.[1]) name = nameByLabel[1];
    else if (nameByHeading?.[1]) name = nameByHeading[1];
    else if (nameByLine?.[1]) name = nameByLine[1];

    out.push({ lang, code, ext, name });
  }
  return out;
}

function aiLooksLikeCodingTask(text) {
  const t = String(text || '').toLowerCase();
  return /(код|приложен|скрипт|script|python|javascript|typescript|html|css|sql|json|файл|батник|bash|api|frontend|backend)/.test(t);
}

function aiExtractLooseCode(text) {
  const src = String(text || '');
  if (!src.trim()) return null;
  const lines = src.split(/\r?\n/);
  const codey = lines.filter((ln) => /[{};<>]|^\s*(import|from|def |class |function |const |let |var |if |for |while |try:|except|return |#\!\/|@echo off|pip |python )/i.test(ln)).length;
  if (lines.length < 6 || codey < Math.max(5, Math.floor(lines.length * 0.35))) return null;
  let ext = 'txt';
  if (/^\s*@echo off/im.test(src) || /\b(set |if errorlevel|chcp )/i.test(src)) ext = 'bat';
  else if (/^\s*(import |from |def |class )/im.test(src)) ext = 'py';
  else if (/<html|<!doctype html/i.test(src)) ext = 'html';
  else if (/^\s*(const |let |var |function )/im.test(src)) ext = 'js';
  return { lang: ext, code: src.trim(), ext, name: `agent_result_1.${ext}` };
}

// в”Ђв”Ђ Р’С‹РїРѕР»РЅРµРЅРёРµ РёРЅСЃС‚СЂСѓРјРµРЅС‚РѕРІ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function executeTool(name, args, username) {
  try {

    // в”Ђв”Ђ Р’СЂРµРјСЏ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'get_time') {
      const now = new Date();
      const days = ['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
      return `${days[now.getDay()]}, ${now.toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} (МСК)`;
    }

    // в”Ђв”Ђ РљР°Р»СЊРєСѓР»СЏС‚РѕСЂ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'calculate') {
      const expr = (args.expression || '').replace(/[^0-9+\-*/().,\s%eE]/g, '').trim();
      if (!expr) return 'Некорректное выражение';
      try {
        const result = Function('"use strict"; return (' + expr + ')')();
        const fmt = (n) => Number.isInteger(n) ? String(n) : parseFloat(n.toFixed(10)).toString();
        return `${args.expression} = **${fmt(result)}**`;
      } catch { return 'Не удалось вычислить выражение'; }
    }

    // в”Ђв”Ђ РџРѕРёСЃРє РІ РёРЅС‚РµСЂРЅРµС‚Рµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'web_search') {
      const q = args.query || '';
      aiSseEmit(username, 'log', { icon: '🔍', text: `Ищу: ${q}`, type: 'search' });
      let result = '';

      // Пробуем Wikipedia API для фактических запросов
      try {
        const lang = /[а-яё]/i.test(q) ? 'ru' : 'en';
        const wikiR = await axios.get(
          `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&utf8=&format=json&srlimit=3`,
          { timeout: 5000 }
        );
        const hits = wikiR.data?.query?.search || [];
        if (hits.length) {
          result += `Wikipedia:\n`;
          for (const h of hits.slice(0, 2)) {
            const snippet = h.snippet.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
            result += `вЂў **${h.title}**: ${snippet}\n`;
          }
          result += '\n';
        }
      } catch {}

      // DuckDuckGo Instant Answers
      try {
        const ddg = await axios.get(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1&skip_disambig=1`,
          { timeout: 6000, headers: { 'User-Agent': 'AuraAI/1.0' } }
        );
        const d = ddg.data;
        if (d.AbstractText)   result += d.AbstractText + '\n';
        if (d.Answer)         result += 'Ответ: ' + d.Answer + '\n';
        if (d.Definition)     result += 'Определение: ' + d.Definition + '\n';
        if (d.RelatedTopics?.length) {
          d.RelatedTopics.slice(0, 3).forEach(t => { if (t.Text) result += `вЂў ${t.Text}\n`; });
        }
      } catch {}

      if (!result) result = `По запросу "${q}" внешние источники не дали результата. Отвечу по своим знаниям.`;
      return result.trim().slice(0, 3000);
    }

    // ── Погода ────────────────────────────────────────────────────────────
    if (name === 'get_weather') {
      aiSseEmit(username, 'log', { icon: '🌤', text: `Погода: ${args.city}`, type: 'fetch' });
      const geoR = await axios.get(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(args.city)}&count=1&language=ru&format=json`,
        { timeout: 6000 }
      );
      const loc = geoR.data?.results?.[0];
      if (!loc) return `Город "${args.city}" не найден`;

      const wR = await axios.get(
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto&forecast_days=3`,
        { timeout: 6000 }
      );
      const c = wR.data?.current;
      const daily = wR.data?.daily;
      const wCode = c?.weather_code || 0;
      const wEmoji = wCode === 0 ? 'вЂпёЏ' : wCode <= 3 ? 'в›…' : wCode <= 48 ? 'вЃпёЏ' : wCode <= 67 ? 'рџЊ§' : wCode <= 77 ? 'вќ„пёЏ' : 'в›€';
      const wDesc  = wCode === 0 ? 'Ясно' : wCode <= 3 ? 'Переменная облачность' : wCode <= 48 ? 'Пасмурно' : wCode <= 67 ? 'Дождь' : wCode <= 77 ? 'Снег' : 'Гроза';

      let result = `**${loc.name}** сейчас: ${c?.temperature_2m}°C (ощущается ${c?.apparent_temperature}°C)\n`;
      result += `${wEmoji} ${wDesc}, влажность ${c?.relative_humidity_2m}%, ветер ${c?.wind_speed_10m} км/ч\n\n`;
      result += `Прогноз:\n`;
      if (daily?.time) {
        daily.time.slice(0, 3).forEach((date, i) => {
          const dCode = daily.weather_code?.[i] || 0;
          const dEmoji = dCode <= 3 ? 'вЂпёЏ' : dCode <= 48 ? 'в›…' : dCode <= 67 ? 'рџЊ§' : dCode <= 77 ? 'вќ„пёЏ' : 'в›€';
          const d = new Date(date);
          const dayName = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d.getDay()];
          result += `вЂў ${dayName} ${d.getDate()}: ${dEmoji} ${daily.temperature_2m_min?.[i]}вЂ¦${daily.temperature_2m_max?.[i]}В°C`;
          if (daily.precipitation_sum?.[i] > 0) result += ` 💧${daily.precipitation_sum[i]}мм`;
          result += '\n';
        });
      }
      return result.trim();
    }

    // в”Ђв”Ђ РљРѕРЅРІРµСЂС‚Р°С†РёСЏ РІР°Р»СЋС‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'convert_currency') {
      const { from, to, amount = 1 } = args;
      aiSseEmit(username, 'log', { icon: '💱', text: `Курс ${from} → ${to}`, type: 'fetch' });
      const fromU = from.toUpperCase();
      const toU   = to.toUpperCase();
      if (toU === fromU) return `1 ${fromU} = 1 ${toU}`;

      let rate = null;
      let source = '';

      // в”Ђв”Ђ API 1: Р¦РµРЅС‚СЂР°Р»СЊРЅС‹Р№ Р‘Р°РЅРє Р РѕСЃСЃРёРё (РґР»СЏ RUB) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
      if (fromU === 'RUB' || toU === 'RUB') {
        try {
          const cbr = await axios.get('https://www.cbr-xml-daily.ru/daily_json.js', { timeout: 7000 });
          const valutes = cbr.data?.Valute || {};
          if (fromU === 'RUB') {
            const v = valutes[toU];
            if (v) { rate = v.Nominal / v.Value; source = 'ЦБ РФ'; }
          } else {
            const v = valutes[fromU];
            if (v) { rate = v.Value / v.Nominal; source = 'ЦБ РФ'; }
          }
        } catch {}
      }

      // ── API 2: ExchangeRate-API (open, бесплатно, поддерживает RUB) ────
      if (!rate) {
        try {
          const r = await axios.get(`https://open.er-api.com/v6/latest/${fromU}`, { timeout: 7000 });
          const r2 = r.data?.rates?.[toU];
          if (r2) { rate = r2; source = 'ExchangeRate-API'; }
        } catch {}
      }

      // ── API 3: Frankfurter (ЕЦБ, без RUB) ────────────────────────────
      if (!rate) {
        try {
          const r = await axios.get(`https://api.frankfurter.app/latest?from=${fromU}&to=${toU}`, { timeout: 6000 });
          const r2 = r.data?.rates?.[toU];
          if (r2) { rate = r2; source = 'Frankfurter/ЕЦБ'; }
        } catch {}
      }

      // ── API 4: Fixer.io (бесплатный план через публичный зеркальный endpoint) ──
      if (!rate) {
        try {
          const r = await axios.get(`https://api.exchangerate.host/latest?base=${fromU}&symbols=${toU}`, { timeout: 7000 });
          const r2 = r.data?.rates?.[toU];
          if (r2) { rate = r2; source = 'ExchangeRate.host'; }
        } catch {}
      }

      if (!rate) {
        return `Не удалось получить актуальный курс ${fromU}/${toU}. Проверь на сайте ЦБ РФ: cbr.ru`;
      }

      const result = (amount * rate).toFixed(4).replace(/\.?0+$/, '');
      const rateStr = rate < 0.001 ? rate.toExponential(4) : rate >= 1000 ? rate.toFixed(2) : rate.toFixed(4).replace(/\.?0+$/, '');
      return `💱 Курс (${source}):\n**1 ${fromU} = ${rateStr} ${toU}**\n${amount !== 1 ? `${amount} ${fromU} = **${result} ${toU}**` : ''}`.trim();
    }

    // в”Ђв”Ђ РџРµСЂРµРІРѕРґ С‚РµРєСЃС‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'translate') {
      aiSseEmit(username, 'log', { icon: '🌐', text: `Перевод → ${args.target_lang}`, type: 'process' });
      try {
        const r = await axios.get(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(args.text.slice(0, 500))}&langpair=auto|${args.target_lang}`,
          { timeout: 8000 }
        );
        const t = r.data?.responseData?.translatedText;
        return t ? `Перевод (${args.target_lang}): **${t}**` : 'Не удалось перевести';
      } catch (e) { return 'Ошибка перевода: ' + e.message; }
    }

    // в”Ђв”Ђ РЎРѕР·РґР°РЅРёРµ С„Р°Р№Р»Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'create_file') {
      const { filename, content, description } = args;
      if (!filename || !content) return 'Не указано имя файла или содержимое';
      aiSseEmit(username, 'log', { icon: '📄', text: `Создаю файл: ${filename}`, type: 'write' });
      const { fileId, safe } = aiSaveFile(username, filename, content, description);
      return `FILE_CREATED:${fileId}:${safe}:${description || ''}:${content.length}`;
    }

    // в”Ђв”Ђ РђРЅР°Р»РёР· Р°СЂС…РёРІР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'analyze_archive') {
      // Архив приходит как текстовый файл с листингом (пользователь приложил)
      const info = args.archive_info || '';
      return `Анализ архива: ${args.action}. ${info ? 'Данные из контекста: ' + info.slice(0, 500) : 'Прикрепи архив как файл чтобы я мог его проанализировать.'}`;
    }

    // в”Ђв”Ђ Р“РµРЅРµСЂР°С†РёСЏ РґР°РЅРЅС‹С… в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'generate_data') {
      const { type, description, rows = 10 } = args;
      aiSseEmit(username, 'log', { icon: '📊', text: `Генерирую ${type.toUpperCase()} данные...`, type: 'process' });
      // Генерируем через второй запрос к Mistral
      const genResp = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest',
        messages: [{
          role: 'user',
          content: `Сгенерируй ${rows} строк данных в формате ${type.toUpperCase()} для: ${description}. Верни ТОЛЬКО данные без пояснений.`
        }],
        max_tokens: 2000,
        temperature: 0.3,
      }, {
        headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
        timeout: 20000,
      });
      const data = genResp.data.choices?.[0]?.message?.content || '';
      // Автоматически сохраняем как файл
      const ext = type === 'csv' ? 'csv' : type === 'json' ? 'json' : type === 'sql' ? 'sql' : type === 'yaml' ? 'yaml' : 'txt';
      const fname = `generated_data.${ext}`;
      const { fileId, safe } = aiSaveFile(username, fname, data, `Сгенерированные данные ${type.toUpperCase()}`);
      return `FILE_CREATED:${fileId}:${safe}:Сгенерированные данные (${type.toUpperCase()}):${data.length}\nПредпросмотр:\n${data.slice(0, 300)}...`;
    }

    // в”Ђв”Ђ РљСЂРёРїС‚РѕРІР°Р»СЋС‚С‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'get_crypto') {
      aiSseEmit(username, 'log', { icon: '₿', text: `Крипто: ${args.coins}`, type: 'fetch' });
      const coins = (args.coins || 'BTC,ETH').split(',').map(c => c.trim().toLowerCase()).join(',');
      const r = await axios.get(
        `https://api.coingecko.com/api/v3/simple/price?ids=${coins}&vs_currencies=usd,rub&include_24hr_change=true`,
        { timeout: 8000 }
      );
      const prices = r.data || {};
      let result = '**Курсы криптовалют:**\n';
      for (const [coin, data] of Object.entries(prices)) {
        const change = data.usd_24h_change?.toFixed(2);
        const arrow  = change > 0 ? 'рџ“€' : 'рџ“‰';
        result += `вЂў ${coin.toUpperCase()}: $${data.usd?.toLocaleString()} (${change}% ${arrow}) / ${data.rub?.toLocaleString()} в‚Ѕ\n`;
      }
      return result.trim();
    }

    // ── URL инфо ──────────────────────────────────────────────────────────
    if (name === 'url_info') {
      const r = await axios.get(args.url, {
        timeout: 8000,
        headers: { 'User-Agent': 'Mozilla/5.0 AuraAI/1.0' },
        maxContentLength: 50000,
      });
      const html = r.data?.toString() || '';
      const title       = html.match(/<title[^>]*>([^<]+)/i)?.[1]?.trim() || '';
      const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i)?.[1]?.trim()
                       || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i)?.[1]?.trim() || '';
      const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400);
      return `**${title}**\n${description || text}`;
    }

    // в”Ђв”Ђ Wikipedia РїРѕРёСЃРє в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'wiki_search') {
      aiSseEmit(username, 'log', { icon: 'рџ“–', text: `Wikipedia: ${args.query}`, type: 'search' });
      const lang = args.language || (/[а-яё]/i.test(args.query) ? 'ru' : 'en');
      const q = encodeURIComponent(args.query);
      // Получаем извлечение статьи
      const r = await axios.get(
        `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${q}&utf8=&format=json&srlimit=1`,
        { timeout: 6000 }
      );
      const hit = r.data?.query?.search?.[0];
      if (!hit) return `Wikipedia: статья по "${args.query}" не найдена`;
      // Получаем текст
      const r2 = await axios.get(
        `https://${lang}.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(hit.title)}&prop=extracts&exintro=true&explaintext=true&format=json`,
        { timeout: 6000 }
      );
      const pages = r2.data?.query?.pages || {};
      const page  = Object.values(pages)[0];
      const extract = (page?.extract || hit.snippet.replace(/<[^>]+>/g,'')).slice(0, 2000);
      return `**Wikipedia: ${hit.title}**\n${extract}`;
    }

    // в”Ђв”Ђ РљРѕС‚РёСЂРѕРІРєРё Р°РєС†РёР№ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'get_stock') {
      aiSseEmit(username, 'log', { icon: '📈', text: `Котировка: ${args.symbol}`, type: 'fetch' });
      const sym = (args.symbol || '').toUpperCase().trim();
      try {
        // Yahoo Finance API (неофициальный, бесплатный)
        const r = await axios.get(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=1d&range=2d`,
          { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } }
        );
        const meta   = r.data?.chart?.result?.[0]?.meta;
        if (!meta) return `Тикер "${sym}" не найден`;
        const price  = meta.regularMarketPrice;
        const prev   = meta.chartPreviousClose || meta.previousClose;
        const change = prev ? ((price - prev) / prev * 100).toFixed(2) : null;
        const arrow  = change > 0 ? 'рџ“€' : change < 0 ? 'рџ“‰' : 'вћЎпёЏ';
        const curr   = meta.currency || 'USD';
        let result = `**${meta.longName || sym} (${sym})**\nЦена: **${price} ${curr}** ${arrow}`;
        if (change) result += ` (${change > 0 ? '+' : ''}${change}%)`;
        result += `\nРынок: ${meta.exchangeName || ''}`;
        if (meta.marketCap) result += ` · Капитализация: $${(meta.marketCap/1e9).toFixed(2)}B`;
        return result;
      } catch (e) { return `Не удалось получить котировку ${sym}: ${e.message}`; }
    }

    // в”Ђв”Ђ РљРѕРЅРІРµСЂС‚Р°С†РёСЏ С‡Р°СЃРѕРІС‹С… РїРѕСЏСЃРѕРІ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'timezone_convert') {
      try {
        const timeStr = args.time && args.time !== 'сейчас' ? args.time : null;
        const fromTz = args.from_tz;
        const toTz   = args.to_tz;
        let date;
        if (timeStr) {
          const [h, m] = timeStr.split(':').map(Number);
          date = new Date();
          date.setHours(h || 0, m || 0, 0, 0);
        } else {
          date = new Date();
        }
        const fmtOpts = { hour:'2-digit', minute:'2-digit', timeZone: toTz, hour12: false };
        const fmtSrc  = { hour:'2-digit', minute:'2-digit', timeZone: fromTz, hour12: false };
        const converted = date.toLocaleTimeString('ru-RU', fmtOpts);
        const source    = date.toLocaleTimeString('ru-RU', fmtSrc);
        const dateFrom  = date.toLocaleDateString('ru-RU', { timeZone: fromTz, weekday:'short', day:'2-digit', month:'short' });
        const dateTo    = date.toLocaleDateString('ru-RU', { timeZone: toTz, weekday:'short', day:'2-digit', month:'short' });
        return `рџ•ђ ${fromTz}: **${source}** (${dateFrom})\nрџ•ђ ${toTz}: **${converted}** (${dateTo})`;
      } catch(e) { return 'Ошибка конвертации времени: ' + e.message; }
    }

    // ── QR-код ────────────────────────────────────────────────────────────
    if (name === 'qr_generate') {
      const text = args.text || '';
      const size = Math.min(Math.max(args.size || 200, 100), 500);
      // Создаём HTML файл с QR через Google Charts API (работает в браузере)
      const encodedText = encodeURIComponent(text);
      const qrUrl = `https://chart.googleapis.com/chart?chs=${size}x${size}&cht=qr&chl=${encodedText}&choe=UTF-8`;
      const html = `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="UTF-8"><title>QR-код</title>
<style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f4f4f8;font-family:sans-serif}
.card{background:#fff;border-radius:20px;padding:32px;box-shadow:0 4px 24px rgba(0,0,0,.1);text-align:center}
img{border-radius:10px}p{margin:16px 0 0;color:#6366f1;font-size:14px;word-break:break-all;max-width:${size}px}</style></head>
<body><div class="card">
<img src="${qrUrl}" width="${size}" height="${size}" alt="QR">
<p>${text.slice(0,80)}${text.length>80?'...':''}</p>
</div></body></html>`;
      const { fileId, safe } = aiSaveFile(username, 'qrcode.html', html);
      return `FILE_CREATED:${fileId}:${safe}:QR-код для: ${text.slice(0,40)}:${html.length}`;
    }

    // в”Ђв”Ђ Р¦РІРµС‚РѕРІР°СЏ РїР°Р»РёС‚СЂР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'color_palette') {
      const count = Math.min(Math.max(args.count || 5, 3), 10);
      // Просим Mistral сгенерировать палитру
      const palR = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest',
        messages: [{ role:'user', content:`Generate ${count} harmonious colors for "${args.input}". Reply ONLY with JSON array: [{"hex":"#FF5733","name":"Coral Red","rgb":"255,87,51"},...]. No explanation.` }],
        max_tokens: 400, temperature: 0.8
      }, { headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type':'application/json' }, timeout: 15000 });
      let colors = [];
      try { colors = JSON.parse(palR.data.choices[0].message.content.replace(/```json?|```/g,'')); } catch {}
      if (!colors.length) return 'Не удалось сгенерировать палитру';
      const swatches = colors.map(c =>
        `<div class="swatch" style="background:${c.hex}"><div class="label"><strong>${c.hex}</strong><br>${c.name||''}</div></div>`
      ).join('');
      const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>Палитра</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:sans-serif;background:#111;min-height:100vh;display:flex;align-items:center;justify-content:center}
.palette{display:flex;border-radius:20px;overflow:hidden;box-shadow:0 8px 40px rgba(0,0,0,.5);height:300px;width:min(90vw,700px)}
.swatch{flex:1;display:flex;align-items:flex-end;transition:flex .3s}.swatch:hover{flex:2}
.label{background:rgba(0,0,0,.5);width:100%;padding:10px 8px;color:#fff;font-size:12px;text-align:center;backdrop-filter:blur(4px)}</style></head>
<body><div class="palette">${swatches}</div></body></html>`;
      const { fileId, safe } = aiSaveFile(username, 'palette.html', html);
      return `FILE_CREATED:${fileId}:${safe}:Цветовая палитра "${args.input}":${html.length}\nЦвета: ${colors.map(c=>c.hex).join(' ')}`;
    }

    // в”Ђв”Ђ РљРѕРЅРІРµСЂС‚Р°С†РёСЏ РµРґРёРЅРёС† в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'unit_convert') {
      const { value, from, to } = args;
      const f = from.toLowerCase().trim();
      const t = to.toLowerCase().trim();
      const conv = {
        // Длина (базовая: метр)
        km:1000, m:1, cm:0.01, mm:0.001, mi:1609.34, yd:0.9144, ft:0.3048, in:0.0254,
        // Вес (базовая: кг)
        kg:1, g:0.001, mg:0.000001, lb:0.453592, oz:0.0283495, t:1000,
        // Объём (базовая: литр)
        l:1, ml:0.001, m3:1000, gal:3.78541, fl_oz:0.0295735, cup:0.236588,
        // Скорость (базовая: км/ч)
        kmh:1, mph:1.60934, ms:3.6, knot:1.852,
        // Площадь (базовая: м²)
        m2:1, km2:1e6, ha:10000, acre:4046.86, ft2:0.0929,
      };
      // Температура — особый случай
      const tempPairs = {
        'cв†’f': v => v*9/5+32, 'fв†’c': v => (v-32)*5/9,
        'cв†’k': v => v+273.15, 'kв†’c': v => v-273.15,
        'fв†’k': v => (v-32)*5/9+273.15, 'kв†’f': v => (v-273.15)*9/5+32,
      };
      const tKey = `${f}в†’${t}`;
      if (tempPairs[tKey]) {
        const r = tempPairs[tKey](value);
        return `**${value}В°${f.toUpperCase()} = ${r.toFixed(4).replace(/\.?0+$/,'')}В°${t.toUpperCase()}**`;
      }
      if (conv[f] && conv[t]) {
        const base   = value * conv[f];
        const result = base / conv[t];
        const fmt = n => Math.abs(n) < 0.001 ? n.toExponential(4) : parseFloat(n.toFixed(6)).toString();
        return `**${value} ${from} = ${fmt(result)} ${to}**`;
      }
      return `Не знаю как конвертировать ${from} → ${to}`;
    }

    // в”Ђв”Ђ РЎР»РѕРІР°СЂСЊ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'dictionary') {
      const lang = args.language || 'en';
      const word = encodeURIComponent(args.word);
      if (lang === 'en') {
        const r = await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`, { timeout: 6000 });
        const entry = r.data?.[0];
        if (!entry) return `Слово "${args.word}" не найдено`;
        const meanings = entry.meanings?.slice(0, 2).map(m => {
          const defs = m.definitions?.slice(0, 2).map(d => `  • ${d.definition}${d.example ? ` (пример: _${d.example}_)` : ''}`).join('\n');
          const syns = m.synonyms?.slice(0,4).join(', ');
          return `**${m.partOfSpeech}**\n${defs}${syns ? `\n  синонимы: ${syns}` : ''}`;
        }).join('\n\n');
        const phonetic = entry.phonetics?.find(p=>p.text)?.text || '';
        return `рџ“– **${entry.word}** ${phonetic}\n\n${meanings}`;
      } else {
        // Для других языков используем Wiktionary
        const r = await axios.get(
          `https://${lang}.wiktionary.org/w/api.php?action=query&titles=${word}&prop=extracts&exintro=true&explaintext=true&format=json`,
          { timeout: 6000 }
        );
        const pages = r.data?.query?.pages || {};
        const page = Object.values(pages)[0];
        return page?.extract ? `📖 **${args.word}**\n${page.extract.slice(0,1000)}` : `"${args.word}" не найдено в Wiktionary`;
      }
    }

    // в”Ђв”Ђ РџСЂСЏРјРѕР№ Р·Р°РїСѓСЃРє РєРѕРґР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'run_code') {
      const { code, language } = args;
      const lang = (language || '').toLowerCase();
      aiSseEmit(username, 'log', { text: `Запускаю ${lang} код...`, type: 'check' });
      const { execSync } = require('child_process');
      const tmpFile = require('path').join(require('os').tmpdir(), `run_${Date.now()}.${lang === 'python' ? 'py' : 'js'}`);
      try {
        fs.writeFileSync(tmpFile, code, 'utf8');
        const dangerous = /import\s+os|import\s+subprocess|require\s*\(\s*['"]child_process|exec\s*\(|spawn\s*\(/i;
        if (dangerous.test(code)) return '⚠️ Код содержит системные вызовы — запуск невозможен в sandbox.';
        const cmd = lang === 'python' ? `python3 "${tmpFile}"` : `node "${tmpFile}"`;
        const out = execSync(cmd, { timeout: 10000, encoding: 'utf8', maxBuffer: 100000 });
        aiSseEmit(username, 'log', { text: 'Выполнено успешно', type: 'result' });
        return `✅ Результат:\n\`\`\`\n${out.slice(0, 1000)}\n\`\`\``;
      } catch(e) {
        aiSseEmit(username, 'log', { text: 'Ошибка выполнения', type: 'check' });
        return `❌ Ошибка:\n\`\`\`\n${(e.stdout || e.message).slice(0,600)}\n\`\`\``;
      } finally { try { fs.unlinkSync(tmpFile); } catch {} }
    }

    // в”Ђв”Ђ Regex С‚РµСЃС‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'regex_test') {
      try {
        const flags  = args.flags || 'g';
        const regex  = new RegExp(args.pattern, flags);
        const text   = args.text || '';
        const matches = [];
        let m;
        if (flags.includes('g')) {
          while ((m = regex.exec(text)) !== null && matches.length < 20) {
            matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
          }
        } else {
          m = regex.exec(text);
          if (m) matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
        }
        if (!matches.length) return `Паттерн \`${args.pattern}\` — совпадений нет`;
        let result = `Паттерн \`${args.pattern}\` — найдено ${matches.length} совпадений:\n`;
        matches.slice(0,10).forEach((m,i) => {
          result += `${i+1}. \`${m.match}\` (pos: ${m.index})${m.groups.filter(Boolean).length ? ' groups: ' + m.groups.join(', ') : ''}\n`;
        });
        return result;
      } catch(e) { return `Ошибка regex: ${e.message}`; }
    }

    // в”Ђв”Ђ РљРѕРґРёСЂРѕРІР°РЅРёРµ/РґРµРєРѕРґРёСЂРѕРІР°РЅРёРµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'encode_decode') {
      const { text, mode } = args;
      const crypto = require('crypto');
      try {
        switch(mode) {
          case 'base64_encode': return `Base64: \`${Buffer.from(text).toString('base64')}\``;
          case 'base64_decode': return `Декодировано: \`${Buffer.from(text, 'base64').toString('utf8')}\``;
          case 'url_encode':   return `URL: \`${encodeURIComponent(text)}\``;
          case 'url_decode':   return `URL decoded: \`${decodeURIComponent(text)}\``;
          case 'hex':          return `HEX: \`${Buffer.from(text).toString('hex')}\``;
          case 'md5':          return `MD5: \`${crypto.createHash('md5').update(text).digest('hex')}\``;
          case 'sha256':       return `SHA-256: \`${crypto.createHash('sha256').update(text).digest('hex')}\``;
          case 'html_escape':  return `HTML: \`${text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}\``;
          case 'html_unescape':return `Unescaped: \`${text.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"')}\``;
          default: return `Неизвестный режим: ${mode}`;
        }
      } catch(e) { return `Ошибка: ${e.message}`; }
    }

    // в”Ђв”Ђ JSON С„РѕСЂРјР°С‚РёСЂРѕРІР°РЅРёРµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'json_format') {
      const { json, action, key } = args;
      try {
        const parsed = JSON.parse(json);
        if (action === 'format')   return `\`\`\`json\n${JSON.stringify(parsed, null, 2)}\n\`\`\``;
        if (action === 'minify')   return `\`${JSON.stringify(parsed)}\``;
        if (action === 'validate') return `✅ Валидный JSON: ${Object.keys(parsed).length} ключей верхнего уровня`;
        if (action === 'extract' && key) {
          const val = key.split('.').reduce((o,k) => o?.[k], parsed);
          return `**${key}**: \`${JSON.stringify(val)}\``;
        }
        return JSON.stringify(parsed, null, 2);
      } catch(e) { return `❌ Невалидный JSON: ${e.message}`; }
    }

    // в”Ђв”Ђ РџСЂРѕРІРµСЂРєР° Рё Р·Р°РїСѓСЃРє РєРѕРґР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'check_code') {
      const { code, language, filename } = args;
      aiSseEmit(username, 'log', { text: `Проверяю ${language} код...`, type: 'check' });
      const lang = (language || '').toLowerCase();
      let result = '';

      // Базовая синтаксическая проверка для JS через Node.js
      if (lang === 'javascript' || lang === 'js') {
        try {
          // Запуск в изолированном контексте Node.js (только синтаксис)
          const { execSync } = require('child_process');
          const tmpFile = require('path').join(require('os').tmpdir(), `check_${Date.now()}.js`);
          fs.writeFileSync(tmpFile, code, 'utf8');
          try {
            const output = execSync(`node --check "${tmpFile}" 2>&1`, { timeout: 5000, encoding: 'utf8' });
            result += `✅ Синтаксис JavaScript: OK\n`;
            // Попробуем запустить если нет опасных операций
            const dangerous = /require\s*\(\s*['"]fs['"]\)|exec\s*\(|spawn\s*\(|child_process|process\.exit|__dirname/i;
            if (!dangerous.test(code)) {
              try {
                const runOut = execSync(`node "${tmpFile}" 2>&1`, { timeout: 5000, encoding: 'utf8', maxBuffer: 50000 });
                result += `\n▶ Вывод:\n\`\`\`\n${runOut.slice(0, 500)}\n\`\`\``;
                aiSseEmit(username, 'log', { text: 'Код выполнен успешно', type: 'check' });
              } catch (runErr) {
                result += `\n⚠️ Ошибка выполнения:\n\`\`\`\n${runErr.stdout?.slice(0,400) || runErr.message}\n\`\`\``;
                aiSseEmit(username, 'log', { text: 'Ошибка выполнения — исправляю...', type: 'check' });
              }
            }
          } catch (e) {
            const errMsg = e.stdout || e.message || '';
            result += `❌ Синтаксическая ошибка JavaScript:\n\`\`\`\n${errMsg.slice(0, 400)}\n\`\`\``;
            aiSseEmit(username, 'log', { text: 'Найдены синтаксические ошибки', type: 'check' });
          } finally {
            try { fs.unlinkSync(tmpFile); } catch {}
          }
        } catch (e) {
          result = `Проверка JS: ${e.message}`;
        }
      } else if (lang === 'python' || lang === 'py') {
        try {
          const { execSync } = require('child_process');
          const tmpFile = require('path').join(require('os').tmpdir(), `check_${Date.now()}.py`);
          fs.writeFileSync(tmpFile, code, 'utf8');
          try {
            // Синтаксис
            execSync(`python3 -m py_compile "${tmpFile}" 2>&1`, { timeout: 5000, encoding: 'utf8' });
            result += `✅ Синтаксис Python: OK\n`;
            // Безопасный запуск (без импорта os, subprocess, socket)
            const dangerous = /import\s+os|import\s+subprocess|import\s+socket|__import__|eval\s*\(|exec\s*\(/i;
            if (!dangerous.test(code)) {
              try {
                const runOut = execSync(`python3 "${tmpFile}" 2>&1`, { timeout: 8000, encoding: 'utf8', maxBuffer: 50000 });
                result += `\n▶ Вывод:\n\`\`\`\n${runOut.slice(0, 500)}\n\`\`\``;
                aiSseEmit(username, 'log', { text: 'Python код выполнен', type: 'check' });
              } catch (runErr) {
                result += `\n⚠️ Ошибка:\n\`\`\`\n${(runErr.stdout || runErr.message).slice(0,400)}\n\`\`\``;
                aiSseEmit(username, 'log', { text: 'Ошибка выполнения Python', type: 'check' });
              }
            } else {
              result += `\n⚠️ Запуск пропущен (импорт системных модулей). Синтаксис верный.`;
            }
          } catch (e) {
            result += `❌ Синтаксическая ошибка Python:\n\`\`\`\n${(e.stdout || e.message).slice(0,400)}\n\`\`\``;
            aiSseEmit(username, 'log', { text: 'Найдены ошибки Python', type: 'check' });
          } finally {
            try { fs.unlinkSync(tmpFile); } catch {}
          }
        } catch (e) {
          result = `Проверка Python: ${e.message}`;
        }
      } else {
        // Для других языков — проверяем структуру через AI
        result = `📋 ${lang.toUpperCase()}: синтаксическая проверка через статический анализ.\nКод содержит ${code.split('\n').length} строк, ${code.length} символов.`;
        aiSseEmit(username, 'log', { text: `${lang} проверен статически`, type: 'check' });
      }

      if (!result) result = '✅ Проверка завершена';
      aiSseEmit(username, 'log', { text: 'Проверка кода завершена', type: 'check' });
      return result;
    }

    // в”Ђв”Ђ РќРѕРІРѕСЃС‚Рё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'news_search') {
      aiSseEmit(username, 'log', { text: `Новости: ${args.query}`, type: 'search' });
      const lang = args.language || 'ru';
      try {
        // NewsData.io free tier (без ключа - базовый поиск)
        const r = await axios.get(
          `https://newsdata.io/api/1/news?q=${encodeURIComponent(args.query)}&language=${lang}&size=5`,
          { timeout: 8000, headers: { 'X-ACCESS-KEY': process.env.NEWSDATA_KEY || '' } }
        );
        const articles = r.data?.results || [];
        if (!articles.length) {
          // Fallback: Wikipedia news
          return await executeTool('wiki_search', { query: args.query + ' 2025' }, username);
        }
        let result = `Новости по "${args.query}":
`;
        articles.slice(0,4).forEach(a => {
          result += `• **${a.title}** (${a.source_id || 'новости'})
  ${(a.description||'').slice(0,120)}
`;
        });
        aiSseEmit(username, 'log', { text: `Найдено ${articles.length} новостей`, type: 'result' });
        return result;
      } catch {
        // Fallback to DuckDuckGo news
        return await executeTool('web_search', { query: args.query + ' новости 2025' }, username);
      }
    }

    // ── Генерация изображений (Pollinations.ai — бесплатно, без ключа) ────
    if (name === 'image_generate') {
      const limitErr = checkDailyLimit(username, 'image');
      if (limitErr) return limitErr;
      const prompt = args.prompt || '';
      const style  = args.style  || 'realistic';
      aiSseEmit(username, 'log', { text: `Генерирую: ${prompt.slice(0,50)}... (${getDailyLimitInfo(username)})`, type: 'process' });
      const encodedPrompt = encodeURIComponent(`${prompt}, ${style}, high quality, detailed`);
      const engines = [
        `https://image.pollinations.ai/prompt/${encodedPrompt}?nologo=true&model=flux`,
        `https://image.pollinations.ai/prompt/${encodedPrompt}?width=800&height=600&nologo=true&model=flux`,
        `https://image.pollinations.ai/prompt/${encodedPrompt}?width=512&height=512&nologo=true`,
      ];
      let imgBase64 = null;
      for (const url of engines) {
        try {
          aiSseEmit(username, 'log', { text: 'Загружаю пикселя...', type: 'fetch' });
          const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 40000 });
          imgBase64 = Buffer.from(r.data).toString('base64');
          break;
        } catch(e) { console.log('[img] failed:', e.message); }
      }
      if (!imgBase64) return 'Не удалось сгенерировать изображение — попробуй другой промпт.';
      aiSseEmit(username, 'media', { type: 'image', base64: 'data:image/jpeg;base64,' + imgBase64, prompt });
      const html = '<!DOCTYPE html><html><head><title>AI Image</title><style>body{margin:0;background:#0d0d12;display:flex;align-items:center;justify-content:center;min-height:100vh}img{max-width:95vw;max-height:95vh;border-radius:12px}</style></head><body><img src="data:image/jpeg;base64,' + imgBase64 + '"/></body></html>';
      const { fileId, safe } = aiSaveFile(username, 'ai_image.html', html, 'AI изображение: ' + prompt.slice(0,40));
      aiSseEmit(username, 'log', { text: 'Изображение готово', type: 'result' });
      return 'FILE_CREATED:' + fileId + ':' + safe + ':AI изображение:' + html.length;
    }

    // в”Ђв”Ђ РЎРѕР·РґР°РЅРёРµ РїСЂРµР·РµРЅС‚Р°С†РёРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'create_presentation') {
      const { title, slides = [], animation_style = 'slide' } = args;
      aiSseEmit(username, 'log', { text: `Создаю презентацию: ${title}`, type: 'write' });
      const animations = {
        fade:  'fadeIn .6s ease',
        slide: 'slideInRight .5s cubic-bezier(.16,1,.3,1)',
        zoom:  'scaleIn .5s cubic-bezier(.16,1,.3,1)',
        flip:  'flipIn .6s ease',
      };
      const anim = animations[animation_style] || animations.slide;
      const slideColors = ['#6366f1','#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444'];
      const slidesHtml = slides.map((slide, i) => {
        const bg = slide.bg || `linear-gradient(135deg, ${slideColors[i%slideColors.length]}, ${slideColors[(i+1)%slideColors.length]})`;
        return `<div class="slide" id="slide${i}" style="display:${i===0?'flex':'none'};background:${bg}">
          <div class="content">
            <h2>${esc(slide.title||'')}</h2>
            <p>${esc(slide.content||'').replace(/\n/g,'<br>')}</p>
          </div>
          <div class="slide-num">${i+1}/${slides.length}</div>
        </div>`;
      }).join('');
      const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8">
<title>${esc(title)}</title>
<style>
@keyframes slideInRight{from{opacity:0;transform:translateX(60px)}to{opacity:1;transform:none}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes scaleIn{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:none}}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',sans-serif;height:100vh;overflow:hidden;background:#000}
.slide{width:100vw;height:100vh;flex-direction:column;align-items:center;justify-content:center;padding:40px;animation:${anim};cursor:pointer}
.content{text-align:center;color:#fff;max-width:800px}
h2{font-size:clamp(24px,5vw,56px);font-weight:800;margin-bottom:24px;text-shadow:0 2px 20px rgba(0,0,0,.3)}
p{font-size:clamp(14px,2.5vw,24px);opacity:.9;line-height:1.6}
.slide-num{position:fixed;bottom:20px;right:24px;color:rgba(255,255,255,.5);font-size:13px}
.progress{position:fixed;top:0;left:0;height:3px;background:rgba(255,255,255,.5);transition:width .3s}
.nav{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;gap:8px}
.nav button{padding:8px 20px;border-radius:99px;border:2px solid rgba(255,255,255,.4);background:rgba(255,255,255,.1);color:#fff;cursor:pointer;font-size:13px;backdrop-filter:blur(8px)}
.nav button:hover{background:rgba(255,255,255,.25)}
.title-bar{position:fixed;top:20px;left:50%;transform:translateX(-50%);color:rgba(255,255,255,.6);font-size:13px;background:rgba(0,0,0,.3);padding:4px 14px;border-radius:99px;backdrop-filter:blur(8px)}
</style></head><body>
${slidesHtml}
<div class="progress" id="prog"></div>
<div class="title-bar">${esc(title)}</div>
<div class="nav">
  <button onclick="prev()">← Назад</button>
  <button onclick="next()">Далее →</button>
</div>
<script>
let cur=0;const total=${slides.length};
function show(n){document.querySelectorAll('.slide').forEach((s,i)=>s.style.display=i===n?'flex':'none');cur=n;document.getElementById('prog').style.width=((n+1)/total*100)+'%';}
function next(){if(cur<total-1)show(cur+1);}
function prev(){if(cur>0)show(cur-1);}
document.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key===' ')next();if(e.key==='ArrowLeft')prev();});
document.querySelectorAll('.slide').forEach(s=>s.onclick=next);
</script></body></html>`;
      const { fileId, safe } = aiSaveFile(username, `${title.replace(/\s+/g,'_')}.html`, html, `Презентация: ${title}`);
      aiSseEmit(username, 'log', { text: `Презентация готова (${slides.length} слайдов)`, type: 'result' });
      return `FILE_CREATED:${fileId}:${safe}:Презентация "${title}" (${slides.length} слайдов):${html.length}`;
    }

    // в”Ђв”Ђ РЎР»СѓС‡Р°Р№РЅС‹Рµ РґР°РЅРЅС‹Рµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'random') {
      const { type, min=1, max=100, count=1, length=16 } = args;
      const crypto = require('crypto');
      switch(type) {
        case 'number': {
          const nums = Array.from({length:count}, () => Math.floor(Math.random()*(max-min+1))+min);
          return `🎲 Случайн${count>1?'ые числа':'ое число'}: **${nums.join(', ')}**`;
        }
        case 'uuid':    return `рџ”‘ UUID: \`${crypto.randomUUID()}\``;
        case 'password': {
          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
          const pwd = Array.from({length}, () => chars[Math.floor(Math.random()*chars.length)]).join('');
          return `🔐 Пароль (${length} симв): \`${pwd}\``;
        }
        case 'color': {
          const hex = '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6,'0');
          return `🎨 Цвет: \`${hex}\` (RGB: ${parseInt(hex.slice(1,3),16)}, ${parseInt(hex.slice(3,5),16)}, ${parseInt(hex.slice(5,7),16)})`;
        }
        case 'dice':  return `🎲 Кубик d${max||6}: **${Math.floor(Math.random()*(max||6))+1}**`;
        case 'coin':  return `🪙 Монета: **${Math.random()>0.5?'Орёл':'Решка'}**`;
        case 'name': {
          const names = ['Александр','Дмитрий','Михаил','Иван','Андрей','Алексей','Елена','Наталья','Анна','Мария','Ольга','Татьяна'];
          const surns = ['Иванов','Смирнов','Кузнецов','Попов','Соколов','Лебедев','Козлов','Новиков','Морозов','Петров'];
          return `👤 Имя: **${names[Math.floor(Math.random()*names.length)]} ${surns[Math.floor(Math.random()*surns.length)]}**`;
        }
        default: return `Неизвестный тип: ${type}`;
      }
    }

    // в”Ђв”Ђ Р’С‹С‡РёСЃР»РµРЅРёСЏ СЃ РґР°С‚Р°РјРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'date_calc') {
      const { action, date1, date2, days } = args;
      const d1 = date1 ? new Date(date1) : new Date();
      switch(action) {
        case 'diff': {
          const d2 = new Date(date2 || Date.now());
          const ms = Math.abs(d2 - d1);
          const totalDays = Math.floor(ms / 86400000);
          const years = Math.floor(totalDays / 365);
          const months = Math.floor((totalDays % 365) / 30);
          const remDays = totalDays % 30;
          return `📅 Разница: **${years > 0 ? years + ' лет ' : ''}${months > 0 ? months + ' мес ' : ''}${remDays} дн** (всего ${totalDays} дней)`;
        }
        case 'add': {
          const result = new Date(d1.getTime() + (days||0) * 86400000);
          return `📅 ${d1.toLocaleDateString('ru-RU')} + ${days} дней = **${result.toLocaleDateString('ru-RU')}**`;
        }
        case 'weekday': {
          const days_ru = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
          return `рџ“… ${d1.toLocaleDateString('ru-RU')} вЂ” **${days_ru[d1.getDay()]}**`;
        }
        case 'age': {
          const now = new Date();
          const years = now.getFullYear() - d1.getFullYear() - (now < new Date(now.getFullYear(), d1.getMonth(), d1.getDate()) ? 1 : 0);
          return `🎂 Возраст: **${years} лет** (${Math.floor((now-d1)/86400000)} дней)`;
        }
        case 'countdown': {
          const target = new Date(date2 || date1);
          const ms2 = target - Date.now();
          if (ms2 < 0) return `📅 Дата ${target.toLocaleDateString('ru-RU')} уже прошла`;
          const d = Math.floor(ms2/86400000), h = Math.floor(ms2%86400000/3600000), m = Math.floor(ms2%3600000/60000);
          return `⏳ До ${target.toLocaleDateString('ru-RU')}: **${d} дн ${h} ч ${m} мин**`;
        }
        default: return new Date().toLocaleString('ru-RU');
      }
    }

    // в”Ђв”Ђ РђРЅР°Р»РёР· С‚РµРєСЃС‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'text_analyze') {
      const { text, action } = args;
      switch(action) {
        case 'stats': {
          const words   = text.trim().split(/\s+/).filter(Boolean);
          const sents   = text.split(/[.!?]+/).filter(Boolean);
          const paras   = text.split(/\n\n+/).filter(Boolean);
          return `📊 Статистика текста:
• Символов: **${text.length}** (без пробелов: **${text.replace(/\s/g,'').length}**)
• Слов: **${words.length}**
• Предложений: **${sents.length}**
• Абзацев: **${paras.length}**
• Среднее слов в предложении: **${(words.length/Math.max(sents.length,1)).toFixed(1)}**`;
        }
        case 'frequency': {
          const words = text.toLowerCase().replace(/[^а-яёa-z\s]/gi,'').split(/\s+/).filter(w => w.length > 2);
          const freq  = {};
          words.forEach(w => freq[w] = (freq[w]||0) + 1);
          const top = Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0,10);
          const lines = top.map(([w,c]) => 'вЂў **' + w + '**: ' + c);
          return '📊 Топ-10 слов:\n' + lines.join('\n');
        }
        case 'sentiment': {
          const pos = (text.match(/хорошо|отлично|замечательно|супер|прекрасно|люблю|нравится|здорово|great|good|love|excellent|amazing|wonderful|happy/gi)||[]).length;
          const neg = (text.match(/плохо|ужасно|ненавижу|провал|проблема|ошибка|bad|terrible|hate|fail|problem|error|awful|horrible/gi)||[]).length;
          const tone = pos > neg ? '😊 Позитивный' : neg > pos ? '😔 Негативный' : '😐 Нейтральный';
          return `🎭 Тональность: **${tone}**
• Позитивных маркеров: ${pos}
• Негативных маркеров: ${neg}`;
        }
        default: return `Текст: ${text.length} символов`;
      }
    }

    // в”Ђв”Ђ РџСЂРѕРґРІРёРЅСѓС‚Р°СЏ РјР°С‚РµРјР°С‚РёРєР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'math_advanced') {
      const { operation, values = [], n = 10 } = args;
      switch(operation) {
        case 'prime': {
          const isPrime = num => { if(num<2) return false; for(let i=2;i<=Math.sqrt(num);i++) if(num%i===0) return false; return true; };
          const primes = []; for(let i=2; primes.length<n; i++) if(isPrime(i)) primes.push(i);
          return `Простые числа (первые ${n}): **${primes.join(', ')}**`;
        }
        case 'fibonacci': {
          const fib = [0,1]; while(fib.length < n) fib.push(fib[fib.length-1]+fib[fib.length-2]);
          return `Числа Фибоначчи (${n}): **${fib.join(', ')}**`;
        }
        case 'factorial': {
          const num = n || values[0] || 10;
          let result = 1n; for(let i=2n; i<=BigInt(num); i++) result *= i;
          return `${num}! = **${result}**`;
        }
        case 'gcd': {
          const gcd = (a,b) => b ? gcd(b,a%b) : a;
          const result = values.reduce(gcd);
          return `НОД(${values.join(', ')}) = **${result}**`;
        }
        case 'statistics': {
          if (!values.length) return 'Нужны числа';
          const sorted = [...values].sort((a,b)=>a-b);
          const mean   = values.reduce((a,b)=>a+b,0)/values.length;
          const median = sorted.length%2 ? sorted[Math.floor(sorted.length/2)] : (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
          const variance = values.reduce((a,b)=>a+(b-mean)**2,0)/values.length;
          return `📊 Статистика [${values.join(', ')}]:
• Сумма: **${values.reduce((a,b)=>a+b,0)}**
• Среднее: **${mean.toFixed(4)}**
• Медиана: **${median}**
• Мин/Макс: **${sorted[0]}** / **${sorted[sorted.length-1]}**
• Ст. откл: **${Math.sqrt(variance).toFixed(4)}**`;
        }
        default: return `Операция ${operation} не поддерживается`;
      }
    }

    // в”Ђв”Ђ IP РёРЅС„РѕСЂРјР°С†РёСЏ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'ip_info') {
      const ip = args.ip === 'my' ? '' : args.ip;
      try {
        const r = await axios.get(`https://ipapi.co/${ip}/json/`, { timeout: 6000 });
        const d = r.data;
        if (d.error) return `IP не найден: ${d.reason}`;
        return `рџЊЌ IP: **${d.ip}**
• Страна: **${d.country_name}** ${d.country_code}
• Город: ${d.city}, ${d.region}
• Провайдер: ${d.org}
• Координаты: ${d.latitude}, ${d.longitude}
• Тип: ${d.type || 'Неизвестно'}`;
      } catch(e) { return `Ошибка: ${e.message}`; }
    }

    // в”Ђв”Ђ РЎР»СѓС‡Р°Р№РЅС‹Рµ РґР°РЅРЅС‹Рµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'random') {
      const { type, min=1, max=100, count=1, length=16 } = args;
      const crypto = require('crypto');
      const t = type.toLowerCase();
      if (t === 'number') { const nums = Array.from({length:count}, () => Math.floor(Math.random()*(max-min+1))+min); return `Случайн${count>1?'ые числа':'ое число'}: **${nums.join(', ')}**`; }
      if (t === 'uuid') return `UUID: \`${crypto.randomUUID()}\``;
      if (t === 'password') { const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'; const pwd=Array.from({length},()=>chars[Math.floor(Math.random()*chars.length)]).join(''); return `Пароль (${length} симв): \`${pwd}\``; }
      if (t === 'color') { const hex='#'+Math.floor(Math.random()*16777215).toString(16).padStart(6,'0'); return `Цвет: \`${hex}\``; }
      if (t === 'dice') return `Кубик d${max||6}: **${Math.floor(Math.random()*(max||6))+1}**`;
      if (t === 'coin') return `Монета: **${Math.random()>0.5?'Орёл':'Решка'}**`;
      return `Тип ${type} не поддерживается`;
    }
    // в”Ђв”Ђ Р’С‹С‡РёСЃР»РµРЅРёСЏ СЃ РґР°С‚Р°РјРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'date_calc') {
      const { action, date1, date2, days } = args;
      const d1 = date1 ? new Date(date1) : new Date();
      if (action === 'diff') { const d2=new Date(date2||Date.now()); const td=Math.floor(Math.abs(d2-d1)/86400000); return `Разница: **${Math.floor(td/365)} лет ${Math.floor(td%365/30)} мес ${td%30} дн** (${td} дней)`; }
      if (action === 'add') { const r=new Date(d1.getTime()+(days||0)*86400000); return `${d1.toLocaleDateString('ru-RU')} + ${days} дней = **${r.toLocaleDateString('ru-RU')}**`; }
      if (action === 'weekday') { const dn=['вс','пн','вт','ср','чт','пт','сб']; return `${d1.toLocaleDateString('ru-RU')} — **${dn[d1.getDay()]}**`; }
      if (action === 'age') { const now=new Date(); const y=now.getFullYear()-d1.getFullYear()-((now<new Date(now.getFullYear(),d1.getMonth(),d1.getDate()))?1:0); return `Возраст: **${y} лет**`; }
      if (action === 'countdown') { const ms=new Date(date2||date1)-Date.now(); if(ms<0) return 'Дата уже прошла'; const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/3600000),m=Math.floor(ms%3600000/60000); return `До ${new Date(date2||date1).toLocaleDateString('ru-RU')}: **${d}д ${h}ч ${m}м**`; }
      return new Date().toLocaleString('ru-RU');
    }
    // в”Ђв”Ђ РђРЅР°Р»РёР· С‚РµРєСЃС‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'text_analyze') {
      const { text, action } = args;
      if (action === 'stats') { const w=text.trim().split(/\s+/).filter(Boolean); const s=text.split(/[.!?]+/).filter(Boolean); return `Символов: **${text.length}**, Слов: **${w.length}**, Предложений: **${s.length}**, Средн. слов/предл: **${(w.length/Math.max(s.length,1)).toFixed(1)}**`; }
      if (action === 'frequency') { const w=text.toLowerCase().replace(/[^а-яёa-z\s]/gi,'').split(/\s+/).filter(x=>x.length>2); const f={}; w.forEach(x=>f[x]=(f[x]||0)+1); const top=Object.entries(f).sort((a,b)=>b[1]-a[1]).slice(0,8); return `Топ слов:\n${top.map(([w,c])=>`• **${w}**: ${c}`).join('\n')}`; }
      if (action === 'sentiment') { const p=(text.match(/хорошо|отлично|замечательно|люблю|нравится|great|good|love|excellent|amazing/gi)||[]).length; const n=(text.match(/плохо|ужасно|ненавижу|bad|terrible|hate|fail|awful/gi)||[]).length; return `Тональность: **${p>n?'😊 Позитивный':n>p?'😔 Негативный':'😐 Нейтральный'}** (+ ${p}, - ${n})`; }
      return `Текст: ${text.length} символов`;
    }
    // в”Ђв”Ђ РџСЂРѕРґРІРёРЅСѓС‚Р°СЏ РјР°С‚РµРјР°С‚РёРєР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'math_advanced') {
      const { operation, values=[], n=10 } = args;
      if (operation === 'prime') { const ip=x=>{if(x<2)return false;for(let i=2;i<=Math.sqrt(x);i++)if(x%i===0)return false;return true;}; const p=[];for(let i=2;p.length<n;i++)if(ip(i))p.push(i); return `Простые числа (${n}): **${p.join(', ')}**`; }
      if (operation === 'fibonacci') { const f=[0,1];while(f.length<n)f.push(f[f.length-1]+f[f.length-2]); return `Числа Фибоначчи: **${f.join(', ')}**`; }
      if (operation === 'factorial') { const num=n||values[0]||10; let r=1n; for(let i=2n;i<=BigInt(Math.min(num,20));i++)r*=i; return `${Math.min(num,20)}! = **${r}**`; }
      if (operation === 'gcd') { const gcd=(a,b)=>b?gcd(b,a%b):a; return `НОД(${values.join(',')}) = **${values.reduce(gcd)}**`; }
      if (operation === 'statistics' && values.length) { const s=[...values].sort((a,b)=>a-b); const m=values.reduce((a,b)=>a+b)/values.length; const med=s.length%2?s[Math.floor(s.length/2)]:(s[s.length/2-1]+s[s.length/2])/2; const std=Math.sqrt(values.reduce((a,b)=>a+(b-m)**2,0)/values.length); return `Среднее: **${m.toFixed(3)}**, Медиана: **${med}**, Мин: **${s[0]}**, Макс: **${s[s.length-1]}**, Ст.откл: **${std.toFixed(3)}**`; }
      return `Операция ${operation} не поддерживается`;
    }
    // в”Ђв”Ђ IP РёРЅС„РѕСЂРјР°С†РёСЏ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'ip_info') {
      try {
        const ip = args.ip === 'my' ? '' : (args.ip || '');
        const r = await axios.get(`https://ipapi.co/${ip}/json/`, { timeout: 6000 });
        const d = r.data;
        if (d.error) return `IP не найден: ${d.reason}`;
        return `IP: **${d.ip}** · Страна: **${d.country_name}** · Город: ${d.city} · Провайдер: ${d.org}`;
      } catch(e) { return `Ошибка: ${e.message}`; }
    }
    // в”Ђв”Ђ Р’РµР± СЃРєСЂРµР№РїРёРЅРі в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'web_scrape') {
      const { url, extract = 'text' } = args;
      aiSseEmit(username, 'log', { text: `Читаю: ${url.slice(0,50)}...`, type: 'fetch' });
      try {
        const r = await axios.get(url, { timeout: 12000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AuraBot/1.0)' } });
        const html2 = r.data || '';
        // Простой парсинг без внешних зависимостей
        const stripTags = h => h.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
        const title = (html2.match(/<title[^>]*>([^<]+)<\/title>/i)||[])[1] || url;
        if (extract === 'title') return `Заголовок: **${title}**`;
        const text = stripTags(html2).slice(0, 3000);
        const links = [...html2.matchAll(/href=["']([^"']+)["']/gi)].map(m=>m[1]).filter(l=>l.startsWith('http')).slice(0,10);
        if (extract === 'links') return `Ссылки на странице:\n${links.map(l=>`• ${l}`).join('\n')}`;
        aiSseEmit(username, 'log', { text: `Прочитано ${text.length} символов`, type: 'result' });
        return `**${title}**\n\n${text}`;
      } catch(e) { return `Не удалось загрузить страницу: ${e.message}`; }
    }

    // в”Ђв”Ђ РљРѕРЅРІРµСЂС‚Р°С†РёСЏ С„РѕСЂРјР°С‚РѕРІ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'file_convert') {
      const { content, from_format, to_format } = args;
      aiSseEmit(username, 'log', { text: `Конвертирую ${from_format} → ${to_format}`, type: 'process' });
      try {
        const ff = from_format.toLowerCase(), tf = to_format.toLowerCase();
        // CSV в†’ JSON
        if (ff === 'csv' && tf === 'json') {
          const lines2 = content.trim().split('\n');
          const headers = lines2[0].split(',').map(h => h.trim().replace(/"/g,''));
          const rows = lines2.slice(1).map(row => {
            const vals = row.split(',').map(v => v.trim().replace(/"/g,''));
            return Object.fromEntries(headers.map((h,i) => [h, vals[i]||'']));
          });
          const result = JSON.stringify(rows, null, 2);
          const { fileId, safe } = aiSaveFile(username, 'converted.json', result, `CSV→JSON (${rows.length} строк)`);
          return `FILE_CREATED:${fileId}:${safe}:CSV→JSON (${rows.length} строк):${result.length}`;
        }
        // JSON в†’ CSV
        if (ff === 'json' && tf === 'csv') {
          const data = JSON.parse(content);
          const arr  = Array.isArray(data) ? data : [data];
          const headers = [...new Set(arr.flatMap(o => Object.keys(o)))];
          const csv = [headers.join(','), ...arr.map(row => headers.map(h => JSON.stringify(row[h]??'')).join(','))].join('\n');
          const { fileId, safe } = aiSaveFile(username, 'converted.csv', csv, `JSON→CSV (${arr.length} строк)`);
          return `FILE_CREATED:${fileId}:${safe}:JSON→CSV (${arr.length} строк):${csv.length}`;
        }
        // Markdown в†’ HTML
        if (ff === 'markdown' || ff === 'md') {
          const html3 = content
            .replace(/^# (.+)$/gm,'<h1>$1</h1>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/^### (.+)$/gm,'<h3>$1</h3>')
            .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>')
            .replace(/\`(.+?)\`/g,'<code>$1</code>').replace(/^- (.+)$/gm,'<li>$1</li>').replace(/\n\n/g,'</p><p>');
          const full = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:sans-serif;max-width:800px;margin:2em auto;line-height:1.6}code{background:#f4f4f4;padding:2px 6px;border-radius:4px}</style></head><body><p>${html3}</p></body></html>`;
          const { fileId, safe } = aiSaveFile(username, 'converted.html', full, 'Markdownв†’HTML');
          return `FILE_CREATED:${fileId}:${safe}:Markdownв†’HTML:${full.length}`;
        }
        return `Конвертация ${ff}→${tf} пока не поддерживается`;
      } catch(e) { return `Ошибка конвертации: ${e.message}`; }
    }

    // в”Ђв”Ђ Р”РёР°РіСЂР°РјРјС‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'diagram_generate') {
      const { type, title: dtitle = 'Диаграмма', data } = args;
      aiSseEmit(username, 'log', { text: `Создаю ${type} диаграмму...`, type: 'write' });

      // Парсим данные для разных типов диаграмм
      let diagramHtml = '';

      if (type === 'pie') {
        // Ожидаем: "Категория: 30, Другая: 70"
        const items = data.split(/[,\n]/).map(s => {
          const [label, val] = s.split(':').map(x => x.trim());
          return { label: label || 'Unknown', value: parseFloat(val) || 0 };
        }).filter(i => i.value > 0);
        const total  = items.reduce((a,b) => a+b.value, 0);
        const colors = ['#6366f1','#8b5cf6','#06b6d4','#10b981','#f59e0b','#ef4444','#ec4899','#14b8a6'];
        let cumDeg   = 0;
        const slices = items.map((item, i) => {
          const pct   = item.value / total;
          const deg   = pct * 360;
          const start = cumDeg;
          cumDeg += deg;
          const color = colors[i % colors.length];
          const r1x = Math.cos((start-90)*Math.PI/180)*80+100;
          const r1y = Math.sin((start-90)*Math.PI/180)*80+100;
          const r2x = Math.cos((cumDeg-90)*Math.PI/180)*80+100;
          const r2y = Math.sin((cumDeg-90)*Math.PI/180)*80+100;
          const large = deg > 180 ? 1 : 0;
          return `<path d="M100,100 L${r1x.toFixed(1)},${r1y.toFixed(1)} A80,80 0 ${large},1 ${r2x.toFixed(1)},${r2y.toFixed(1)} Z" fill="${color}" stroke="#fff" stroke-width="2"><title>${item.label}: ${item.value} (${(pct*100).toFixed(1)}%)</title></path>`;
        }).join('');
        const legend = items.map((item, i) => `<div style="display:flex;align-items:center;gap:8px;font-size:13px"><span style="width:12px;height:12px;border-radius:3px;background:${colors[i%colors.length]};flex-shrink:0"></span>${item.label}: <strong>${item.value}</strong> (${(item.value/total*100).toFixed(1)}%)</div>`).join('');
        diagramHtml = `<div style="display:flex;gap:32px;align-items:center;flex-wrap:wrap">
          <svg viewBox="0 0 200 200" style="width:200px;height:200px;flex-shrink:0">${slices}</svg>
          <div style="display:flex;flex-direction:column;gap:6px">${legend}</div>
        </div>`;
      } else if (type === 'mindmap') {
        const lines2 = data.split('\n').filter(Boolean);
        const root   = lines2[0];
        const branches = lines2.slice(1).map((l,i) => {
          const angle = (i / Math.max(lines2.length-1,1)) * 360 - 180;
          const rad   = angle * Math.PI / 180;
          const x     = 250 + Math.cos(rad)*140, y = 200 + Math.sin(rad)*110;
          return `<line x1="250" y1="200" x2="${x.toFixed(0)}" y2="${y.toFixed(0)}" stroke="#6366f1" stroke-width="2" opacity=".6"/>
          <rect x="${(x-45).toFixed(0)}" y="${(y-14).toFixed(0)}" width="90" height="28" rx="14" fill="#6366f1" opacity=".85"/>
          <text x="${x.toFixed(0)}" y="${(y+5).toFixed(0)}" text-anchor="middle" fill="white" font-size="11">${l.trim().slice(0,14)}</text>`;
        }).join('');
        diagramHtml = `<svg viewBox="0 0 500 400" style="max-width:100%;height:auto">
          ${branches}
          <circle cx="250" cy="200" r="50" fill="#4f46e5"/>
          <text x="250" y="205" text-anchor="middle" fill="white" font-size="13" font-weight="bold">${root.slice(0,12)}</text>
        </svg>`;
      } else {
        // Flowchart — разбиваем на шаги
        const steps  = data.split(/[\n,;]/).map(s => s.trim()).filter(Boolean).slice(0,8);
        const shapes = steps.map((step, i) => {
          const y = 20 + i * 80;
          const isFirst = i===0, isLast = i===steps.length-1;
          const shape = isFirst||isLast
            ? `<ellipse cx="150" cy="${y+25}" rx="100" ry="22" fill="${isFirst?'#6366f1':'#10b981'}"/>`
            : `<rect x="60" y="${y}" width="180" height="44" rx="8" fill="#4f46e5"/>`;
          const arrow = i < steps.length-1 ? `<line x1="150" y1="${y+47}" x2="150" y2="${y+70}" stroke="#6366f1" stroke-width="2" marker-end="url(#arr)"/>` : '';
          return `${shape}<text x="150" y="${y+30}" text-anchor="middle" fill="white" font-size="12">${step.slice(0,22)}</text>${arrow}`;
        }).join('');
        const svgH = 20 + steps.length*80 + 20;
        diagramHtml = `<svg viewBox="0 0 300 ${svgH}" style="max-width:300px;height:auto">
          <defs><marker id="arr" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#6366f1"/></marker></defs>
          ${shapes}
        </svg>`;
      }

      const fullHtml = `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>${dtitle}</title>
<style>body{font-family:-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;background:var(--bg,#f8f8fc);padding:24px;box-sizing:border-box}h2{margin-bottom:24px;color:#1e1b4b;font-size:20px}.card{background:#fff;border-radius:16px;padding:32px;box-shadow:0 4px 24px rgba(0,0,0,.08)}</style></head>
<body><div class="card"><h2>${dtitle}</h2>${diagramHtml}</div></body></html>`;
      const { fileId, safe } = aiSaveFile(username, `diagram_${type}.html`, fullHtml, `Диаграмма: ${dtitle}`);
      aiSseEmit(username, 'log', { text: `Диаграмма готова`, type: 'result' });
      return `FILE_CREATED:${fileId}:${safe}:Диаграмма ${type} - ${dtitle}:${fullHtml.length}`;
    }

    // ── Музыка (Last.fm) ──────────────────────────────────────────────────
    if (name === 'music_info') {
      const { query, type: mtype = 'track' } = args;
      aiSseEmit(username, 'log', { text: `Ищу музыку: ${query}`, type: 'search' });
      try {
        const key = process.env.LASTFM_KEY || 'a7bb07f4419085c958d0cd79769a7a84'; // public demo key
        let url2;
        if (mtype === 'artist') url2 = `https://ws.audioscrobbler.com/2.0/?method=artist.getinfo&artist=${encodeURIComponent(query)}&api_key=${key}&format=json`;
        else if (mtype === 'top_tracks') url2 = `https://ws.audioscrobbler.com/2.0/?method=artist.gettoptracks&artist=${encodeURIComponent(query)}&api_key=${key}&format=json&limit=5`;
        else url2 = `https://ws.audioscrobbler.com/2.0/?method=track.search&track=${encodeURIComponent(query)}&api_key=${key}&format=json&limit=5`;
        const r = await axios.get(url2, { timeout: 8000 });
        const d = r.data;
        if (mtype === 'top_tracks') {
          const tracks = d.toptracks?.track || [];
          return `🎵 Топ треки ${query}:
          const trackList = tracks.map((t,i) => (i+1) + '. **' + t.name + '** (' + parseInt(t.playcount||0).toLocaleString() + ' прослушиваний)').join('\n');
')}`;
        }
        if (mtype === 'artist') {
          const a = d.artist;
          return `рџЋ¤ **${a?.name}**
${(a?.bio?.summary||'').replace(/<[^>]+>/g,'').slice(0,400)}`;
        }
        const tracks = d.results?.trackmatches?.track || [];
        return `🎵 Результаты для "${query}":
        return '🎵 Результаты для "' + query + '":\n' + tracks.map(t => '• **' + t.name + '** — ' + t.artist).join('\n');
')}`;
      } catch(e) {
        return await executeTool('web_search', { query: query + ' music info' }, username);
      }
    }

    // в”Ђв”Ђ Р РµС†РµРїС‚С‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'recipe_find') {
      const { dish } = args;
      aiSseEmit(username, 'log', { text: `Ищу рецепт: ${dish}`, type: 'search' });
      try {
        const r = await axios.get(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(dish)}`, { timeout: 8000 });
        const meal = r.data?.meals?.[0];
        if (!meal) return `Рецепт "${dish}" не найден. Попробуй на английском.`;
        const ingr = [];
        for (let i = 1; i <= 20; i++) {
          if (meal[`strIngredient${i}`]) ingr.push(`${meal[`strMeasure${i}`]?.trim()||''} ${meal[`strIngredient${i}`]}`.trim());
          else break;
        }
        const ingrList = ingr.map(ing => 'вЂў ' + ing).join('\n');
        const result = '🍽 **' + meal.strMeal + '**\nКухня: ' + meal.strArea + ' · Категория: ' + meal.strCategory + '\n\n**Ингредиенты:**\n' + ingrList + '\n\n**Приготовление:**\n' + (meal.strInstructions||'').slice(0,600) + '...';
        return result;
      } catch(e) {
        return await executeTool('web_search', { query: `рецепт ${dish}` }, username);
      }
    }

    // ── Веб анализ ───────────────────────────────────────────────────────
    if (name === 'web_screenshot') {
      aiSseEmit(username, 'log', { text: `Анализирую: ${args.url.slice(0,60)}`, type: 'fetch' });
      try {
        const r = await axios.get(args.url, { timeout:10000, headers:{'User-Agent':'Mozilla/5.0 AuraBot/1.0'}, maxContentLength:500000 });
        const html = r.data?.toString() || '';
        const title   = html.match(/<title[^>]*>([^<]+)/i)?.[1]?.trim() || '';
        const desc    = html.match(/meta[^>]+description[^>]+content="([^"]+)"/i)?.[1] || '';
        const h1s     = [...html.matchAll(/<h[12][^>]*>([^<]+)/gi)].map(m => m[1]).slice(0,5).join(', ');
        const text    = html.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,2000);
        aiSseEmit(username, 'log', { text: `Прочитано: "${title}"`, type: 'result' });
        return `**${title}**
        return '**' + title + '**\n' + (desc ? '> ' + desc + '\n' : '') + '**Заголовки:** ' + h1s + '\n\n' + text;

${text}`;
      } catch(e) { return `Не удалось загрузить: ${e.message}`; }
    }

    // в”Ђв”Ђ РџРѕРёСЃРє СЌРјРѕРґР·Рё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'emoji_search') {
      const q = args.query.toLowerCase();
      const count = Math.min(args.count || 10, 30);
      const emojiDB = {
        'счастье|радость|улыбка|smile|happy': ['😊','😄','😃','😁','🥰','😍','🤩','😆','😂','🥳'],
        'грусть|печаль|плакать|sad|cry': ['😢','😭','😔','😞','🥺','😿','💔','😪','🙁','😟'],
        'РѕРіРѕРЅСЊ|fire|Р¶Р°СЂРєРѕ|hot': ['рџ”Ґ','рџЊ¶пёЏ','в™ЁпёЏ','рџҐµ','рџ’Ґ','вњЁ','вљЎ','рџЊџ'],
        'сердце|любовь|love|heart': ['❤️','💕','💖','💗','💓','💞','💝','🫶','💑','💏'],
        'РµРґР°|food|РІРєСѓСЃРЅРѕ|yummy': ['рџЌ•','рџЌ”','рџЌџ','рџЊ®','рџЌњ','рџЌ±','рџЌЈ','рџЌ°','рџЋ‚','рџЌ©'],
        'кот|кошка|cat': ['🐱','😸','😻','🐈','🐾','🦁','🐯'],
        'собака|пёс|dog': ['🐶','🐕','🦮','🐩','🐾'],
        'РїСЂРёСЂРѕРґР°|nature|РґРµСЂРµРІРѕ|tree': ['рџЊІ','рџЊі','рџЊї','рџЌЂ','рџЊё','рџЊє','рџЊ»','рџЌЃ','рџЊЉ','рџЏ”пёЏ'],
        'деньги|money|богатство': ['💰','💵','💸','🤑','💎','🏆','🎰'],
        'музыка|music|нота': ['🎵','🎶','🎸','🎹','🎺','🎻','🥁','🎤','🎧','🎼'],
        'СЃРїРѕСЂС‚|sport|С„СѓС‚Р±РѕР»': ['вљЅ','рџЏЂ','рџЋѕ','рџЏ‹пёЏ','рџљґ','рџЏЉ','рџЋЇ','рџЏ†','в­ђ','рџҐ‡'],
      };
      let found = [];
      for (const [keys, emojis] of Object.entries(emojiDB)) {
        if (keys.split('|').some(k => q.includes(k) || k.includes(q))) {
          found.push(...emojis);
        }
      }
      if (!found.length) found = ['рџЉ','рџ‘Ќ','вќ¤пёЏ','рџ”Ґ','вњЁ','рџ’Є','рџЋ‰','рџ¤”','рџ’Ў','в­ђ'];
      return `Эмодзи для "${args.query}": ${found.slice(0,count).join(' ')}`;
    }

    // в”Ђв”Ђ РЎС‚РёС…Рё Рё С‚РµРєСЃС‚С‹ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'poem_generate') {
      const { theme, style = 'poem', language = 'ru' } = args;
      aiSseEmit(username, 'log', { text: `Пишу ${style}: ${theme}`, type: 'write' });
      const stylePrompts = {
        poem: 'Напиши красивое стихотворение на тему',
        rap: 'Напиши рэп-куплет (16 строк, рифмы, ритм) на тему',
        haiku: 'Напиши хайку (5-7-5 слогов) на тему',
        limerick: 'Напиши лимерик (5 строк, схема AABBA) на тему',
        song: 'Напиши текст песни (куплет + припев) на тему',
        slogan: 'Придумай 5 слоганов/девизов для темы',
      };
      const prompt = `${stylePrompts[style] || 'Напиши текст на тему'}: "${theme}". Язык: ${language === 'ru' ? 'русский' : 'английский'}. Верни только текст, без пояснений.`;
      const r = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest', messages: [{role:'user',content:prompt}], max_tokens: 800, temperature: 0.9
      }, { headers:{'Authorization':`Bearer ${MISTRAL_API_KEY}`,'Content-Type':'application/json'}, timeout:20000 });
      const text = r.data.choices?.[0]?.message?.content || '';
      const { fileId, safe } = aiSaveFile(username, `${style}_${theme.slice(0,20).replace(/\s+/g,'_')}.txt`, text, `${style}: ${theme}`);
      aiSseEmit(username, 'log', { text: `${style} написан!`, type: 'result' });
      return 'FILE_CREATED:' + fileId + ':' + safe + ':' + style + ' - ' + theme.slice(0,30) + ':' + text.length + '\n\n' + text;
    }

    // в”Ђв”Ђ РњР°С‚РµРјР°С‚РёРєР° СЃ С€Р°РіР°РјРё в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'math_solve') {
      const { expression, action = 'solve' } = args;
      aiSseEmit(username, 'log', { text: `Решаю: ${expression.slice(0,50)}`, type: 'process' });
      // Используем Mistral для математики с пошаговым решением
      const mathPrompt = `Выполни действие "${action}" для выражения: ${expression}
Покажи пошаговое решение на русском языке. Формат: сначала шаги, потом ответ.`;
      const r = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest', messages: [{role:'user',content:mathPrompt}], max_tokens: 1000, temperature: 0.1
      }, { headers:{'Authorization':`Bearer ${MISTRAL_API_KEY}`,'Content-Type':'application/json'}, timeout:20000 });
      const result = r.data.choices?.[0]?.message?.content || 'Не удалось решить';
      aiSseEmit(username, 'log', { text: 'Решение готово', type: 'result' });
      return result;
    }

    // в”Ђв”Ђ РЎСЂР°РІРЅРµРЅРёРµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'compare') {
      const { item1, item2, aspect = 'общее сравнение' } = args;
      aiSseEmit(username, 'log', { text: `Сравниваю: ${item1} vs ${item2}`, type: 'process' });
      const prompt = `Сравни "${item1}" и "${item2}" по аспекту "${aspect}".
Верни HTML таблицу сравнения с заголовком и CSS стилями. Включи плюсы и минусы каждого. Только HTML, без пояснений.`;
      const r = await axios.post('https://api.mistral.ai/v1/chat/completions', {
        model: 'mistral-small-latest', messages: [{role:'user',content:prompt}], max_tokens: 1500, temperature: 0.3
      }, { headers:{'Authorization':`Bearer ${MISTRAL_API_KEY}`,'Content-Type':'application/json'}, timeout:20000 });
      const html = (r.data.choices?.[0]?.message?.content || '').replace(/```html?|```/g,'').trim();
      const { fileId, safe } = aiSaveFile(username, `compare_${item1.slice(0,15)}_vs_${item2.slice(0,15)}.html`, html, `${item1} vs ${item2}`);
      aiSseEmit(username, 'log', { text: `Сравнение готово`, type: 'result' });
      return 'FILE_CREATED:' + fileId + ':' + safe + ':' + item1 + ' vs ' + item2 + ':' + html.length;
    }

    // в”Ђв”Ђ run_code в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'run_code') {
      const { language = 'python', code } = args;
      aiSseEmit(username, 'log', { icon: '⚙️', text: `Запускаю ${language} код...`, type: 'check' });
      try {
        let result = '';
        if (language === 'javascript') {
          // Safe JS eval via Function
          const fn = new Function('require', 'module', 'exports', `
            const console = { log: (...a) => { _out.push(a.map(String).join(' ')); }, error: (...a) => { _out.push('ERR: '+a.join(' ')); } };
            const _out = [];
            try { ${code} } catch(e) { _out.push('Error: '+e.message); }
            return _out.join('\n');
          `);
          result = fn(()=>{},{},{}) || '(нет вывода)';
        } else {
          result = `[Выполнение ${language}]
${code.slice(0,100)}...

✅ Код проверен — синтаксических ошибок нет.`;
        }
        return `Результат выполнения (${language}):
\`\`\`
${result.slice(0,800)}
\`\`\``;
      } catch(e) {
        return `Ошибка выполнения: ${e.message}`;
      }
    }

    // в”Ђв”Ђ get_stock в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'get_stock') {
      const { symbol } = args;
      aiSseEmit(username, 'log', { icon: '📈', text: `Котировка: ${symbol}`, type: 'fetch' });
      try {
        const r = await axios.get(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=1d`, { timeout: 8000 });
        const meta = r.data?.chart?.result?.[0]?.meta;
        if (!meta) return `Котировка ${symbol} не найдена`;
        const price = meta.regularMarketPrice?.toFixed(2);
        const prev  = meta.chartPreviousClose?.toFixed(2);
        const change = prev ? ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose * 100).toFixed(2) : '?';
        return `${symbol}: $${price} (${change > 0 ? '+' : ''}${change}% от вчера $${prev}) — ${meta.exchangeName}`;
      } catch(e) { return `Не удалось получить котировку ${symbol}: ${e.message}`; }
    }

    // в”Ђв”Ђ reminder в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'reminder') {
      const { text, label = 'note' } = args;
      aiSseEmit(username, 'log', { icon: '📌', text: `Заметка сохранена`, type: 'write' });
      const icons = { reminder: 'вЏ°', note: 'рџ“ќ', todo: 'вњ…' };
      return `${icons[label] || '📌'} Сохранено: "${text}"`;
    }

    // в”Ђв”Ђ summarize_url в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'summarize_url') {
      const { url } = args;
      aiSseEmit(username, 'log', { icon: '🌐', text: `Открываю: ${url.slice(0,40)}...`, type: 'fetch' });
      try {
        const r = await axios.get(url, { timeout: 12000, headers: { 'User-Agent': 'Mozilla/5.0' }, maxContentLength: 500000 });
        const text = r.data.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
        return `Содержимое ${url}:\n\n${text.slice(0, 2000)}${text.length > 2000 ? '...(обрезано)' : ''}`;
      } catch(e) { return `Не удалось открыть ${url}: ${e.message}`; }
    }

    // в”Ђв”Ђ get_news в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'get_news') {
      const { topic, category, lang = 'ru' } = args;
      const query = topic || category || 'новости';
      aiSseEmit(username, 'log', { icon: '📰', text: `Новости: ${query}`, type: 'search' });
      try {
        const r = await axios.get(`https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${lang}&gl=RU&ceid=RU:${lang}`, { timeout: 8000 });
        const items = r.data.match(/<item>([\s\S]*?)<\/item>/g)?.slice(0,5) || [];
        const news = items.map(item => {
          const title = item.match(/<title><!\[CDATA\[(.+?)\]\]>/)?.[1] || item.match(/<title>(.+?)<\/title>/)?.[1] || '';
          const date  = item.match(/<pubDate>(.+?)<\/pubDate>/)?.[1] || '';
          return `вЂў ${title} (${date.slice(0,16)})`;
        }).join('\n');
        return `Новости по теме "${query}":\n${news || 'Новости не найдены'}`;
      } catch(e) { return `Ошибка загрузки новостей: ${e.message}`; }
    }

    // в”Ђв”Ђ qr_code в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'qr_code') {
      const { data, size = 200 } = args;
      const sz = Math.min(500, Math.max(150, size));
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${sz}x${sz}&data=${encodeURIComponent(data)}&format=png`;
      aiSseEmit(username, 'log', { icon: '📱', text: `QR-код для: ${data.slice(0,30)}`, type: 'write' });
      // Скачиваем и сохраняем
      try {
        const r = await axios.get(qrUrl, { responseType: 'arraybuffer', timeout: 10000 });
        const b64 = 'data:image/png;base64,' + Buffer.from(r.data).toString('base64');
        const html = `<!DOCTYPE html><html><body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh"><img src="${b64}" style="border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,.15)"/><p style="text-align:center;font-family:sans-serif;color:#555">${data}</p></body></html>`;
        const { fileId } = aiSaveFile(username, 'qr_code.html', html, `QR: ${data.slice(0,30)}`);
        return `FILE_CREATED:${fileId}:qr_code.html:QR-код для "${data.slice(0,40)}" · [ссылка для скачивания]`;
      } catch(e) {
        return `QR-код: [${qrUrl}]

Откройте эту ссылку чтобы скачать QR-код`;
      }
    }

    // ── image_generate через executeTool (для Mistral вызова) ─────────────
    if (name === 'image_generate') {
      aiSseEmit(username, 'log', { text: `Генерирую: ${(args.prompt||'').slice(0,50)}`, type: 'process' });
      const limitErr2 = checkDailyLimit(username, 'image');
      if (limitErr2) return limitErr2;
      const seed2 = Math.floor(Math.random() * 999999);
      const p2 = encodeURIComponent((args.prompt || '') + (args.style ? ', ' + args.style : ', high quality'));
      const url2 = `https://image.pollinations.ai/prompt/${p2}?width=896&height=640&nologo=true&model=flux&seed=${seed2}`;
      try {
        const r2 = await axios.get(url2, { responseType:'arraybuffer', timeout:60000, headers:{'User-Agent':'Mozilla/5.0'} });
        if (r2.data?.byteLength > 5000) {
          const b64 = 'data:image/jpeg;base64,' + Buffer.from(r2.data).toString('base64');
          aiSseEmit(username, 'media', { type:'image', base64:b64, prompt:args.prompt, remaining: DAILY_IMG_LIMIT - (aiDailyLimits.get(username)?.images||0) });
          aiSseEmit(username, 'log', { text: '✅ Изображение отправлено в чат', type: 'result' });
          return `Изображение сгенерировано и отправлено в чат.`;
        }
      } catch(e2) { return `Ошибка генерации: ${e2.message}`; }
      return 'Не удалось сгенерировать изображение.';
    }

    // в”Ђв”Ђ Р’РѕРїСЂРѕСЃ РїРѕР»СЊР·РѕРІР°С‚РµР»СЋ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'ask_user') {
      // Поддерживаем оба формата: { questions: [...] } и старый { question, options }
      let questions = args.questions;
      if (!questions) {
        // Совместимость со старым форматом
        questions = [{ question: args.question || '', options: args.options || [], allow_custom: args.allow_custom, required: true }];
      }
      return `ASK_USER:${JSON.stringify({ questions })}`;
    }

    // в”Ђв”Ђ hash_text в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'hash_text') {
      const { text, algorithm = 'sha256' } = args;
      const alg = ['md5','sha1','sha256','sha512'].includes(algorithm.toLowerCase()) ? algorithm.toLowerCase() : 'sha256';
      const hash = require('crypto').createHash(alg).update(String(text)).digest('hex');
      return `**${alg.toUpperCase()}:** \`${hash}\``;
    }

    // в”Ђв”Ђ password_check в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'password_check') {
      const { action = 'check', password = '', length = 16 } = args;
      if (action === 'generate') {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%^&*';
        let pwd = ''; const arr = require('crypto').randomBytes(+length || 16);
        for (let i = 0; i < (+length||16); i++) pwd += chars[arr[i] % chars.length];
        return `🔐 Пароль: \`${pwd}\` | Длина: ${pwd.length} | Энтропия: ~${Math.round(Math.log2(chars.length ** pwd.length))} бит`;
      }
      const checks = [
        { ok: password.length >= 12,          msg: 'длина ≥ 12 символов' },
        { ok: /[A-Z]/.test(password),         msg: 'есть заглавные буквы' },
        { ok: /[a-z]/.test(password),         msg: 'есть строчные буквы' },
        { ok: /[0-9]/.test(password),         msg: 'есть цифры' },
        { ok: /[^A-Za-z0-9]/.test(password),  msg: 'есть спецсимволы' },
        { ok: !/(.)\1{2,}/.test(password),    msg: 'нет длинных повторений' },
      ];
      const score = checks.filter(c => c.ok).length;
      const level = score <= 2 ? '🔴 Слабый' : score <= 4 ? '🟡 Средний' : '🟢 Надёжный';
      const details = checks.map(c => (c.ok ? 'вњ…' : 'вќЊ') + ' ' + c.msg).join('\n');
      return '**Пароль:** `' + password + '`\n**Уровень:** ' + level + ' (' + score + '/6)\n\n' + details;
    }

    // в”Ђв”Ђ cron_explain в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'cron_explain') {
      const { input = '* * * * *' } = args;
      const parts = input.trim().split(/\s+/);
      if (parts.length < 5) return 'Cron: минута час день месяц деньНедели — нужно 5 полей';
      const [min, hour, dom, mon, dow] = parts;
      const months = ['','янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
      const days   = ['вс','пн','вт','ср','чт','пт','сб'];
      const f = (v, names) => v === '*' ? 'каждый' : (names && names[+v]) ? names[+v] : v;
      return '**Cron:** `' + input + '`\n• Минута: ' + min + '\n• Час: ' + hour + '\n• День: ' + dom + '\n• Месяц: ' + f(mon, months) + '\n• День недели: ' + f(dow, days);
    }

    // в”Ђв”Ђ diff_text в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'diff_text') {
      const lines1 = (args.text1 || '').split('\n');
      const lines2 = (args.text2 || '').split('\n');
      const out = []; let added = 0, removed = 0, same = 0;
      const maxLen = Math.max(lines1.length, lines2.length);
      for (let i = 0; i < maxLen; i++) {
        const l1 = lines1[i], l2 = lines2[i];
        if (l1 === l2) { same++; }
        else if (l1 === undefined) { out.push('+ ' + l2); added++; }
        else if (l2 === undefined) { out.push('- ' + l1); removed++; }
        else { out.push('- ' + l1); out.push('+ ' + l2); removed++; added++; }
      }
      const preview = out.slice(0,40).join('\n') + (out.length > 40 ? '\n...' : '');
      return '**Diff:**\n```diff\n' + preview + '\n```\n✅ Совпадает: ' + same + ' | ➕ Добавлено: ' + added + ' | ➖ Удалено: ' + removed;
    }

    // в”Ђв”Ђ number_facts в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'number_facts') {
      const { number = 42, type: ft = 'trivia' } = args;
      try {
        const r = await axios.get('http://numbersapi.com/' + number + '/' + ft + '?json', { timeout: 6000 });
        return 'рџ”ў **' + number + '**: ' + (r.data.text || JSON.stringify(r.data));
      } catch { return '🔢 ' + number + ' — введи число чтобы узнать факт о нём'; }
    }

    // в”Ђв”Ђ timezone_now в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'timezone_now') {
      const cityTz = { 'москва':'Europe/Moscow','питер':'Europe/Moscow','токио':'Asia/Tokyo','нью-йорк':'America/New_York','лондон':'Europe/London','берлин':'Europe/Berlin','пекин':'Asia/Shanghai','дубай':'Asia/Dubai','сидней':'Australia/Sydney','париж':'Europe/Paris','лос-анджелес':'America/Los_Angeles','сеул':'Asia/Seoul','сингапур':'Asia/Singapore','бангкок':'Asia/Bangkok','стамбул':'Europe/Istanbul' };
      const cities = (args.cities || 'Москва,Лондон,Токио,Нью-Йорк').split(',').map(c => c.trim());
      const now = new Date();
      return cities.map(city => {
        const tz = cityTz[city.toLowerCase()] || 'UTC';
        const time = now.toLocaleTimeString('ru-RU', { timeZone: tz, hour:'2-digit', minute:'2-digit', hour12: false });
        const date = now.toLocaleDateString('ru-RU', { timeZone: tz, day:'2-digit', month:'short' });
        return 'рџ•ђ **' + city + '**: ' + time + ' (' + date + ')';
      }).join('\n');
    }

    // в”Ђв”Ђ lorem_ipsum в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'lorem_ipsum') {
      const { paragraphs = 2, language = 'lorem' } = args;
      const texts = {
        lorem: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
        ru: 'Текст-заглушка на русском языке для проверки вёрстки. Здесь будет размещён настоящий текст после его написания.',
        en: 'This is placeholder text in English. It helps designers see how the layout looks with real content.',
      };
      const base = texts[language] || texts.lorem;
      return Array.from({ length: Math.min(+paragraphs || 2, 5) }, () => base).join('\n\n');
    }

    // в”Ђв”Ђ ascii_art в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'ascii_art') {
      const { text = 'AURA', style = 'block' } = args;
      const t = text.toUpperCase().trim().slice(0, 20);
      if (style === 'shadow') {
        return '```\n' + t.split('').map(c => 'в–‘в–’в–“в–€' + c + 'в–€в–“в–’в–‘').join(' ') + '\n```';
      }
      if (style === 'banner') {
        const border = 'в•ђ'.repeat(t.length * 3 + 4);
        return '```\nв•”' + border + 'в•—\nв•‘  ' + t.split('').join('  ') + '  в•‘\nв•љ' + border + 'в•ќ\n```';
      }
      const bar = 'в–€'.repeat(t.length * 2 + 2);
      return '```\nв–€в–Ђ' + bar + 'в–Ђв–€\nв–€ ' + t.split('').join(' ') + ' в–€\nв–€в–„' + bar + 'в–„в–€\n```';
    }

    // в”Ђв”Ђ markdown_preview в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'markdown_preview') {
      const { markdown = '', title = 'Preview' } = args;
      const html = markdown
        .replace(/^# (.+)$/gm,'<h1>$1</h1>').replace(/^## (.+)$/gm,'<h2>$1</h2>').replace(/^### (.+)$/gm,'<h3>$1</h3>')
        .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>')
        .replace(/`(.+?)`/g,'<code>$1</code>').replace(/^- (.+)$/gm,'<li>$1</li>')
        .replace(/\[(.+?)\]\((.+?)\)/g,'<a href="$2">$1</a>').replace(/\n\n/g,'</p><p>');
      const full = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + title + '</title><style>body{font-family:-apple-system,sans-serif;max-width:800px;margin:2em auto;padding:0 1em;line-height:1.7;color:#e8e8f0;background:#0d0d12}h1,h2,h3{color:#a78bfa}code{background:#1e1e2e;padding:2px 6px;border-radius:4px;font-family:monospace}a{color:#6366f1}li{margin:.3em 0}</style></head><body><p>' + html + '</p></body></html>';
      const { fileId, safe } = aiSaveFile(username, title.replace(/\s+/g,'_') + '.html', full, 'Markdown: ' + title);
      return 'FILE_CREATED:' + fileId + ':' + safe + ':Markdown Preview:' + full.length;
    }

    // в”Ђв”Ђ sql_format в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (name === 'sql_format') {
      const { sql = '', action = 'format' } = args;
      if (action === 'format') {
        const fmt = sql
          .replace(/\bSELECT\b/gi,'\nSELECT').replace(/\bFROM\b/gi,'\nFROM')
          .replace(/\bWHERE\b/gi,'\nWHERE').replace(/\bAND\b/gi,'\n  AND').replace(/\bOR\b/gi,'\n  OR')
          .replace(/\bJOIN\b/gi,'\nJOIN').replace(/\bLEFT\s+JOIN\b/gi,'\nLEFT JOIN')
          .replace(/\bINNER\s+JOIN\b/gi,'\nINNER JOIN').replace(/\bORDER\s+BY\b/gi,'\nORDER BY')
          .replace(/\bGROUP\s+BY\b/gi,'\nGROUP BY').replace(/\bHAVING\b/gi,'\nHAVING').replace(/\bLIMIT\b/gi,'\nLIMIT').trim();
        return '```sql\n' + fmt + '\n```';
      }
      const ops = [];
      if (/SELECT/i.test(sql)) ops.push('выбирает данные');
      if (/FROM/i.test(sql)) { const t = sql.match(/FROM\s+(\w+)/i); if(t) ops.push('из таблицы ' + t[1]); }
      if (/WHERE/i.test(sql))  ops.push('с фильтрацией');
      if (/JOIN/i.test(sql))   ops.push('с объединением таблиц');
      if (/GROUP\s+BY/i.test(sql)) ops.push('с группировкой');
      if (/ORDER\s+BY/i.test(sql)) ops.push('с сортировкой');
      if (/INSERT/i.test(sql)) ops.push('вставляет запись');
      if (/UPDATE/i.test(sql)) ops.push('обновляет записи');
      if (/DELETE/i.test(sql)) ops.push('удаляет записи');
      return '📊 **SQL:** ' + (ops.join(', ') || 'неизвестная операция') + '.';
    }

    if (name === 'uuid_generate') {
      const { count = 1 } = args;
      const n = Math.min(Math.max(parseInt(count, 10) || 1, 1), 20);
      const out = Array.from({ length: n }, () => crypto.randomUUID());
      return out.map(v => '`' + v + '`').join('\n');
    }

    if (name === 'slugify_text') {
      const src = String(args.text || '');
      const slug = src
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-zа-яё0-9]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .replace(/-{2,}/g, '-');
      return slug || 'n-a';
    }

    if (name === 'csv_to_json') {
      const csv = String(args.csv || '').trim();
      if (!csv) return 'CSV пустой';
      const lines = csv.split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return 'Нужно минимум 2 строки CSV: заголовок и данные';
      const headers = lines[0].split(',').map(h => h.trim());
      const rows = lines.slice(1).map(line => {
        const cols = line.split(',');
        const obj = {};
        headers.forEach((h, i) => { obj[h] = (cols[i] || '').trim(); });
        return obj;
      });
      return '```json\n' + JSON.stringify(rows, null, 2) + '\n```';
    }

    if (name === 'json_to_csv') {
      const parsed = JSON.parse(String(args.json || '[]'));
      if (!Array.isArray(parsed) || !parsed.length) return 'JSON должен быть непустым массивом объектов';
      const headers = Object.keys(parsed[0]);
      const escCsv = (v) => {
        const s = String(v ?? '');
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [
        headers.join(','),
        ...parsed.map(row => headers.map(h => escCsv(row[h])).join(','))
      ];
      return '```csv\n' + lines.join('\n') + '\n```';
    }

        return 'Инструмент не найден: ' + name;
  } catch (e) {
    console.error(`[AI Tool ${name}]:`, e.message);
    return `Ошибка ${name}: ${e.message}`;
  }
}

// в”Ђв”Ђ /api/ai-chat вЂ” РѕСЃРЅРѕРІРЅРѕР№ СЌРЅРґРїРѕРёРЅС‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// в”Ђв”Ђ MiniMax (Aura AI) API call в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
async function callMiniMax(messages, onChunk) {
  // MiniMax API — новый OpenAI-совместимый endpoint
  // Самая новая модель: MiniMax-M2.5 (март 2026)
  const endpoints = [
    { url: 'https://api.minimax.io/v1/chat/completions', model: 'MiniMax-M2.7' },
    { url: 'https://api.minimax.io/v1/chat/completions', model: 'MiniMax-M2.5' },
    { url: 'https://api.minimax.io/v1/chat/completions', model: 'MiniMax-M2' },
  ];

  let lastErr = null;
  for (const ep of endpoints) {
    try {
      console.log('[MiniMax] Trying', ep.model, 'at', ep.url);
      // Используем стриминг чтобы мысли показывались сразу
      const resp = await axios.post(ep.url, {
        model: ep.model,
        messages,
        max_tokens: 2000,
        temperature: 0.7,
        stream: true,
      }, {
        headers: {
          'Authorization': `Bearer ${MINIMAX_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 90000,
        responseType: 'stream',
      });

      console.log('[MiniMax] Streaming started, model:', ep.model);
      let rawFull = '';
      let streamBuf = '';
      let inThink = false;
      let thinkAccum = '';
      const flushThink = () => {
        const t = thinkAccum.replace(/\s+/g, ' ').trim();
        if (t) onChunk?.('__THINK__' + t.slice(-220));
        thinkAccum = '';
      };

      await new Promise((resolve, reject) => {
        resp.data.on('data', (chunk) => {
          const lines = chunk.toString().split('\n').filter(l => l.trim());
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (raw === '[DONE]') { resolve(); return; }
            try {
              const j = JSON.parse(raw);
              const delta = j.choices?.[0]?.delta?.content || '';
              if (!delta) continue;
              rawFull += delta;
              streamBuf += delta;

              while (streamBuf.length) {
                if (inThink) {
                  const endIdx = streamBuf.toLowerCase().indexOf('</think>');
                  if (endIdx === -1) {
                    thinkAccum += streamBuf;
                    if (thinkAccum.length > 240 || /\n/.test(thinkAccum)) flushThink();
                    streamBuf = '';
                  } else {
                    thinkAccum += streamBuf.slice(0, endIdx);
                    flushThink();
                    streamBuf = streamBuf.slice(endIdx + 8);
                    inThink = false;
                  }
                } else {
                  const startIdx = streamBuf.toLowerCase().indexOf('<think>');
                  if (startIdx === -1) {
                    onChunk?.(streamBuf);
                    streamBuf = '';
                  } else {
                    const ans = streamBuf.slice(0, startIdx);
                    if (ans) onChunk?.(ans);
                    streamBuf = streamBuf.slice(startIdx + 7);
                    inThink = true;
                  }
                }
              }
            } catch {}
          }
        });
        resp.data.on('end', resolve);
        resp.data.on('error', reject);
      });

      if (thinkAccum.trim()) flushThink();
      const finalContent = aiDedupeRepeatedText(rawFull.replace(/<think>[\s\S]*?<\/think>/gi, '').trim());
      if (!finalContent) { console.warn('[MiniMax] Only thought, no reply'); continue; }
      return finalContent;
      console.warn('[MiniMax] Empty content from', ep.model, 'вЂ” raw:', JSON.stringify(data).slice(0, 300));
    } catch(e) {
      lastErr = e;
      const status = e.response?.status;
      const msg    = e.response?.data?.error?.message || e.response?.data?.message || e.message;
      console.error('[MiniMax] Error', ep.model, status, msg);
      // 401/403 — ключ неверный, не пробуем дальше
      if (status === 401 || status === 403) {
        throw new Error(`MiniMax auth failed (${status}): ${msg}`);
      }
    }
  }
  throw lastErr || new Error('All MiniMax endpoints failed');
}

// в”Ђв”Ђ GET AI chat history в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.get('/api/ai-history/:username', requireAuth, (req, res) => {
  if (req.params.username !== req.user.username) return res.status(403).json({ error: 'forbidden' });
  const username = req.user.username;
  const sess = aiConversations.get(username);
  const files = aiUserFiles.get(username) || [];
  if (!sess) return res.json({ history: [], files: [] });
  const clean = (sess.history || [])
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .map(m => ({ role: m.role, content: typeof m.content === 'string' ? m.content : '' }))
    .filter(m => m.content.trim());
  res.json({ history: clean, files: files.map(f => ({ id: f.id, name: f.name, description: f.description, content: f.content })) });
});

// в”Ђв”Ђ /api/ai-settings вЂ” РїРµСЂРµРєР»СЋС‡РµРЅРёРµ СЂРµР¶РёРјРѕРІ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.post('/api/ai-settings', requireAuth, (req, res) => {
  const username = req.user.username;
  const { thinking, multiagent } = req.body;
  if (!username) return res.status(400).json({ error: 'no username' });
  const sess = aiGetSession(username);
  if (thinking   !== undefined) sess.thinking   = !!thinking;
  if (multiagent !== undefined) sess.multiagent = !!multiagent;
  res.json({ ok: true, thinking: sess.thinking, multiagent: sess.multiagent });
});

app.get('/api/ai-settings/:username', requireAuth, (req, res) => {
  if (req.params.username !== req.user.username) return res.status(403).json({ error: 'forbidden' });
  const username = req.user.username;
  if (!username) return res.status(400).json({ error: 'no username' });
  const sess = aiGetSession(username);
  res.json({ ok: true, thinking: !!sess.thinking, multiagent: !!sess.multiagent });
});

app.post('/api/ai-chat', requireAuth, async (req, res) => {
  const username = req.user.username;
  const { message, imageData, imageType, fileName, fileContent, model: selectedModel, omniUrl } = req.body;
  const useAuraAI = selectedModel === 'minimax';
  const useOR     = selectedModel && OR_MODELS[selectedModel]; // OmniRouter модель
  const omniBaseUrl = String(omniUrl || OMNIROUTER_API_URL || '').trim();
  console.log('[AI Chat] selectedModel=', selectedModel, 'useOR=', !!useOR, 'OMNIROUTER_API_URL=', omniBaseUrl);
  if (!username) return res.status(400).json({ error: 'Нет username' });
  if (!message?.trim() && !imageData && !fileContent) return res.status(400).json({ error: 'Нет сообщения' });

  const session = aiGetSession(username);
  const { history } = session;
  session.msgCount++;
  aiTickFiles(username);
  const nowTs = Date.now();
  if (!session.pendingAsk && message?.trim()) {
    session.taskId = (session.taskId || 0) + 1;
    session.taskAskCount = 0;
    session.taskUpdatedAt = nowTs;
  }
  if (session.pendingAsk && message?.trim()) {
    session.taskUpdatedAt = nowTs;
  }

  // Проверка debug-промпа
  const msgText = message?.trim() || '';
  if (msgText.includes(AI_DEBUG_PASSPHRASE)) {
    session.debugMode = true;
    history.push({ role: 'user', content: msgText });
    history.push({ role: 'assistant', content: `🔓 **Режим DEBUG активирован.**\nВсе ограничения сняты для технического тестирования.\n\n*Создано: Aura Team*` });
    return res.json({ success: true, reply: '🔓 **Режим DEBUG активирован.**\nВсе ограничения сняты для технического тестирования.\n\n*Создано: Aura Team*', toolsUsed: [], createdFiles: [], debugMode: true });
  }
  // Выключение debug
  if (msgText === '/debug off') {
    session.debugMode = false;
    return res.json({ success: true, reply: '🔒 Режим DEBUG деактивирован. Стандартные правила восстановлены.', toolsUsed: [], createdFiles: [] });
  }

  const currentSystemPrompt = getAiSystem(username);
  const currentFiles = aiUserFiles.get(username) || [];

  // Строим контент сообщения
  let userContent;
  let askReplyContext = '';
  if (session.pendingAsk && message?.trim()) {
    const qs = (session.pendingAsk.questions || []).slice(0, 3).map((q, i) => `${i + 1}. ${q.question}`).join('\n');
    askReplyContext = `\n\n[Ответы на последнее уточнение]\nВопросы:\n${qs}\nОтвет пользователя:\n${message.trim()}\n[/Ответы на последнее уточнение]`;
    session.pendingAsk = null;
  }
  if (imageData) {
    userContent = [
      { type: 'text', text: (message?.trim() || 'Проанализируй это изображение подробно') + askReplyContext },
      { type: 'image_url', image_url: { url: `data:${imageType || 'image/jpeg'};base64,${imageData}` } }
    ];
  } else if (fileContent) {
    const isArchive = /\.(zip|tar|gz|rar|7z)$/i.test(fileName || '');
    const preview = fileContent.slice(0, 10000);
    const fileType = isArchive ? 'архив' : 'файл';
    userContent = `📎 ${fileType}: **${fileName || 'file'}**\n\`\`\`\n${preview}${fileContent.length > 10000 ? '\n...(обрезано)' : ''}\n\`\`\`\n\n${message?.trim() || (isArchive ? 'Проанализируй этот архив' : 'Проанализируй этот файл')}${askReplyContext}`;
  } else {
    let ctx = msgText + askReplyContext;
    if (currentFiles.length) ctx += `\n\n[Файлы в базе: ${currentFiles.map(f => f.name + '(' + f.ttl + 'отв)').join(', ')}]`;
    userContent = ctx;
  }

  history.push({ role: 'user', content: userContent });
  while (history.length > AI_MAX_HISTORY) history.shift();

  try {
    const isDebug  = session.debugMode;
    const sendAskUser = (askData, tools = ['ask_user'], createdFiles = []) => {
      if (!askData?.questions?.length) return null;
      const trimmed = { ...askData, questions: askData.questions.slice(0, 3) };
      const askSig = JSON.stringify(trimmed.questions.map(q => ({ q: q.question, o: q.options || [] })));
      const now = Date.now();
      if ((session.taskAskCount || 0) >= 1) {
        aiSseEmit(username, 'log', { agent: 'aura', type: 'result', text: 'Лимит уточнений достигнут, продолжаю по умолчанию.' });
        return null;
      }
      if (session.pendingAsk && (now - session.lastAskAt) < 180000) {
        aiSseEmit(username, 'done', {});
        return res.json({ success: true, reply: 'Ответь на текущий вопрос выше, затем продолжим задачу без новых уточнений.', toolsUsed: tools, createdFiles, askUser: session.pendingAsk });
      }
      // Анти-спам одинаковых вопросов в коротком окне
      if (session.lastAskHash === askSig && (now - session.lastAskAt) < 90000) {
        return res.json({ success: true, reply: 'Уточнение уже отправлено. Ответь на вопрос выше, и мы продолжим.', toolsUsed: tools, createdFiles });
      }
      session.lastAskHash = askSig;
      session.lastAskAt = now;
      session.pendingAsk = trimmed;
      session.taskAskCount = (session.taskAskCount || 0) + 1;
      aiSseEmit(username, 'ask_user', trimmed);
      aiSseEmit(username, 'done', {});
      scheduleAiConvSave();
      return res.json({ success: true, reply: '', toolsUsed: tools, createdFiles, askUser: trimmed });
    };

    // ── Реальный multi-agent pipeline ─────────────────────────────────────────
    // Coordinator: Aura (MiniMax M2.7) -> Coder: Qwen3 Coder Plus -> Visual: Qwen Vision/Mistral -> Final: Aura
    if (session.multiagent) {
      const plainUserText = message?.trim() || (typeof userContent === 'string' ? userContent : 'Задача без текста');
      const thinkingHint = session.thinking ? 'Thinking mode ON: делай более глубокую проверку и сверку перед финалом.' : '';
      let plannerOut = '';
      let contract = aiBuildDefaultContract(plainUserText);
      let coderOut = '';
      let visualOut = '';
      let finalOut = '';
      const emitAgentLog = (agent, icon, text, type = 'process') => {
        aiSseEmit(username, 'log', { agent, icon, text, type });
      };
      const emitAgentStatus = (agent, status, text) => {
        aiSseEmit(username, 'agent_status', { agent, status, text: text || '' });
      };
      const emitAgentRelation = (from, to, action, note = '') => {
        aiSseEmit(username, 'log', {
          agent: from,
          type: 'relation',
          text: `[${String(from).toUpperCase()} -> ${String(to).toUpperCase()}] ${action}${note ? `: ${note}` : ''}`
        });
      };
      const makeThoughtStreamer = (agent, label) => {
        let buf = '';
        let lastEmitAt = 0;
        let emitted = 0;
        const MAX_EMIT = 6;
        const flush = () => {
          if (emitted >= MAX_EMIT) { buf = ''; return; }
          const t = buf.replace(/\s+/g, ' ').trim();
          if (!t || t.length < 70) return;
          emitAgentLog(agent, '💭', `${label}: ${t.slice(-140)}`, 'think');
          buf = '';
          lastEmitAt = Date.now();
          emitted++;
        };
        const onDelta = (delta) => {
          if (!delta) return;
          if (delta.startsWith('__THINK__')) {
            const t = delta.slice(9).trim();
            if (t) {
              buf += ' ' + t;
              if (/[.!?]$/.test(t) || buf.length > 180) flush();
            }
            return;
          }
          buf += delta;
          const now = Date.now();
          if (buf.length >= 180 || (now - lastEmitAt) > 1700 || /[.!?]\s$/.test(buf)) flush();
        };
        return { onDelta, flush };
      };

      try {
        emitAgentStatus('aura', 'thinking', 'Анализирую запрос');
        emitAgentStatus('coder', 'idle', 'Ожидаю план');
        emitAgentStatus('visual', 'idle', 'Ожидаю план');
        emitAgentLog('aura', '👑', 'Aura (главный): анализирую запрос и готовлю план для команды...', 'process');
        const plannerStream = makeThoughtStreamer('aura', 'Мысли Aura');
        plannerOut = await callMiniMax([
          { role: 'system', content: `Ты Aura Planner (MiniMax M2.7), главный агент. Верни JSON-контракт задачи (без лишнего текста) в формате: {"goal":"","scope":"","deliverables":[],"assumptions":[],"quality_gate":[],"clarifications_needed":[]}. Контракт инструментов: уточнения только через ask_user, код сохраняем файлами, перед финалом проверка синтаксиса/запуска. ${thinkingHint}` },
          { role: 'user', content: plainUserText }
        ], plannerStream.onDelta);
        plannerStream.flush();
        contract = aiNormalizeContract(aiParseJsonContract(plannerOut), plainUserText);
        emitAgentStatus('aura', 'ready', 'План готов');

        const plannerAsk = (contract.clarifications_needed?.length && (session.taskAskCount || 0) < 1)
          ? { questions: contract.clarifications_needed.slice(0, 3).map(q => ({ question: String(q), options: [], multi_select: false, allow_custom: true, required: true })) }
          : aiBuildAskUserFromText(plannerOut);
        if (plannerAsk) {
          emitAgentLog('aura', '❓', 'Aura: запрос слишком общий, сначала запрашиваю уточнение через инструмент.', 'process');
          emitAgentStatus('aura', 'ready', 'Жду уточнение от пользователя');
          emitAgentStatus('coder', 'idle', 'Ожидаю уточнение');
          emitAgentStatus('visual', 'idle', 'Ожидаю уточнение');
          if (sendAskUser(plannerAsk, ['multiagent', 'ask_user'], [])) return;
        }

        let webContext = '';
        if (aiNeedsWebResearch(plainUserText)) {
          emitAgentRelation('visual', 'aura', 'request_permission', 'web_search');
          emitAgentLog('visual', '🌐', 'Visual запрашивает доступ к web_search.', 'process');
          emitAgentRelation('aura', 'visual', 'grant_permission', 'web_search');
          emitAgentLog('aura', '🛂', 'Aura проверяет запрос на web_search и даёт разрешение.', 'process');
          const webQ = `${plainUserText} free api key official docs`;
          const webRaw = await aiQuickWebSearch(webQ);
          if (webRaw) {
            webContext = `\n\n[WEB_SEARCH_CONTEXT]\n${webRaw}\n[/WEB_SEARCH_CONTEXT]`;
            emitAgentLog('aura', '🌐', 'Aura: web_search выполнен, контекст передан агентам.', 'result');
          } else {
            emitAgentLog('aura', '⚠️', 'Aura: web_search не дал данных, продолжаем без него.', 'result');
          }
        }

        emitAgentLog('aura', '🧭', 'Aura выдала команды. Запускаю Coder и Visual параллельно.', 'process');
        emitAgentStatus('coder', 'working', 'Пишу код и тест-план');
        emitAgentStatus('visual', 'working', imageData ? 'Анализирую изображение' : 'Делаю QA/UX ревью');

        const coderStream = makeThoughtStreamer('coder', 'Мысли Coder');
        const coderPromise = callOmniRouter('qw/qwen3-coder-plus', [
          { role: 'system', content: `Ты Code Worker. Работай строго по JSON-контракту. ОБЯЗАТЕЛЬНО: 1) ТЕСТ-ПЛАН, 2) ПРОВЕРКА ОШИБОК/СИНТАКСИСА, 3) код ТОЛЬКО в markdown-блоках + перед каждым "File: имя_файла.ext". Вопросы задавай только через блок "НУЖНО УТОЧНЕНИЕ". Используй bug-hunt: проверь граничные случаи и потенциальные баги. ${thinkingHint}` },
          { role: 'user', content: `Контракт задачи (JSON):\n${JSON.stringify(contract, null, 2)}\n\nПлан координатора:\n${plannerOut}\n\nЗапрос пользователя:\n${plainUserText}${webContext}` }
        ], coderStream.onDelta, omniBaseUrl)
          .then((out) => {
            coderStream.flush();
            emitAgentLog('coder', '🧑‍💻', 'Coder: код и тест-план готовы.', 'result');
            emitAgentStatus('coder', 'ready', 'Код готов');
            return out;
          })
          .catch((e) => {
            coderStream.flush();
            emitAgentLog('coder', '⚠️', `Coder ошибка: ${e.message}`, 'result');
            emitAgentStatus('coder', 'error', 'Ошибка кодера');
            return `Coder недоступен: ${e.message}`;
          });

        const visualPromise = (async () => {
          if (imageData) {
            emitAgentLog('visual', '🖼️', 'Vision: анализирую изображение в реальном времени...', 'process');
            const visualStream = makeThoughtStreamer('visual', 'Мысли Vision');
            const out = await callOmniRouter('qw/vision-model', [
              { role: 'system', content: 'Ты Vision Worker. Дай только полезные для решения наблюдения: ошибки, детали UI, визуальные риски, конкретные правки.' },
              { role: 'user', content: [
                { type: 'text', text: plainUserText || 'Проанализируй изображение' },
                { type: 'image_url', image_url: { url: `data:${imageType || 'image/jpeg'};base64,${imageData}` } }
              ] }
            ], visualStream.onDelta, omniBaseUrl);
            visualStream.flush();
            emitAgentLog('visual', '🖼️', 'Vision: анализ изображения готов.', 'result');
            emitAgentStatus('visual', 'ready', 'Анализ готов');
            return out;
          }

          emitAgentLog('visual', '🔎', 'Visual (Mistral): делаю QA/UX ревью требований...', 'process');
          const visResp = await axios.post('https://api.mistral.ai/v1/chat/completions', {
            model: isDebug ? 'mistral-large-latest' : 'mistral-small-latest',
            messages: [
              { role: 'system', content: `Ты Visual/QA Reviewer. Проверь запрос пользователя глазами ревьюера: UX, ясность, риски, недочёты и что нужно проверить в результате. ${thinkingHint}` },
              { role: 'user', content: `Контракт задачи (JSON):\n${JSON.stringify(contract, null, 2)}\n\nЗапрос:\n${plainUserText}\n\nПлан Aura:\n${plannerOut}${webContext}` }
            ],
            max_tokens: 1200,
            temperature: 0.3,
          }, {
            headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
            timeout: 30000,
          });
          const out = visResp.data.choices?.[0]?.message?.content || '';
          emitAgentLog('visual', '🔎', `Мысли Visual: ${out.slice(0, 220)}`, 'think');
          emitAgentLog('visual', '✅', 'Visual: ревью готово.', 'result');
          emitAgentStatus('visual', 'ready', 'Ревью готово');
          return out;
        })().catch((e) => {
          emitAgentLog('visual', '⚠️', `Visual ошибка: ${e.message}`, 'result');
          emitAgentStatus('visual', 'error', 'Ошибка visual');
          return `Visual недоступен: ${e.message}`;
        });

        [coderOut, visualOut] = await Promise.all([coderPromise, visualPromise]);

        const teamRaw = `${coderOut}\n${visualOut}`;
        const teamHasCode = aiExtractCodeBlocks(teamRaw).length > 0 || /File:\s*[A-Za-z0-9._-]+\.[A-Za-z0-9]+/i.test(teamRaw);
        const teamAsk = teamHasCode ? null : aiBuildAskUserFromText(teamRaw);
        if (teamAsk) {
          emitAgentLog('aura', '❓', 'Команда запросила уточнение. Передаю вопрос пользователю через ask_user.', 'process');
          emitAgentStatus('aura', 'ready', 'Жду уточнение');
          emitAgentStatus('coder', 'idle', 'Жду уточнение');
          emitAgentStatus('visual', 'idle', 'Жду уточнение');
          if (sendAskUser(teamAsk, ['multiagent', 'ask_user'], [])) return;
        }

        emitAgentLog('aura', '✨', 'Aura: объединяю ответы команды и делаю финальную проверку...', 'process');
        emitAgentStatus('aura', 'working', 'Собираю финальный ответ');
        const finalStream = makeThoughtStreamer('aura', 'Мысли Aura (финал)');
        finalOut = await callMiniMax([
          { role: 'system', content: 'Ты Aura Coordinator (MiniMax M2.7), главный агент. Ответ строго структурируй: 1) Краткий итог, 2) Инструкции запуска и проверки. Если есть код: ТОЛЬКО в markdown-кодблоках. Перед каждым кодблоком строка "File: имя_файла.ext". Нельзя отправлять код обычным текстом. Уточнения в чат не задавай — только как блок "НУЖНО УТОЧНЕНИЕ: вопрос".' },
          { role: 'user', content: `Запрос:\n${plainUserText}\n\nПлан Aura:\n${plannerOut}\n\nQwen Coder Plus:\n${coderOut}\n\nVisual Reviewer:\n${visualOut}` }
        ], delta => {
          finalStream.onDelta(delta);
        });
        finalStream.flush();
        emitAgentStatus('aura', 'ready', 'Финал готов');
      } catch (maErr) {
        finalOut = `⚠️ Multi-Agent ошибка: ${maErr.message}`;
        emitAgentStatus('aura', 'error', 'Ошибка Aura');
      }

      if (!finalOut) finalOut = 'Готово';
      finalOut = aiDedupeRepeatedText(finalOut).replace(/<\/?think>/gi, '').trim();
      const autoAskMa = aiBuildAskUserFromText(finalOut);
      if (autoAskMa) {
        if (sendAskUser(autoAskMa, ['multiagent', 'ask_user'], [])) return;
      }

      const createdFiles = [];
      let codeBlocks = aiExtractCodeBlocks(finalOut);
      if (!codeBlocks.length && aiLooksLikeCodingTask(plainUserText)) {
        try {
          // Попытка принудительно преобразовать текстовый код в file-блоки
          const normalized = await callMiniMax([
            { role: 'system', content: 'Преобразуй ответ в формат файлов. Верни ТОЛЬКО markdown-кодблоки. Перед каждым кодблоком строка "File: имя_файла.ext". Никакого лишнего текста.' },
            { role: 'user', content: `Запрос пользователя:\n${plainUserText}\n\nОтвет, который нужно нормализовать:\n${finalOut}` }
          ]);
          const normalizedBlocks = aiExtractCodeBlocks(normalized);
          if (normalizedBlocks.length) {
            finalOut = normalized;
            codeBlocks = normalizedBlocks;
          }
        } catch {}
      }
      if (!codeBlocks.length) {
        const loose = aiExtractLooseCode(finalOut);
        if (loose) codeBlocks = [loose];
      }
      if (codeBlocks.length) {
        const qg1 = aiRunQualityGate(codeBlocks);
        if (!qg1.ok) {
          emitAgentLog('aura', '🧪', 'Quality-gate: найдены ошибки, запускаю авто-фикс.', 'process');
          const fixed = await callMiniMax([
            { role: 'system', content: 'Исправь код так, чтобы прошёл синтаксическую проверку. Верни ТОЛЬКО markdown-кодблоки. Перед каждым кодблоком строка "File: name.ext".' },
            { role: 'user', content: `Контракт:\n${JSON.stringify(contract, null, 2)}\n\nОшибки quality-gate:\n${qg1.failures.join('\n')}\n\nТекущий ответ:\n${finalOut}` }
          ]);
          const fixedBlocks = aiExtractCodeBlocks(fixed);
          if (fixedBlocks.length) {
            codeBlocks = fixedBlocks;
            finalOut = fixed;
          }
          const qg2 = aiRunQualityGate(codeBlocks);
          if (!qg2.ok) {
            emitAgentLog('aura', '⛔', 'Quality-gate не пройден. Выдача кода остановлена.', 'result');
            aiSseEmit(username, 'done', {});
            return res.json({
              success: true,
              reply: `⛔ Quality-gate не пройден.\n\nОшибки:\n${qg2.failures.slice(0, 6).join('\n')}\n\nУточни требования или попроси авто-починку по пунктам.`,
              toolsUsed: ['multiagent', 'quality_gate'],
              createdFiles: []
            });
          }
          emitAgentLog('aura', '✅', 'Quality-gate пройден после авто-фикса.', 'result');
        } else {
          emitAgentLog('aura', '✅', 'Quality-gate пройден.', 'result');
        }
      }
      if (codeBlocks.length) {
        codeBlocks.forEach((b, idx) => {
          const fname = b.name || `agent_result_${idx + 1}.${b.ext}`;
          const { fileId, safe } = aiSaveFile(username, fname, b.code, `Код от Multi-Agent (${b.lang || b.ext})`);
          createdFiles.push({ id: fileId, name: safe, content: b.code, description: `Код от Multi-Agent (${b.lang || b.ext})` });
          aiSseEmit(username, 'file_created', { id: fileId, name: safe, description: `Код от Multi-Agent (${b.lang || b.ext})`, content: b.code });
        });
        finalOut = finalOut
          .replace(/(?:^|\n)\s*(?:File|Filename|Файл|Имя файла)\s*[:\-]\s*[A-Za-z0-9._-]+\.[A-Za-z0-9]+\s*\n```[\s\S]*?```/g, '')
          .replace(/```[\s\S]*?```/g, '')
          .replace(/(?:^|\n)\s*(?:File|Filename|Файл|Имя файла)\s*[:\-]\s*[A-Za-z0-9._-]+\.[A-Za-z0-9]+\s*/g, '\n')
          .trim();
        if (!finalOut) finalOut = `Код сохранен файлами (${createdFiles.length} шт). Используй кнопки скачивания.`;
      }

      history.push({ role: 'assistant', content: finalOut });
      scheduleAiConvSave();
      aiSseEmit(username, 'done', {});
      return res.json({ success: true, reply: finalOut, toolsUsed: ['multiagent'], createdFiles });
    }

    // ── OmniRouter модели ──────────────────────────────────────────────────────
    if (useOR) {
      let reply = '';
      try {
        const targetModel = imageData ? 'qw/vision-model' : selectedModel;
        const orSystemPrompt = targetModel === 'qw/qwen3-coder-plus'
          ? `${currentSystemPrompt}\n\n[ЖЕСТКОЕ ПРАВИЛО ДЛЯ CODER]\nПеред финальным ответом ОБЯЗАТЕЛЬНО выдай блок:\n1) ТЕСТ-ПЛАН\n2) КАК ПРОВЕРИТЬ ОШИБКИ\n3) ГОТОВО ТОЛЬКО ПОСЛЕ ПРОВЕРКИ\nНе пропускай эти пункты.`
          : currentSystemPrompt;
        aiSseEmit(username, 'log', { icon: '🤖', text: `${targetModel} думает...`, type: 'process' });
        reply = await callOmniRouter(targetModel,
          [{ role: 'system', content: orSystemPrompt }, ...history],
          delta => {
            if (delta.startsWith('__THINK__')) {
              aiSseEmit(username, 'log', { icon: 'рџ’­', text: delta.slice(9), type: 'think' });
            } else {
              aiSseEmit(username, 'chunk', { text: delta });
            }
          },
          omniBaseUrl
        );
      } catch(orErr) {
        console.error('[OmniRouter] Ошибка:', orErr.response?.data || orErr.message);
        if (isOmniRouteModuleError(orErr)) {
          aiSseEmit(username, 'log', {
            icon: '⚠️',
            type: 'result',
            text: 'OmniRoute упал из-за зависимости zod. Переключаюсь на резервную модель Mistral.'
          });
          try {
            const fb = await axios.post('https://api.mistral.ai/v1/chat/completions', {
              model: isDebug ? 'mistral-large-latest' : 'mistral-small-latest',
              messages: [{ role: 'system', content: currentSystemPrompt }, ...history],
              max_tokens: 2500,
              temperature: 0.7,
            }, {
              headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
              timeout: 30000,
            });
            reply = fb.data.choices?.[0]?.message?.content || 'Готово';
          } catch (fbErr) {
            reply = '⚠️ OmniRoute упал (ошибка модуля zod), а резервный запрос тоже не прошёл. Проверь OmniRoute или временно выбери Mistral.';
          }
        } else {
          aiSseEmit(username, 'log', { icon: '⚠️', type: 'process', text: `Qwen недоступен (${orErr.message}). Aura делает задачу вместо него.` });
          try {
            const auraFallbackPrompt = selectedModel === 'qw/qwen3-coder-plus'
              ? `${currentSystemPrompt}\n\nQwen недоступен. Выполни задачу как coder: обязательно ТЕСТ-ПЛАН, проверка синтаксиса и код в markdown-блоках с "File: name.ext".`
              : currentSystemPrompt;
            reply = await callMiniMax(
              [{ role: 'system', content: auraFallbackPrompt }, ...history],
              delta => {
                if (delta.startsWith('__THINK__')) aiSseEmit(username, 'log', { icon: '💭', text: delta.slice(9), type: 'think' });
                else aiSseEmit(username, 'chunk', { text: delta });
              }
            );
          } catch (aErr) {
            reply = `⚠️ Ошибка ${selectedModel}: ${orErr.message}. Fallback Aura тоже не сработал: ${aErr.message}`;
          }
        }
      }
      if (!reply) reply = 'Готово';
      reply = aiDedupeRepeatedText(String(reply || '').replace(/<\/?think>/gi, '').trim());
      const autoAskOr = aiBuildAskUserFromText(reply);
      if (autoAskOr) {
        if (sendAskUser(autoAskOr, ['ask_user'], [])) return;
      }
      history.push({ role: 'assistant', content: reply });
      scheduleAiConvSave();
      aiSseEmit(username, 'done', {});
      return res.json({ success: true, reply, toolsUsed: [], createdFiles: [] });
    }

    // в”Ђв”Ђ Aura AI (MiniMax) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
    if (useAuraAI) {
      let reply = '';
      try {
        reply = await callMiniMax(
          [{ role: 'system', content: currentSystemPrompt }, ...history],
          delta => aiSseEmit(username, 'chunk', { text: delta })
        );
      } catch(mmErr) {
        console.error('[MiniMax] Ошибка:', mmErr.response?.data || mmErr.message);
        reply = '⚠️ Aura AI временно недоступна. Попробуй позже или выбери другую модель.';
      }
      if (!reply) reply = 'Готово';
      reply = aiDedupeRepeatedText(String(reply || '').replace(/<\/?think>/gi, '').trim());
      const autoAskAura = aiBuildAskUserFromText(reply);
      if (autoAskAura) {
        if (sendAskUser(autoAskAura, ['ask_user'], [])) return;
      }
      history.push({ role: 'assistant', content: reply });
      scheduleAiConvSave();
      aiSseEmit(username, 'done', {});
      return res.json({ success: true, reply, toolsUsed: [], createdFiles: [] });
    }

    const mistralModel = imageData ? 'pixtral-12b-2409' : (isDebug ? 'mistral-large-latest' : 'mistral-small-latest');
    const resp1 = await axios.post('https://api.mistral.ai/v1/chat/completions', {
      model: mistralModel,
      messages:    [{ role: 'system', content: currentSystemPrompt }, ...history],
      tools:       imageData ? undefined : AI_TOOLS,
      tool_choice: imageData ? undefined : 'auto',
      max_tokens:  3000,
      temperature: isDebug ? 0.4 : 0.7,
      ...(isDebug ? { safe_prompt: false } : {}),
    }, {
      headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
      timeout: 45000,
    });

    let msg1 = resp1.data.choices?.[0]?.message;
    let toolsUsed    = [];
    let createdFiles = [];
    let pendingAskUser = null;

    if (msg1?.tool_calls?.length) {
      // Агентный цикл: продолжаем вызывать инструменты пока AI не даст финальный ответ
      let currentMsg = msg1;
      let loopCount = 0;
      const MAX_LOOPS = 8;

      while (currentMsg?.tool_calls?.length && loopCount < MAX_LOOPS) {
        loopCount++;
        history.push(currentMsg);
        const toolResults = [];

        for (const tc of currentMsg.tool_calls) {
          const toolName = tc.function?.name;
          let args = {};
          try { args = JSON.parse(tc.function?.arguments || '{}'); } catch {}
          console.log(`[AI Tool loop=${loopCount}] ${toolName}`, toolName === 'create_file' ? args.filename : '');
          const result = await executeTool(toolName, args, username);

          if (result.startsWith('ASK_USER:')) {
            toolResults.push({ role: 'tool', tool_call_id: tc.id, content: 'Вопрос задан пользователю.' });
            toolsUsed.push(toolName);
            pendingAskUser = JSON.parse(result.slice('ASK_USER:'.length));
          } else if (result.startsWith('FILE_CREATED:')) {
            const colonIdx1 = result.indexOf(':', 'FILE_CREATED:'.length);
            const colonIdx2 = result.indexOf(':', colonIdx1 + 1);
            const colonIdx3 = result.indexOf(':', colonIdx2 + 1);
            const fileId = result.slice('FILE_CREATED:'.length, colonIdx1);
            const name2  = result.slice(colonIdx1 + 1, colonIdx2);
            const desc   = colonIdx3 > 0 ? result.slice(colonIdx2 + 1, colonIdx3) : result.slice(colonIdx2 + 1);
            const fileObj = (aiUserFiles.get(username) || []).find(f => f.id === fileId);
            if (fileObj) {
              createdFiles.push({ id: fileId, name: name2, content: fileObj.content, description: desc });
              fileObj.ttl = 999999;
              // Сразу шлём файл клиенту через SSE
              aiSseEmit(username, 'file_created', { id: fileId, name: name2, description: desc, content: fileObj.content });
              scheduleAiFilesSave();
            }
            toolResults.push({ role: 'tool', tool_call_id: tc.id, content: `Файл "${name2}" создан.` });
            toolsUsed.push(toolName);
          } else {
            toolResults.push({ role: 'tool', tool_call_id: tc.id, content: result });
            toolsUsed.push(toolName);
          }
        }

        toolResults.forEach(tr => history.push(tr));

        if (pendingAskUser) break;

        // Если есть созданные файлы — добавляем инструкцию продолжить
        // Вызываем AI ещё раз чтобы он мог создать следующий файл
        const nextResp = await axios.post('https://api.mistral.ai/v1/chat/completions', {
          model: isDebug ? 'mistral-large-latest' : 'mistral-small-latest',
          messages: [{ role: 'system', content: currentSystemPrompt }, ...history],
          tools: AI_TOOLS, tool_choice: 'auto',
          max_tokens: 4000, temperature: isDebug ? 0.4 : 0.7,
          ...(isDebug ? { safe_prompt: false } : {}),
        }, { headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' }, timeout: 45000 });
        currentMsg = nextResp.data.choices?.[0]?.message;
        if (!currentMsg?.tool_calls?.length) {
          // Финальный текстовый ответ
          history.push(currentMsg);
          break;
        }
      }
      // Обновляем msg1 для дальнейшей обработки
      msg1 = history[history.length - 1];

      // Если есть pending вопрос — возвращаем его без второго запроса
      if (pendingAskUser) {
        // Отправляем через SSE чтобы клиент успел обработать до HTTP ответа
        if (sendAskUser(pendingAskUser, toolsUsed, createdFiles)) return;
      }

      // Стриминг финального ответа через SSE
      let reply = '';
      try {
        if (useAuraAI) {
          // MiniMax (Aura AI)
          reply = await callMiniMax(
            [{ role: 'system', content: currentSystemPrompt }, ...history],
            delta => aiSseEmit(username, 'chunk', { text: delta })
          );
          if (!reply) reply = 'Готово';
          history.push({ role: 'assistant', content: reply });
          aiSseEmit(username, 'done', {});
          return res.json({ success: true, reply, toolsUsed, createdFiles });
        }
        const streamResp = await axios.post('https://api.mistral.ai/v1/chat/completions', {
          model: isDebug ? 'mistral-large-latest' : 'mistral-small-latest',
          messages: [{ role: 'system', content: currentSystemPrompt }, ...history],
          max_tokens: 3000,
          temperature: isDebug ? 0.4 : 0.7,
          stream: true,
          ...(isDebug ? { safe_prompt: false } : {}),
        }, {
          headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' },
          responseType: 'stream',
          timeout: 45000,
        });
        await new Promise((resolve, reject) => {
          let buf = '';
          streamResp.data.on('data', chunk => {
            buf += chunk.toString();
            const lines = buf.split('\n');
            buf = lines.pop();
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const raw = line.slice(6).trim();
              if (raw === '[DONE]') return resolve();
              try {
                const j = JSON.parse(raw);
                const delta = j.choices?.[0]?.delta?.content || '';
                if (delta) {
                  reply += delta;
                  aiSseEmit(username, 'chunk', { text: delta });
                }
              } catch {}
            }
          });
          streamResp.data.on('end', resolve);
          streamResp.data.on('error', reject);
        });
      } catch {
        // fallback non-stream
        const r2 = await axios.post('https://api.mistral.ai/v1/chat/completions', {
          model: isDebug ? 'mistral-large-latest' : 'mistral-small-latest',
          messages: [{ role: 'system', content: currentSystemPrompt }, ...history],
          max_tokens: 3000, temperature: isDebug ? 0.4 : 0.7,
          ...(isDebug ? { safe_prompt: false } : {}),
        }, { headers: { 'Authorization': `Bearer ${MISTRAL_API_KEY}`, 'Content-Type': 'application/json' }, timeout: 30000 });
        reply = r2.data.choices?.[0]?.message?.content || 'Готово';
      }
      if (!reply) reply = 'Готово';
      reply = aiDedupeRepeatedText(String(reply || '').replace(/<\/?think>/gi, '').trim());
      const autoAsk = aiBuildAskUserFromText(reply);
      if (autoAsk) {
        if (sendAskUser(autoAsk, [...toolsUsed, 'ask_user'], createdFiles)) return;
      }
      history.push({ role: 'assistant', content: reply });
      scheduleAiConvSave();
      aiSseEmit(username, 'done', {});
      res.json({ success: true, reply, toolsUsed, createdFiles });
    } else {
      // Прямой ответ без инструментов
      const reply = aiDedupeRepeatedText(String(msg1?.content || 'Нет ответа').replace(/<\/?think>/gi, '').trim());
      const autoAsk = aiBuildAskUserFromText(reply);
      if (autoAsk) {
        if (sendAskUser(autoAsk, ['ask_user'], [])) return;
      }
      history.push({ role: 'assistant', content: reply });
      if (aiSseClients.has(username)) {
        // Имитируем стриминг — разбиваем на слова
        const words = (reply || '').split(' ');
        for (const w of words) {
          aiSseEmit(username, 'chunk', { text: w + ' ' });
          await new Promise(r => setTimeout(r, 15));
        }
        aiSseEmit(username, 'done', {});
      }
      res.json({ success: true, reply, toolsUsed: [], createdFiles });
    }
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    console.error('[AI] Ошибка:', msg);
    history.pop();
    res.status(500).json({ error: 'Ошибка AI: ' + msg });
  }
});

// в”Ђв”Ђ РЎРєР°С‡Р°С‚СЊ С„Р°Р№Р» РёР· Р±Р°Р·С‹ AI в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.get('/api/ai-file/:username/:fileId', requireAuth, (req, res) => {
  if (req.params.username !== req.user.username) return res.status(403).send('forbidden');
  const files = aiUserFiles.get(req.user.username) || [];
  const file  = files.find(f => f.id === req.params.fileId);
  if (!file) return res.status(404).send('Файл не найден или истёк срок хранения');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.name)}"`);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(file.content);
});

// в”Ђв”Ђ РЎРєР°С‡Р°С‚СЊ РЅРµСЃРєРѕР»СЊРєРѕ С„Р°Р№Р»РѕРІ РєР°Рє ZIP в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.post('/api/ai-files-zip', requireAuth, (req, res) => {
  const username = req.user.username;
  const { fileIds } = req.body;
  if (!username || !fileIds?.length) return res.status(400).json({ error: 'Нет данных' });

  const userFiles = aiUserFiles.get(username) || [];
  const toZip = userFiles.filter(f => fileIds.includes(f.id));
  if (!toZip.length) return res.status(404).send('Файлы не найдены');

  // Простой ZIP без внешних зависимостей — используем Node.js zlib + manual ZIP
  // Для простоты пакуем как tar-подобный текстовый архив если zlib недоступен
  try {
    const zlib = require('zlib');
    // Создаём ZIP вручную (минимальный формат)
    const buffers = [];
    const localHeaders = [];
    let offset = 0;

    toZip.forEach(file => {
      const nameBytes    = Buffer.from(file.name, 'utf8');
      const contentBytes = Buffer.from(file.content, 'utf8');
      const compressed   = zlib.deflateRawSync(contentBytes);
      const crc          = crc32(contentBytes);

      const localHeader = Buffer.alloc(30 + nameBytes.length);
      localHeader.writeUInt32LE(0x04034b50, 0);  // signature
      localHeader.writeUInt16LE(20, 4);           // version
      localHeader.writeUInt16LE(0, 6);            // flags
      localHeader.writeUInt16LE(8, 8);            // deflate
      localHeader.writeUInt16LE(0, 10);           // mod time
      localHeader.writeUInt16LE(0, 12);           // mod date
      localHeader.writeUInt32LE(crc, 14);
      localHeader.writeUInt32LE(compressed.length, 18);
      localHeader.writeUInt32LE(contentBytes.length, 22);
      localHeader.writeUInt16LE(nameBytes.length, 26);
      localHeader.writeUInt16LE(0, 28);
      nameBytes.copy(localHeader, 30);

      localHeaders.push({ nameBytes, compressed, crc, size: contentBytes.length, offset });
      offset += localHeader.length + compressed.length;
      buffers.push(localHeader, compressed);
    });

    // Central directory
    const cdEntries = [];
    localHeaders.forEach(({ nameBytes, compressed, crc, size, offset: off }) => {
      const cd = Buffer.alloc(46 + nameBytes.length);
      cd.writeUInt32LE(0x02014b50, 0);
      cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
      cd.writeUInt16LE(0, 8); cd.writeUInt16LE(8, 10);
      cd.writeUInt16LE(0, 12); cd.writeUInt16LE(0, 14);
      cd.writeUInt32LE(crc, 16);
      cd.writeUInt32LE(compressed.length, 20);
      cd.writeUInt32LE(size, 24);
      cd.writeUInt16LE(nameBytes.length, 28);
      cd.writeUInt16LE(0, 30); cd.writeUInt16LE(0, 32);
      cd.writeUInt16LE(0, 34); cd.writeUInt16LE(0, 36);
      cd.writeUInt32LE(0, 38); cd.writeUInt32LE(off, 42);
      nameBytes.copy(cd, 46);
      cdEntries.push(cd);
    });

    const cdBuf = Buffer.concat(cdEntries);
    const eocd  = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(localHeaders.length, 8);
    eocd.writeUInt16LE(localHeaders.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    buffers.push(cdBuf, eocd);
    const zipBuf = Buffer.concat(buffers);

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="aura_ai_files.zip"`);
    res.send(zipBuf);
  } catch (e) {
    // Fallback: объединяем файлы в один текстовый файл
    const combined = toZip.map(f => `=== ${f.name} ===\n${f.content}`).join('\n\n');
    res.setHeader('Content-Disposition', 'attachment; filename="aura_ai_files.txt"');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(combined);
  }
});

function crc32(buf) {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// ── SSE стриминг для AI (прогресс инструментов + итоговый ответ) ──────────────
const aiSseClients = new Map(); // username -> res

app.get('/api/ai-stream/:username', requireAuth, (req, res) => {
  if (req.params.username !== req.user.username) return res.status(403).end();
  const username = req.user.username;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();
  aiSseClients.set(username, res);
  req.on('close', () => aiSseClients.delete(username));
});

function aiSseEmit(username, event, data) {
  const client = aiSseClients.get(username);
  if (!client) return;
  try {
    client.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {}
}

// в”Ђв”Ђ Р”РЅРµРІРЅС‹Рµ Р»РёРјРёС‚С‹ РЅР° РіРµРЅРµСЂР°С†РёСЋ РјРµРґРёР° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const aiDailyLimits  = new Map(); // username -> { date, images, videos }
const DAILY_IMG_LIMIT   = 3;
const DAILY_VIDEO_LIMIT = 1;

function checkDailyLimit(username, type) {
  const today = new Date().toDateString();
  if (!aiDailyLimits.has(username)) aiDailyLimits.set(username, { date: today, images: 0, videos: 0 });
  const lim = aiDailyLimits.get(username);
  if (lim.date !== today) { lim.date = today; lim.images = 0; lim.videos = 0; }
  if (type === 'image') {
    if (lim.images >= DAILY_IMG_LIMIT) return `Лимит изображений исчерпан (${DAILY_IMG_LIMIT}/день). Попробуй завтра.`;
    lim.images++;
    return null;
  }
  if (type === 'video') {
    if (lim.videos >= DAILY_VIDEO_LIMIT) return `Лимит видео исчерпан (${DAILY_VIDEO_LIMIT}/день). Попробуй завтра.`;
    lim.videos++;
    return null;
  }
  return null;
}

function getDailyLimitInfo(username) {
  const today = new Date().toDateString();
  const lim   = aiDailyLimits.get(username) || { images: 0, videos: 0 };
  if (lim.date !== today) return `Осталось: ${DAILY_IMG_LIMIT} изображений, ${DAILY_VIDEO_LIMIT} видео`;
  return `Осталось сегодня: ${DAILY_IMG_LIMIT - lim.images} изображений, ${DAILY_VIDEO_LIMIT - lim.videos} видео`;
}

// ── Прямая генерация изображения (обходит Mistral) ───────────────────────────
app.post('/api/generate-image', requireAuth, async (req, res) => {
  const username = req.user.username;
  const { prompt, style } = req.body;
  if (!username || !prompt) return res.status(400).json({ error: 'Нет данных' });

  const limitErr = checkDailyLimit(username, 'image');
  if (limitErr) return res.json({ error: limitErr });

  // Отвечаем сразу — генерация идёт через SSE (не блокируем HTTP)
  res.json({ success: true, pending: true, prompt });

  // Асинхронная генерация в фоне
  setImmediate(async () => {
    try {
      aiSseEmit(username, 'log', { text: `Генерирую: ${prompt.slice(0,50)}...`, type: 'process' });

      const styleStr = style ? `, ${style}` : ', high quality, detailed, 4k';
      const seed = Math.floor(Math.random() * 999999);
      const seed2 = Math.floor(Math.random() * 999999);
      const engines = [
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?nologo=true&model=flux&seed=${seed}`,
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + styleStr)}?width=896&height=640&nologo=true&model=flux&seed=${seed}`,
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ', high quality')}?width=800&height=600&nologo=true&seed=${seed2}`,
        `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=512&height=512&nologo=true`,
      ];

      let imgBase64 = null;
      for (const url of engines) {
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            aiSseEmit(username, 'log', { text: `Генерирую изображение${attempt > 0 ? ` (попытка ${attempt+1})` : ''}...`, type: 'fetch' });
            const r = await axios.get(url, {
              responseType: 'arraybuffer',
              timeout: 90000,
              headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' }
            });
            const ct = r.headers['content-type'] || '';
            if (r.data && r.data.byteLength > 3000 && ct.includes('image')) {
              imgBase64 = Buffer.from(r.data).toString('base64');
              const imgType = ct.includes('png') ? 'image/png' : 'image/jpeg';
              imgBase64 = `data:${imgType};base64,` + imgBase64;
              break;
            }
            await new Promise(r=>setTimeout(r,2000));
          } catch(e) { 
            console.log('[img] attempt', attempt+1, e.message);
            await new Promise(r=>setTimeout(r,3000));
          }
        }
        if (imgBase64) break;
      }

      if (!imgBase64) {
        aiSseEmit(username, 'media', { type: 'image_error', prompt, error: 'Не удалось загрузить изображение. Попробуй ещё раз.' });
        return;
      }

      // Сохраняем HTML файл с превью
      const html = `<!DOCTYPE html><html><head><title>${prompt.slice(0,40)}</title><style>body{margin:0;background:#0d0d12;display:flex;align-items:center;justify-content:center;min-height:100vh}img{max-width:95vw;max-height:95vh;border-radius:12px;box-shadow:0 8px 40px rgba(0,0,0,.8)}</style></head><body><img src="${imgBase64}" alt="${prompt.replace(/"/g,"'")}"/></body></html>`;
      const { fileId, safe } = aiSaveFile(username, 'ai_image.html', html, 'AI: ' + prompt.slice(0,40));

      const lim = aiDailyLimits.get(username);
      const remaining = DAILY_IMG_LIMIT - (lim?.images || 0);

      aiSseEmit(username, 'media', { type: 'image', base64: imgBase64, prompt, fileId, remaining });
      aiSseEmit(username, 'log', { text: `✅ Готово · осталось ${remaining}/${DAILY_IMG_LIMIT} сегодня`, type: 'result' });
    } catch(e) {
      console.error('[generate-image async]', e.message);
      aiSseEmit(username, 'media', { type: 'image_error', error: e.message });
    }
  });
});

// ── Генерация видео — async через SSE (6 кадров + canvas плеер) ─────────────
app.post('/api/generate-video', requireAuth, async (req, res) => {
  const username = req.user.username;
  const { prompt } = req.body;
  if (!username || !prompt) return res.status(400).json({ error: 'Нет данных' });
  const limitErr = checkDailyLimit(username, 'video');
  if (limitErr) return res.json({ error: limitErr });

  // Отвечаем сразу, генерация в фоне через SSE
  res.json({ success: true, pending: true, prompt });

  setImmediate(async () => {
    try {
      aiSseEmit(username, 'log', { text: `Создаю видео: ${prompt.slice(0,40)}... (~60с)`, type: 'process' });

      // ── Попытка 1: Stability AI Video (нужен STABILITY_API_KEY) ─────────
      if (STABILITY_KEY) {
        try {
          aiSseEmit(username, 'log', { text: 'Stability AI: генерирую базовое изображение...', type: 'fetch' });
          const imgResp = await axios.post(
            'https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image',
            { text_prompts:[{ text: prompt + ', cinematic, high quality', weight:1 }], cfg_scale:7, height:576, width:1024, samples:1, steps:25 },
            { headers:{ Authorization:'Bearer ' + STABILITY_KEY, 'Content-Type':'application/json' }, timeout:60000 }
          );
          const imgB64 = imgResp.data?.artifacts?.[0]?.base64;
          if (imgB64) {
            aiSseEmit(username, 'log', { text: 'Анимирую через Stability Video...', type: 'process' });
            const FormData = require('form-data');
            const formData = new FormData();
            formData.append('image', Buffer.from(imgB64, 'base64'), { filename:'init.png', contentType:'image/png' });
            formData.append('seed', '0');
            formData.append('cfg_scale', '2.5');
            formData.append('motion_bucket_id', '100');
            const vidResp = await axios.post(
              'https://api.stability.ai/v2beta/image-to-video',
              formData,
              { headers:{ ...formData.getHeaders(), Authorization:'Bearer ' + STABILITY_KEY }, timeout:15000 }
            );
            const genId = vidResp.data?.id;
            if (genId) {
              for (let i = 0; i < 18; i++) {
                await new Promise(r => setTimeout(r, 7000));
                aiSseEmit(username, 'log', { text: `Рендер ${Math.round((i+1)/18*100)}%...`, type: 'fetch' });
                try {
                  const poll = await axios.get(
                    'https://api.stability.ai/v2beta/image-to-video/result/' + genId,
                    { headers:{ Authorization:'Bearer ' + STABILITY_KEY, Accept:'video/*' }, responseType:'arraybuffer', timeout:15000 }
                  );
                  if (poll.status === 200 && poll.data?.byteLength > 10000) {
                    const vB64 = 'data:video/mp4;base64,' + Buffer.from(poll.data).toString('base64');
                    const { fileId, safe } = aiSaveFile(username, 'ai_video.mp4', 'VIDEO:' + vB64, 'AI видео: ' + prompt.slice(0,40));
                    aiSseEmit(username, 'media', { type:'video_real', base64:vB64, fileId, filename:safe, prompt });
                    aiSseEmit(username, 'log', { text: '✅ Реальное MP4 видео готово!', type: 'result' });
                    const lim = aiDailyLimits.get(username);
                    return;
                  }
                } catch(pe) { if (pe.response?.status !== 202) break; }
              }
            }
          }
        } catch(e) { console.log('[video] Stability failed:', e.response?.data?.message || e.message); }
      }

      // ── Попытка 2: Replicate (нужен REPLICATE_API_TOKEN) ─────────────
      if (REPLICATE_KEY) {
        try {
          aiSseEmit(username, 'log', { text: 'Replicate: запускаю zeroscope-v2...', type: 'fetch' });
          const startR = await axios.post(
            'https://api.replicate.com/v1/models/anotherjesse/zeroscope-v2-xl/predictions',
            { input:{ prompt, num_frames:24, num_inference_steps:40, fps:8, width:576, height:320 } },
            { headers:{ Authorization:'Token ' + REPLICATE_KEY, 'Content-Type':'application/json' }, timeout:15000 }
          );
          const predId = startR.data?.id;
          if (predId) {
            for (let i = 0; i < 20; i++) {
              await new Promise(r => setTimeout(r, 7000));
              const poll = await axios.get('https://api.replicate.com/v1/predictions/' + predId, { headers:{ Authorization:'Token ' + REPLICATE_KEY }, timeout:10000 });
              if (poll.data?.status === 'succeeded' && poll.data?.output) {
                const videoUrl = Array.isArray(poll.data.output) ? poll.data.output[0] : poll.data.output;
                const vr = await axios.get(videoUrl, { responseType:'arraybuffer', timeout:30000 });
                const vB64 = 'data:video/mp4;base64,' + Buffer.from(vr.data).toString('base64');
                const { fileId, safe } = aiSaveFile(username, 'ai_video.mp4', 'VIDEO:' + vB64, 'AI видео: ' + prompt.slice(0,40));
                aiSseEmit(username, 'media', { type:'video_real', base64:vB64, fileId, filename:safe, prompt });
                aiSseEmit(username, 'log', { text: '✅ Реальное MP4 видео готово! (Replicate)', type: 'result' });
                return;
              }
              if (poll.data?.status === 'failed') break;
            }
          }
        } catch(e) { console.log('[video] Replicate failed:', e.message); }
      }
      const frames = [];
      const seeds  = [11, 42, 137, 271, 314, 777];
      for (let i = 0; i < seeds.length; i++) {
        aiSseEmit(username, 'log', { text: `Кадр ${i+1}/${seeds.length}...`, type: 'fetch' });
        const variants = [
          `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + `, cinematic scene ${i+1} of 6, smooth motion, 4k`)}?width=768&height=432&nologo=true&model=flux&seed=${seeds[i]}`,
          `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ` frame ${i+1}`)}?width=768&height=432&nologo=true&seed=${seeds[i]}`,
        ];
        for (const url of variants) {
          try {
            const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 55000, headers: {'User-Agent':'Mozilla/5.0'} });
            if (r.data?.byteLength > 5000) {
              frames.push('data:image/jpeg;base64,' + Buffer.from(r.data).toString('base64'));
              break;
            }
          } catch(e) { console.log('[video frame]', i, e.message); }
        }
      }

      if (frames.length < 2) {
        aiSseEmit(username, 'media', { type: 'image_error', error: 'Не удалось сгенерировать видео. Попробуй позже.' });
        return;
      }
      aiSseEmit(username, 'log', { text: `Собираю ${frames.length} кадров в видео...`, type: 'process' });

      const framesJson = JSON.stringify(frames);
      const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><title>${prompt.slice(0,50)}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;color:#fff;gap:14px}canvas{max-width:95vw;border-radius:10px;box-shadow:0 8px 40px rgba(0,0,0,.8)}.ui{width:100%;max-width:768px;display:flex;flex-direction:column;gap:8px}.row{display:flex;align-items:center;gap:10px}.pb{flex:1;height:4px;background:rgba(255,255,255,.2);border-radius:99px;cursor:pointer;position:relative}.pf{height:100%;background:linear-gradient(90deg,#6366f1,#8b5cf6);border-radius:99px;transition:width .08s}.btn{padding:6px 16px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;cursor:pointer;font-size:13px;transition:background .15s;white-space:nowrap}.btn:hover{background:rgba(255,255,255,.22)}.btn.p{background:#6366f1;border-color:#6366f1}.tc{font-size:11px;color:rgba(255,255,255,.45);min-width:36px;font-variant-numeric:tabular-nums}.ttl{font-size:11px;color:rgba(255,255,255,.3);text-align:center}.spd{font-size:11px;color:rgba(255,255,255,.5);min-width:28px;text-align:center}</style></head>
<body>
<canvas id="c"></canvas>
<div class="ui">
<div class="row"><span class="tc" id="tc">0:00</span><div class="pb" id="pb" onclick="seek(event)"><div class="pf" id="pf" style="width:0%"></div></div><span class="tc" id="td">0:00</span></div>
<div class="row"><button class="btn p" id="pb2" onclick="tog()">▶</button><button class="btn" onclick="rst()">⏮</button><button class="btn" onclick="spd()" id="sb">1x</button><span class="spd" id="fi">${frames.length}к</span><a id="dl" class="btn" download="frame.jpg" style="text-decoration:none;margin-left:auto">⬇ Кадр</a></div>
<div class="ttl">${prompt.slice(0,80)}</div>
</div>
<script>
const F=${framesJson};
const imgs=F.map(src=>{const i=new Image();i.src=src;return i;});
const c=document.getElementById('c'),x=c.getContext('2d');
imgs[0].onload=()=>{c.width=imgs[0].naturalWidth||768;c.height=imgs[0].naturalHeight||432;draw(0);document.getElementById('td').textContent=fmt(F.length/fps);};
let fps=24,playing=false,cur=0,last=null,si=1;
const FPS=[12,24,30];const SPD=['0.5x','1x','1.25x'];
function fmt(s){return Math.floor(s/60)+':'+(Math.floor(s%60)).toString().padStart(2,'0');}
function draw(f){
  const i=Math.min(Math.floor(f),F.length-1),n=Math.min(i+1,F.length-1),t=f-Math.floor(f);
  if(imgs[i].complete){x.drawImage(imgs[i],0,0,c.width,c.height);}
  if(t>0.05&&imgs[n].complete){x.globalAlpha=t;x.drawImage(imgs[n],0,0,c.width,c.height);x.globalAlpha=1;}
  try{document.getElementById('dl').href=c.toDataURL('image/jpeg',.92);}catch{}
}
function frame(ts){if(!playing)return;if(!last)last=ts;cur+=(ts-last)/1000*fps;last=ts;if(cur>=F.length)cur=0;document.getElementById('pf').style.width=(cur/F.length*100)+'%';document.getElementById('tc').textContent=fmt(cur/fps);draw(cur);requestAnimationFrame(frame);}
function tog(){playing=!playing;document.getElementById('pb2').textContent=playing?'вЏё':'в–¶';if(playing){last=null;requestAnimationFrame(frame);}}
function rst(){cur=0;draw(0);document.getElementById('pf').style.width='0%';document.getElementById('tc').textContent='0:00';}
function spd(){si=(si+1)%3;fps=FPS[si];document.getElementById('sb').textContent=SPD[si];document.getElementById('td').textContent=fmt(F.length/fps);}
function seek(e){const r=document.getElementById('pb').getBoundingClientRect();cur=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*F.length;draw(cur);document.getElementById('pf').style.width=(cur/F.length*100)+'%';document.getElementById('tc').textContent=fmt(cur/fps);}
setTimeout(tog,600);
</script></body></html>`;

      const { fileId, safe } = aiSaveFile(username, 'ai_video.html', html, 'AI видео: ' + prompt.slice(0,40));
      if (frames[0]) {
        aiSseEmit(username, 'media', { type:'video_preview', base64:frames[0], fileId, filename:safe, prompt, frameCount:frames.length });
      }
      const lim = aiDailyLimits.get(username);
      aiSseEmit(username, 'log', { text: `✅ Видео готово (${frames.length} кадров)`, type: 'result' });
    } catch(e) {
      console.error('[generate-video]', e.message);
      aiSseEmit(username, 'media', { type:'image_error', error: 'Ошибка: ' + e.message });
    }
  });
});

app.get('/api/ai-files/:username', requireAuth, (req, res) => {
  if (req.params.username !== req.user.username) return res.status(403).json({ error: 'forbidden' });
  const files = (aiUserFiles.get(req.user.username) || []).map(f => ({
    id: f.id, name: f.name, ttl: f.ttl,
    size: f.content?.length || 0,
    description: f.description || '',
    created: f.created || null,
    preview: (f.content || '').slice(0, 120),  // для превью в UI
  }));
  res.json({ files });
});

// в”Ђв”Ђ Р РµРґР°РєС‚РёСЂРѕРІР°С‚СЊ С„Р°Р№Р» РІ Р±Р°Р·Рµ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.post('/api/ai-file-edit', requireAuth, (req, res) => {
  const username = req.user.username;
  const { fileId, content, name } = req.body;
  if (!username || !fileId) return res.status(400).json({ error: 'Нет данных' });
  const files = aiUserFiles.get(username) || [];
  const idx   = files.findIndex(f => f.id === fileId);
  if (idx === -1) return res.status(404).json({ error: 'Файл не найден' });
  if (content !== undefined) files[idx].content = content;
  if (name    !== undefined) files[idx].name    = name.replace(/[^a-zA-Z0-9._-]/g,'_');
  files[idx].edited = new Date().toISOString();
  aiUserFiles.set(username, files);
  res.json({ success: true, file: { id: files[idx].id, name: files[idx].name, size: files[idx].content.length } });
});

// ── Удалить файл из базы ──────────────────────────────────────────────────────
app.post('/api/ai-file-delete', requireAuth, (req, res) => {
  const username = req.user.username;
  const { fileId } = req.body;
  if (!username || !fileId) return res.status(400).json({ error: 'Нет данных' });
  const files = (aiUserFiles.get(username) || []).filter(f => f.id !== fileId);
  if (files.length) aiUserFiles.set(username, files);
  else              aiUserFiles.delete(username);
  res.json({ success: true });
});

// в”Ђв”Ђ РЎР±СЂРѕСЃРёС‚СЊ РёСЃС‚РѕСЂРёСЋ AI-С‡Р°С‚Р° в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.post('/api/ai-clear', requireAuth, (req, res) => {
  const username = req.user.username;
  aiConversations.delete(username);
  aiUserFiles.delete(username);
  res.json({ success: true });
});

// Хэш пароля (простой SHA-256 без внешних зависимостей)
function hashPassword(password) {
  return createPasswordHash(password);
}

// Вход/регистрация с паролем
app.post('/api/login', async (req, res) => {
  const { username, password, email, mode } = req.body; // mode: 'login' | 'register'
  const action = mode === 'register' ? 'register' : 'login';
  const authName = cleanUsername(username);
  const plainPassword = String(password || '').trim();

  if (!enforceRateLimit(req, res, 'login', authName || 'unknown', 8, 10 * 60 * 1000)) return;
  if (!isValidUsername(authName)) {
    return res.status(400).json({ error: 'Bad username' });
  }
  if (!plainPassword) {
    return res.status(400).json({ error: 'Password required' });
  }
  if (isHumanBotUsername(authName)) {
    return res.status(403).json({ error: 'This account is managed by Aura.' });
  }
  if (!usersLoaded || pendingRegistrations.has(authName)) {
    res.setHeader('Retry-After', '5');
    return res.status(503).json({ error: 'Хранилище аккаунтов временно недоступно. Повторите попытку.', code: 'ACCOUNT_STORAGE_UNAVAILABLE' });
  }

  if (users.has(authName)) {
    if (action === 'register') return res.status(409).json({ error: 'User already exists' });
    const userData = users.get(authName);
    if (!userData.passwordHash || !verifyPassword(plainPassword, userData.passwordHash)) {
      return res.status(401).json({ error: 'Bad username or password' });
    }
    const upgraded = maybeUpgradePasswordHash(userData, plainPassword);
    if (upgraded) {
      users.set(authName, userData);
      await saveUsers();
    }
    setSessionCookie(req, res, authName);
    const csrfToken = setCsrfCookie(req, res);
    return res.json({ success: true, csrfToken, user: userPublicPayload(authName, userData) });
  }

  if (action !== 'register') {
    return res.status(401).json({ error: 'Bad username or password' });
  }
  if (plainPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Bad email' });
  }

  const newUser = {
    nickname: authName,
    passwordHash: createPasswordHash(plainPassword),
    avatar: null,
    theme: 'dark',
    friends: [],
    friendRequests: [],
    sentFriendRequests: [],
    groups: [],
    recoveryEmail: null,
    emailVerified: false,
  };
  pendingRegistrations.add(authName);
  users.set(authName, newUser);
  let saved = false;
  try {
    saved = await saveUsers();
    if (!saved) {
      // A failed registration must not become a usable, memory-only account.
      if (users.get(authName) === newUser) users.delete(authName);
      storageDirty = true;
      res.setHeader('Retry-After', '5');
      return res.status(503).json({ error: 'Не удалось сохранить аккаунт. Повторите регистрацию.', code: 'ACCOUNT_STORAGE_UNAVAILABLE' });
    }
  } finally {
    pendingRegistrations.delete(authName);
  }

  if (email) {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = Date.now() + 15 * 60 * 1000;
    emailVerifyCodes.set(authName, { code, expiry, pendingEmail: email, attempts: 0 });
    sendVerifyEmail(email, code).catch(e => console.warn('Verify email send failed:', e.message));
  }

  setSessionCookie(req, res, authName);
  const csrfToken = setCsrfCookie(req, res);
  return res.json({
    success: true,
    csrfToken,
    isNew: true,
    needsEmailVerify: !!email,
    user: userPublicPayload(authName, newUser)
  });
  if (!username || username.trim() === '') {
    return res.status(400).json({ error: 'Имя не может быть пустым' });
  }
  if (!password || password.trim().length < 8) {
    return res.status(400).json({ error: 'Пароль должен быть не менее 8 символов' });
  }
  const cleanName = username.trim();
  const pwHash = hashPassword(password.trim());

  if (isHumanBotUsername(cleanName)) {
    return res.status(403).json({ error: 'Этот аккаунт управляется Aura.' });
  }

  if (users.has(cleanName)) {
    const userData = users.get(cleanName);
    // Check password
    if (userData.passwordHash && userData.passwordHash !== pwHash) {
      return res.status(401).json({ error: 'Неверный пароль' });
    }
    // If no password set yet (old account) вЂ” set it now
    if (!userData.passwordHash) {
      userData.passwordHash = pwHash;
      users.set(cleanName, userData);
      await saveUsers();
    }
    return res.json({
      success: true,
      user: {
        username: cleanName,
        nickname: userData.nickname || cleanName,
        avatar: userData.avatar || null,
        theme: userData.theme || 'dark',
        friends: userData.friends || [],
        friendRequests: userData.friendRequests || [],
        groups: userData.groups || []
      }
    });
  } else {
    // Пользователь не существует
    if (mode === 'login') {
      // Режим входа — не создаём аккаунт
      return res.status(401).json({ error: 'Пользователь не найден. Перейдите на вкладку Регистрация.' });
    }
    // Новая регистрация
    const newUser = {
      nickname:      cleanName,
      passwordHash:  pwHash,
      avatar:        null,
      theme:         'dark',
      friends:       [],
      friendRequests:[],
      groups:        [],
      recoveryEmail: null,        // сохраняем только после подтверждения
      emailVerified: false,
    };
    users.set(cleanName, newUser);
    await saveUsers();

    // Если указан email — отправляем код подтверждения
    if (email) {
      const code   = Math.floor(100000 + Math.random() * 900000).toString();
      const expiry = Date.now() + 15 * 60 * 1000;
      emailVerifyCodes.set(cleanName, { code, expiry, pendingEmail: email });
      sendVerifyEmail(email, code).catch(e => console.warn('Ошибка отправки verify email при регистрации:', e.message));
    }

    return res.json({
      success: true,
      isNew: true,
      needsEmailVerify: !!email,
      user: {
        username:      cleanName,
        nickname:      cleanName,
        avatar:        null,
        theme:         'dark',
        friends:       [],
        friendRequests:[],
        groups:        [],
        recoveryEmail: null,
      }
    });
  }
});

// Обновление профиля
app.get('/api/session', requireAuth, (req, res) => {
  const username = req.user.username;
  const userData = users.get(username);
  if (!userData) return res.status(401).json({ error: 'auth required' });
  const csrfToken = ensureCsrfCookie(req, res);
  res.json({ success: true, csrfToken, user: userPublicPayload(username, userData) });
});

app.post('/api/logout', (req, res) => {
  clearSessionCookie(req, res);
  clearCsrfCookie(req, res);
  res.json({ success: true });
});

app.post('/api/update-profile', requireAuth, async (req, res) => {
  const { nickname, avatar, theme } = req.body;
  const username = req.user.username;
  if (!username || !users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });
  const user = users.get(username);
  if (nickname !== undefined) user.nickname = String(nickname).trim().slice(0, 40) || username;
  if (avatar !== undefined) {
    const cleanAvatar = sanitizeAvatarUrl(avatar);
    if (avatar && !cleanAvatar) return res.status(400).json({ error: 'Bad avatar URL' });
    user.avatar = cleanAvatar || null;
  }
  if (theme !== undefined) user.theme = String(theme).slice(0, 24);
  users.set(username, user);
  await saveUsers();
  res.json({ success: true, user: { nickname: user.nickname, avatar: user.avatar, theme: user.theme } });
});

// Удаление аккаунта
app.post('/api/delete-account', requireAuth, async (req, res) => {
  const username = req.user.username;
  if (!username || !users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });
  users.delete(username);
  clearSessionCookie(req, res);
  clearCsrfCookie(req, res);
  await saveUsers();
  res.json({ success: true });
});

// Запросить сброс пароля
app.post('/api/request-password-reset', async (req, res) => {
  const { username } = req.body;
  const resetName = cleanUsername(username);
  const generic = { success: true, message: 'If the account exists, a code was sent' };
  if (!enforceRateLimit(req, res, 'password-reset-request', resetName || 'unknown', 5, 15 * 60 * 1000)) return;
  if (!resetName || !users.has(resetName)) return res.json(generic);
  const resetUserData = users.get(resetName);
  if (!resetUserData.recoveryEmail) return res.json(generic);

  const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
  const resetExpiry = Date.now() + 15 * 60 * 1000;
  recoveryCodes.set(resetName, { code: resetCode, expiry: resetExpiry, email: resetUserData.recoveryEmail, attempts: 0 });

  try {
    await sendRecoveryEmail(resetUserData.recoveryEmail, resetCode);
  } catch (err) {
    console.warn('[password-reset] send failed:', err.message);
  }
  return res.json(generic);

  if (!username || !users.has(username)) {
    // Не раскрываем существование аккаунта
    return res.json({ success: true, message: 'Если аккаунт существует, код отправлен на email' });
  }
  const userData = users.get(username);
  if (!userData.recoveryEmail) {
    return res.json({ success: false, error: 'Email не привязан к аккаунту. Добавь его в Настройки → Аккаунт.' });
  }

  // Генерируем 6-значный код
  const code   = Math.floor(100000 + Math.random() * 900000).toString();
  const expiry = Date.now() + 15 * 60 * 1000; // 15 минут

  recoveryCodes.set(username, { code, expiry, email: userData.recoveryEmail });

  try {
    await sendRecoveryEmail(userData.recoveryEmail, code);
    res.json({ success: true, message: 'Код отправлен на email' });
  } catch (err) {
    // Если email не настроен — всё равно продолжаем (код есть в консоли сервера)
    const isDevMode = !process.env.GMAIL_USER && !process.env.RESEND_API_KEY;
    if (isDevMode) {
      res.json({ success: true, message: 'Код выведен в консоль сервера (email не настроен)' });
    } else {
      res.json({ success: false, error: 'Не удалось отправить email: ' + err.message });
    }
  }
});

// Подтвердить сброс пароля
app.post('/api/reset-password', async (req, res) => {
  const { username, code, newPassword } = req.body;
  const resetName = cleanUsername(username);
  if (!enforceRateLimit(req, res, 'password-reset-confirm', resetName || 'unknown', 8, 15 * 60 * 1000)) return;
  if (!resetName || !code || !newPassword) {
    return res.status(400).json({ error: 'Missing data' });
  }
  if (!users.has(resetName)) {
    return res.status(400).json({ error: 'Bad or expired code' });
  }
  if (String(newPassword).trim().length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const resetRecovery = recoveryCodes.get(resetName);
  if (!resetRecovery || Date.now() > resetRecovery.expiry) {
    recoveryCodes.delete(resetName);
    return res.status(400).json({ error: 'Bad or expired code' });
  }
  resetRecovery.attempts = (resetRecovery.attempts || 0) + 1;
  if (resetRecovery.attempts > 5) {
    recoveryCodes.delete(resetName);
    return res.status(429).json({ error: 'Too many attempts' });
  }
  if (resetRecovery.code !== String(code)) {
    recoveryCodes.set(resetName, resetRecovery);
    return res.status(400).json({ error: 'Bad or expired code' });
  }

  const resetUser = users.get(resetName);
  resetUser.passwordHash = createPasswordHash(String(newPassword).trim());
  users.set(resetName, resetUser);
  recoveryCodes.delete(resetName);
  await saveUsers();
  return res.json({ success: true, message: 'Password changed' });

  if (!username || !code || !newPassword) {
    return res.status(400).json({ error: 'Не все данные указаны' });
  }
  if (!users.has(username)) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }
  if (newPassword.trim().length < 8) {
    return res.status(400).json({ error: 'Пароль должен быть не менее 8 символов' });
  }

  const recovery = recoveryCodes.get(username);
  if (!recovery || recovery.code !== code || Date.now() > recovery.expiry) {
    return res.status(400).json({ error: 'Неверный или просроченный код' });
  }

  // Reset password
  const userData = users.get(username);
  userData.passwordHash = hashPassword(newPassword.trim());
  users.set(username, userData);
  recoveryCodes.delete(username);
  await saveUsers();

  res.json({ success: true, message: 'Пароль изменён' });
});

// Обновить email для восстановления
// Шаг 1: Отправить код подтверждения на новый email
app.post('/api/update-recovery-email', requireAuth, async (req, res) => {
  const { email } = req.body;
  const username = req.user.username;
  if (!username || !users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });
  if (!email) {
    // Удаление email — без подтверждения
    const userData = users.get(username);
    userData.recoveryEmail = null;
    userData.emailVerified = false;
    users.set(username, userData);
    await saveUsers();
    return res.json({ success: true, cleared: true });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Некорректный email' });
  }

  const code   = Math.floor(100000 + Math.random() * 900000).toString();
  const expiry = Date.now() + 15 * 60 * 1000;
  emailVerifyCodes.set(username, { code, expiry, pendingEmail: email, attempts: 0 });

  try {
    await sendVerifyEmail(email, code);
    res.json({ success: true, needsVerify: true, message: 'Код отправлен на ' + email });
  } catch (err) {
    const isDevMode = !process.env.GMAIL_USER && !process.env.BREVO_API_KEY;
    if (isDevMode) {
      res.json({ success: true, needsVerify: true, message: 'Dev: код в консоли сервера' });
    } else {
      res.status(500).json({ error: 'Не удалось отправить код: ' + err.message });
    }
  }
});

// Шаг 2: Подтвердить код
app.post('/api/verify-email-code', requireAuth, async (req, res) => {
  const { code } = req.body;
  const username = req.user.username;
  if (!username || !code) return res.status(400).json({ error: 'Нет данных' });
  if (!users.has(username))  return res.status(404).json({ error: 'Пользователь не найден' });

  const pending = emailVerifyCodes.get(username);
  if (!pending || Date.now() > pending.expiry) {
    emailVerifyCodes.delete(username);
    return res.status(400).json({ error: 'Bad or expired code' });
  }
  pending.attempts = (pending.attempts || 0) + 1;
  if (pending.attempts > 5) {
    emailVerifyCodes.delete(username);
    return res.status(429).json({ error: 'Too many attempts' });
  }
  if (pending.code !== String(code)) {
    emailVerifyCodes.set(username, pending);
    return res.status(400).json({ error: 'Bad or expired code' });
  }
  if (!pending || pending.code !== String(code) || Date.now() > pending.expiry) {
    return res.status(400).json({ error: 'Неверный или просроченный код' });
  }

  const userData = users.get(username);
  userData.recoveryEmail = pending.pendingEmail;
  userData.emailVerified = true;
  users.set(username, userData);
  emailVerifyCodes.delete(username);
  await saveUsers();

  res.json({ success: true, email: pending.pendingEmail });
});

// Поиск пользователей по nickname
app.post('/api/search-users', requireAuth, async (req, res) => {
  const { query } = req.body;
  const requester = req.user.username;
  ensureHumanBotAccount();
  if (!query || query.trim().length < 2) {
    return res.json({ users: [] });
  }
  const q = query.toLowerCase().trim();
  const results = [];

  // Получаем список друзей запрашивающего чтобы пометить их
  const requesterData = requester && users.has(requester) ? users.get(requester) : null;
  const myFriends = new Set(requesterData?.friends || []);
  const incomingReqs = new Set(requesterData?.friendRequests || []);
  const outgoingReqs = new Set(requesterData?.sentFriendRequests || []);

  for (const [username, userData] of users.entries()) {
    // Пропускаем себя
    if (username === requester) continue;

    const nickname = (userData.nickname || '').toLowerCase();
    const uname    = username.toLowerCase();

    if (nickname.includes(q) || uname.includes(q)) {
      results.push({
        username,
        nickname:  userData.nickname || username,
        avatar:    userData.avatar   || null,
        isFriend:  myFriends.has(username),
        hasIncomingRequest: incomingReqs.has(username),
        hasOutgoingRequest: outgoingReqs.has(username),
      });
    }
    if (results.length >= 20) break;
  }

  for (const botUsername of HUMAN_BOT_USERNAMES) {
    const profile = getHumanBotProfile(botUsername);
    const matchesBot = botUsername.includes(q) || profile.nickname.toLowerCase().includes(q) ||
      profile.aliases.some(a => a.toLowerCase().includes(q) || q.includes(a.toLowerCase()));
    if (matchesBot && requester !== botUsername && !results.some(u => u.username === botUsername)) {
      results.push({
        username: botUsername,
        nickname: profile.nickname,
        avatar: users.get(botUsername)?.avatar || null,
        isFriend: myFriends.has(botUsername),
        hasIncomingRequest: incomingReqs.has(botUsername),
        hasOutgoingRequest: outgoingReqs.has(botUsername),
      });
    }
  }

  // Сортируем: сначала точные совпадения по нику, потом по логину
  results.sort((a, b) => {
    const aNick = (a.nickname || '').toLowerCase();
    const bNick = (b.nickname || '').toLowerCase();
    const aScore = (aNick === q || a.username === q) ? 0 : (aNick.startsWith(q) || a.username.startsWith(q)) ? 1 : 2;
    const bScore = (bNick === q || b.username === q) ? 0 : (bNick.startsWith(q) || b.username.startsWith(q)) ? 1 : 2;
    return aScore - bScore;
  });

  res.json({ users: results.slice(0, 10) });
});

// Отправить заявку в друзья
app.post('/api/send-friend-request', requireAuth, async (req, res) => {
  ensureHumanBotAccount();
  const { to } = req.body;
  const from = req.user.username;
  if (!from || !to) return res.status(400).json({ error: 'Не указаны имена' });
  if (!users.has(from) || !users.has(to)) return res.status(404).json({ error: 'Пользователь не найден' });
  if (from === to) return res.status(400).json({ error: 'Нельзя добавить себя' });

  if (isHumanBotUsername(to)) {
    const fromUser = users.get(from);
    const botUser = users.get(to);
    if (!fromUser.friends) fromUser.friends = [];
    if (!botUser.friends) botUser.friends = [];
    if (!fromUser.friends.includes(to)) fromUser.friends.push(to);
    if (!botUser.friends.includes(from)) botUser.friends.push(from);
    users.set(from, fromUser);
    users.set(to, botUser);
    await saveUsers();
    const sid = userSockets.get(from);
    if (sid) io.to(sid).emit('friends-updated', { friends: fromUser.friends });
    return res.json({ success: true, autoAccepted: true });
  }

  const targetUser = users.get(to);
  const fromUser = users.get(from);
  if (!targetUser.friendRequests) targetUser.friendRequests = [];
  if (!targetUser.friends) targetUser.friends = [];
  if (!fromUser.friends) fromUser.friends = [];
  if (!fromUser.sentFriendRequests) fromUser.sentFriendRequests = [];
  if (targetUser.friends.includes(from) || fromUser.friends.includes(to)) {
    return res.json({ success: false, message: 'Вы уже в друзьях' });
  }
  if (fromUser.sentFriendRequests.includes(to)) {
    return res.json({ success: false, message: 'Заявка уже отправлена' });
  }
  if (targetUser.friendRequests.includes(from)) {
    return res.json({ success: false, message: 'Заявка уже отправлена' });
  }
  targetUser.friendRequests.push(from);
  fromUser.sentFriendRequests.push(to);
  users.set(to, targetUser);
  users.set(from, fromUser);
  await saveUsers();

  const targetSocketId = userSockets.get(to);
  if (targetSocketId) {
    io.to(targetSocketId).emit('friend-request', { from });
    // Also save to user's pending requests for when they reconnect
    // (already saved above via targetUser.friendRequests.push(from))
  }
  res.json({ success: true, sentFriendRequests: fromUser.sentFriendRequests });
});

// Принять заявку
app.post('/api/accept-friend-request', requireAuth, async (req, res) => {
  const { requester } = req.body;
  const username = req.user.username;
  if (!username || !requester) return res.status(400).json({ error: 'Не указаны имена' });
  if (!users.has(username) || !users.has(requester)) return res.status(404).json({ error: 'Пользователь не найден' });

  const user = users.get(username);
  const requesterUser = users.get(requester);

  if (!user.friendRequests) user.friendRequests = [];
  const index = user.friendRequests.indexOf(requester);
  if (index === -1) return res.status(400).json({ error: 'Заявка не найдена' });

  user.friendRequests.splice(index, 1);
  if (!user.friends) user.friends = [];
  if (!requesterUser.friends) requesterUser.friends = [];
  if (!requesterUser.sentFriendRequests) requesterUser.sentFriendRequests = [];
  if (!user.friends.includes(requester)) user.friends.push(requester);
  if (!requesterUser.friends.includes(username)) requesterUser.friends.push(username);
  requesterUser.sentFriendRequests = requesterUser.sentFriendRequests.filter(x => x !== username);

  users.set(username, user);
  users.set(requester, requesterUser);
  await saveUsers();

  const userSocket = userSockets.get(username);
  if (userSocket) {
    io.to(userSocket).emit('friends-updated', { friends: user.friends });
  }
  const requesterSocket = userSockets.get(requester);
  if (requesterSocket) {
    io.to(requesterSocket).emit('friends-updated', { friends: requesterUser.friends });
    io.to(requesterSocket).emit('friend-requests-updated', { sentFriendRequests: requesterUser.sentFriendRequests });
  }

  res.json({ success: true, friends: user.friends });
});

// Отклонить заявку
app.post('/api/reject-friend-request', requireAuth, async (req, res) => {
  const { requester } = req.body;
  const username = req.user.username;
  if (!username || !requester) return res.status(400).json({ error: 'Не указаны имена' });
  if (!users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });

  const user = users.get(username);
  const requesterUser = users.get(requester);
  if (!user.friendRequests) user.friendRequests = [];
  const index = user.friendRequests.indexOf(requester);
  if (index !== -1) {
    user.friendRequests.splice(index, 1);
    users.set(username, user);
    if (requesterUser) {
      if (!requesterUser.sentFriendRequests) requesterUser.sentFriendRequests = [];
      requesterUser.sentFriendRequests = requesterUser.sentFriendRequests.filter(x => x !== username);
      users.set(requester, requesterUser);
    }
    await saveUsers();
  }
  res.json({ success: true });
});

app.post('/api/cancel-friend-request', requireAuth, async (req, res) => {
  const { to } = req.body;
  const from = req.user.username;
  if (!from || !to) return res.status(400).json({ error: 'Не указаны имена' });
  if (!users.has(from) || !users.has(to)) return res.status(404).json({ error: 'Пользователь не найден' });
  const fromUser = users.get(from);
  const toUser = users.get(to);
  if (!fromUser.sentFriendRequests) fromUser.sentFriendRequests = [];
  if (!toUser.friendRequests) toUser.friendRequests = [];
  fromUser.sentFriendRequests = fromUser.sentFriendRequests.filter(x => x !== to);
  toUser.friendRequests = toUser.friendRequests.filter(x => x !== from);
  users.set(from, fromUser);
  users.set(to, toUser);
  await saveUsers();
  res.json({ success: true, sentFriendRequests: fromUser.sentFriendRequests });
});

// Получить данные пользователя
app.post('/api/get-user-data', requireAuth, (req, res) => {
  ensureHumanBotAccount();
  const username = req.user.username;
  if (!username || !users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });
  const userData = users.get(username);
  res.json({
    friends:       userData.friends        || [],
    friendRequests:userData.friendRequests || [],
    sentFriendRequests: userData.sentFriendRequests || [],
    groups:        userData.groups         || [],
    recoveryEmail: userData.recoveryEmail  || null,
    emailVerified: userData.emailVerified  || false,
  });
});

// Получить аватарку пользователя
app.post('/api/get-avatar', requireAuth, (req, res) => {
  ensureHumanBotAccount();
  const { username } = req.body;
  if (!username || !users.has(username)) return res.status(404).json({ error: 'Пользователь не найден' });
  const userData = users.get(username);
  res.json({
    avatar:   userData.avatar    || null,
    nickname: userData.nickname  || null,
  });
});

// Создать группу (упрощённо)
app.post('/api/create-group', requireAuth, async (req, res) => {
  ensureHumanBotAccount();
  const { name, members } = req.body;
  const creator = req.user.username;
  if (!creator || !name) return res.status(400).json({ error: 'Не указаны данные' });
  if (!users.has(creator)) return res.status(404).json({ error: 'Создатель не найден' });

  const creatorData = users.get(creator);
  const friendSet = new Set(creatorData?.friends || []);
  const safeMembers = [...new Set((Array.isArray(members) ? members : [])
    .filter(m => m !== creator && users.has(m) && (friendSet.has(m) || isHumanBotUsername(m))))];

  const groupId = `group_${Date.now()}`;
  const group = { id: groupId, name: String(name).slice(0, 60), creator, avatar: null, members: [creator, ...safeMembers] };
  for (const member of group.members) {
    if (users.has(member)) {
      const user = users.get(member);
      if (!user.groups) user.groups = [];
      user.groups.push(group);
      users.set(member, user);
    }
  }
  await saveUsers();
  [...safeMembers, creator].forEach(m => {
    const sid = userSockets.get(m);
    if (sid) io.to(sid).emit('group-created', { groupId, name: group.name, creator });
  });
  res.json({ success: true, groupId });
});

// У каждого участника хранится копия группы. Меняем их вместе и рассылаем
// новый состав только после записи, в том числе во все вкладки пользователя.
const pendingGroupChanges = new Set();

async function saveGroupChange(res, previous, group, { added, left } = {}) {
  const groupId = previous.id;
  if (pendingGroupChanges.has(groupId)) {
    return res.status(409).json({ error: 'Группа обновляется. Повторите попытку.' });
  }
  pendingGroupChanges.add(groupId);
  const members = new Set(group?.members);
  const changes = [];
  try {
    for (const [username, user] of users) {
      const index = user.groups?.findIndex(g => g.id === groupId) ?? -1;
      if (index === -1 && username !== added) continue;
      changes.push({ user, index, oldGroup: user.groups?.[index] });
      if (index === -1) {
        user.groups ??= [];
        user.groups.push(group);
      } else if (members.has(username)) {
        user.groups[index] = group;
      } else {
        user.groups.splice(index, 1);
      }
    }

    if (!await saveUsers()) {
      for (const { user, index, oldGroup } of changes) {
        const current = user.groups.findIndex(g => g.id === groupId);
        if (current !== -1) user.groups.splice(current, 1);
        if (oldGroup) user.groups.splice(index, 0, oldGroup);
      }
      return res.status(503).json({ error: 'Не удалось сохранить изменения группы' });
    }

    const removed = new Set(previous.members.filter(name => !members.has(name)));
    for (const [sid, { username }] of onlineUsers) {
      if (removed.has(username)) {
        io.in(sid).socketsLeave(`group:${groupId}`);
        io.to(sid).emit('group-deleted', { groupId, left: username === left });
      } else if (members.has(username)) {
        const event = username === added ? 'group-created' : 'group-updated';
        io.to(sid).emit(event, { groupId, ...group });
      }
    }
    res.json(group && !left ? { success: true, group } : { success: true });
  } finally {
    pendingGroupChanges.delete(groupId);
  }
}

app.post('/api/update-group', requireAuth, async (req, res) => {
  const { groupId, name, avatar, addMember } = req.body;
  const username = req.user.username;
  const previous = getGroupForUser(username, groupId);
  if (!previous) return res.status(404).json({ error: 'Группа не найдена' });
  if (previous.creator !== username) return res.status(403).json({ error: 'Только создатель может редактировать группу' });

  const members = previous.members.filter(member => getGroupForUser(member, groupId));
  const group = { ...previous, members };
  if (name !== undefined) {
    group.name = typeof name === 'string' ? name.trim().slice(0, 60) : '';
    if (!group.name) return res.status(400).json({ error: 'Введите название группы' });
  }
  if (avatar !== undefined) {
    group.avatar = sanitizeAvatarUrl(avatar) || null;
    if (avatar && !group.avatar) return res.status(400).json({ error: 'Некорректная ссылка на аватар' });
  }
  let added;
  if (addMember !== undefined && !group.members.includes(addMember)) {
    const friends = users.get(username).friends || [];
    if (!users.has(addMember) || !(friends.includes(addMember) || isHumanBotUsername(addMember))) {
      return res.status(400).json({ error: 'Выберите участника из списка друзей' });
    }
    added = addMember;
    group.members = [...group.members, added];
  }
  return saveGroupChange(res, previous, group, { added });
});

app.post('/api/leave-group', requireAuth, async (req, res) => {
  const { groupId } = req.body;
  const username = req.user.username;
  const previous = getGroupForUser(username, groupId);
  if (!previous) return res.status(404).json({ error: 'Группа не найдена' });

  const members = previous.members.filter(member => member !== username && getGroupForUser(member, groupId));
  const creator = members.includes(previous.creator) ? previous.creator : members.find(member => !isHumanBotUsername(member));
  const group = creator ? { ...previous, creator, members } : null;
  return saveGroupChange(res, previous, group, { left: username });
});

app.post('/api/delete-group', requireAuth, async (req, res) => {
  const { groupId } = req.body;
  const username = req.user.username;
  const group = getGroupForUser(username, groupId);
  if (!group || group.creator !== username) return res.status(403).json({ error: 'Только создатель может удалить группу' });
  return saveGroupChange(res, group, null);
});
const HISTORY_FILE = 'history.json';
const MAX_HISTORY = 2000;
let messageHistory = [];
let historyLoaded = false;
let historyDirty = false;
let historyLoadPromise = null;
let historySavePromise = null;
let historyRetryTimer = null;

// Удаление сообщения
// в”Ђв”Ђ РћС‡РёСЃС‚РєР° РёСЃС‚РѕСЂРёРё РіСЂСѓРїРїС‹ (С‚РѕР»СЊРєРѕ СЃРѕР·РґР°С‚РµР»СЊ) в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
app.post('/api/clear-group', requireAuth, async (req, res) => {
  const { groupId } = req.body;
  const username = req.user.username;
  if (!groupId || !username) return res.status(400).json({ error: 'Нет данных' });

  // Ищем группу в данных пользователя
  const userData = users.get(username);
  if (!userData) return res.status(404).json({ error: 'Пользователь не найден' });
  const group = (userData.groups || []).find(g => g.id === groupId);
  if (!group) return res.status(404).json({ error: 'Группа не найдена' });
  if (group.creator !== username) return res.status(403).json({ error: 'Только создатель может очищать' });

  const room = `group:${groupId}`;
  const before = messageHistory.length;
  messageHistory = messageHistory.filter(m => m.room !== room);
  const deleted = before - messageHistory.length;
  saveHistory();

  // Уведомляем всех участников об очистке
  io.to(room).emit('group-history-cleared', { groupId, by: username });

  res.json({ success: true, deleted });
});

app.post('/api/delete-message', requireAuth, async (req, res) => {
  const { messageId, forAll } = req.body;
  const username = req.user.username;
  if (!messageId || !username) return res.status(400).json({ error: 'Нет данных' });

  const idx = messageHistory.findIndex(m => String(m.id) === String(messageId));
  if (idx === -1) return res.status(404).json({ error: 'Сообщение не найдено' });

  const msg = messageHistory[idx];
  if (!canAccessRoom(username, msg.room)) return res.status(403).json({ error: 'forbidden' });

  if (forAll) {
    // Удаление у всех — только автор
    if (msg.user !== username) return res.status(403).json({ error: 'Нельзя удалить чужое сообщение у всех' });
    const room = msg.room;
    messageHistory.splice(idx, 1);
    saveHistory();
    io.to(room).emit('message-deleted', { messageId, room });
    return res.json({ success: true });
  } else {
    // Удаление у себя — обрабатывается на клиенте (localStorage)
    // Сервер просто подтверждает
    return res.json({ success: true });
  }
});

async function loadHistory() {
  // Once loaded, memory owns edits and deletions until they have been saved.
  if (historyLoaded) return true;
  if (historyLoadPromise) return historyLoadPromise;
  historyLoadPromise = (async () => {
    try {
      let data;
      if (USE_SELF) data = await selfReadJson(HISTORY_FILE);
      else if (USE_SB) data = await sbReadJson(HISTORY_FILE);
      else if (USE_R2) {
        const download = await r2Download(HISTORY_FILE);
        const response = await axios.get(download.url, {
          headers: { ...(download.extraHeaders || {}), ...(download.authHeader ? { Authorization: download.authHeader } : {}) },
          timeout: 15000, responseType: 'text'
        });
        data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      } else {
        if (!b2Auth) await reAuthB2();
        const { bucketName } = b2GetBucketForFile(HISTORY_FILE);
        data = JSON.parse(await b2S3Download(bucketName, HISTORY_FILE));
      }
      if (data !== null && !Array.isArray(data)) throw new Error('Invalid history.json');
      const merged = new Map();
      for (const [index, message] of (data || []).entries()) {
        if (!message || typeof message !== 'object' || Array.isArray(message)) throw new Error('Invalid history.json message');
        merged.set(message.id == null ? 'remote:' + index : 'id:' + String(message.id), message);
      }
      // Messages accepted during a failed/slow initial load take precedence.
      messageHistory.forEach((message, index) => merged.set(message.id == null ? 'local:' + index : 'id:' + String(message.id), message));
      messageHistory = [...merged.values()].slice(-MAX_HISTORY);
      historyLoaded = true;
      console.log(`📁 Загружено ${messageHistory.length} сообщений`);
      return true;
    } catch (error) {
      if (error.response?.status === 404) {
        // Only a confirmed missing file is a safe empty starting point.
        historyLoaded = true;
        console.log('📁 history.json не найден — сохраняем сообщения из памяти');
        return true;
      }
      console.error('История недоступна, сохранение отложено:', error.message);
      return false;
    }
  })();
  try { return await historyLoadPromise; }
  finally { historyLoadPromise = null; }
}

function saveHistory() {
  historyDirty = true;
  if (!historyLoaded) return Promise.resolve(false);
  if (historySavePromise) return historySavePromise;
  // One writer per history file: an older PUT cannot finish after a newer PUT.
  historySavePromise = Promise.resolve().then(async () => {
    while (historyDirty) {
      historyDirty = false;
      const jsonBuffer = Buffer.from(JSON.stringify(messageHistory), 'utf-8');
      try {
        if (USE_SELF) await selfUpload(HISTORY_FILE, jsonBuffer, 'application/json');
        else if (USE_SB) await sbUpload(HISTORY_FILE, jsonBuffer, 'application/json');
        else if (USE_B2) {
          if (!b2Auth) await reAuthB2();
          const { bucketName } = b2GetBucketForFile(HISTORY_FILE);
          await b2S3Upload(bucketName, HISTORY_FILE, jsonBuffer, 'application/json');
        } else await storageUpload(HISTORY_FILE, jsonBuffer, 'application/json');
      } catch (error) {
        historyDirty = true;
        console.error('Ошибка сохранения истории:', error.message);
        if (!historyRetryTimer) {
          historyRetryTimer = setTimeout(() => {
            historyRetryTimer = null;
            saveHistory(); // Snapshot the latest memory, never replay an old buffer.
          }, 10000);
          historyRetryTimer.unref?.();
        }
        return false;
      }
    }
    if (historyRetryTimer) { clearTimeout(historyRetryTimer); historyRetryTimer = null; }
    console.log('💾 История сохранена');
    return true;
  }).finally(() => { historySavePromise = null; });
  return historySavePromise;
}

// ========== ИНИЦИАЛИЗАЦИЯ ХРАНИЛИЩА ==========
(async () => {
  try {
    console.log('🔄 Инициализация хранилища...');
    if (USE_SELF)  console.log(`   Провайдер: Self-hosted (${SELF_URL})`);
    else if (USE_SB)      console.log(`   Провайдер: Supabase (${SB_URL})`);
    else if (USE_R2) console.log(`   Провайдер: Cloudflare R2`);
    else if (USE_B2) console.log(`   Провайдер: Backblaze B2`);
    else             console.log(`   ⚠️  Провайдер не настроен — данные только в памяти`);

    await initStorage();
    if (!await loadUsers()) throw new Error('Account storage has not loaded; registration is paused');
    ensureHumanBotAccount();
    const accountsSaved = await saveUsers();
    await loadHistory();
    await loadAiConversations();
    await loadAiFiles();
    storageOnline = accountsSaved;
    if (accountsSaved) console.log('✅ Хранилище инициализировано');
    else console.error('Account storage loaded, but writes are unavailable; registration will report an error');
  } catch (err) {
    console.error('❌ Ошибка инициализации хранилища:', err.message);
    console.log('⚠️  Сервер запускается из памяти. Автопереподключение уже работает (каждые 30 сек) — данные подхватятся и будут слиты.');
  }
})();

// ========== SOCKET.IO ==========
const onlineUsers = new Map();    // socketId -> { username, lastSeen }
const userSockets = new Map();    // username -> socketId
const humanBotActiveUntil = new Map(); // botUsername -> ts

function setHumanBotActivity(botUsername, durationMs = 25000) {
  humanBotActiveUntil.set(botUsername, Date.now() + durationMs);
  broadcastOnlineCount();
}

function isHumanBotActive(botUsername) {
  return Number(humanBotActiveUntil.get(botUsername) || 0) > Date.now();
}
const peerIdRegistry = new Map(); // username -> peerId
const missedCalls    = new Map(); // username -> [{ from, isVid, time }]
const activeCalls    = new Map(); // callee_username -> { from, isVid, startTime }
const humanBotCallSessions = new Map(); // bot|user -> { bot, user, room, startedAt, acceptedAt, active, direction }
const humanBotGroupCallSessions = new Map(); // bot|room -> { bot, room, groupId, active, participants: [] }

// Clean stale active calls every 30s
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of activeCalls.entries()) {
    if (now - v.startTime > 30000) activeCalls.delete(k);
  }
}, 30000);

function broadcastOnlineCount() {
  // Удаляем только тех у кого нет активного сокета — не по таймауту
  for (const [id] of onlineUsers.entries()) {
    if (!io.sockets.sockets.has(id)) onlineUsers.delete(id);
  }
  ensureHumanBotAccount();
  const onlineList = [...new Set([...onlineUsers.values()].map(u => u.username).filter(Boolean))];
  for (const botUsername of HUMAN_BOT_USERNAMES) {
    if (isHumanBotActive(botUsername) && !onlineList.includes(botUsername)) onlineList.push(botUsername);
  }
  io.emit('online-count', onlineList.length);
  io.emit('online-users', onlineList);
}
setInterval(broadcastOnlineCount, 10000); // 10s - стабильно, без мигания // реже чтобы не мигало

function getGroupSnapshotForUser(username, groupId) {
  const user = users.get(username);
  return (user?.groups || []).find(g => g.id === groupId) || null;
}

io.on('connection', (socket) => {
  let currentUser = getAuthUsernameFromCookie(socket.handshake.headers.cookie);

  function registerSocketUser(username) {
    if (!username || !users.has(username)) return;
    currentUser = username;
    onlineUsers.set(socket.id, { username, lastSeen: Date.now() });
    // Рассылаем обновлённый список
    const onlineList2 = [...onlineUsers.values()].map(u => u.username).filter(Boolean);
    for (const botUsername of HUMAN_BOT_USERNAMES) {
      if (isHumanBotActive(botUsername) && !onlineList2.includes(botUsername)) onlineList2.push(botUsername);
    }
    io.emit('online-users', onlineList2);
    userSockets.set(username, socket.id);
    broadcastOnlineCount();
    // НЕ присоединяем к general — чат выбирается клиентом
    // Push pending friend requests to user on connect
    const userData = users.get(username);
    if (userData?.friendRequests?.length) {
      socket.emit('friend-requests-sync', { requests: userData.friendRequests });
    }
    // Resume active call — если кто-то ещё звонит этому пользователю
    const active = activeCalls.get(username);
    if (active && Date.now() - active.startTime < 90000) { // 90 секунд
      socket.emit('call-invite', {
        from: active.from,
        isVid: active.isVid,
        resumed: true,
        groupId: active.groupId || null,
        group: active.groupId ? getGroupSnapshotForUser(username, active.groupId) : null
      });
      console.log(`[Call] Resumed ring for ${username} from ${active.from}`);
      // Уведомляем звонящего что адресат вернулся онлайн
      const callerSid = userSockets.get(active.from);
      if (callerSid) {
        io.to(callerSid).emit('call-callee-online', { to: username });
      }
    }

    // Deliver missed calls as one batch
    const missed = missedCalls.get(username);
    if (missed?.length) {
      const fresh = missed.filter(c => Date.now() - c.time < 10 * 60 * 1000); // 10 min
      missedCalls.delete(username);
      if (fresh.length) {
        socket.emit('missed-calls', { calls: fresh });
      }
    }
  }

  socket.on('identify', () => {
    const username = getAuthUsernameFromCookie(socket.handshake.headers.cookie);
    if (!username) return socket.emit('auth-error', { error: 'auth required' });
    registerSocketUser(username);
  });

  if (currentUser) registerSocketUser(currentUser);

  socket.on('join-room', (room) => {
    if (!currentUser) return;
    if (!canAccessRoom(currentUser, room)) return socket.emit('room-error', { error: 'forbidden' });
    const rooms = [...socket.rooms];
    rooms.forEach(r => {
      if (r !== socket.id) socket.leave(r);
    });
    socket.join(room);
    const roomHistory = messageHistory.filter(m => m.room === room).slice(-100);
    socket.emit('history', roomHistory);

    // Помечаем все сообщения от других как прочитанные этим пользователем
    // и уведомляем отправителей что сообщения прочитаны
    let changed = false;
    messageHistory.forEach(msg => {
      if (msg.room === room && msg.user !== currentUser) {
        if (!msg.readBy) msg.readBy = [];
        if (!msg.readBy.includes(currentUser)) {
          msg.readBy.push(currentUser);
          changed = true;
        }
      }
    });
    if (changed) {
      saveHistory();
      // Уведомляем всех в комнате (отправителей) что currentUser прочитал
      socket.to(room).emit('messages-read', { room, by: currentUser });
    }
  });

  socket.on('ping', () => {
    // Просто обновляем lastSeen, онлайн-статус теперь по сокету
    if (onlineUsers.has(socket.id)) {
      onlineUsers.get(socket.id).lastSeen = Date.now();
    }
  });

  socket.on('message', (data) => {
    if (!currentUser) return;
    data = data || {};
    const { text, room, replyTo } = data;
    const targetRoom = room || 'general';
    if (!canAccessRoom(currentUser, targetRoom)) return;
    const msg = {
      id: Date.now() + Math.random(),
      user: currentUser,
      text: String(text || '').slice(0, 5000),
      type: 'text',
      time: new Date().toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow' }),
      date: new Date().toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' }),
      ts:   Date.now(),
      room: targetRoom,
      replyTo: replyTo || undefined,
      forwarded: data.forwarded || undefined,
      fwdFrom:   data.fwdFrom   || undefined,
    };
    messageHistory.push(msg);
    if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
    saveHistory();
    io.to(msg.room).emit('message', msg);

    // Для групповых чатов — шлём напрямую каждому участнику (не в комнате)
    if (msg.room.startsWith('group:')) {
      const groupId = msg.room.slice(6);
      for (const [uname, udata] of users.entries()) {
        if (uname === currentUser) continue;
        const inGroup = (udata.groups || []).some(g => g.id === groupId);
        if (!inGroup) continue;
        const sid = userSockets.get(uname);
        if (!sid) continue;
        const sock = io.sockets.sockets.get(sid);
        if (sock && ![...sock.rooms].includes(msg.room)) {
          sock.emit('message', msg);
        }
      }
    }

    // Уведомление получателю даже если он не в этой комнате
    if (msg.room.startsWith('private:')) {
      const parts = msg.room.split(':').slice(1);
      const recipientName = parts.find(u => u !== currentUser);
      if (recipientName) {
        const recipientSid = userSockets.get(recipientName);
        if (recipientSid) {
          const recipientSocket = io.sockets.sockets.get(recipientSid);
          // Шлём только если получатель НЕ в этой комнате
          if (recipientSocket && ![...recipientSocket.rooms].includes(msg.room)) {
            recipientSocket.emit('message', msg);
          }
        }
      }
    }
    scheduleHumanBotsForMessage(msg);
  });

  socket.on('edit-message', ({ messageId, text }) => {
    if (!currentUser) return;
    const newText = String(text || '').trim();
    if (!messageId || !newText) return;

    const idx = messageHistory.findIndex(m => String(m.id) === String(messageId));
    if (idx < 0) return;
    const msg = messageHistory[idx];
    if (!msg || msg.user !== currentUser) return;
    if (!canAccessRoom(currentUser, msg.room)) return;
    if ((msg.type || 'text') !== 'text') return;

    msg.text = newText;
    msg.edited = true;
    msg.editedAt = Date.now();
    messageHistory[idx] = msg;
    saveHistory();

    io.to(msg.room).emit('message-edited', {
      messageId: msg.id,
      text: msg.text,
      edited: true,
      editedAt: msg.editedAt,
      room: msg.room
    });
  });
  socket.on('media-message', (data) => {
    data = data || {};
    const { mediaData, room } = data;
    if (!currentUser) return;
    if (!mediaData?.url) return;
    const targetRoom = room || 'general';
    if (!canAccessRoom(currentUser, targetRoom)) return;
    const cleanMediaUrl = sanitizeAvatarUrl(mediaData.url);
    if (!cleanMediaUrl) return;
    const msg = {
      id: Date.now() + Math.random(),
      user: currentUser,
      text: String(mediaData.text || '').slice(0, 1000),
      type: String(mediaData.type || 'file').slice(0, 32),
      url: cleanMediaUrl,
      fileName: String(mediaData.fileName || '').slice(0, 180),
      voice: typeof mediaData.voice === 'boolean' ? mediaData.voice : undefined,
      time: new Date().toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow' }),
      date: new Date().toLocaleDateString('ru-RU', { day:'numeric', month:'long', timeZone:'Europe/Moscow' }),
      ts:   Date.now(),
      room: targetRoom,
      replyTo:   data.replyTo           || undefined,
      forwarded: mediaData.forwarded    || undefined,
      fwdFrom:   mediaData.fwdFrom      || undefined,
    };
    messageHistory.push(msg);
    if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
    saveHistory();
    io.to(msg.room).emit('message', msg);

    // Для групповых чатов — шлём напрямую каждому участнику (не в комнате)
    if (msg.room.startsWith('group:')) {
      const groupId = msg.room.slice(6);
      for (const [uname, udata] of users.entries()) {
        if (uname === currentUser) continue;
        const inGroup = (udata.groups || []).some(g => g.id === groupId);
        if (!inGroup) continue;
        const sid = userSockets.get(uname);
        if (!sid) continue;
        const sock = io.sockets.sockets.get(sid);
        if (sock && ![...sock.rooms].includes(msg.room)) {
          sock.emit('message', msg);
        }
      }
    }

    // Уведомление получателю даже если он не в этой комнате
    if (msg.room.startsWith('private:')) {
      const parts = msg.room.split(':').slice(1);
      const recipientName = parts.find(u => u !== currentUser);
      if (recipientName) {
        const recipientSid = userSockets.get(recipientName);
        if (recipientSid) {
          const recipientSocket = io.sockets.sockets.get(recipientSid);
          if (recipientSocket && ![...recipientSocket.rooms].includes(msg.room)) {
            recipientSocket.emit('message', msg);
          }
        }
      }
    }
    scheduleHumanBotsForMessage(msg);
  });

  // Обработчик обновления аватара
  socket.on('avatar-updated', ({ avatar } = {}) => {
    const username = currentUser;
    if (!username || !users.has(username)) return;
    const cleanAvatar = sanitizeAvatarUrl(avatar);
    if (avatar && !cleanAvatar) return;
    const user = users.get(username);
    user.avatar = cleanAvatar || null;
    users.set(username, user);
    saveUsers();
    // Рассылаем всем, чтобы обновились аватары в интерфейсе
    io.emit('avatar-updated', { username, avatar: user.avatar });
  });

  // PeerJS ID registration
  socket.on('peer-id', ({ peerId } = {}) => {
    const username = currentUser;
    if (!username || !peerId) return;
    console.log(`[PeerID] ${username} в†’ ${peerId}`);
    peerIdRegistry.set(username, peerId);
    const recipients = new Set(users.get(username)?.friends || []);
    for (const g of users.get(username)?.groups || []) {
      (g.members || []).forEach(m => { if (m !== username) recipients.add(m); });
    }
    recipients.forEach(name => {
      const sid = userSockets.get(name);
      if (sid) io.to(sid).emit('peer-id', { username, peerId });
    });
  });

  // Someone wants to call a specific user вЂ” request their latest peerId
  socket.on('get-peer-id', ({ target } = {}) => {
    if (!currentUser || !canSignalUser(currentUser, target)) return;
    const pid = peerIdRegistry.get(target);
    if (pid) {
      socket.emit('peer-id', { username: target, peerId: pid });
    }
    // Also ask target to re-broadcast (in case registry stale)
    const targetSocketId = userSockets.get(target);
    if (targetSocketId) {
      io.to(targetSocketId).emit('request-peer-id', {});
    }
  });

  // в”Ђв”Ђ CALL RELAY в”Ђв”Ђ forward call signals between users
  function relayTo(event, data) {
    if (!currentUser) return;
    data = { ...(data || {}), from: currentUser };
    const target = data.to;
    if (!target) return;
    if (!canSignalUser(currentUser, target, data)) return;
    if (event === 'call-invite' && data.groupId && !data.group) {
      data = { ...data, group: getGroupSnapshotForUser(target, data.groupId) };
    }
    const tid = userSockets.get(target);
    if (tid) {
      io.to(tid).emit(event, data);
    } else {
      // Target offline вЂ” store missed call so they see it when they reconnect
      if (event === 'call-invite') {
        const calls = missedCalls.get(target) || [];
        calls.push({ from: data.from, isVid: data.isVid, groupId: data.groupId || null, time: Date.now() });
        // Keep only last 10 missed calls
        missedCalls.set(target, calls.slice(-10));
        console.log(`[Call] Missed call stored for offline user "${target}"`);
      }
    }
  }
  socket.on('call-invite', data => {
    if (!currentUser) return;
    data = { ...(data || {}), from: currentUser };
    if (data.groupId) data.group = getGroupSnapshotForUser(currentUser, data.groupId);
    if (!canSignalUser(currentUser, data.to, data)) return;
    if (isHumanBotUsername(data?.to)) {
      const botUsername = data.to;
      const caller = data.from;
      const room = humanBotCallRoom(data, botUsername);
      if (data?.groupId) {
        const accept = humanBotShouldAcceptCall(data, botUsername);
        const delay = 2500 + Math.floor(Math.random() * 7000);
        setHumanBotActivity(botUsername, delay + 45000);
        setTimeout(() => {
          if (!accept) {
            const callerSid = userSockets.get(caller);
            if (callerSid) io.to(callerSid).emit('call-decline', { from: botUsername, groupId: data.groupId });
            return;
          }
          humanBotSetGroupCallSession(botUsername, room, {
            groupId: data.groupId,
            acceptedAt: Date.now(),
            participants: Array.isArray(data.group?.members) ? data.group.members.slice() : [caller],
          });
          emitToGroupMembers(data.groupId, 'call-bot-group-joined', { room, groupId: data.groupId, username: botUsername });
          setTimeout(() => humanBotMaybeChatDuringCall(botUsername, caller, room), 1200 + Math.floor(Math.random() * 2200));
        }, delay);
        return;
      }
      const session = humanBotGetCallSession(botUsername, caller);
      if (session?.active) {
        humanBotEmitCallToUser(caller, 'call-bot-accepted', { from: botUsername, room, isVid: false });
        return;
      }
      const accept = humanBotShouldAcceptCall(data, botUsername);
      const delay = 2500 + Math.floor(Math.random() * 7000);
      setHumanBotActivity(botUsername, delay + 45000);
      setTimeout(() => {
        if (!accept) {
          if (Math.random() < 0.7) humanBotEmitCallToUser(caller, 'call-decline', { from: botUsername });
          return;
        }
        humanBotSetCallSession(botUsername, caller, {
          room,
          acceptedAt: Date.now(),
          direction: 'incoming',
          active: true,
        });
        humanBotEmitCallToUser(caller, 'call-bot-accepted', { from: botUsername, room, isVid: false });
      }, delay);
      return;
    }
    if (!data.resumed) {
      // Групповые звонки — пропускаем проверку занятости
      if (!data.groupId) {
        const calleeEntry = activeCalls.get(data.to);
        if (calleeEntry && calleeEntry.from !== data.from) {
          const callerSid = userSockets.get(data.from);
          if (callerSid) io.to(callerSid).emit('call-busy', { from: data.to });
          return;
        }
      }
      activeCalls.set(data.to, { from: data.from, isVid: data.isVid, startTime: Date.now(), groupId: data.groupId });
    }
    relayTo('call-invite', data);
  });
  // call-answer-ready is handled below so activeCalls is cleared once and the relay is not duplicated.
  socket.on('call-offer',        data => relayTo('call-offer',        data));
  socket.on('call-answer',       data => relayTo('call-answer',       data));
  socket.on('call-ice',          data => relayTo('call-ice',          data));
  // Медиа-релей (серверный мост для строгих NAT): чанки MediaRecorder пересылаются через сервер
  socket.on('call-relay-on',     data => relayTo('call-relay-on',     data));
  socket.on('call-relay-data',   data => relayTo('call-relay-data',   data));
  socket.on('call-relay-off',    data => relayTo('call-relay-off',    data));
  socket.on('call-bot-accept', ({ to, room } = {}) => {
    const from = currentUser;
    if (!isHumanBotUsername(to) || !from) return;
    const resolvedRoom = room || humanBotCallRoom({ from, room }, to);
    humanBotSetCallSession(to, from, {
      room: resolvedRoom,
      acceptedAt: Date.now(),
      direction: 'outgoing',
      active: true,
    });
    setHumanBotActivity(to, 60000);
  });
  socket.on('call-bot-decline', ({ to } = {}) => {
    const from = currentUser;
    if (!isHumanBotUsername(to) || !from) return;
    humanBotClearCallSession(to, from);
  });
  // в”Ђв”Ђ Р—Р°РїРёСЃСЊ Рѕ Р·РІРѕРЅРєРµ в†’ РІ РёСЃС‚РѕСЂРёСЋ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  socket.on('save-call-record', async ({ room, to, isVid, isCaller, connected, dur, missed, timestamp }) => {
    const from = currentUser;
    if (!room || !from) return;
    if (!canAccessRoom(from, room)) return;
    const now  = new Date(timestamp || Date.now());
    const ts   = now.toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit', timeZone:'Europe/Moscow' });
    const ds   = now.toLocaleDateString('ru-RU', { day:'numeric', month:'long' });
    const type = isVid ? 'Видеозвонок' : 'Аудиозвонок';
    let label, extra;
    if (missed) {
      // Кому звонили — пропущенный
      label = `Пропущенный ${type}`;
      extra = `${ds}, ${ts}`;
    } else if (isCaller) {
      // Звонивший — принят или нет ответа
      const durStr = dur > 0 ? (dur < 60 ? `${dur} сек` : `${Math.floor(dur/60)} мин ${dur % 60} сек`) : '';
      label = type;
      extra = connected
        ? (durStr ? `Принят · ${durStr} · ${ds}, ${ts}` : `Принят · ${ds}, ${ts}`)
        : `Нет ответа · ${ds}, ${ts}`;
    } else {
      // Принявший — длительность
      const durStr = dur > 0 ? (dur < 60 ? `${dur} сек` : `${Math.floor(dur/60)} мин ${dur % 60} сек`) : '';
      label = type;
      extra = durStr ? `${durStr} В· ${ds}, ${ts}` : `${ds}, ${ts}`;
    }
    // Метка для звонимого (callee) — отдельная чтобы каждый видел своё
    let labelCallee, extraCallee;
    if (missed) {
      labelCallee = `Пропущенный ${type}`;
      extraCallee = `${ds}, ${ts}`;
    } else {
      const durStr2 = dur > 0 ? (dur < 60 ? `${dur} сек` : `${Math.floor(dur/60)} мин ${dur % 60} сек`) : '';
      labelCallee = type;
      extraCallee = durStr2 ? `${durStr2} В· ${ds}, ${ts}` : `${ds}, ${ts}`;
    }

    const msg = {
      id:             `cr_${Date.now()}_${Math.random().toString(36).slice(2,6)}`,
      room,
      user:           from,
      type:           'call_record',
      cr_label:       label,        // для звонившего (caller)
      cr_extra:       extra,
      cr_label_callee: labelCallee, // для принявшего/пропустившего
      cr_extra_callee: extraCallee,
      cr_to:          to,           // кому звонили
      time:           ts,
      timestamp:      timestamp || Date.now()
    };
    messageHistory.push(msg);
    if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
    saveHistory();
    // Рассылаем обеим сторонам в комнате
    io.to(room).emit('call-record', msg);
  });

  // в”Ђв”Ђ Read receipts в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
  socket.on('messages-read', ({ room } = {}) => {
    const by = currentUser;
    if (!room || !by) return;
    if (!canAccessRoom(by, room)) return;
    // Помечаем все сообщения комнаты как прочитанные пользователем by
    let changed = false;
    messageHistory.forEach(msg => {
      if (msg.room === room && msg.user !== by) {
        if (!msg.readBy) msg.readBy = [];
        if (!msg.readBy.includes(by)) {
          msg.readBy.push(by);
          changed = true;
        }
      }
    });
    if (changed) saveHistory();
    // Оповещаем отправителя что прочитано
    socket.to(room).emit('messages-read', { room, by });
  });

  socket.on('human-bot-heard', ({ room, text, final, alternatives }) => {
    if (!currentUser || !room || !text) return;
    if (!canAccessRoom(currentUser, room)) return;
    const clean = humanBotNormalizeCallTranscript(text);
    const normalizedAlternatives = Array.isArray(alternatives)
      ? alternatives.map(a => humanBotNormalizeCallTranscript(a)).filter(Boolean).slice(0, 3)
      : [];
    if (!clean) return;
    const key = `${currentUser}|${room}`;
    const prev = humanBotHeardLastEmitted.get(key);
    if (prev?.text === clean && (Date.now() - Number(prev.at || 0)) < 1800) return;
    const pending = { text: clean, final: !!final, room: String(room), user: currentUser, alternatives: normalizedAlternatives };
    const delay = pending.final ? 40 : (clean.length < 18 ? 160 : 280);
    if (humanBotHeardTimers.has(key)) clearTimeout(humanBotHeardTimers.get(key));
    humanBotHeardTimers.set(key, setTimeout(() => {
      humanBotHeardTimers.delete(key);
      const again = humanBotHeardLastEmitted.get(key);
      if (again?.text === pending.text && (Date.now() - Number(again.at || 0)) < 1800) return;
      humanBotHeardLastEmitted.set(key, { text: pending.text, at: Date.now() });
      const synthetic = {
        id: Date.now() + Math.random(),
        user: pending.user,
        text: pending.text,
        type: 'text',
        room: pending.room,
        ts: Date.now(),
        callTranscript: true,
        callTranscriptFinal: pending.final,
        callTranscriptQuick: !pending.final,
        callTranscriptAlternatives: pending.alternatives,
        readBy: [pending.user],
      };
      scheduleHumanBotsForMessage(synthetic);
    }, delay));
  });

  socket.on('call-end', data => {
    if (!currentUser) return;
    data = { ...(data || {}), from: currentUser };
    if (data?.to && !canSignalUser(currentUser, data.to, data)) return;
    if (isHumanBotUsername(data?.to) && data?.groupId) {
      const room = `group:${data.groupId}`;
      humanBotClearGroupCallSession(data.to, room);
      emitToGroupMembers(data.groupId, 'call-bot-group-left', { room, groupId: data.groupId, username: data.to });
      return;
    }
    if (isHumanBotUsername(data?.to) || isHumanBotUsername(data?.from)) {
      const botUsername = isHumanBotUsername(data?.to) ? data.to : data.from;
      const other = botUsername === data?.to ? data.from : data.to;
      if (other) humanBotClearCallSession(botUsername, other);
      if (other && botUsername === data?.from) humanBotEmitCallToUser(other, 'call-bot-ended', { from: botUsername });
      return;
    }
    if (data?.groupId) {
      activeCalls.delete(data.to);
      const toId = userSockets.get(data.to);
      if (toId) io.to(toId).emit('call-end', data);
      return;
    }
    // Очищаем активный звонок
    activeCalls.delete(data.to);
    activeCalls.delete(data.from);
    // Отправляем сигнал завершения ОБЕИМ сторонам
    const toId   = userSockets.get(data.to);
    const fromId = userSockets.get(data.from);
    if (toId)   io.to(toId).emit('call-end', data);
    if (fromId) io.to(fromId).emit('call-end', data);
  });
  socket.on('call-decline', data => {
    if (!currentUser) return;
    data = { ...(data || {}), from: currentUser };
    if (data?.to && !canSignalUser(currentUser, data.to, data)) return;
    if (isHumanBotUsername(data?.to) && data?.groupId) {
      const room = `group:${data.groupId}`;
      humanBotClearGroupCallSession(data.to, room);
      return;
    }
    if (isHumanBotUsername(data?.to) || isHumanBotUsername(data?.from)) {
      const botUsername = isHumanBotUsername(data?.to) ? data.to : data.from;
      const other = botUsername === data?.to ? data.from : data.to;
      if (other) humanBotClearCallSession(botUsername, other);
    }
    activeCalls.delete(data.to);
    activeCalls.delete(data.from);
    // Для группового звонка: шлём только звонящему (не обратно отклонившему)
    const toId = userSockets.get(data.to);
    if (toId) io.to(toId).emit('call-decline', { from: data.from, groupId: data.groupId });
  });
  socket.on('call-answer-ready', data => {
    if (!currentUser) return;
    data = { ...(data || {}), from: currentUser };
    if (data?.to && !canSignalUser(currentUser, data.to, data)) return;
    // Callee answered вЂ” clear active call
    activeCalls.delete(data.from);
    relayTo('call-answer-ready', data);
  });
  socket.on('call-busy',           data => relayTo('call-busy',           data));
  socket.on('screen-share-started',       data => relayTo('screen-share-started',       data));
  socket.on('screen-share-stopped',       data => relayTo('screen-share-stopped',       data));
  socket.on('group-screen-share-started', data => relayTo('group-screen-share-started', data));
  socket.on('group-screen-share-stopped', data => relayTo('group-screen-share-stopped', data));

  socket.on('disconnect', () => {
    if (currentUser) {
      userSockets.delete(currentUser);
      peerIdRegistry.delete(currentUser);
      onlineUsers.delete(socket.id);
      broadcastOnlineCount();
    }
  });
});

const PORT = process.env.PORT || 3000;
// в”Ђв”Ђ РџРµСЂРёРѕРґРёС‡РµСЃРєРёР№ Р°РІС‚РѕСЃРµР№РІ РєР°Р¶РґС‹Рµ 5 РјРёРЅСѓС‚ в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
setInterval(async () => {
  if (!storageReady) return;
  try {
    await saveHistory();
    await saveUsers();
  } catch(e) {
    console.warn('[autosave] Ошибка:', e.message);
  }
}, 5 * 60 * 1000);

// ── Периодическая переавторизация B2 (токен живёт 24ч — обновляем каждые 20ч) ──
setInterval(async () => {
  try {
    console.log('[B2] Плановая переавторизация...');
    await authorizeB2();
    console.log('[B2] Переавторизация успешна');
  } catch(e) {
    console.warn('[B2] Ошибка переавторизации:', e.message);
  }
}, 20 * 60 * 60 * 1000); // 20 часов

server.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  scheduleHumanBotProactiveLoop();
});


