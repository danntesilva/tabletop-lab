import fs from 'node:fs/promises';
import path from 'node:path';
import { HttpError, readJsonFiles, writeJsonAtomic } from './util.js';

export const SCENARIO_FORMAT = 'tabletop-lab/scenario';
export const SCENARIO_VERSION = 1;

export const LIMITS = {
  title: 200,
  summary: 1000,
  audience: 300,
  context: 10000,
  objectives: 20,
  objectiveText: 500,
  roles: 15,
  roleName: 80,
  roleDescription: 500,
  injects: 50,
  injectTitle: 200,
  injectBody: 5000,
  questions: 10,
  questionText: 500,
  facilitatorNotes: 3000,
  tags: 10,
  tagText: 40,
  authors: 10,
  authorText: 120,
  maxMinutes: 600,
};

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const LANG_RE = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

/**
 * Validate and normalize a scenario object.
 * Returns { ok, errors, scenario } where errors is a list of { path, message }.
 */
export function validateScenario(input) {
  const errors = [];
  const err = (p, message) => errors.push({ path: p, message });

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: [{ path: '', message: 'Scenario must be a JSON object' }] };
  }

  const str = (value, p, max, { required = false, multiline = true } = {}) => {
    if (value === undefined || value === null || value === '') {
      if (required) err(p, 'is required');
      return '';
    }
    if (typeof value !== 'string') {
      err(p, 'must be a string');
      return '';
    }
    let v = value.replace(/\r\n?/g, '\n').trim();
    if (!multiline) v = v.replace(/\s+/g, ' ');
    if (required && !v) err(p, 'is required');
    if (v.length > max) err(p, `must be at most ${max} characters`);
    return v;
  };

  const int = (value, p, min, max, fallback) => {
    if (value === undefined || value === null || value === '') return fallback;
    const n = typeof value === 'string' ? Number(value) : value;
    if (!Number.isInteger(n) || n < min || n > max) {
      err(p, `must be an integer between ${min} and ${max}`);
      return fallback;
    }
    return n;
  };

  const arr = (value, p, max) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value)) {
      err(p, 'must be an array');
      return [];
    }
    if (value.length > max) err(p, `must have at most ${max} items`);
    return value.slice(0, max);
  };

  const id = (value, p) => {
    if (typeof value !== 'string' || !ID_RE.test(value)) {
      err(p, 'must be lowercase letters, digits, "-" or "_" (max 64, starting with a letter or digit)');
      return '';
    }
    return value;
  };

  if (input.format !== undefined && input.format !== SCENARIO_FORMAT) {
    err('format', `must be "${SCENARIO_FORMAT}"`);
  }
  if (input.version !== undefined && input.version !== SCENARIO_VERSION) {
    err('version', `unsupported version (this server reads version ${SCENARIO_VERSION})`);
  }

  const scenario = {
    format: SCENARIO_FORMAT,
    version: SCENARIO_VERSION,
    id: id(input.id, 'id'),
    lang: '',
    title: str(input.title, 'title', LIMITS.title, { required: true, multiline: false }),
    summary: str(input.summary, 'summary', LIMITS.summary),
    audience: str(input.audience, 'audience', LIMITS.audience),
    durationMinutes: int(input.durationMinutes, 'durationMinutes', 5, LIMITS.maxMinutes, 45),
    tags: [],
    authors: [],
    license: str(input.license, 'license', 60, { multiline: false }),
    context: str(input.context, 'context', LIMITS.context, { required: true }),
    objectives: [],
    roles: [],
    injects: [],
  };

  if (typeof input.lang !== 'string' || !LANG_RE.test(input.lang)) err('lang', 'must be a language code such as "es" or "en"');
  else scenario.lang = input.lang;

  scenario.tags = arr(input.tags, 'tags', LIMITS.tags)
    .map((t, i) => str(t, `tags[${i}]`, LIMITS.tagText, { multiline: false }).toLowerCase())
    .filter(Boolean);
  scenario.authors = arr(input.authors, 'authors', LIMITS.authors)
    .map((a, i) => str(a, `authors[${i}]`, LIMITS.authorText, { multiline: false }))
    .filter(Boolean);

  const seen = (kind) => {
    const ids = new Set();
    return (value, p) => {
      if (value && ids.has(value)) err(p, `duplicate ${kind} id "${value}"`);
      ids.add(value);
    };
  };

  const checkObjective = seen('objective');
  scenario.objectives = arr(input.objectives, 'objectives', LIMITS.objectives).map((o, i) => {
    const p = `objectives[${i}]`;
    if (!o || typeof o !== 'object') {
      err(p, 'must be an object');
      return { id: '', text: '' };
    }
    const obj = { id: id(o.id, `${p}.id`), text: str(o.text, `${p}.text`, LIMITS.objectiveText, { required: true }) };
    checkObjective(obj.id, `${p}.id`);
    return obj;
  });
  if (!scenario.objectives.length) err('objectives', 'must contain at least one objective');

  const checkRole = seen('role');
  scenario.roles = arr(input.roles, 'roles', LIMITS.roles).map((r, i) => {
    const p = `roles[${i}]`;
    if (!r || typeof r !== 'object') {
      err(p, 'must be an object');
      return { id: '', name: '', description: '' };
    }
    const role = {
      id: id(r.id, `${p}.id`),
      name: str(r.name, `${p}.name`, LIMITS.roleName, { required: true, multiline: false }),
      description: str(r.description, `${p}.description`, LIMITS.roleDescription),
    };
    checkRole(role.id, `${p}.id`);
    return role;
  });
  if (!scenario.roles.length) err('roles', 'must contain at least one role');

  const roleIds = new Set(scenario.roles.map((r) => r.id));
  const objectiveIds = new Set(scenario.objectives.map((o) => o.id));
  const checkInject = seen('inject');

  scenario.injects = arr(input.injects, 'injects', LIMITS.injects).map((x, i) => {
    const p = `injects[${i}]`;
    if (!x || typeof x !== 'object') {
      err(p, 'must be an object');
      return null;
    }
    const inject = {
      id: id(x.id, `${p}.id`),
      title: str(x.title, `${p}.title`, LIMITS.injectTitle, { required: true, multiline: false }),
      offsetMinutes: int(x.offsetMinutes, `${p}.offsetMinutes`, 0, LIMITS.maxMinutes, 0),
      body: str(x.body, `${p}.body`, LIMITS.injectBody, { required: true }),
      roles: arr(x.roles, `${p}.roles`, LIMITS.roles).filter((r, j) => {
        if (!roleIds.has(r)) {
          err(`${p}.roles[${j}]`, `unknown role "${r}"`);
          return false;
        }
        return true;
      }),
      questions: arr(x.questions, `${p}.questions`, LIMITS.questions)
        .map((q, j) => str(q, `${p}.questions[${j}]`, LIMITS.questionText))
        .filter(Boolean),
      facilitatorNotes: str(x.facilitatorNotes, `${p}.facilitatorNotes`, LIMITS.facilitatorNotes),
      objectives: arr(x.objectives, `${p}.objectives`, LIMITS.objectives).filter((o, j) => {
        if (!objectiveIds.has(o)) {
          err(`${p}.objectives[${j}]`, `unknown objective "${o}"`);
          return false;
        }
        return true;
      }),
    };
    checkInject(inject.id, `${p}.id`);
    return inject;
  }).filter(Boolean);
  if (!scenario.injects.length) err('injects', 'must contain at least one inject');

  // Injects are always kept in chronological order.
  scenario.injects.sort((a, b) => a.offsetMinutes - b.offsetMinutes);

  return { ok: errors.length === 0, errors, scenario };
}

