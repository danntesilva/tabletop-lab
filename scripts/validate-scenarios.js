#!/usr/bin/env node
// Validates every scenario file in the catalog (or the paths given as arguments).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateScenario } from '../src/scenarios.js';
import { readJsonFiles } from '../src/util.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const files = args.length
  ? await Promise.all(args.map(async (f) => {
    try { return { file: f, data: JSON.parse(await fs.readFile(f, 'utf8')) }; } catch (error) { return { file: f, error }; }
  }))
  : await readJsonFiles(path.join(root, 'scenarios'), { recursive: true });

let failed = 0;
const ids = new Map();
for (const { file, data, error } of files) {
  const rel = path.relative(process.cwd(), file);
  if (error) { failed++; console.error(`✗ ${rel}: ${error.message}`); continue; }
  const result = validateScenario(data);
  if (!result.ok) {
    failed++;
    console.error(`✗ ${rel}`);
    for (const e of result.errors) console.error(`    ${e.path || '(root)'}: ${e.message}`);
    continue;
  }
  if (ids.has(result.scenario.id)) {
    failed++;
    console.error(`✗ ${rel}: id "${result.scenario.id}" is also used by ${ids.get(result.scenario.id)}`);
    continue;
  }
  ids.set(result.scenario.id, rel);
  console.log(`✓ ${rel} (${result.scenario.id}, ${result.scenario.injects.length} injects)`);
}
if (failed) { console.error(`\n${failed} scenario file(s) failed validation.`); process.exit(1); }
console.log(`\nAll ${files.length} scenario files are valid.`);
