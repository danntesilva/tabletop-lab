import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const silent = { log() {}, warn() {}, error() {} };

export async function tempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'tabletop-lab-test-'));
}

export function minimalScenario(overrides = {}) {
  return {
    id: 'test-scenario',
    lang: 'en',
    title: 'Test scenario',
    context: 'Something happens.',
    objectives: [{ id: 'obj1', text: 'Coordinate' }, { id: 'obj2', text: 'Communicate' }],
    roles: [{ id: 'it', name: 'IT' }, { id: 'comms', name: 'Comms' }],
    injects: [
      { id: 'i2', title: 'Second', offsetMinutes: 10, body: 'Later', roles: ['comms'] },
      { id: 'i1', title: 'First', offsetMinutes: 0, body: 'Start', questions: ['Who leads?'], objectives: ['obj1'] },
    ],
    ...overrides,
  };
}
