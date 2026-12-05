#!/usr/bin/env node
import { createApp, lanUrls } from './src/app.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const dataDir = process.env.DATA_DIR || undefined;

const { server, sessions, closeStreams } = await createApp({ dataDir });

server.listen(port, host, () => {
  const local = `http://localhost:${port}`;
  console.log(`\n  Tabletop Lab is running\n`);
  console.log(`  Local:    ${local}`);
  if (host === '0.0.0.0') for (const url of lanUrls(port)) console.log(`  Network:  ${url}`);
  console.log(`\n  Participants on the same network can join with the code shown in the facilitator room.\n`);
});

async function shutdown() {
  closeStreams();
  server.close();
  await sessions.flush();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
