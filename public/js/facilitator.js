import {
  $, Clock, api, clear, connectStream, copyText, fillSelect, formatElapsed, h, initPage, paragraphs,
  ratingBadge, showError, statusPill, store, t, toast, truncate,
} from './common.js';
import { getDurationStatus } from './duration.js';

const params = new URLSearchParams(location.search);
const sessionId = params.get('session');
let token = null;
let state = null;
let joinBase = location.origin;
const injectEls = new Map();
const dirtyFields = new Set();
const openDetails = new Set(); // keep inject details expanded across re-renders

const enc = encodeURIComponent;
const path = (suffix = '') => `/api/sessions/${enc(sessionId)}${suffix}`;
const post = (suffix, body) => api('POST', path(suffix), { body, token });

const clock = new Clock((ms) => {
  $('#clock').firstChild.textContent = formatElapsed(ms);
  const { level, overrunMinutes } = getDurationStatus(ms, state?.scenario?.durationMinutes);
  const clockEl = $('#clock');
  clockEl.classList.toggle('warning', level === 'warning');
  clockEl.classList.toggle('overrun', level === 'overrun');
  const statusEl = $('#clock-status');
  statusEl.textContent = level === 'overrun'
    ? t('fac.timeOverrun', { m: overrunMinutes })
    : level === 'warning' ? t('fac.timeWarning') : '';
  statusEl.hidden = level === 'normal';
  updateDue(ms);
});

// ── Helpers ─────────────────────────────────────────────────────────
const roleName = (id) => state.scenario.roles.find((r) => r.id === id)?.name || id;
const injectTitle = (id) => state.scenario.injects.find((i) => i.id === id)?.title || '';
const objectiveText = (id) => state.scenario.objectives.find((o) => o.id === id)?.text || '';
const releasedEntry = (id) => state.released.find((r) => r.injectId === id);

function deriveStatus(ratings) {
  const rated = ratings.filter(Boolean);
  if (!rated.length) return 'unrated';
  if (rated.every((r) => r === 'met')) return 'met';
  if (rated.every((r) => r === 'not_met')) return 'not_met';
  return 'partial';
}

async function run(fn) {
  try {
    return await fn();
  } catch (err) {
    showError(err);
    return undefined;
  }
}

