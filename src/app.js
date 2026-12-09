import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ScenarioStore, validateScenario } from './scenarios.js';
import { SessionManager } from './sessions.js';
import { buildReport, reportToMarkdown } from './report.js';
import { HttpError, hashToken, tokenMatches } from './util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const BODY_LIMIT = 1024 * 1024;

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}

function sendJson(res, status, data, headers = {}) {
  send(res, status, JSON.stringify(data), { 'Content-Type': MIME['.json'], ...headers });
}

function download(res, filename, contentType, body) {
  send(res, 200, body, {
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename="${filename.replace(/[^\w.-]+/g, '_')}"`,
  });
}

function csvCell(value) {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

async function readBody(req) {
  const type = req.headers['content-type'] || '';
  if (!type.startsWith('application/json')) throw new HttpError(415, 'unsupported_media_type', 'Send JSON');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) throw new HttpError(413, 'payload_too_large', 'Request body is too large');
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'invalid_json', 'Body is not valid JSON');
  }
}

function bearer(req, url) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  // EventSource and plain download links cannot send headers.
  return url.searchParams.get('token') || '';
}

export function lanUrls(port) {
  const urls = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const addr of list || []) {
      if (addr.family === 'IPv4' && !addr.internal) urls.push(`http://${addr.address}:${port}`);
    }
  }
  return urls;
}

