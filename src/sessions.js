import fs from 'node:fs/promises';
import path from 'node:path';
import {
  HttpError, hashToken, newId, newJoinCode, newToken, readJsonFiles, tokenMatches, writeJsonAtomic,
} from './util.js';

export const RATINGS = ['met', 'partial', 'not_met'];
export const PRIORITIES = ['high', 'medium', 'low'];
const STATUSES = ['lobby', 'running', 'paused', 'ended'];

const MAX = {
  participants: 150,
  decisions: 3000,
  observations: 2000,
  actions: 300,
  announcements: 200,
  name: 80,
  text: 4000,
  owner: 120,
};

function cleanText(value, field, max, { required = true } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw new HttpError(400, 'invalid_field', `${field} must be a string`);
  const v = value.replace(/\r\n?/g, '\n').trim();
  if (required && !v) throw new HttpError(400, 'missing_field', `${field} is required`);
  if (v.length > max) throw new HttpError(400, 'field_too_long', `${field} must be at most ${max} characters`);
  return v;
}

function optionalRef(value, list, field) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !list.some((x) => x.id === value)) {
    throw new HttpError(400, 'unknown_reference', `Unknown ${field}`);
  }
  return value;
}

export class SessionManager {
  constructor({ dataDir, logger = console, now = () => Date.now() }) {
    this.dir = dataDir;
    this.logger = logger;
    this.now = now;
    this.sessions = new Map();
    this.byCode = new Map();
    this.writes = new Map();
    this.listeners = new Set();
  }

  async load() {
    for (const { file, data, error } of await readJsonFiles(this.dir)) {
      if (error || !data?.id || !STATUSES.includes(data.status)) {
        this.logger.warn(`[sessions] skipping unreadable session file ${file}`);
        continue;
      }
      // A server restart while a session was running: keep the clock honest by pausing it.
      if (data.status === 'running') {
        data.clock.elapsedMs += Math.max(0, this.now() - data.clock.runningSince);
        data.clock.runningSince = null;
        data.status = 'paused';
        this.#timeline(data, 'paused', { reason: 'server_restart' });
      }
      data.announcements ||= []; // added in v0.2
      this.sessions.set(data.id, data);
      this.byCode.set(data.code, data.id);
    }
  }

  iso() {
    return new Date(this.now()).toISOString();
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  #changed(session) {
    session.updatedAt = this.iso();
    session.rev = (session.rev || 0) + 1;
    const file = path.join(this.dir, `${session.id}.json`);
    // Serialize writes per session so an older snapshot never overwrites a newer one.
    const prev = this.writes.get(session.id) || Promise.resolve();
    const next = prev
      .then(() => writeJsonAtomic(file, session))
      .catch((err) => this.logger.error(`[sessions] failed to save ${session.id}: ${err.message}`));
    this.writes.set(session.id, next);
    for (const l of this.listeners) l(session);
    return next;
  }

  async flush() {
    await Promise.all([...this.writes.values()]);
  }

  elapsedMs(session) {
    const c = session.clock;
    return c.elapsedMs + (c.runningSince ? Math.max(0, this.now() - c.runningSince) : 0);
  }

