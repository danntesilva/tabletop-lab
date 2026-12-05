import {
  $, api, clear, formatDate, h, initPage, showError, store, t, toast,
} from './common.js';

let scenarios = [];
let pendingStart = null;

async function loadScenarios() {
  try {
    scenarios = (await api('GET', '/api/scenarios')).scenarios;
    renderFilter();
    renderScenarios();
  } catch (err) {
    showError(err);
  }
}

function renderFilter() {
  const select = $('#lang-filter');
  const current = select.value || localStorage.getItem('ttx.scenarioFilter') || '';
  const langs = [...new Set(scenarios.map((s) => s.lang))].sort();
  clear(select,
    h('option', { value: '', text: t('home.scenarios.filterAll') }),
    langs.map((l) => h('option', { value: l, text: l.toUpperCase() })));
  select.value = langs.includes(current) ? current : '';
}

function renderScenarios() {
  const filter = $('#lang-filter').value;
  const list = scenarios.filter((s) => !filter || s.lang === filter);
  const root = $('#scenario-list');
  if (!list.length) return clear(root, h('p', { class: 'muted', text: t('home.scenarios.empty') }));
  clear(root, list.map((s) => h('article', { class: 'card scenario-card' },
    h('div', { class: 'meta' },
      h('span', { class: 'badge', text: s.lang.toUpperCase() }),
      h('span', { class: 'badge', text: t('common.minutes', { n: s.durationMinutes }) }),
      h('span', { class: 'badge', text: t('home.scenario.injects', { n: s.injectCount }) }),
      h('span', { class: 'badge', text: t(s.source === 'catalog' ? 'home.scenario.catalog' : 'home.scenario.custom') })),
    h('h3', { text: s.title }),
    h('p', { class: 'summary', text: s.summary }),
    h('div', { class: 'meta' }, s.roles.map((r) => h('span', { class: 'badge role', text: r }))),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary small', type: 'button', text: t('home.scenario.start'), onclick: () => openStart(s) }),
      h('a', { class: 'btn small', href: `/editor.html?id=${encodeURIComponent(s.id)}`, text: t(s.source === 'catalog' ? 'home.scenario.duplicate' : 'home.scenario.edit') }),
      h('a', { class: 'btn small', href: `/api/scenarios/${encodeURIComponent(s.id)}/export`, text: t('home.scenario.export'), attrs: { download: `${s.id}.json` } }),
      s.source === 'custom' && h('button', { class: 'btn small danger', type: 'button', text: t('btn.delete'), onclick: () => removeScenario(s) })))));
}

function openStart(scenario) {
  pendingStart = scenario;
  $('#start-scenario').textContent = scenario.title;
  $('#facilitator-name').value = localStorage.getItem('ttx.facilitatorName') || '';
  $('#start-dialog').showModal();
}

async function startSession() {
  const name = $('#facilitator-name').value.trim();
  localStorage.setItem('ttx.facilitatorName', name);
  try {
    const res = await api('POST', '/api/sessions', { body: { scenarioId: pendingStart.id, facilitatorName: name } });
    store.saveFacilitating(res.sessionId, {
      token: res.facilitatorToken, code: res.code, title: pendingStart.title, createdAt: new Date().toISOString(),
    });
    location.href = `/facilitator.html?session=${encodeURIComponent(res.sessionId)}`;
  } catch (err) {
    showError(err);
  }
}

async function removeScenario(s) {
  if (!confirm(t('home.scenario.deleteConfirm', { title: s.title }))) return;
  try {
    await api('DELETE', `/api/scenarios/${encodeURIComponent(s.id)}`);
    await loadScenarios();
  } catch (err) {
    showError(err);
  }
}

async function importFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return toast(t('home.import.invalidJson'), 'error');
  }
  const save = async (body) => {
    const res = await api('POST', '/api/scenarios', { body });
    toast(t('home.import.ok', { title: res.scenario.title }), 'success');
    await loadScenarios();
  };
  try {
    await save(data);
  } catch (err) {
    if (err.code === 'catalog_read_only' && data && typeof data.id === 'string') {
      const newId = `${data.id}-imported`.slice(0, 64);
      if (confirm(t('home.import.rename', { id: data.id, newId }))) {
        try { await save({ ...data, id: newId }); } catch (e) { reportImportError(e); }
      }
      return;
    }
    reportImportError(err);
  }
}

function reportImportError(err) {
  if (err.code === 'invalid_scenario') {
    toast(t('home.import.invalid'), 'error', (err.details || []).map((d) => `${d.path}: ${d.message}`));
  } else showError(err);
}

function renderMine() {
  const root = $('#my-sessions');
  const fac = Object.entries(store.facilitating()).map(([id, s]) => ({ id, kind: 'fac', ...s }));
  const part = Object.entries(store.participating()).map(([id, s]) => ({ id, kind: 'part', ...s }));
  const items = [...fac, ...part].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (!items.length) return clear(root, h('li', { class: 'muted small', text: t('home.mine.empty') }));
  clear(root, items.slice(0, 12).map((s) => h('li', {},
    h('div', { class: 'row spread' },
      h('div', {},
        h('strong', { text: s.title || s.code }),
        h('div', { class: 'small muted' },
          `${t(s.kind === 'fac' ? 'home.mine.facilitating' : 'home.mine.participating')} · ${s.code || ''} · ${formatDate(s.createdAt)}`)),
      h('div', { class: 'row' },
        s.kind === 'fac'
          ? [
            h('a', { class: 'btn small', href: `/facilitator.html?session=${encodeURIComponent(s.id)}`, text: t('home.mine.room') }),
            h('a', { class: 'btn small', href: `/report.html?session=${encodeURIComponent(s.id)}`, text: t('home.mine.report') }),
          ]
          : h('a', { class: 'btn small', href: `/participant.html?code=${encodeURIComponent(s.code)}`, text: t('home.mine.rejoin') }),
        h('button', {
          class: 'btn small ghost',
          type: 'button',
          text: '×',
          title: t('home.mine.forget'),
          attrs: { 'aria-label': t('home.mine.forget') },
          onclick: () => {
            if (s.kind === 'fac') store.forgetFacilitating(s.id); else store.forgetParticipating(s.id);
            renderMine();
          },
        }))))));
}

initPage({ onLangChange: () => { renderFilter(); renderScenarios(); renderMine(); } });

$('#join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = $('#join-code').value.trim().toUpperCase();
  if (code) location.href = `/participant.html?code=${encodeURIComponent(code)}`;
});
$('#lang-filter').addEventListener('change', () => {
  localStorage.setItem('ttx.scenarioFilter', $('#lang-filter').value);
  renderScenarios();
});
$('#import-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importFile(file);
});
$('#start-dialog').addEventListener('close', () => {
  if ($('#start-dialog').returnValue === 'ok') startSession();
});

renderMine();
loadScenarios();
