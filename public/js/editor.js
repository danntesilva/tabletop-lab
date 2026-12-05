import {
  $, api, clear, downloadText, h, initPage, showError, t, toast,
} from './common.js';
import { getLang } from './i18n.js';

let sc = null;          // scenario being edited
let source = 'new';     // 'new' | 'catalog' | 'custom'
let dirty = false;
let uid = 0;
let lastErrors = [];

const slug = (text) => String(text || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

function uniqueId(base, list) {
  const root = slug(base) || 'item';
  let id = root;
  let n = 2;
  while (list.some((x) => x.id === id)) id = `${root}-${n++}`;
  return id;
}

function blankScenario() {
  return {
    id: '',
    lang: getLang(),
    title: '',
    summary: '',
    audience: '',
    durationMinutes: 45,
    tags: [],
    authors: [],
    license: 'CC-BY-4.0',
    context: '',
    objectives: [{ id: 'obj-1', text: '', _auto: true }],
    roles: [{ id: 'role-1', name: '', description: '', _auto: true }],
    injects: [blankInject([])],
  };
}

function blankInject(list) {
  const id = uniqueId('inject', list);
  const last = list[list.length - 1];
  return { id, title: '', offsetMinutes: last ? last.offsetMinutes + 5 : 0, body: '', roles: [], questions: [], facilitatorNotes: '', objectives: [] };
}

function markDirty() { dirty = true; }

// ── Field builders ──────────────────────────────────────────────────
function field(labelKey, input, helpKey) {
  const id = `f-${++uid}`;
  input.id = id;
  return h('div', { class: 'field' },
    h('label', { attrs: { for: id }, text: t(labelKey) }),
    input,
    helpKey && h('div', { class: 'help', text: t(helpKey) }));
}

function bindText(obj, key, { multiline = false, tall = false, type = 'text', maxlength, onchange, path } = {}) {
  const el = multiline ? h('textarea', { class: tall ? 'tall' : '' }) : h('input', { type });
  if (maxlength) el.maxLength = maxlength;
  el.value = obj[key] ?? '';
  if (path) el.dataset.path = path;
  el.addEventListener('input', () => {
    obj[key] = type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
    markDirty();
  });
  if (onchange) el.addEventListener('change', onchange);
  return el;
}

function bindList(obj, key, path) {
  const el = h('input', { type: 'text', value: (obj[key] || []).join(', ') });
  el.dataset.path = path;
  el.addEventListener('input', () => {
    obj[key] = el.value.split(',').map((x) => x.trim()).filter(Boolean);
    markDirty();
  });
  return el;
}

function itemHead(label, list, index, onRemove) {
  const move = (delta) => {
    const j = index + delta;
    if (j < 0 || j >= list.length) return;
    [list[index], list[j]] = [list[j], list[index]];
    markDirty();
    render();
  };
  return h('div', { class: 'item-head' },
    h('strong', { text: label }),
    h('div', { class: 'row' },
      h('button', { class: 'btn small ghost', type: 'button', text: '↑', title: t('editor.moveUp'), attrs: { 'aria-label': t('editor.moveUp') }, disabled: index === 0, onclick: () => move(-1) }),
      h('button', { class: 'btn small ghost', type: 'button', text: '↓', title: t('editor.moveDown'), attrs: { 'aria-label': t('editor.moveDown') }, disabled: index === list.length - 1, onclick: () => move(1) }),
      h('button', { class: 'btn small danger', type: 'button', text: t('editor.remove'), disabled: list.length <= 1, onclick: onRemove })));
}

/** When an objective or role id changes, keep inject references pointing at it. */
function renameRef(kind, oldId, newId) {
  if (!oldId || oldId === newId) return;
  for (const inj of sc.injects) {
    inj[kind] = inj[kind].map((x) => (x === oldId ? newId : x));
  }
}

function idInput(item, kind, path) {
  let previous = item.id;
  const el = h('input', { type: 'text', class: 'mono', value: item.id, maxLength: 64 });
  el.dataset.path = path;
  el.addEventListener('input', () => { item.id = el.value.trim(); item._auto = false; markDirty(); });
  el.addEventListener('change', () => { renameRef(kind, previous, item.id); previous = item.id; render(); });
  return el;
}

// ── Sections ────────────────────────────────────────────────────────
function generalSection() {
  return h('section', { class: 'card' },
    h('h2', { text: t('editor.section.general') }),
    field('editor.field.title', bindText(sc, 'title', { maxlength: 200, path: 'title' })),
    h('div', { class: 'field-row' },
      field('editor.field.id', (() => {
        const el = h('input', { type: 'text', class: 'mono', value: sc.id, maxLength: 64 });
        el.dataset.path = 'id';
        el.addEventListener('input', () => { sc.id = el.value.trim(); markDirty(); });
        return el;
      })(), 'editor.field.idHelp'),
      field('editor.field.lang', bindText(sc, 'lang', { maxlength: 10, path: 'lang' })),
      field('editor.field.duration', bindText(sc, 'durationMinutes', { type: 'number', path: 'durationMinutes' }))),
    field('editor.field.summary', bindText(sc, 'summary', { multiline: true, maxlength: 1000, path: 'summary' })),
    field('editor.field.context', bindText(sc, 'context', { multiline: true, tall: true, maxlength: 10000, path: 'context' }), 'editor.field.contextHelp'),
    field('editor.field.audience', bindText(sc, 'audience', { maxlength: 300, path: 'audience' })),
    h('div', { class: 'field-row' },
      field('editor.field.tags', bindList(sc, 'tags', 'tags')),
      field('editor.field.authors', bindList(sc, 'authors', 'authors')),
      field('editor.field.license', bindText(sc, 'license', { maxlength: 60, path: 'license' }))));
}

function objectivesSection() {
  return h('section', { class: 'card mt-1' },
    h('h2', { text: t('editor.section.objectives') }),
    h('p', { class: 'muted small', text: t('editor.objectives.help') }),
    sc.objectives.map((o, i) => h('div', { class: 'editor-item' },
      itemHead(`${i + 1}`, sc.objectives, i, () => {
        sc.objectives.splice(i, 1);
        for (const inj of sc.injects) inj.objectives = inj.objectives.filter((x) => x !== o.id);
        markDirty();
        render();
      }),
      field('editor.objective.text', bindText(o, 'text', {
        multiline: true,
        maxlength: 500,
        path: `objectives[${i}].text`,
      })),
      field('editor.field.id', idInput(o, 'objectives', `objectives[${i}].id`)))),
    h('button', {
      class: 'btn',
      type: 'button',
      text: `+ ${t('editor.objective.add')}`,
      onclick: () => {
        sc.objectives.push({ id: uniqueId('obj', sc.objectives), text: '' });
        markDirty();
        render();
      },
    }));
}

function rolesSection() {
  return h('section', { class: 'card mt-1' },
    h('h2', { text: t('editor.section.roles') }),
    h('p', { class: 'muted small', text: t('editor.roles.help') }),
    sc.roles.map((r, i) => h('div', { class: 'editor-item' },
      itemHead(r.name || `${i + 1}`, sc.roles, i, () => {
        sc.roles.splice(i, 1);
        for (const inj of sc.injects) inj.roles = inj.roles.filter((x) => x !== r.id);
        markDirty();
        render();
      }),
      h('div', { class: 'field-row' },
        field('editor.role.name', bindText(r, 'name', {
          maxlength: 80,
          path: `roles[${i}].name`,
          onchange: () => {
            // Derive a readable id from the first name typed.
            if (r._auto && r.name) {
              const old = r.id;
              r.id = uniqueId(r.name, sc.roles.filter((x) => x !== r));
              renameRef('roles', old, r.id);
            }
            render();
          },
        })),
        field('editor.field.id', idInput(r, 'roles', `roles[${i}].id`))),
      field('editor.role.description', bindText(r, 'description', { multiline: true, maxlength: 500, path: `roles[${i}].description` })))),
    h('button', {
      class: 'btn',
      type: 'button',
      text: `+ ${t('editor.role.add')}`,
      onclick: () => {
        sc.roles.push({ id: uniqueId('role', sc.roles), name: '', description: '', _auto: true });
        markDirty();
        render();
      },
    }));
}

function checkboxGroup(items, selected, labelOf, onToggle) {
  return h('div', { class: 'checks' }, items.map((item) => {
    const id = `c-${++uid}`;
    return h('label', { attrs: { for: id } },
      h('input', { type: 'checkbox', id, checked: selected.includes(item.id), onchange: (e) => onToggle(item.id, e.target.checked) }),
      labelOf(item));
  }));
}

function injectsSection() {
  return h('section', { class: 'card mt-1' },
    h('h2', { text: t('editor.section.injects') }),
    h('p', { class: 'muted small', text: t('editor.injects.help') }),
    sc.injects.map((inj, i) => {
      const questions = h('textarea', { value: (inj.questions || []).join('\n') });
      questions.dataset.path = `injects[${i}].questions`;
      questions.addEventListener('input', () => { inj.questions = questions.value.split('\n'); markDirty(); });
      const toggle = (key) => (id, on) => {
        inj[key] = on ? [...new Set([...inj[key], id])] : inj[key].filter((x) => x !== id);
        markDirty();
      };
      return h('div', { class: 'editor-item' },
        itemHead(`T+${inj.offsetMinutes || 0} · ${inj.title || i + 1}`, sc.injects, i, () => {
          sc.injects.splice(i, 1);
          markDirty();
          render();
        }),
        h('div', { class: 'field-row' },
          field('editor.inject.title', bindText(inj, 'title', { maxlength: 200, path: `injects[${i}].title` })),
          field('editor.inject.offset', bindText(inj, 'offsetMinutes', { type: 'number', path: `injects[${i}].offsetMinutes` }))),
        field('editor.inject.body', bindText(inj, 'body', { multiline: true, tall: true, maxlength: 5000, path: `injects[${i}].body` })),
        field('editor.inject.questions', questions),
        h('div', { class: 'field' },
          h('label', { text: t('editor.inject.roles') }),
          checkboxGroup(sc.roles, inj.roles, (r) => r.name || r.id, toggle('roles')),
          h('div', { class: 'help', text: t('editor.inject.rolesHelp') })),
        h('div', { class: 'field' },
          h('label', { text: t('editor.inject.objectives') }),
          checkboxGroup(sc.objectives, inj.objectives, (o) => (o.text || o.id).slice(0, 60), toggle('objectives'))),
        field('editor.inject.notes', bindText(inj, 'facilitatorNotes', { multiline: true, maxlength: 3000, path: `injects[${i}].facilitatorNotes` })),
        field('editor.field.id', (() => {
          const el = h('input', { type: 'text', class: 'mono', value: inj.id, maxLength: 64 });
          el.dataset.path = `injects[${i}].id`;
          el.addEventListener('input', () => { inj.id = el.value.trim(); markDirty(); });
          return el;
        })()));
    }),
    h('button', {
      class: 'btn',
      type: 'button',
      text: `+ ${t('editor.inject.add')}`,
      onclick: () => {
        sc.injects.push(blankInject(sc.injects));
        markDirty();
        render();
      },
    }));
}

function errorsBox() {
  if (!lastErrors.length) return null;
  return h('div', { class: 'errors', id: 'errors', attrs: { role: 'alert' } },
    h('strong', { text: t('editor.errors') }),
    h('ul', {}, lastErrors.map((e) => h('li', { text: `${e.path || '—'}: ${e.message}` }))));
}

function render() {
  const root = $('#editor-root');
  clear(root,
    h('h1', { text: t(source === 'custom' ? 'editor.title.edit' : 'editor.title.new') }),
    source === 'catalog' && h('p', { class: 'notice', text: t('editor.catalogNotice') }),
    errorsBox(),
    generalSection(),
    objectivesSection(),
    rolesSection(),
    injectsSection());
  for (const e of lastErrors) {
    const el = root.querySelector(`[data-path="${CSS.escape(e.path)}"]`);
    if (el) el.classList.add('invalid');
  }
}

function serialize() {
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith('_')));
  return {
    format: 'tabletop-lab/scenario',
    version: 1,
    ...clean(sc),
    durationMinutes: sc.durationMinutes === '' ? undefined : sc.durationMinutes,
    objectives: sc.objectives.map(clean),
    roles: sc.roles.map(clean),
    injects: sc.injects.map((inj) => ({
      ...clean(inj),
      offsetMinutes: inj.offsetMinutes === '' ? 0 : inj.offsetMinutes,
      questions: (inj.questions || []).map((q) => q.trim()).filter(Boolean),
    })),
  };
}

