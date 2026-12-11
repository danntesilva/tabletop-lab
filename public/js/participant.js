import {
  $, Clock, api, clear, connectStream, formatElapsed, h, initPage, paragraphs, showError, statusPill, store, t, toast,
} from './common.js';

const enc = encodeURIComponent;
let info = null;     // public info looked up by code
let token = null;
let state = null;
let stream = null;
let unseen = 0;
const cards = new Map(); // injectId -> { card, list, form, textarea }
const baseTitle = document.title;

const clock = new Clock((ms) => { $('#room-clock').textContent = formatElapsed(ms); });

const roleName = (id) => state?.scenario.roles.find((r) => r.id === id)?.name || info?.roles.find((r) => r.id === id)?.name || id;
const canDecide = () => ['running', 'paused'].includes(state?.status);

function show(view) {
  for (const id of ['code-view', 'join-view', 'room-view']) $(`#${id}`).hidden = id !== view;
  $('#conn').hidden = view !== 'room-view';
}

// ── Finding and joining ─────────────────────────────────────────────
async function lookup(code) {
  try {
    info = await api('GET', `/api/join/${enc(code)}`);
  } catch (err) {
    if (err.status === 404) toast(t('part.notFound'), 'error');
    else showError(err);
    $('#code-input').value = code;
    return show('code-view');
  }
  history.replaceState(null, '', `/participant.html?code=${enc(info.code)}`);
  token = store.participating()[info.id]?.token || null;
  if (token) return enterRoom();
  if (info.status === 'ended') {
    toast(t('part.join.ended'), 'error');
    return show('code-view');
  }
  renderJoin();
  show('join-view');
}

function renderJoin() {
  $('#join-title').textContent = info.title;
  $('#join-summary').textContent = info.summary || '';
  const selected = $('#join-roles').querySelector('input:checked')?.value;
  clear($('#join-roles'), info.roles.map((r, i) => h('label', { class: 'role-option' },
    h('input', { type: 'radio', name: 'role', value: r.id, required: true, checked: selected ? selected === r.id : i === -1 }),
    h('span', {}, h('strong', { text: r.name }), r.description && h('span', { class: 'small muted', text: r.description })))));
  $('#join-name').value ||= localStorage.getItem('ttx.participantName') || '';
}

async function join(e) {
  e.preventDefault();
  const name = $('#join-name').value.trim();
  const roleId = $('#join-roles').querySelector('input:checked')?.value;
  if (!name || !roleId) return;
  try {
    const res = await api('POST', `/api/sessions/${enc(info.id)}/join`, { body: { name, roleId } });
    localStorage.setItem('ttx.participantName', name);
    token = res.participantToken;
    store.saveParticipating(info.id, { token, code: info.code, title: info.title, createdAt: new Date().toISOString() });
    enterRoom();
  } catch (err) {
    showError(err);
  }
}

function enterRoom() {
  show('room-view');
  stream?.close();
  stream = connectStream(info.id, token, {
    onState,
    onConnection: (live) => {
      const el = $('#conn');
      el.classList.toggle('off', !live);
      el.textContent = t(live ? 'conn.live' : 'conn.lost');
    },
    onAuthError: (err) => {
      store.forgetParticipating(info.id);
      token = null;
      state = null;
      if (err?.status === 404) {
        toast(t('part.deleted'), 'error');
        return show('code-view');
      }
      if (info.status === 'ended') return show('code-view');
      renderJoin();
      show('join-view');
    },
  });
}

// ── Room ────────────────────────────────────────────────────────────
function onState(next) {
  const first = !state;
  const before = state ? state.released.length : 0;
  const beforeAnn = state?.announcements?.length || 0;
  state = next;
  clock.sync(state.clock);
  if (first) renderContext();
  renderRoom();
  if (!first && state.released.length > before) notify(state.released.length - before);
  if (!first && (state.announcements?.length || 0) > beforeAnn) notify(state.announcements.length - beforeAnn);
  // Make room for the injects once the exercise is underway.
  if (state.released.length && (first || before === 0)) $('#context-panel').open = false;
}

function notify(count) {
  if (document.hasFocus()) return;
  unseen += count;
  document.title = `(${unseen}) ${baseTitle}`;
  navigator.vibrate?.(200);
}

window.addEventListener('focus', () => {
  unseen = 0;
  document.title = state ? `${state.scenario.title} · ${baseTitle}` : baseTitle;
});

function renderContext() {
  const s = state.scenario;
  document.title = `${s.title} · ${baseTitle}`;
  $('#room-title').textContent = s.title;
  clear($('#context'), paragraphs(s.context));
  clear($('#objectives'), s.objectives.map((o) => h('li', { text: o.text })));
  clear($('#roles'), s.roles.map((r) => h('li', {}, h('strong', { text: r.name }), r.description ? ` — ${r.description}` : '')));
}

function decisionItem(d) {
  return h('li', {},
    h('div', { class: 'feed-meta' },
      h('span', { class: 'mono', text: formatElapsed(d.elapsedMs) }),
      h('span', { class: 'badge role', text: roleName(d.roleId) }),
      h('span', { text: d.mine ? `${d.author} (${t('part.you')})` : d.author || '' })),
    h('p', { class: 'feed-text', text: d.text }));
}

