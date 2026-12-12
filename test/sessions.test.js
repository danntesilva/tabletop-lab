import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionManager } from '../src/sessions.js';
import { validateScenario } from '../src/scenarios.js';
import { buildReport, deriveObjectiveStatus, reportToMarkdown } from '../src/report.js';
import { minimalScenario, silent, tempDir } from './helpers.js';

const scenario = validateScenario(minimalScenario()).scenario;

async function setup() {
  let now = 1_000_000;
  const mgr = new SessionManager({ dataDir: await tempDir(), logger: silent, now: () => now });
  return { mgr, advance: (ms) => { now += ms; } };
}

test('a full exercise: clock, releases, decisions, evaluation and report', async () => {
  const { mgr, advance } = await setup();
  const { session, token } = mgr.create(scenario, { facilitatorName: 'Dan' });
  assert.match(session.code, /^[A-Z2-9]{6}$/);
  assert.equal(mgr.authenticate(session, token).kind, 'facilitator');
  assert.equal(mgr.authenticate(session, 'wrong'), null);

  const it = mgr.join(session, { name: 'Ana', roleId: 'it' });
  const comms = mgr.join(session, { name: 'Bruno', roleId: 'comms' });
  const itActor = mgr.authenticate(session, it.token);
  const commsActor = mgr.authenticate(session, comms.token);
  assert.equal(itActor.participant.name, 'Ana');

  assert.throws(() => mgr.release(session, 'i1'), { code: 'not_running' });
  assert.throws(() => mgr.addDecision(session, itActor, { text: 'x' }), { code: 'not_running' });

  mgr.control(session, 'start');
  advance(60_000);
  mgr.release(session, 'i1');
  assert.throws(() => mgr.release(session, 'i1'), { code: 'already_released' });
  mgr.release(session, 'i2'); // only for comms

  // Role targeting: IT cannot see i2, comms sees both.
  assert.deepEqual(mgr.view(session, itActor).scenario.injects.map((i) => i.id), ['i1']);
  assert.deepEqual(mgr.view(session, commsActor).scenario.injects.map((i) => i.id), ['i1', 'i2']);
  assert.throws(() => mgr.addDecision(session, itActor, { text: 'peek', injectId: 'i2' }), { code: 'inject_not_available' });

  // Participants never see facilitator notes, observations or secrets.
  const pView = JSON.stringify(mgr.view(session, itActor));
  assert.ok(!pView.includes('tokenHash') && !pView.includes('facilitatorNotes') && !pView.includes('observations'));
  assert.ok(!JSON.stringify(mgr.view(session, { kind: 'facilitator' })).includes('tokenHash'));

  advance(30_000);
  const d = mgr.addDecision(session, itActor, { text: 'IT lead coordinates', injectId: 'i1', roleId: 'comms' });
  assert.equal(d.roleId, 'it', 'participants always decide as their own role');
  assert.equal(d.elapsedMs, 90_000);
  mgr.addDecision(session, { kind: 'facilitator' }, { text: 'Comms drafts holding statement', injectId: 'i2', roleId: 'comms' });

  mgr.control(session, 'pause');
  advance(600_000); // paused time does not count
  assert.equal(mgr.elapsedMs(session), 90_000);
  mgr.control(session, 'resume');
  advance(10_000);

  mgr.addObservation(session, { text: 'Clear lead', objectiveId: 'obj1', decisionId: d.id, rating: 'met' });
  mgr.addObservation(session, { text: 'Slow to escalate', objectiveId: 'obj1', rating: 'partial' });
  assert.throws(() => mgr.addObservation(session, { text: 'x', rating: 'great' }), { code: 'invalid_rating' });
  mgr.addAction(session, { text: 'Write escalation list', owner: 'IT', due: '2027-01-15', priority: 'high', objectiveId: 'obj1' });
  assert.throws(() => mgr.addAction(session, { text: 'x', due: 'tomorrow' }), { code: 'invalid_due' });
  mgr.setSummary(session, { strengths: 'Fast triage', objectiveRatings: { obj2: 'not_met' } });

  mgr.control(session, 'end');
  assert.throws(() => mgr.join(session, { name: 'Late', roleId: 'it' }), { code: 'session_ended' });
  assert.throws(() => mgr.addDecision(session, itActor, { text: 'late' }), { code: 'not_running' });

  const report = buildReport(session, mgr.elapsedMs(session));
  assert.equal(report.meta.elapsedMs, 100_000);
  assert.equal(report.objectives[0].status, 'partial');
  assert.equal(report.objectives[0].statusSource, 'observations');
  assert.equal(report.objectives[1].status, 'not_met');
  assert.equal(report.objectives[1].statusSource, 'facilitator');
  assert.equal(report.injects.find((i) => i.id === 'i1').decisions.length, 1);
  assert.ok(report.chronology.some((c) => c.type === 'inject_released'));

  const mdEs = reportToMarkdown(report, 'es');
  assert.match(mdEs, /Informe posterior al ejercicio/);
  assert.match(mdEs, /Write escalation list/);
  assert.match(reportToMarkdown(report, 'en'), /After-action report/);
  assert.match(reportToMarkdown(report, 'pt-BR'), /Relatório pós-exercício/);

  await mgr.flush();
});

test('sessions survive a restart, and a running clock is paused', async () => {
  const { mgr, advance } = await setup();
  const { session, token } = mgr.create(scenario);
  mgr.control(session, 'start');
  advance(5_000);
  await mgr.flush();

  const again = new SessionManager({ dataDir: mgr.dir, logger: silent, now: () => 1_000_000 + 20_000 });
  await again.load();
  const restored = again.findByCode(session.code.toLowerCase());
  assert.equal(restored.status, 'paused');
  assert.equal(again.authenticate(restored, token).kind, 'facilitator');
});

test('objective status derivation', () => {
  assert.equal(deriveObjectiveStatus([]), 'unrated');
  assert.equal(deriveObjectiveStatus([null, 'met']), 'met');
  assert.equal(deriveObjectiveStatus(['not_met', 'not_met']), 'not_met');
  assert.equal(deriveObjectiveStatus(['met', 'not_met']), 'partial');
});

test('markdown export escapes user text', async () => {
  const { mgr } = await setup();
  const { session } = mgr.create(scenario);
  mgr.control(session, 'start');
  mgr.addObservation(session, { text: '<script>alert(1)</script> | pipe', objectiveId: 'obj1' });
  const md = reportToMarkdown(buildReport(session, 0), 'en');
  assert.ok(!md.includes('<script>'));
  assert.ok(md.includes('\\<script\\>'));
  await mgr.flush();
});
