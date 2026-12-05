import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ScenarioStore, validateScenario } from '../src/scenarios.js';
import { readJsonFiles } from '../src/util.js';
import { minimalScenario, silent, tempDir } from './helpers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every catalog scenario is valid and has a unique id', async () => {
  const files = await readJsonFiles(path.join(root, 'scenarios'), { recursive: true });
  assert.ok(files.length >= 6);
  const ids = new Set();
  for (const { file, data, error } of files) {
    assert.ifError(error);
    const result = validateScenario(data);
    assert.deepEqual(result.errors, [], file);
    assert.ok(!ids.has(result.scenario.id), `duplicate id ${result.scenario.id}`);
    ids.add(result.scenario.id);
  }
});

test('Spanish and English catalogs offer the same scenarios', async () => {
  const files = await readJsonFiles(path.join(root, 'scenarios'), { recursive: true });
  const byLang = {};
  for (const { data } of files) (byLang[data.lang] ||= []).push(data);
  assert.equal(byLang.es.length, byLang.en.length);
});

test('validation normalizes and sorts injects', () => {
  const { ok, scenario } = validateScenario(minimalScenario());
  assert.ok(ok);
  assert.deepEqual(scenario.injects.map((i) => i.id), ['i1', 'i2']);
  assert.equal(scenario.durationMinutes, 45);
  assert.equal(scenario.format, 'tabletop-lab/scenario');
});

test('validation reports broken references, bad ids and missing fields', () => {
  const bad = minimalScenario({
    id: '../etc/passwd',
    title: '',
    injects: [{ id: 'x', title: 'X', body: 'Y', roles: ['ghost'], objectives: ['nope'] }],
    objectives: [{ id: 'a', text: 'A' }, { id: 'a', text: 'B' }],
  });
  const { ok, errors } = validateScenario(bad);
  assert.equal(ok, false);
  const paths = errors.map((e) => e.path);
  for (const p of ['id', 'title', 'injects[0].roles[0]', 'injects[0].objectives[0]', 'objectives[1].id']) {
    assert.ok(paths.includes(p), `expected an error at ${p}, got ${paths.join(', ')}`);
  }
});

test('validation rejects non-objects and oversize text', () => {
  assert.equal(validateScenario(null).ok, false);
  assert.equal(validateScenario([]).ok, false);
  const { ok } = validateScenario(minimalScenario({ context: 'x'.repeat(20000) }));
  assert.equal(ok, false);
});

test('store keeps catalog scenarios read-only and saves custom ones', async () => {
  const dir = await tempDir();
  const store = new ScenarioStore({ catalogDir: path.join(root, 'scenarios'), customDir: dir, logger: silent });
  await store.load();
  const catalog = store.get('ransomware-es').scenario;
  await assert.rejects(store.save(catalog), { code: 'catalog_read_only' });
  await assert.rejects(store.remove('ransomware-es'), { code: 'catalog_read_only' });

  const { created } = await store.save(minimalScenario());
  assert.ok(created);
  const reloaded = new ScenarioStore({ catalogDir: path.join(root, 'scenarios'), customDir: dir, logger: silent });
  await reloaded.load();
  assert.equal(reloaded.get('test-scenario').source, 'custom');
  await reloaded.remove('test-scenario');
  assert.throws(() => reloaded.get('test-scenario'), { code: 'scenario_not_found' });
});
