import { LANGS, applyI18n, getLang, setLang, t } from './i18n.js';

/**
 * Build DOM nodes without innerHTML, so user-provided text is never parsed as HTML.
 * h('button', { class: 'btn', onclick: fn, attrs: { type: 'button' } }, 'Label')
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'attrs') for (const [a, v] of Object.entries(value)) { if (v !== undefined && v !== null && v !== false) el.setAttribute(a, v === true ? '' : v); }
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
    else el[key] = value;
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function clear(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}

/** Multi-line text rendered as paragraphs. */
export function paragraphs(text, className) {
  return String(text || '').split(/\n{2,}/).filter((p) => p.trim()).map((p) => {
    const el = h('p', { class: className });
    p.split('\n').forEach((line, i) => { if (i) el.append(h('br')); el.append(line); });
    return el;
  });
}

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `HTTP ${status}`);
    this.status = status;
    this.code = body?.error;
    this.details = body?.details;
  }
}

const ADMIN_KEY = 'ttx.adminKey';

export async function api(method, path, { body, token, retried = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const adminKey = localStorage.getItem(ADMIN_KEY);
  if (adminKey) headers['X-Admin-Key'] = adminKey;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, { error: 'network', message: t('error.network') });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // Servers started with ADMIN_KEY ask for it before creating sessions or changing scenarios.
    if (data?.error === 'admin_required' && !retried) {
      const key = prompt(t(adminKey ? 'admin.wrong' : 'admin.prompt'));
      if (key) {
        localStorage.setItem(ADMIN_KEY, key.trim());
        return api(method, path, { body, token, retried: true });
      }
    }
    throw new ApiError(res.status, data);
  }
  return data;
}

// ── Local storage of access keys ────────────────────────────────────
const SESSIONS_KEY = 'ttx.facilitating';
const PARTICIPATIONS_KEY = 'ttx.participating';

const readMap = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};
const writeMap = (key, map) => localStorage.setItem(key, JSON.stringify(map));

export const store = {
  facilitating: () => readMap(SESSIONS_KEY),
  saveFacilitating(sessionId, info) {
    const map = readMap(SESSIONS_KEY);
    map[sessionId] = { ...map[sessionId], ...info };
    writeMap(SESSIONS_KEY, map);
  },
  facilitatorToken: (sessionId) => readMap(SESSIONS_KEY)[sessionId]?.token || null,
  forgetFacilitating(sessionId) {
    const map = readMap(SESSIONS_KEY);
    delete map[sessionId];
    writeMap(SESSIONS_KEY, map);
  },
  participating: () => readMap(PARTICIPATIONS_KEY),
  saveParticipating(sessionId, info) {
    const map = readMap(PARTICIPATIONS_KEY);
    map[sessionId] = { ...map[sessionId], ...info };
    writeMap(PARTICIPATIONS_KEY, map);
  },
  forgetParticipating(sessionId) {
    const map = readMap(PARTICIPATIONS_KEY);
    delete map[sessionId];
    writeMap(PARTICIPATIONS_KEY, map);
  },
};

// ── Formatting ──────────────────────────────────────────────────────
export function formatElapsed(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const hours = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hours ? `${hours}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(getLang(), { dateStyle: 'medium', timeStyle: 'short' });
}

/** Keeps a ticking clock in sync with the server's clock snapshot. */
export class Clock {
  constructor(onTick) {
    this.onTick = onTick;
    this.base = { elapsedMs: 0, running: false, at: performance.now() };
    this.timer = setInterval(() => this.onTick(this.elapsed()), 500);
  }
  sync(clock) {
    this.base = { elapsedMs: clock.elapsedMs, running: clock.running, at: performance.now() };
    this.onTick(this.elapsed());
  }
  elapsed() {
    return this.base.elapsedMs + (this.base.running ? performance.now() - this.base.at : 0);
  }
}

// ── Live state stream ───────────────────────────────────────────────
export function connectStream(sessionId, token, { onState, onConnection, onAuthError }) {
  const url = `/api/sessions/${encodeURIComponent(sessionId)}/stream?token=${encodeURIComponent(token)}`;
  let source;
  let closed = false;
  const open = () => {
    source = new EventSource(url);
    source.addEventListener('state', (e) => { onConnection?.(true); onState(JSON.parse(e.data)); });
    source.addEventListener('open', () => onConnection?.(true));
    source.addEventListener('deleted', () => { closed = true; source.close(); onAuthError?.({ status: 404 }); });
    source.addEventListener('error', async () => {
      onConnection?.(false);
      if (closed) return;
      // EventSource hides HTTP status codes: check whether the key is still valid.
      try {
        await api('GET', `/api/sessions/${encodeURIComponent(sessionId)}/state`, { token });
      } catch (err) {
        if ([401, 403, 404].includes(err.status)) {
          source.close();
          onAuthError?.(err);
        }
      }
    });
  };
  open();
  return { close() { closed = true; source?.close(); } };
}

// ── UI helpers ──────────────────────────────────────────────────────
export function toast(message, kind = 'info', details = []) {
  let region = $('#toasts');
  if (!region) {
    region = h('div', { id: 'toasts', class: 'toasts', attrs: { role: 'status', 'aria-live': 'polite' } });
    document.body.append(region);
  }
  const el = h('div', { class: `toast toast-${kind}` }, h('p', { text: message }));
  if (details.length) el.append(h('ul', {}, details.map((d) => h('li', { text: d }))));
  region.append(el);
  setTimeout(() => el.remove(), kind === 'error' ? 9000 : 3500);
}

export function showError(err) {
  const details = Array.isArray(err?.details) ? err.details.map((d) => `${d.path}: ${d.message}`) : [];
  toast(err?.message || t('error.generic'), 'error', details);
}

export function downloadText(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { value: text });
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  if (button) {
    const label = button.textContent;
    button.textContent = t('btn.copied');
    setTimeout(() => { button.textContent = label; }, 1500);
  }
}

export function statusPill(status) {
  return h('span', { class: `pill pill-${status}`, text: t(`status.${status}`) });
}

export function ratingBadge(rating) {
  const r = rating || 'unrated';
  return h('span', { class: `badge rating-${r}`, text: t(`rating.${r}`) });
}

/** Replace a <select>'s options while keeping the current value when still available. */
export function fillSelect(select, options, { keep = true } = {}) {
  const current = select.value;
  select.replaceChildren(...options.map(([value, label]) => h('option', { value, text: label })));
  if (keep && options.some(([v]) => v === current)) select.value = current;
}

export function truncate(text, n = 80) {
  const s = String(text || '').replace(/\s+/g, ' ');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

/** Shared page chrome: header with home link and language switch. */
export function initPage({ onLangChange } = {}) {
  applyI18n();
  const toggle = $('#lang-toggle');
  if (toggle) {
    const select = h('select', {
      id: 'lang-toggle',
      class: 'btn small w-auto',
      attrs: { 'aria-label': 'Language' },
      onchange: () => {
        setLang(select.value);
        applyI18n();
        onLangChange?.();
      },
    }, Object.entries(LANGS).map(([value, label]) => h('option', { value, text: label })));
    select.value = getLang();
    toggle.replaceWith(select);
  }
}

export { t };
