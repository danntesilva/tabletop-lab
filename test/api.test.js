import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { minimalScenario, silent, tempDir } from './helpers.js';

let app;
let base;

before(async () => {
  app = await createApp({ dataDir: await tempDir(), logger: silent });
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
});

after(async () => {
  app.closeStreams();
  await new Promise((resolve) => app.server.close(resolve));
  await app.sessions.flush();
});

async function call(method, path, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, data, headers: res.headers };
}

/** Read the first `state` event from the SSE stream. */
async function firstStreamState(path) {
  const controller = new AbortController();
  const res = await fetch(base + path, { signal: controller.signal });
  assert.equal(res.headers.get('content-type'), 'text/event-stream; charset=utf-8');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const match = buffer.match(/event: state\ndata: (.*)\n\n/);
    if (match) {
      controller.abort();
      return JSON.parse(match[1]);
    }
  }
  throw new Error('stream ended without state');
}

test('static pages are served with a strict content security policy', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal((await fetch(base + '/../package.json')).status, 404);
  assert.equal((await fetch(base + '/%2e%2e/package.json')).status, 404);
});

test('scenario catalog, import and export', async () => {
  const list = await call('GET', '/api/scenarios');
  assert.equal(list.status, 200);
  assert.ok(list.data.scenarios.some((s) => s.id === 'ransomware-es'));

  const exported = await fetch(`${base}/api/scenarios/bec-en/export`);
  assert.match(exported.headers.get('content-disposition'), /attachment; filename="bec-en.json"/);

  const invalid = await call('POST', '/api/scenarios', { body: { id: 'x' } });
  assert.equal(invalid.status, 422);
  assert.ok(invalid.data.details.length > 0);

  const created = await call('POST', '/api/scenarios', { body: minimalScenario() });
  assert.equal(created.status, 201);
  const updated = await call('POST', '/api/scenarios', { body: minimalScenario({ title: 'Renamed' }) });
  assert.equal(updated.status, 200);
  assert.equal((await call('GET', '/api/scenarios/test-scenario')).data.scenario.title, 'Renamed');

  const conflict = await call('POST', '/api/scenarios', { body: { ...(await call('GET', '/api/scenarios/bec-es')).data.scenario } });
  assert.equal(conflict.status, 409);

  const wrongType = await fetch(`${base}/api/scenarios`, { method: 'POST', body: '{}', headers: { 'Content-Type': 'text/plain' } });
  assert.equal(wrongType.status, 415);
});

test('an exercise end to end over HTTP', async () => {
  const created = await call('POST', '/api/sessions', { body: { scenarioId: 'test-scenario', facilitatorName: 'Dan' } });
  assert.equal(created.status, 201);
  const { sessionId, code, facilitatorToken: fac } = created.data;

  const lobby = await call('GET', `/api/join/${code.toLowerCase()}`);
  assert.equal(lobby.data.title, 'Renamed');
  assert.equal(lobby.data.roles.length, 2);
  assert.ok(!JSON.stringify(lobby.data).includes('injects'));

  const joined = await call('POST', `/api/sessions/${sessionId}/join`, { body: { name: 'Ana', roleId: 'it' } });
  assert.equal(joined.status, 201);
  const pt = joined.data.participantToken;

  // Participants cannot drive the exercise.
  assert.equal((await call('POST', `/api/sessions/${sessionId}/control`, { body: { action: 'start' }, token: pt })).status, 403);
  assert.equal((await call('GET', `/api/sessions/${sessionId}/report`, { token: pt })).status, 403);
  assert.equal((await call('GET', `/api/sessions/${sessionId}/actions.csv`, { token: pt })).status, 403);
  assert.equal((await call('GET', `/api/sessions/${sessionId}/state`)).status, 401);

  assert.equal((await call('POST', `/api/sessions/${sessionId}/control`, { body: { action: 'start' }, token: fac })).status, 200);
  assert.equal((await call('POST', `/api/sessions/${sessionId}/release`, { body: { injectId: 'i1' }, token: fac })).status, 201);

  const state = await firstStreamState(`/api/sessions/${sessionId}/stream?token=${pt}`);
  assert.equal(state.actor.kind, 'participant');
  assert.deepEqual(state.scenario.injects.map((i) => i.id), ['i1']);

  const decision = await call('POST', `/api/sessions/${sessionId}/decisions`, { body: { text: 'Isolate the file server', injectId: 'i1' }, token: pt });
  assert.equal(decision.status, 201);

  const obs = await call('POST', `/api/sessions/${sessionId}/observations`, {
    body: { text: 'Good call', objectiveId: 'obj1', decisionId: decision.data.id, rating: 'met' }, token: fac,
  });
  assert.equal(obs.status, 201);
  assert.equal(obs.data.injectId, 'i1');

  const action = await call('POST', `/api/sessions/${sessionId}/actions`, { body: { text: 'Test restores monthly', owner: 'IT', priority: 'high' }, token: fac });
  assert.equal(action.status, 201);
  const unsafeAction = await call('POST', `/api/sessions/${sessionId}/actions`, {
    body: { text: '=HYPERLINK("https://example.test", "open"),\nnext step', owner: '+SUM(A1:A2)', due: '2026-12-31', priority: 'medium' }, token: fac,
  });
  assert.equal(unsafeAction.status, 201);
  const secondUnsafeAction = await call('POST', `/api/sessions/${sessionId}/actions`, {
    body: { text: '-1+2', owner: '@SUM(A1:A2)', priority: 'low' }, token: fac,
  });
  assert.equal(secondUnsafeAction.status, 201);
  await call('POST', `/api/sessions/${sessionId}/summary`, { body: { strengths: 'Quick isolation' }, token: fac });
  await call('POST', `/api/sessions/${sessionId}/control`, { body: { action: 'end' }, token: fac });

  const report = await call('GET', `/api/sessions/${sessionId}/report`, { token: fac });
  assert.equal(report.status, 200);
  assert.equal(report.data.objectives[0].status, 'met');
  assert.equal(report.data.actions[0].text, 'Test restores monthly');

  const md = await fetch(`${base}/api/sessions/${sessionId}/report.md?lang=es&token=${fac}`);
  assert.match(md.headers.get('content-disposition'), /attachment/);
  assert.match(await md.text(), /Qué funcionó/);

  const csv = await fetch(`${base}/api/sessions/${sessionId}/actions.csv?token=${fac}`);
  assert.equal(csv.status, 200);
  assert.equal(csv.headers.get('content-type'), 'text/csv; charset=utf-8');
  const csvBytes = new Uint8Array(await csv.arrayBuffer());
  assert.deepEqual([...csvBytes.slice(0, 3)], [0xef, 0xbb, 0xbf]);
  const csvText = new TextDecoder('utf-8', { ignoreBOM: true }).decode(csvBytes);
  assert.ok(csvText.includes('"action","owner","due","priority","objective"'));
  assert.ok(csvText.includes(`"'=HYPERLINK(""https://example.test"", ""open""),\nnext step"`));
  assert.ok(csvText.includes(`"'+SUM(A1:A2)"`));
  assert.ok(csvText.includes(`"'-1+2"`));
  assert.ok(csvText.includes(`"'@SUM(A1:A2)"`));

  const exported = await call('GET', `/api/sessions/${sessionId}/export?token=${fac}`);
  assert.equal(exported.data.format, 'tabletop-lab/session');
  assert.ok(!JSON.stringify(exported.data).includes('tokenHash'));
});
