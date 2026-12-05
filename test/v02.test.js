import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { SessionManager } from '../src/sessions.js';
import { validateScenario } from '../src/scenarios.js';
import { buildReport } from '../src/report.js';
import { minimalScenario, silent, tempDir } from './helpers.js';

async function start(options = {}) {
  const app = await createApp({ dataDir: await tempDir(), logger: silent, ...options });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (method, path, { body, token, admin } = {}) => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    if (admin) headers['X-Admin-Key'] = admin;
    const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : null };
  };
  const stop = async () => {
    app.closeStreams();
    await new Promise((resolve) => app.server.close(resolve));
    await app.sessions.flush();
  };
  return { app, call, stop };
}

test('ADMIN_KEY protects session creation and scenario changes', async () => {
  const { call, stop } = await start({ adminKey: 's3cret' });
  try {
    assert.equal((await call('GET', '/api/info')).data.adminRequired, true);
    assert.equal((await call('GET', '/api/health')).data.ok, true);
    assert.equal((await call('POST', '/api/sessions', { body: { scenarioId: 'bec-en' } })).status, 401);
    assert.equal((await call('POST', '/api/sessions', { body: { scenarioId: 'bec-en' }, admin: 'wrong' })).status, 401);
    assert.equal((await call('POST', '/api/scenarios', { body: minimalScenario() })).status, 401);
    assert.equal((await call('POST', '/api/scenarios', { body: minimalScenario(), admin: 's3cret' })).status, 201);
    assert.equal((await call('DELETE', '/api/scenarios/test-scenario')).status, 401);
    const created = await call('POST', '/api/sessions', { body: { scenarioId: 'bec-en' }, admin: 's3cret' });
    assert.equal(created.status, 201);
    // Joining and reading stay open to participants.
    assert.equal((await call('GET', `/api/join/${created.data.code}`)).status, 200);
    assert.equal((await call('POST', '/api/admin/check', { admin: 's3cret' })).status, 200);
  } finally {
    await stop();
  }
});

test('join code lookups are rate limited', async () => {
  const { call, stop } = await start();
  try {
    let last;
    for (let i = 0; i < 31; i++) last = await call('GET', '/api/join/ZZZZZZ');
    assert.equal(last.status, 429);
  } finally {
    await stop();
  }
});

test('with TRUST_PROXY, forged X-Forwarded-For entries do not bypass rate limits', async () => {
  const { app, stop } = await start({ trustProxy: true });
  try {
    const url = `http://127.0.0.1:${app.server.address().port}/api/join/ZZZZZZ`;
    let last;
    for (let i = 0; i < 31; i++) {
      // The client forges a new first entry each time; the proxy appends the real address.
      last = await fetch(url, { headers: { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.7` } });
      await last.text();
    }
    assert.equal(last.status, 429);
    const other = await fetch(url, { headers: { 'X-Forwarded-For': '198.51.100.9' } });
    assert.equal(other.status, 404);
  } finally {
    await stop();
  }
});

test('announcements reach the right roles and the report; sessions can be deleted', async () => {
  const { app, call, stop } = await start();
  try {
    const { data } = await call('POST', '/api/sessions', { body: { scenarioId: 'ransomware-en' } });
    const fac = data.facilitatorToken;
    const it = (await call('POST', `/api/sessions/${data.sessionId}/join`, { body: { name: 'Ana', roleId: 'ti' } })).data.participantToken;
    const legal = (await call('POST', `/api/sessions/${data.sessionId}/join`, { body: { name: 'Leo', roleId: 'legales' } })).data.participantToken;
    await call('POST', `/api/sessions/${data.sessionId}/control`, { body: { action: 'start' }, token: fac });
    assert.equal((await call('POST', `/api/sessions/${data.sessionId}/announcements`, { body: { text: '10 minutes left' }, token: fac })).status, 201);
    await call('POST', `/api/sessions/${data.sessionId}/announcements`, { body: { text: 'Legal only', roleId: 'legales' }, token: fac });
    assert.equal((await call('POST', `/api/sessions/${data.sessionId}/announcements`, { body: { text: 'x' }, token: it })).status, 403);

    const itState = (await call('GET', `/api/sessions/${data.sessionId}/state`, { token: it })).data;
    const legalState = (await call('GET', `/api/sessions/${data.sessionId}/state`, { token: legal })).data;
    assert.deepEqual(itState.announcements.map((a) => a.text), ['10 minutes left']);
    assert.equal(legalState.announcements.length, 2);

    const report = buildReport(app.sessions.get(data.sessionId), 0);
    assert.equal(report.chronology.filter((c) => c.type === 'announcement').length, 2);

    assert.equal((await call('DELETE', `/api/sessions/${data.sessionId}`, { token: it })).status, 403);
    assert.equal((await call('DELETE', `/api/sessions/${data.sessionId}`, { token: fac })).status, 200);
    assert.equal((await call('GET', `/api/join/${data.code}`)).status, 404);
    assert.equal((await call('GET', `/api/sessions/${data.sessionId}/state`, { token: fac })).status, 404);
  } finally {
    await stop();
  }
});

test('retention removes old ended sessions and keeps recent or running ones', async () => {
  let now = Date.parse('2026-01-01T00:00:00Z');
  const mgr = new SessionManager({ dataDir: await tempDir(), logger: silent, now: () => now });
  const scenario = validateScenario(minimalScenario()).scenario;
  const old = mgr.create(scenario).session;
  mgr.control(old, 'start');
  mgr.control(old, 'end');
  old.endedAt = '2025-11-01T00:00:00Z';
  const running = mgr.create(scenario).session;
  mgr.control(running, 'start');
  running.updatedAt = '2025-11-01T00:00:00Z';
  const recent = mgr.create(scenario).session;
  mgr.control(recent, 'start');
  mgr.control(recent, 'end');
  now += 1000;
  assert.equal(await mgr.purgeOlderThan(30), 1);
  assert.throws(() => mgr.get(old.id), { code: 'session_not_found' });
  assert.ok(mgr.get(running.id) && mgr.get(recent.id));
  await mgr.flush();
});