function showErrors(errors) {
  lastErrors = errors || [];
  render();
  if (lastErrors.length) $('#errors')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function validate() {
  try {
    const res = await api('POST', '/api/scenarios/validate', { body: serialize() });
    showErrors(res.errors);
    if (res.ok) toast(t('editor.valid'), 'success');
  } catch (err) {
    showError(err);
  }
}

async function save() {
  try {
    const res = await api('POST', '/api/scenarios', { body: serialize() });
    sc = res.scenario;
    source = 'custom';
    dirty = false;
    lastErrors = [];
    history.replaceState(null, '', `/editor.html?id=${encodeURIComponent(sc.id)}`);
    render();
    toast(t('editor.saved'), 'success');
  } catch (err) {
    if (err.code === 'invalid_scenario') {
      showErrors(err.details);
      toast(t('editor.errors'), 'error');
    } else showError(err);
  }
}

async function init() {
  initPage({ onLangChange: render });
  const id = new URLSearchParams(location.search).get('id');
  if (id) {
    try {
      const res = await api('GET', `/api/scenarios/${encodeURIComponent(id)}`);
      sc = structuredClone(res.scenario);
      source = res.source;
      if (source === 'catalog') {
        sc.id = `${sc.id}-copy`.slice(0, 64);
        sc.authors = [...sc.authors];
      }
    } catch (err) {
      showError(err);
      sc = blankScenario();
    }
  } else {
    sc = blankScenario();
  }
  render();

  $('#btn-save').addEventListener('click', save);
  $('#btn-validate').addEventListener('click', validate);
  $('#btn-download').addEventListener('click', () => {
    const data = serialize();
    downloadText(`${data.id || 'scenario'}.json`, JSON.stringify(data, null, 2) + '\n');
  });
  window.addEventListener('beforeunload', (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = t('editor.unsaved');
    }
  });
}

init();
