#!/usr/bin/env node
// Starts Tabletop Lab with example data in a throwaway folder:
//   npm run demo            (Spanish)
//   npm run demo -- --lang=en
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { ScenarioStore } from '../src/scenarios.js';
import { buildDemo } from './demo-data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lang = (process.argv.find((a) => a.startsWith('--lang=')) || '--lang=es').split('=')[1];
const port = Number(process.env.PORT) || 3000;
const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tabletop-lab-demo-'));

const scenarios = new ScenarioStore({ catalogDir: path.join(root, 'scenarios'), customDir: path.join(dataDir, 'scenarios') });
await scenarios.load();
const demo = await buildDemo({ sessionsDir: path.join(dataDir, 'sessions'), scenarios, lang });

const { server, sessions, closeStreams } = await createApp({ dataDir });
// Loading pauses sessions that were running; keep the demo exercise live.
const live = sessions.get(demo.live.id);
if (live.status === 'paused') sessions.control(live, 'resume');
server.listen(port, process.env.HOST || '0.0.0.0', () => {
  const base = `http://localhost:${port}`;
  const key = (s) => `#key=${encodeURIComponent(s.token)}`;
  const es = lang === 'es';
  console.log(`\n  Tabletop Lab — ${es ? 'modo demo' : 'demo mode'}\n`);
  console.log(`  ${es ? 'Inicio' : 'Home'}:                 ${base}`);
  console.log(`  ${es ? 'Informe de ejemplo' : 'Example report'}:     ${base}/report.html?session=${demo.finished.id}${key(demo.finished)}`);
  console.log(`  ${es ? 'Sala del facilitador' : 'Facilitator room'}:   ${base}/facilitator.html?session=${demo.live.id}${key(demo.live)}`);
  console.log(`  ${es ? 'Unirse como participante' : 'Join as participant'}: ${base}/participant.html?code=${demo.live.code}`);
  console.log(`\n  ${es ? 'Los datos se guardan en' : 'Data is stored in'} ${dataDir} ${es ? 'y se borran al salir.' : 'and removed on exit.'}\n`);
});

async function shutdown() {
  closeStreams();
  server.close();
  await fs.rm(dataDir, { recursive: true, force: true });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