export async function createApp({
  dataDir = path.join(ROOT, 'data'),
  catalogDir = path.join(ROOT, 'scenarios'),
  publicDir = path.join(ROOT, 'public'),
  publicUrl = process.env.PUBLIC_URL || '',
  adminKey = process.env.ADMIN_KEY || '',
  trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
  retentionDays = Number(process.env.SESSION_RETENTION_DAYS) || 0,
  rateLimit = true,
  logger = console,
} = {}) {
  const adminKeyHash = adminKey ? hashToken(adminKey) : null;
  const scenarios = new ScenarioStore({ catalogDir, customDir: path.join(dataDir, 'scenarios'), logger });
  const sessions = new SessionManager({ dataDir: path.join(dataDir, 'sessions'), logger });
  await scenarios.load();
  await sessions.load();

  // ââ Data retention ââââââââââââââââââââââââââââââââââââââââââââââââââ
  let retentionTimer = null;
  if (retentionDays > 0) {
    const purge = async () => {
      const n = await sessions.purgeOlderThan(retentionDays);
      if (n) logger.log(`[retention] removed ${n} session(s) older than ${retentionDays} days`);
    };
    await purge();
    retentionTimer = setInterval(() => purge().catch((err) => logger.error(err)), 6 * 3600 * 1000);
    retentionTimer.unref();
  }

  // ââ Rate limiting (fixed window per client and bucket) ââââââââââââââ
  const LIMITS = { lookup: [30, 60000], join: [20, 60000], write: [240, 60000] };
  const hits = new Map();
  // Behind a proxy, use the last X-Forwarded-For entry: it is the address the proxy itself saw.
  // Earlier entries come from the client and can be forged to dodge the limits.
  const clientIp = (req) => (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim())
    || req.socket.remoteAddress || 'unknown';
  function limit(req, bucket) {
    if (!rateLimit) return;
    const [max, windowMs] = LIMITS[bucket];
    const key = `${bucket}:${clientIp(req)}`;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) entry = { start: now, count: 0 };
    entry.count++;
    hits.set(key, entry);
    if (entry.count > max) throw new HttpError(429, 'rate_limited', 'Too many requests, try again in a minute');
  }
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (now - v.start > 60000) hits.delete(k);
  }, 60000);
  sweeper.unref();

  /** When ADMIN_KEY is set, creating sessions and changing scenarios require it. */
  function requireAdmin(req) {
    if (!adminKeyHash) return;
    if (!tokenMatches(String(req.headers['x-admin-key'] || ''), adminKeyHash)) {
      throw new HttpError(401, 'admin_required', 'This server requires the admin key');
    }
  }
  // ââ Live updates (Server-Sent Events) âââââââââââââââââââââââââââââââ
  const streams = new Map(); // sessionId -> Set<{ res, actor }>
  sessions.onChange((session) => {
    if (session.status === 'deleted') {
      for (const client of streams.get(session.id) || []) {
        client.res.write('event: deleted\ndata: {}\n\n');
        client.res.end();
      }
      streams.delete(session.id);
      return;
    }
    for (const client of streams.get(session.id) || []) {
      // Re-resolve participants so the view reflects current data.
      const actor = client.actor.kind === 'participant'
        ? { kind: 'participant', participant: session.participants.find((p) => p.id === client.actor.participant.id) }
        : client.actor;
      if (!actor.participant && actor.kind === 'participant') continue;
      client.res.write(`event: state\ndata: ${JSON.stringify(sessions.view(session, actor))}\n\n`);
    }
  });
  const heartbeat = setInterval(() => {
    for (const set of streams.values()) for (const c of set) c.res.write(': ping\n\n');
  }, 25000);
  heartbeat.unref();

  function openStream(req, res, session, actor) {
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 3000\n\n');
    res.write(`event: state\ndata: ${JSON.stringify(sessions.view(session, actor))}\n\n`);
    const client = { res, actor };
    if (!streams.has(session.id)) streams.set(session.id, new Set());
    streams.get(session.id).add(client);
    req.on('close', () => streams.get(session.id)?.delete(client));
  }

  // ââ Routes ââââââââââââââââââââââââââââââââââââââââââââââââââââââââââ
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    routes.push({ method, re, keys, handler });
  };

  route('GET', '/api/info', (ctx) => {
    const address = ctx.req.socket.server.address();
    const port = typeof address === 'object' && address ? address.port : null;
    sendJson(ctx.res, 200, {
      name: 'Tabletop Lab',
      version: PKG.version,
      publicUrl: publicUrl || null,
      lanUrls: port ? lanUrls(port) : [],
      adminRequired: Boolean(adminKeyHash),
    });
  });
  route('GET', '/api/health', (ctx) => sendJson(ctx.res, 200, { ok: true, version: PKG.version }));
  route('POST', '/api/admin/check', (ctx) => {
    limit(ctx.req, 'join');
    requireAdmin(ctx.req);
    sendJson(ctx.res, 200, { ok: true });
  });

  // Scenarios
  route('GET', '/api/scenarios', (ctx) => sendJson(ctx.res, 200, { scenarios: scenarios.list() }));
  route('GET', '/api/scenarios/:id', (ctx) => {
    const { scenario, source } = scenarios.get(ctx.params.id);
    sendJson(ctx.res, 200, { scenario, source });
  });
  route('GET', '/api/scenarios/:id/export', (ctx) => {
    const { scenario } = scenarios.get(ctx.params.id);
    download(ctx.res, `${scenario.id}.json`, MIME['.json'], JSON.stringify(scenario, null, 2) + '\n');
  });
  route('POST', '/api/scenarios/validate', async (ctx) => {
    const result = validateScenario(await readBody(ctx.req));
    sendJson(ctx.res, 200, { ok: result.ok, errors: result.errors, scenario: result.scenario });
  });
  route('POST', '/api/scenarios', async (ctx) => {
    requireAdmin(ctx.req);
    const { scenario, created } = await scenarios.save(await readBody(ctx.req));
    sendJson(ctx.res, created ? 201 : 200, { scenario });
  });
  route('DELETE', '/api/scenarios/:id', async (ctx) => {
    requireAdmin(ctx.req);
    await scenarios.remove(ctx.params.id);
    send(ctx.res, 204, '');
  });

  // Sessions
  route('POST', '/api/sessions', async (ctx) => {
    requireAdmin(ctx.req);
    const body = await readBody(ctx.req);
    const { scenario } = scenarios.get(String(body.scenarioId || ''));
    const { session, token } = sessions.create(scenario, { facilitatorName: body.facilitatorName });
    sendJson(ctx.res, 201, { sessionId: session.id, code: session.code, facilitatorToken: token });
  });
  route('GET', '/api/join/:code', (ctx) => {
    limit(ctx.req, 'lookup');
    sendJson(ctx.res, 200, sessions.lobbyInfo(sessions.findByCode(ctx.params.code)));
  });
  route('POST', '/api/sessions/:id/join', async (ctx) => {
    limit(ctx.req, 'join');
    const session = sessions.get(ctx.params.id);
    const { participant, token } = sessions.join(session, await readBody(ctx.req));
    sendJson(ctx.res, 201, { participantId: participant.id, participantToken: token });
  });
  route('GET', '/api/sessions/:id/state', (ctx) => {
    const session = sessions.get(ctx.params.id);
    sendJson(ctx.res, 200, sessions.view(session, sessions.requireActor(session, ctx.token)));
  });
  route('GET', '/api/sessions/:id/stream', (ctx) => {
    const session = sessions.get(ctx.params.id);
    openStream(ctx.req, ctx.res, session, sessions.requireActor(session, ctx.token));
  });

  const facilitatorRoute = (method, pattern, fn, status = 200) => route(method, pattern, async (ctx) => {
    const session = sessions.get(ctx.params.id);
    sessions.requireFacilitator(session, ctx.token);
    const body = method === 'POST' ? await readBody(ctx.req) : {};
    const result = await fn(session, body, ctx);
    if (result === undefined) sendJson(ctx.res, status, { ok: true, rev: session.rev });
    else if (result !== null) sendJson(ctx.res, status, result);
  });

  facilitatorRoute('POST', '/api/sessions/:id/control', (s, b) => { sessions.control(s, b.action); });
  facilitatorRoute('POST', '/api/sessions/:id/release', (s, b) => sessions.release(s, b.injectId), 201);
  facilitatorRoute('POST', '/api/sessions/:id/observations', (s, b) => sessions.addObservation(s, b), 201);
  facilitatorRoute('DELETE', '/api/sessions/:id/observations/:oid', (s, b, ctx) => { sessions.removeObservation(s, ctx.params.oid); });
  facilitatorRoute('POST', '/api/sessions/:id/actions', (s, b) => sessions.addAction(s, b), 201);
  facilitatorRoute('DELETE', '/api/sessions/:id/actions/:aid', (s, b, ctx) => { sessions.removeAction(s, ctx.params.aid); });
  facilitatorRoute('POST', '/api/sessions/:id/summary', (s, b) => { sessions.setSummary(s, b); });
  facilitatorRoute('POST', '/api/sessions/:id/announcements', (s, b) => sessions.addAnnouncement(s, b), 201);
  facilitatorRoute('DELETE', '/api/sessions/:id', async (s) => { await sessions.remove(s); });
  facilitatorRoute('GET', '/api/sessions/:id/report', (s) => buildReport(s, sessions.elapsedMs(s)));
  facilitatorRoute('GET', '/api/sessions/:id/actions.csv', (s, b, ctx) => {
    const actions = buildReport(s, sessions.elapsedMs(s)).actions;
    const rows = [
      ['action', 'owner', 'due', 'priority', 'objective'],
      ...actions.map((a) => [a.text, a.owner, a.due, a.priority, a.objective]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    download(
      ctx.res,
      `actions-${s.scenario.id}-${(s.startedAt || s.createdAt).slice(0, 10)}.csv`,
      'text/csv; charset=utf-8',
      `\uFEFF${csv}`,
    );
    return null;
  });
  facilitatorRoute('GET', '/api/sessions/:id/report.md', (s, b, ctx) => {
    const lang = ctx.url.searchParams.get('lang') === 'es' ? 'es' : 'en';
    const md = reportToMarkdown(buildReport(s, sessions.elapsedMs(s)), lang);
    download(ctx.res, `report-${s.scenario.id}-${(s.startedAt || s.createdAt).slice(0, 10)}.md`, 'text/markdown; charset=utf-8', md);
    return null;
  });
  facilitatorRoute('GET', '/api/sessions/:id/export', (s, b, ctx) => {
    const data = JSON.stringify(sessions.exportSession(s), null, 2) + '\n';
    download(ctx.res, `session-${s.scenario.id}-${(s.startedAt || s.createdAt).slice(0, 10)}.json`, MIME['.json'], data);
    return null;
  });

  route('POST', '/api/sessions/:id/decisions', async (ctx) => {
    const session = sessions.get(ctx.params.id);
    const actor = sessions.requireActor(session, ctx.token);
    sendJson(ctx.res, 201, sessions.addDecision(session, actor, await readBody(ctx.req)));
  });

  // ââ Static files ââââââââââââââââââââââââââââââââââââââââââââââââââââ
  async function serveStatic(req, res, pathname) {
    if (pathname === '/') pathname = '/index.html';
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return send(res, 400, 'Bad request');
    }
    const file = path.resolve(publicDir, '.' + decoded);
    if (!file.startsWith(publicDir + path.sep)) return send(res, 404, 'Not found');
    try {
      const body = await fs.readFile(file);
      send(res, 200, req.method === 'HEAD' ? undefined : body, {
        'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
    } catch {
      send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    }
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') limit(req, 'write');
        for (const r of routes) {
          if (r.method !== req.method) continue;
          const m = r.re.exec(url.pathname);
          if (!m) continue;
          const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
          await r.handler({ req, res, url, params, token: bearer(req, url) });
          return;
        }
        throw new HttpError(404, 'not_found', 'Unknown API route');
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
      await serveStatic(req, res, url.pathname);
    } catch (err) {
      if (!(err instanceof HttpError)) logger.error(err);
      const status = err instanceof HttpError ? err.status : 500;
      if (res.headersSent) return res.end();
      sendJson(res, status, {
        error: err instanceof HttpError ? err.code : 'internal_error',
        message: err instanceof HttpError ? err.message : 'Internal error',
        details: err.details,
      });
    }
  });

  server.on('close', () => {
    clearInterval(heartbeat);
    clearInterval(sweeper);
    if (retentionTimer) clearInterval(retentionTimer);
  });
  const closeStreams = () => {
    for (const set of streams.values()) for (const c of set) c.res.end();
    streams.clear();
  };

  return { server, scenarios, sessions, closeStreams };
}