export function scenarioSummary(s, source) {
  return {
    id: s.id,
    lang: s.lang,
    title: s.title,
    summary: s.summary,
    audience: s.audience,
    durationMinutes: s.durationMinutes,
    tags: s.tags,
    roles: s.roles.map((r) => r.name),
    injectCount: s.injects.length,
    source,
  };
}

export class ScenarioStore {
  constructor({ catalogDir, customDir, logger = console }) {
    this.catalogDir = catalogDir;
    this.customDir = customDir;
    this.logger = logger;
    this.catalog = new Map();
    this.custom = new Map();
  }

  async load() {
    for (const { file, data, error } of await readJsonFiles(this.catalogDir, { recursive: true })) {
      if (error) {
        this.logger.warn(`[scenarios] cannot parse ${file}: ${error.message}`);
        continue;
      }
      const result = validateScenario(data);
      if (!result.ok) {
        this.logger.warn(`[scenarios] skipping invalid catalog scenario ${file}: ${JSON.stringify(result.errors)}`);
        continue;
      }
      this.catalog.set(result.scenario.id, result.scenario);
    }
    for (const { file, data, error } of await readJsonFiles(this.customDir)) {
      if (error) {
        this.logger.warn(`[scenarios] cannot parse ${file}: ${error.message}`);
        continue;
      }
      const result = validateScenario(data);
      if (result.ok && !this.catalog.has(result.scenario.id)) this.custom.set(result.scenario.id, result.scenario);
    }
  }

  list() {
    const items = [
      ...[...this.catalog.values()].map((s) => scenarioSummary(s, 'catalog')),
      ...[...this.custom.values()].map((s) => scenarioSummary(s, 'custom')),
    ];
    return items.sort((a, b) => a.lang.localeCompare(b.lang) || a.title.localeCompare(b.title));
  }

  get(id) {
    const s = this.catalog.get(id) || this.custom.get(id);
    if (!s) throw new HttpError(404, 'scenario_not_found', 'Scenario not found');
    return { scenario: s, source: this.catalog.has(id) ? 'catalog' : 'custom' };
  }

  async save(input) {
    const result = validateScenario(input);
    if (!result.ok) throw new HttpError(422, 'invalid_scenario', 'The scenario is not valid', result.errors);
    const s = result.scenario;
    if (this.catalog.has(s.id)) {
      throw new HttpError(409, 'catalog_read_only', 'Catalog scenarios are read-only: save it with a different id');
    }
    await writeJsonAtomic(path.join(this.customDir, `${s.id}.json`), s);
    const created = !this.custom.has(s.id);
    this.custom.set(s.id, s);
    return { scenario: s, created };
  }

  async remove(id) {
    if (this.catalog.has(id)) throw new HttpError(409, 'catalog_read_only', 'Catalog scenarios cannot be deleted');
    if (!this.custom.has(id)) throw new HttpError(404, 'scenario_not_found', 'Scenario not found');
    this.custom.delete(id);
    await fs.rm(path.join(this.customDir, `${id}.json`), { force: true });
  }
}
