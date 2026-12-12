'use strict';

const { isIP } = require('node:net');

const TRANSIENT_CODES = new Set(['ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT',
  'ECONNABORTED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH']);
const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const REPLAYABLE_METHODS = new Set(['get', 'head', 'options', 'put', 'delete']);

function createSelfClient({ axios, http = require('node:http'), https = require('node:https'),
  dns = require('node:dns'), url, fallbackIPs = [], logger = console,
  sleep = delay => new Promise(resolve => setTimeout(resolve, delay)) }) {
  const endpoint = new URL(url);
  if (!['https:', 'http:'].includes(endpoint.protocol)) throw new Error('SELF_URL must use HTTP or HTTPS');
  const baseUrl = endpoint.href.replace(/\/+$/, '');
  const hostname = endpoint.hostname.replace(/^\[|\]$/g, '');
  const candidates = [...new Set(fallbackIPs.map(ip => String(ip).trim()).filter(ip => isIP(ip)))].slice(0, 4);
  const agents = [];

  function routeFor(ip) {
    const family = ip ? isIP(ip) : 4;
    const lookup = (host, options, callback) => {
      if (typeof options === 'function') { callback = options; options = {}; }
      if (!ip || host !== hostname) return dns.lookup(host, options, callback);
      // Node's automatic family selection requests an array with all: true.
      queueMicrotask(() => options?.all
        ? callback(null, [{ address: ip, family }])
        : callback(null, ip, family));
    };
    const httpAgent = new http.Agent({ keepAlive: false, lookup });
    const httpsAgent = new https.Agent({ keepAlive: false, lookup,
      ...(isIP(hostname) ? {} : { servername: hostname }) });
    agents.push(httpAgent, httpsAgent);
    return { httpAgent, httpsAgent, family, label: ip ? `IP ${ip}` : 'DNS' };
  }

  const normalRoute = routeFor();
  const routes = candidates.length ? [normalRoute, ...candidates.map(routeFor)] : [normalRoute, normalRoute, normalRoute];

  async function request(method, fileName, opts = {}) {
    method = String(method).toLowerCase();
    const target = `${baseUrl}/f?p=${encodeURIComponent(fileName)}`;
    const data = opts.data;
    const stream = data && (typeof data.pipe === 'function' || typeof data[Symbol.asyncIterator] === 'function');
    const attempts = REPLAYABLE_METHODS.has(method) && !stream ? routes : routes.slice(0, 1);
    for (let index = 0; index < attempts.length; index++) {
      const route = attempts[index];
      const cfg = { maxContentLength: Infinity, maxBodyLength: Infinity, timeout: 300000,
        validateStatus: status => status < 500, ...opts.cfg,
        family: route.family, httpAgent: route.httpAgent, httpsAgent: route.httpsAgent };
      try {
        const response = ['get', 'head', 'options', 'delete'].includes(method)
          ? await axios[method](target, cfg)
          : await axios[method](target, data, cfg);
        if (response.status >= 400) {
          throw Object.assign(new Error(`[SELF] ${method.toUpperCase()} failed ${response.status}`), { response });
        }
        return response;
      } catch (error) {
        const status = error.response?.status;
        const transient = status ? TRANSIENT_STATUSES.has(status) : TRANSIENT_CODES.has(error.code);
        const code = /^[A-Z0-9_]{1,50}$/.test(error.code || '') ? error.code : 'REQUEST_FAILED';
        const name = String(fileName).replace(/[\r\n\t]/g, '_').slice(0, 180);
        // Axios errors can contain headers and request bodies; log only metadata.
        logger.error?.(`[SELF] ${method.toUpperCase()} ${name} попытка ${index + 1}/${attempts.length} (${route.label}): ${status ? 'HTTP ' + status : code}`);
        if (!transient || index === attempts.length - 1 || opts.cfg?.signal?.aborted) throw error;
        error.response?.data?.destroy?.();
        await sleep(Math.min(250 * (2 ** index), 1000));
      }
    }
  }

  request.close = () => agents.forEach(agent => agent.destroy());
  return request;
}

module.exports = { createSelfClient };
