import {
  $, api, clear, formatDate, formatElapsed, h, initPage, paragraphs, ratingBadge, showError, store, t,
} from './common.js';
import { getLang } from './i18n.js';

const enc = encodeURIComponent;
const sessionId = new URLSearchParams(location.search).get('session');
// Like the facilitator room, accept a key in the URL fragment (never sent to the server).
const hashKey = new URLSearchParams(location.hash.slice(1)).get('key');
if (sessionId && hashKey) {
  store.saveFacilitating(sessionId, { token: hashKey, createdAt: new Date().toISOString() });
  history.replaceState(null, '', location.pathname + location.search);
}
const token = sessionId && store.facilitatorToken(sessionId);
let report = null;

const table = (headers, rows) => h('table', {},
  h('thead', {}, h('tr', {}, headers.map((x) => h('th', { text: x })))),
  h('tbody', {}, rows.map((cells) => h('tr', {}, cells.map((c) => h('td', {}, c))))));

const section = (titleKey, ...children) => h('section', {}, h('h2', { text: t(titleKey) }), ...children);

function stat(value, labelKey) {
  return h('div', { class: 'stat' }, h('div', { class: 'value', text: String(value) }), h('div', { class: 'label', text: t(labelKey) }));
}

function render() {
  if (!report) return;
  const m = report.meta;
  document.title = `${t('rep.title')} Â· ${m.title}`;

  const chronologyDetail = (c) => {
    if (c.type === 'decision') return [h('span', { class: 'badge role', text: c.role }), ' ', c.text];
    if (c.type === 'observation') return [c.rating ? ratingBadge(c.rating) : null, ' ', c.text];
    return c.text || '';
  };

  clear($('#report'),
    h('p', { class: 'muted small m-0', text: t('rep.title') }),
    h('h1', { text: m.title }),
    m.status !== 'ended' && h('p', { class: 'notice', text: t('rep.inProgress') }),
    h('p', { class: 'muted' },
      `${t('rep.date')}: ${formatDate(m.startedAt || m.createdAt)}`,
      m.facilitator ? ` Â· ${t('rep.facilitator')}: ${m.facilitator}` : '',
      ` Â· ${t('rep.duration')}: ${formatElapsed(m.elapsedMs)} (${t('rep.planned', { n: m.plannedMinutes })})`),
    m.summary && h('p', { text: m.summary }),
    h('div', { class: 'stats' },
      stat(m.participantCount, 'rep.participants'),
      stat(m.decisionCount, 'rep.decisions'),
      stat(m.observationCount, 'rep.observations'),
      stat(`${m.releasedCount}/${m.injectCount}`, 'rep.injectsReleased')),

    section('rep.objectives', report.objectives.map((o) => h('div', { class: 'objective-eval' },
      h('div', { class: 'head' },
        h('strong', { text: o.text }),
        h('div', {}, ratingBadge(o.status))),
      o.status !== 'unrated' && h('p', { class: 'small muted m-0', text: t(o.statusSource === 'facilitator' ? 'rep.sourceFacilitator' : 'rep.sourceObservations') }),
      o.observations.length
        ? h('ul', { class: 'feed' }, o.observations.map((x) => h('li', {},
          h('div', { class: 'feed-meta' }, h('span', { class: 'mono', text: formatElapsed(x.elapsedMs) }), x.rating && ratingBadge(x.rating)),
          h('p', { class: 'feed-text', text: x.text }))))
        : h('p', { class: 'small muted', text: t('rep.noObservations') })))),

    section('rep.strengths', report.strengths ? h('div', {}, paragraphs(report.strengths)) : h('p', { class: 'muted', text: 'â' })),
    section('rep.improvements', report.improvements ? h('div', {}, paragraphs(report.improvements)) : h('p', { class: 'muted', text: 'â' })),

    section('rep.actions', report.actions.length
      ? table(
        [t('rep.action'), t('rep.owner'), t('rep.due'), t('rep.priority'), t('rep.objective')],
        report.actions.map((a) => [
          h('span', { class: 'prewrap', text: a.text }), a.owner || 'â', a.due || 'â', t(`priority.${a.priority}`), a.objective || 'â',
        ]),
      )
      : h('p', { class: 'muted', text: t('rep.noActions') })),

    section('rep.roles', table(
      [t('rep.role'), t('rep.participants'), t('rep.decisions')],
      report.roles.map((r) => [r.role, r.participants.join(', ') || 'â', String(r.decisions)]),
    )),

    section('rep.injects', report.injects.map((i) => h('div', { class: 'objective-eval' },
      h('div', { class: 'head' },
        h('strong', { text: i.title }),
        h('span', { class: 'small muted', text: i.released ? t('rep.releasedAt', { t: formatElapsed(i.releasedElapsedMs) }) : t('rep.notReleased') })),
      i.questions.length && h('ul', { class: 'small muted' }, i.questions.map((q) => h('li', { text: q }))),
      i.released && (i.decisions.length
        ? h('ul', { class: 'feed' }, i.decisions.map((d) => h('li', {},
          h('div', { class: 'feed-meta' },
            h('span', { class: 'mono', text: formatElapsed(d.elapsedMs) }),
            h('span', { class: 'badge role', text: d.roleName }),
            d.author && h('span', { text: d.author })),
          h('p', { class: 'feed-text', text: d.text }))))
        : h('p', { class: 'small muted', text: t('rep.noDecisions') }))))),

    section('rep.chronology', table(
      [t('rep.time'), t('rep.event'), t('rep.detail')],
      report.chronology.map((c) => [
        h('span', { class: 'mono', text: formatElapsed(c.elapsedMs) }),
        t(`rep.event.${c.type}`),
        h('span', { class: 'prewrap' }, chronologyDetail(c)),
      ]),
    )),

    h('p', { class: 'small muted mt-1', text: `${t('rep.generated')} Â· ${formatDate(report.generatedAt)}` }));

  $('#download-md').href = `/api/sessions/${enc(sessionId)}/report.md?lang=${getLang()}&token=${enc(token)}`;
}

async function init() {
  initPage({ onLangChange: render });
  if (!token) return void ($('#no-access').hidden = false);
  try {
    report = await api('GET', `/api/sessions/${enc(sessionId)}/report`, { token });
  } catch (err) {
    if ([401, 403, 404].includes(err.status)) return void ($('#no-access').hidden = false);
    return showError(err);
  }
  $('#toolbar').hidden = false;
  $('#report').hidden = false;
  $('#back-link').href = `/facilitator.html?session=${enc(sessionId)}`;
  $('#download-json').href = `/api/sessions/${enc(sessionId)}/export?token=${enc(token)}`;
  $('#download-csv').href = `/api/sessions/${enc(sessionId)}/actions.csv?token=${enc(token)}`;
  $('#print').addEventListener('click', () => window.print());
  render();
}

init();