// ── Rendering ───────────────────────────────────────────────────────
function renderHeader() {
  document.title = `${state.scenario.title} · Tabletop Lab`;
  $('#title').textContent = state.scenario.title;
  clear($('#status'), statusPill(state.status));
  $('#facilitator').textContent = state.facilitatorName || '';
  $('#code').textContent = state.code;
  $('#join-url').textContent = joinBase.replace(/^https?:\/\//, '');
  $('#planned').textContent = t('fac.planned', { n: state.scenario.durationMinutes });

  const buttons = {
    lobby: [['start', 'primary']],
    running: [['pause', ''], ['end', 'danger']],
    paused: [['resume', 'primary'], ['end', 'danger']],
    ended: [],
  }[state.status];
  clear($('#controls'), buttons.map(([action, kind]) => h('button', {
    class: `btn ${kind}`,
    type: 'button',
    text: t(`fac.${action}`),
    onclick: () => {
      if (action === 'end' && !confirm(t('fac.endConfirm'))) return;
      run(() => post('/control', { action }));
    },
  })));
  $('#release-hint').hidden = state.status !== 'lobby';
}

function renderInjects() {
  const root = $('#injects');
  injectEls.clear();
  const canRelease = ['running', 'paused'].includes(state.status);
  clear(root, state.scenario.injects.map((inj) => {
    const released = releasedEntry(inj.id);
    const el = h('article', { class: `inject${released ? ' released' : ''}` },
      h('div', { class: 'inject-head' },
        h('div', {},
          h('span', { class: 'offset', text: t('fac.offset', { m: inj.offsetMinutes }) }),
          h('h3', { text: inj.title }),
          h('div', { class: 'row' },
            inj.roles.length
              ? inj.roles.map((r) => h('span', { class: 'badge role', text: roleName(r) }))
              : h('span', { class: 'badge', text: t('common.allRoles') }))),
        released
          ? h('span', { class: 'small muted', text: t('fac.released', { t: formatElapsed(released.elapsedMs) }) })
          : h('button', {
            class: 'btn small primary',
            type: 'button',
            text: t('fac.release'),
            disabled: !canRelease,
            onclick: () => run(() => post('/release', { injectId: inj.id })),
          })),
      released && respondedLine(inj),
      h('details', {
        open: openDetails.has(inj.id),
        ontoggle: (e) => { if (e.target.open) openDetails.add(inj.id); else openDetails.delete(inj.id); },
      },
        h('summary', { text: t('fac.details') }),
        paragraphs(inj.body),
        inj.questions.length && h('div', {},
          h('strong', { text: t('fac.questions') }),
          h('ul', {}, inj.questions.map((q) => h('li', { text: q })))),
        inj.facilitatorNotes && h('div', { class: 'notes' },
          h('strong', { text: t('fac.notes') }),
          paragraphs(inj.facilitatorNotes)),
        inj.objectives.length && h('div', { class: 'row mt-1' },
          inj.objectives.map((o) => h('span', { class: 'badge', title: objectiveText(o), text: truncate(objectiveText(o), 40) })))));
    injectEls.set(inj.id, el);
    return el;
  }));
  updateDue(clock.elapsed());
}

/** Which of the inject's target roles have recorded at least one decision on it. */
function respondedLine(inj) {
  const targets = inj.roles.length ? inj.roles : state.scenario.roles.map((r) => r.id);
  const answered = new Set(state.decisions.filter((d) => d.injectId === inj.id).map((d) => d.roleId));
  return h('div', { class: 'row small mt-1' },
    h('span', { class: 'muted', text: `${t('fac.responded')}:` }),
    targets.map((id) => h('span', {
      class: `badge ${answered.has(id) ? 'rating-met' : ''}`,
      text: `${answered.has(id) ? '✓ ' : ''}${roleName(id)}`,
    })));
}

function renderAnnouncements() {
  fillSelect($('#ann-role'), [['', t('common.allRoles')], ...state.scenario.roles.map((r) => [r.id, r.name])]);
  $('#ann-form').hidden = state.status === 'ended';
  clear($('#announcements'), [...state.announcements].reverse().map((a) => h('li', {},
    h('div', { class: 'feed-meta' },
      h('span', { class: 'mono', text: formatElapsed(a.elapsedMs) }),
      h('span', { class: 'badge', text: a.roleId ? roleName(a.roleId) : t('common.allRoles') })),
    h('p', { class: 'feed-text', text: a.text }))));
}

function updateDue(ms) {
  if (!state) return;
  const active = ['running', 'paused'].includes(state.status);
  for (const inj of state.scenario.injects) {
    const el = injectEls.get(inj.id);
    if (!el) continue;
    el.classList.toggle('due', active && !releasedEntry(inj.id) && ms >= inj.offsetMinutes * 60000);
  }
}

function prefillObservation(decision) {
  $('#tab-btn-conduct').click();
  $('#obs-decision').value = decision.id;
  const inj = state.scenario.injects.find((i) => i.id === decision.injectId);
  if (inj?.objectives.length === 1) $('#obs-objective').value = inj.objectives[0];
  $('#obs-text').focus();
}

function renderDecisions() {
  const list = [...state.decisions].reverse();
  const root = $('#decisions');
  if (!list.length) return clear(root, h('li', { class: 'muted small', text: t('fac.noDecisions') }));
  clear(root, list.map((d) => h('li', {},
    h('div', { class: 'feed-meta' },
      h('span', { class: 'mono', text: formatElapsed(d.elapsedMs) }),
      h('span', { class: 'badge role', text: roleName(d.roleId) }),
      d.author && h('span', { text: d.author }),
      d.injectId && h('span', { text: `· ${truncate(injectTitle(d.injectId), 40)}` })),
    h('p', { class: 'feed-text', text: d.text }),
    h('button', { class: 'btn small ghost', type: 'button', text: t('fac.observe'), onclick: () => prefillObservation(d) }))));
}

function renderSelects() {
  const s = state.scenario;
  fillSelect($('#record-role'), s.roles.map((r) => [r.id, r.name]));
  fillSelect($('#record-inject'), [
    ['', t('fac.record.general')],
    ...state.released.map((r) => [r.injectId, injectTitle(r.injectId)]),
  ]);
  const objectives = [['', t('fac.obs.none')], ...s.objectives.map((o) => [o.id, truncate(o.text, 70)])];
  fillSelect($('#obs-objective'), objectives);
  fillSelect($('#action-objective'), objectives);
  fillSelect($('#obs-rating'), [['', t('rating.none')], ...['met', 'partial', 'not_met'].map((r) => [r, t(`rating.${r}`)])]);
  fillSelect($('#obs-decision'), [
    ['', t('fac.obs.none')],
    ...[...state.decisions].reverse().slice(0, 40).map((d) => [d.id, `${formatElapsed(d.elapsedMs)} ${roleName(d.roleId)}: ${truncate(d.text, 50)}`]),
  ]);
  const prio = $('#action-priority');
  fillSelect(prio, ['high', 'medium', 'low'].map((p) => [p, t(`priority.${p}`)]));
  if (!prio.dataset.init) { prio.value = 'medium'; prio.dataset.init = '1'; }
}

function renderParticipants() {
  $('#participant-count').textContent = state.participants.length;
  const root = $('#participants');
  if (!state.participants.length) return clear(root, h('li', { class: 'muted', text: t('fac.noParticipants') }));
  clear(root, state.scenario.roles.map((r) => {
    const people = state.participants.filter((p) => p.roleId === r.id);
    return h('li', {},
      h('span', { class: 'badge role', text: r.name }), ' ',
      people.length ? people.map((p) => p.name).join(', ') : h('span', { class: 'muted', text: '—' }));
  }));
}

function observationItem(o) {
  const decision = o.decisionId && state.decisions.find((d) => d.id === o.decisionId);
  return h('li', {},
    h('div', { class: 'feed-meta' },
      h('span', { class: 'mono', text: formatElapsed(o.elapsedMs) }),
      o.rating && ratingBadge(o.rating),
      o.injectId && h('span', { text: truncate(injectTitle(o.injectId), 40) })),
    h('p', { class: 'feed-text', text: o.text }),
    decision && h('p', { class: 'small muted', text: `↳ ${roleName(decision.roleId)}: ${truncate(decision.text, 90)}` }),
    h('button', {
      class: 'btn small ghost',
      type: 'button',
      text: t('btn.delete'),
      onclick: () => run(() => api('DELETE', path(`/observations/${enc(o.id)}`), { token })),
    }));
}

function renderEvaluation() {
  const ratings = state.summary.objectiveRatings || {};
  const groups = state.scenario.objectives.map((o) => {
    const obs = state.observations.filter((x) => x.objectiveId === o.id);
    const suggested = deriveStatus(obs.map((x) => x.rating));
    const select = h('select', {
      attrs: { 'aria-label': t('fac.eval.final') },
      onchange: (e) => run(() => post('/summary', { objectiveRatings: { ...ratings, [o.id]: e.target.value || null } })),
    }, h('option', { value: '', text: t('fac.eval.finalAuto') }),
    ['met', 'partial', 'not_met'].map((r) => h('option', { value: r, text: t(`rating.${r}`) })));
    select.value = ratings[o.id] || '';
    return h('div', { class: 'objective-eval' },
      h('div', { class: 'head' },
        h('div', {},
          h('strong', { text: o.text }),
          h('div', { class: 'small muted' }, t('fac.eval.suggested', { status: t(`rating.${suggested}`) }))),
        h('div', {}, h('label', { class: 'small', text: t('fac.eval.final') }), select)),
      obs.length
        ? h('ul', { class: 'feed' }, obs.map(observationItem))
        : h('p', { class: 'small muted', text: t('fac.obs.empty') }));
  });
  const unlinked = state.observations.filter((x) => !x.objectiveId);
  clear($('#objectives'), groups, unlinked.length && h('div', { class: 'objective-eval' },
    h('strong', { text: t('fac.obs.unlinked') }),
    h('ul', { class: 'feed' }, unlinked.map(observationItem))));

  for (const key of ['strengths', 'improvements']) {
    const el = $(`#${key}`);
    if (!dirtyFields.has(key) && document.activeElement !== el) el.value = state.summary[key] || '';
  }

  const actions = $('#actions');
  if (!state.actions.length) clear(actions, h('li', { class: 'muted small', text: t('fac.actions.empty') }));
  else {
    clear(actions, state.actions.map((a) => h('li', {},
      h('div', { class: 'feed-meta' },
        h('span', { class: 'badge', text: t(`priority.${a.priority}`) }),
        a.owner && h('span', { text: a.owner }),
        a.due && h('span', { class: 'mono', text: a.due })),
      h('p', { class: 'feed-text', text: a.text }),
      a.objectiveId && h('p', { class: 'small muted', text: truncate(objectiveText(a.objectiveId), 80) }),
      h('button', {
        class: 'btn small ghost',
        type: 'button',
        text: t('btn.delete'),
        onclick: () => run(() => api('DELETE', path(`/actions/${enc(a.id)}`), { token })),
      }))));
  }
}

function render() {
  if (!state) return;
  renderHeader();
  renderInjects();
  renderDecisions();
  renderSelects();
  renderParticipants();
  renderAnnouncements();
  renderEvaluation();
}

function onState(next) {
  const first = !state;
  state = next;
  clock.sync(state.clock);
  if (first) {
    store.saveFacilitating(sessionId, { code: state.code, title: state.scenario.title });
    $('#room').hidden = false;
  }
  render();
}

// ── Forms ───────────────────────────────────────────────────────────
function setupForms() {
  $('#record-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await run(() => post('/decisions', {
      roleId: $('#record-role').value, injectId: $('#record-inject').value || null, text: $('#record-text').value,
    }));
    if (ok) $('#record-text').value = '';
  });

  $('#obs-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await run(() => post('/observations', {
      text: $('#obs-text').value,
      objectiveId: $('#obs-objective').value || null,
      rating: $('#obs-rating').value || null,
      decisionId: $('#obs-decision').value || null,
    }));
    if (ok) {
      $('#obs-text').value = '';
      $('#obs-rating').value = '';
      $('#obs-decision').value = '';
      toast(t('fac.obs.saved'), 'success');
    }
  });

  for (const key of ['strengths', 'improvements']) {
    $(`#${key}`).addEventListener('input', () => dirtyFields.add(key));
  }
  $('#summary-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await run(() => post('/summary', { strengths: $('#strengths').value, improvements: $('#improvements').value }));
    if (ok) {
      dirtyFields.clear();
      toast(t('fac.wrap.saved'), 'success');
    }
  });

  $('#action-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await run(() => post('/actions', {
      text: $('#action-text').value,
      owner: $('#action-owner').value,
      due: $('#action-due').value || null,
      priority: $('#action-priority').value,
      objectiveId: $('#action-objective').value || null,
    }));
    if (ok) {
      $('#action-text').value = '';
      $('#action-owner').value = '';
      $('#action-due').value = '';
    }
  });

  $('#ann-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ok = await run(() => post('/announcements', { text: $('#ann-text').value, roleId: $('#ann-role').value || null }));
    if (ok) {
      $('#ann-text').value = '';
      toast(t('fac.ann.sent'), 'success');
    }
  });

  $('#delete-session').addEventListener('click', async () => {
    if (!confirm(t('fac.delete.confirm'))) return;
    const ok = await run(() => api('DELETE', path(), { token }));
    if (ok !== undefined) {
      store.forgetFacilitating(sessionId);
      location.href = '/';
    }
  });

  const tabs = [['conduct', $('#tab-btn-conduct')], ['evaluate', $('#tab-btn-evaluate')]];
  for (const [name, btn] of tabs) {
    btn.addEventListener('click', () => {
      for (const [other, b] of tabs) {
        b.setAttribute('aria-selected', String(other === name));
        $(`#tab-${other}`).hidden = other !== name;
      }
    });
  }

  $('#copy-link').addEventListener('click', (e) => copyText(`${joinBase}/participant.html?code=${state?.code || ''}`, e.currentTarget));
  const keyLink = `${location.origin}/facilitator.html?session=${enc(sessionId)}#key=${enc(token)}`;
  $('#key-link').value = keyLink;
  $('#copy-key').addEventListener('click', (e) => copyText(keyLink, e.currentTarget));
  $('#report-link').href = `/report.html?session=${enc(sessionId)}`;
  $('#export-link').href = `${path('/export')}?token=${enc(token)}`;
}