function decisionForm(injectId) {
  const id = `decision-${injectId || 'general'}`;
  const textarea = h('textarea', { id, maxLength: 4000, required: true });
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      try {
        await api('POST', `/api/sessions/${enc(info.id)}/decisions`, { body: { text: textarea.value, injectId }, token });
        textarea.value = '';
        toast(t('part.decision.saved'), 'success');
      } catch (err) {
        showError(err);
      }
    },
  },
  h('label', { attrs: { for: id }, text: t('part.decision.label') }),
  textarea,
  h('button', { class: 'btn primary mt-1', type: 'submit', text: t('part.decision.submit') }));
  return { form, textarea };
}

function buildCard(inj, isNew) {
  const { form, textarea } = decisionForm(inj.id);
  const list = h('ul', { class: 'feed' });
  const meta = h('p', { class: 'small muted m-0' });
  const card = h('article', { class: `card inject-card mt-1${isNew ? ' new' : ''}` },
    h('div', { class: 'row spread' },
      h('h2', { class: 'm-0', text: inj.title }),
      isNew && h('span', { class: 'badge role', text: t('part.new') })),
    meta,
    h('div', { class: 'mt-1' }, paragraphs(inj.body)),
    inj.questions.length && h('ol', { class: 'questions' }, inj.questions.map((q) => h('li', { text: q }))),
    h('h3', { class: 'small muted', text: t('part.decisions') }),
    list,
    form);
  if (isNew) setTimeout(() => card.classList.remove('new'), 15000);
  return { card, list, meta, form, textarea };
}

function renderRoom() {
  clear($('#room-status'), statusPill(state.status));
  $('#room-role').textContent = roleName(state.actor.roleId);
  $('#room-name').textContent = state.actor.name;

  const banner = $('#banner');
  const message = { lobby: 'part.waiting', paused: 'part.paused', ended: 'part.ended' }[state.status];
  banner.hidden = !message;
  banner.className = `banner mt-1${state.status === 'paused' ? ' paused' : ''}`;
  if (message) banner.textContent = t(message);

  const feed = $('#feed');
  const released = [...state.released].sort((a, b) => b.elapsedMs - a.elapsedMs);
  if (!released.length) {
    cards.clear();
    clear(feed, state.status === 'lobby' ? null : h('p', { class: 'muted', text: t('part.noInjects') }));
  } else {
    if (!cards.size) feed.replaceChildren();
    const firstRender = !feed.dataset.rendered;
    const liveMessages = [];
    for (const r of released.slice().reverse()) {
      if (cards.has(r.injectId)) continue;
      const inj = state.scenario.injects.find((i) => i.id === r.injectId);
      if (!inj) continue;
      const entry = buildCard(inj, !firstRender);
      cards.set(r.injectId, entry);
      feed.prepend(entry.card);
      if (!firstRender) liveMessages.push(t('part.newInject', { title: inj.title }));
    }
    if (liveMessages.length && $('#live')) {
      $('#live').textContent = liveMessages.join('. ');
    }
    feed.dataset.rendered = '1';
  }

  for (const r of released) {
    const entry = cards.get(r.injectId);
    if (!entry) continue;
    entry.meta.textContent = t('part.receivedAt', { t: formatElapsed(r.elapsedMs) });
    const decisions = state.decisions.filter((d) => d.injectId === r.injectId);
    clear(entry.list, decisions.map(decisionItem));
    entry.form.hidden = !canDecide();
  }

  const seen = new Set(JSON.parse(sessionStorage.getItem(`ttx.ann.${info.id}`) || '[]'));
  const newAnns = (state.announcements || []).filter((a) => !seen.has(a.id));
  if (newAnns.length && seen.size > 0 && $('#live')) {
    $('#live').textContent = newAnns.map((a) => t('part.newAnnouncement', { text: a.text })).join('. ');
  }
  clear($('#announcements'), [...(state.announcements || [])].reverse().slice(0, 5).map((a) => h('div', {
    class: `banner mt-1${seen.has(a.id) ? '' : ' fresh'}`,
    attrs: { role: 'status' },
  }, h('span', { class: 'small', text: `${t('part.announcement')} · ${formatElapsed(a.elapsedMs)}` }), h('div', { class: 'prewrap', text: a.text }))));
  sessionStorage.setItem(`ttx.ann.${info.id}`, JSON.stringify((state.announcements || []).map((a) => a.id)));

  const general = state.decisions.filter((d) => !d.injectId);
  clear($('#general-decisions'), general.map(decisionItem));
  $('#general-form').hidden = !canDecide();
  $('#general-card').hidden = state.status === 'lobby';
}

function rebuildForLanguage() {
  if (!state) {
    if (info && !$('#join-view').hidden) renderJoin();
    return;
  }
  const drafts = new Map([...cards].map(([id, c]) => [id, c.textarea.value]));
  cards.clear();
  delete $('#feed').dataset.rendered;
  renderContext();
  renderRoom();
  for (const [id, text] of drafts) if (cards.has(id)) cards.get(id).textarea.value = text;
}

// ── Start ───────────────────────────────────────────────────────────
initPage({ onLangChange: rebuildForLanguage });
$('#code-view').addEventListener('submit', (e) => {
  e.preventDefault();
  lookup($('#code-input').value.trim().toUpperCase());
});
$('#join-view').addEventListener('submit', join);
$('#general-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('POST', `/api/sessions/${enc(info.id)}/decisions`, { body: { text: $('#general-text').value }, token });
    $('#general-text').value = '';
    toast(t('part.decision.saved'), 'success');
  } catch (err) {
    showError(err);
  }
});

const code = new URLSearchParams(location.search).get('code');
if (code) lookup(code.trim().toUpperCase());
else show('code-view');