  #timeline(session, type, extra = {}) {
    session.timeline.push({ id: newId('t_'), type, at: this.iso(), elapsedMs: this.elapsedMs(session), ...extra });
  }

  get(id) {
    const s = typeof id === 'string' && this.sessions.get(id);
    if (!s) throw new HttpError(404, 'session_not_found', 'Session not found');
    return s;
  }

  findByCode(code) {
    const id = typeof code === 'string' && this.byCode.get(code.trim().toUpperCase());
    if (!id) throw new HttpError(404, 'session_not_found', 'No exercise uses that code');
    return this.sessions.get(id);
  }

  create(scenario, { facilitatorName } = {}) {
    let code;
    do code = newJoinCode(); while (this.byCode.has(code));
    const token = newToken();
    const session = {
      id: newId('s_'),
      code,
      createdAt: this.iso(),
      updatedAt: this.iso(),
      rev: 0,
      facilitatorName: cleanText(facilitatorName, 'facilitatorName', MAX.name, { required: false }),
      facilitatorTokenHash: hashToken(token),
      scenario: structuredClone(scenario),
      status: 'lobby',
      clock: { elapsedMs: 0, runningSince: null },
      participants: [],
      released: [],
      decisions: [],
      observations: [],
      actions: [],
      announcements: [],
      summary: { strengths: '', improvements: '', objectiveRatings: {} },
      timeline: [],
    };
    this.#timeline(session, 'created');
    this.sessions.set(session.id, session);
    this.byCode.set(code, session.id);
    this.#changed(session);
    return { session, token };
  }

  /** Resolve a bearer token to an actor, or null. */
  authenticate(session, token) {
    if (!token) return null;
    if (tokenMatches(token, session.facilitatorTokenHash)) return { kind: 'facilitator' };
    const hash = hashToken(token);
    const participant = session.participants.find((p) => p.tokenHash === hash);
    return participant ? { kind: 'participant', participant } : null;
  }

  requireFacilitator(session, token) {
    const actor = this.authenticate(session, token);
    if (actor?.kind !== 'facilitator') throw new HttpError(403, 'facilitator_only', 'Facilitator access required');
    return actor;
  }

  requireActor(session, token) {
    const actor = this.authenticate(session, token);
    if (!actor) throw new HttpError(401, 'unauthorized', 'Join the exercise first');
    return actor;
  }

  join(session, { name, roleId }) {
    if (session.status === 'ended') throw new HttpError(409, 'session_ended', 'This exercise has already ended');
    if (session.participants.length >= MAX.participants) throw new HttpError(409, 'session_full', 'This exercise is full');
    const cleanName = cleanText(name, 'name', MAX.name);
    const role = session.scenario.roles.find((r) => r.id === roleId);
    if (!role) throw new HttpError(400, 'unknown_role', 'Choose one of the roles of this exercise');
    const token = newToken();
    const participant = { id: newId('p_'), name: cleanName, roleId: role.id, tokenHash: hashToken(token), joinedAt: this.iso() };
    session.participants.push(participant);
    this.#timeline(session, 'participant_joined', { participantId: participant.id, roleId: role.id, name: cleanName });
    this.#changed(session);
    return { participant, token };
  }

  control(session, action) {
    const now = this.now();
    const c = session.clock;
    const transitions = {
      start: ['lobby', () => { c.runningSince = now; return 'running'; }],
      pause: ['running', () => { c.elapsedMs += now - c.runningSince; c.runningSince = null; return 'paused'; }],
      resume: ['paused', () => { c.runningSince = now; return 'running'; }],
    };
    if (action === 'end') {
      if (!['running', 'paused'].includes(session.status)) throw new HttpError(409, 'invalid_transition', 'Only a started exercise can be ended');
      if (c.runningSince) c.elapsedMs += now - c.runningSince;
      c.runningSince = null;
      session.status = 'ended';
      session.endedAt = this.iso();
    } else {
      const t = transitions[action];
      if (!t) throw new HttpError(400, 'unknown_action', 'Unknown action');
      if (session.status !== t[0]) throw new HttpError(409, 'invalid_transition', `Cannot ${action} while ${session.status}`);
      session.status = t[1]();
      if (action === 'start') session.startedAt = this.iso();
    }
    this.#timeline(session, action === 'end' ? 'ended' : action === 'start' ? 'started' : action === 'pause' ? 'paused' : 'resumed');
    this.#changed(session);
  }

  release(session, injectId) {
    if (!['running', 'paused'].includes(session.status)) throw new HttpError(409, 'not_running', 'Start the exercise before releasing injects');
    const inject = session.scenario.injects.find((i) => i.id === injectId);
    if (!inject) throw new HttpError(404, 'inject_not_found', 'Inject not found');
    if (session.released.some((r) => r.injectId === injectId)) throw new HttpError(409, 'already_released', 'Inject already released');
    const entry = { injectId, at: this.iso(), elapsedMs: this.elapsedMs(session) };
    session.released.push(entry);
    this.#timeline(session, 'inject_released', { injectId });
    this.#changed(session);
    return entry;
  }

  addDecision(session, actor, { text, injectId, roleId }) {
    if (actor.kind === 'participant' && !['running', 'paused'].includes(session.status)) {
      throw new HttpError(409, 'not_running', 'Decisions can be recorded while the exercise is running');
    }
    if (actor.kind === 'facilitator' && session.status === 'lobby') {
      throw new HttpError(409, 'not_running', 'Start the exercise first');
    }
    if (session.decisions.length >= MAX.decisions) throw new HttpError(409, 'limit_reached', 'Decision limit reached');
    const visible = this.visibleInjectIds(session, actor);
    const inject = injectId ? optionalRef(injectId, session.scenario.injects, 'inject') : null;
    if (inject && !visible.has(inject)) throw new HttpError(400, 'inject_not_available', 'That inject is not available to you');
    const role = actor.kind === 'participant' ? actor.participant.roleId : optionalRef(roleId, session.scenario.roles, 'role');
    if (!role) throw new HttpError(400, 'missing_field', 'roleId is required');
    const decision = {
      id: newId('d_'),
      injectId: inject,
      roleId: role,
      participantId: actor.kind === 'participant' ? actor.participant.id : null,
      author: actor.kind === 'participant' ? actor.participant.name : session.facilitatorName || null,
      recordedBy: actor.kind,
      text: cleanText(text, 'text', MAX.text),
      at: this.iso(),
      elapsedMs: this.elapsedMs(session),
    };
    session.decisions.push(decision);
    this.#changed(session);
    return decision;
  }

  addObservation(session, { text, objectiveId, decisionId, injectId, rating }) {
    if (session.observations.length >= MAX.observations) throw new HttpError(409, 'limit_reached', 'Observation limit reached');
    if (rating !== undefined && rating !== null && rating !== '' && !RATINGS.includes(rating)) {
      throw new HttpError(400, 'invalid_rating', `rating must be one of ${RATINGS.join(', ')}`);
    }
    const decision = optionalRef(decisionId, session.decisions, 'decision');
    const obs = {
      id: newId('o_'),
      text: cleanText(text, 'text', MAX.text),
      objectiveId: optionalRef(objectiveId, session.scenario.objectives, 'objective'),
      decisionId: decision,
      injectId: optionalRef(injectId, session.scenario.injects, 'inject')
        || (decision && session.decisions.find((d) => d.id === decision).injectId) || null,
      rating: rating || null,
      at: this.iso(),
      elapsedMs: this.elapsedMs(session),
    };
    session.observations.push(obs);
    this.#changed(session);
    return obs;
  }

  removeObservation(session, id) {
    const i = session.observations.findIndex((o) => o.id === id);
    if (i < 0) throw new HttpError(404, 'not_found', 'Observation not found');
    session.observations.splice(i, 1);
    this.#changed(session);
  }

  addAction(session, { text, owner, due, priority, objectiveId }) {
    if (session.actions.length >= MAX.actions) throw new HttpError(409, 'limit_reached', 'Action limit reached');
    if (priority && !PRIORITIES.includes(priority)) throw new HttpError(400, 'invalid_priority', `priority must be one of ${PRIORITIES.join(', ')}`);
    if (due && (typeof due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(due))) throw new HttpError(400, 'invalid_due', 'due must be a YYYY-MM-DD date');
    const action = {
      id: newId('a_'),
      text: cleanText(text, 'text', MAX.text),
      owner: cleanText(owner, 'owner', MAX.owner, { required: false }),
      due: due || null,
      priority: priority || 'medium',
      objectiveId: optionalRef(objectiveId, session.scenario.objectives, 'objective'),
      createdAt: this.iso(),
    };
    session.actions.push(action);
    this.#changed(session);
    return action;
  }

  removeAction(session, id) {
    const i = session.actions.findIndex((a) => a.id === id);
    if (i < 0) throw new HttpError(404, 'not_found', 'Action not found');
    session.actions.splice(i, 1);
    this.#changed(session);
  }

  setSummary(session, { strengths, improvements, objectiveRatings }) {
    const next = { ...session.summary };
    if (strengths !== undefined) next.strengths = cleanText(strengths, 'strengths', MAX.text * 2, { required: false });
    if (improvements !== undefined) next.improvements = cleanText(improvements, 'improvements', MAX.text * 2, { required: false });
    if (objectiveRatings !== undefined) {
      if (!objectiveRatings || typeof objectiveRatings !== 'object' || Array.isArray(objectiveRatings)) {
        throw new HttpError(400, 'invalid_field', 'objectiveRatings must be an object');
      }
      const ratings = {};
      for (const [objId, rating] of Object.entries(objectiveRatings)) {
        optionalRef(objId, session.scenario.objectives, 'objective');
        if (rating === null || rating === '') continue;
        if (!RATINGS.includes(rating)) throw new HttpError(400, 'invalid_rating', `rating must be one of ${RATINGS.join(', ')}`);
        ratings[objId] = rating;
      }
      next.objectiveRatings = ratings;
    }
    session.summary = next;
    this.#changed(session);
  }

  /** A short message from the facilitator to everyone or to one role ("10 minutes left", a clarification). */
  addAnnouncement(session, { text, roleId }) {
    if (session.status === 'ended') throw new HttpError(409, 'session_ended', 'This exercise has already ended');
    if (session.announcements.length >= MAX.announcements) throw new HttpError(409, 'limit_reached', 'Announcement limit reached');
    const announcement = {
      id: newId('m_'),
      text: cleanText(text, 'text', 1000),
      roleId: optionalRef(roleId, session.scenario.roles, 'role'),
      at: this.iso(),
      elapsedMs: this.elapsedMs(session),
    };
    session.announcements.push(announcement);
    this.#changed(session);
    return announcement;
  }

  /** Delete a session and its file. Listeners get the session with status "deleted". */
  async remove(session) {
    this.sessions.delete(session.id);
    this.byCode.delete(session.code);
    await this.writes.get(session.id);
    this.writes.delete(session.id);
    await fs.rm(path.join(this.dir, `${session.id}.json`), { force: true });
    for (const l of this.listeners) l({ ...session, status: 'deleted' });
  }

  /** Remove ended sessions older than `days`, and abandoned lobbies of the same age. Returns how many. */
  async purgeOlderThan(days) {
    const cutoff = this.now() - days * 86400000;
    let removed = 0;
    for (const s of [...this.sessions.values()]) {
      const last = Date.parse(s.endedAt || s.updatedAt || s.createdAt);
      const finished = s.status === 'ended' || s.status === 'lobby';
      if (finished && last < cutoff) {
        await this.remove(s);
        removed++;
      }
    }
    return removed;
  }

  visibleInjectIds(session, actor) {
    const released = session.released.map((r) => r.injectId);
    if (actor.kind === 'facilitator') return new Set(released);
    const roleId = actor.participant.roleId;
    return new Set(released.filter((id) => {
      const inj = session.scenario.injects.find((i) => i.id === id);
      return inj && (!inj.roles.length || inj.roles.includes(roleId));
    }));
  }

  /** The state each kind of actor is allowed to see. Never includes token hashes. */
  view(session, actor) {
    const base = {
      id: session.id,
      code: session.code,
      rev: session.rev,
      status: session.status,
      createdAt: session.createdAt,
      startedAt: session.startedAt || null,
      endedAt: session.endedAt || null,
      facilitatorName: session.facilitatorName,
      clock: { elapsedMs: this.elapsedMs(session), running: session.status === 'running', serverNow: this.now() },
      participants: session.participants.map(({ id, name, roleId, joinedAt }) => ({ id, name, roleId, joinedAt })),
    };

    if (actor.kind === 'facilitator') {
      return {
        ...base,
        actor: { kind: 'facilitator' },
        scenario: session.scenario,
        released: session.released,
        decisions: session.decisions,
        observations: session.observations,
        actions: session.actions,
        announcements: session.announcements,
        summary: session.summary,
        timeline: session.timeline,
      };
    }

    const visible = this.visibleInjectIds(session, actor);
    const s = session.scenario;
    return {
      ...base,
      actor: { kind: 'participant', id: actor.participant.id, name: actor.participant.name, roleId: actor.participant.roleId },
      scenario: {
        id: s.id, lang: s.lang, title: s.title, summary: s.summary, context: s.context,
        durationMinutes: s.durationMinutes, objectives: s.objectives, roles: s.roles,
        injects: s.injects
          .filter((i) => visible.has(i.id))
          .map(({ id, title, body, questions, roles }) => ({ id, title, body, questions, roles })),
      },
      released: session.released.filter((r) => visible.has(r.injectId)),
      announcements: session.announcements.filter((a) => !a.roleId || a.roleId === actor.participant.roleId),
      decisions: session.decisions
        .filter((d) => !d.injectId || visible.has(d.injectId))
        .map(({ id, injectId, roleId, author, text, at, elapsedMs, participantId }) => ({ id, injectId, roleId, author, text, at, elapsedMs, mine: participantId === actor.participant.id })),
    };
  }

  /** Public information needed to join with a code. */
  lobbyInfo(session) {
    return {
      id: session.id,
      code: session.code,
      status: session.status,
      title: session.scenario.title,
      lang: session.scenario.lang,
      summary: session.scenario.summary,
      roles: session.scenario.roles,
    };
  }

  /** Full export without secrets, for archiving or later analysis. */
  exportSession(session) {
    const { facilitatorTokenHash, participants, ...rest } = session;
    return {
      format: 'tabletop-lab/session',
      version: 1,
      ...rest,
      participants: participants.map(({ tokenHash, ...p }) => p),
    };
  }
}