async function resolveJoinBase() {
  try {
    const info = await api('GET', '/api/info');
    const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname);
    if (info.publicUrl) joinBase = info.publicUrl.replace(/\/$/, '');
    else if (local && info.lanUrls.length) joinBase = info.lanUrls[0];
  } catch { /* keep location.origin */ }
}

async function init() {
  initPage({ onLangChange: render });
  if (!sessionId) return void ($('#no-access').hidden = false);

  // A co-facilitator link carries the key in the URL fragment, which never reaches the server.
  const hashKey = new URLSearchParams(location.hash.slice(1)).get('key');
  if (hashKey) {
    store.saveFacilitating(sessionId, { token: hashKey, createdAt: new Date().toISOString() });
    history.replaceState(null, '', location.pathname + location.search);
  }
  token = store.facilitatorToken(sessionId);
  if (!token) return void ($('#no-access').hidden = false);

  await resolveJoinBase();
  setupForms();
  connectStream(sessionId, token, {
    onState,
    onConnection: (live) => {
      const el = $('#conn');
      el.classList.toggle('off', !live);
      el.textContent = t(live ? 'conn.live' : 'conn.lost');
    },
    onAuthError: () => {
      $('#room').hidden = true;
      $('#no-access').hidden = false;
    },
  });
}

init();
