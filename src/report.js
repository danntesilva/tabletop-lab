import { RATINGS } from './sessions.js';

/** Combine the ratings of the observations linked to an objective into one suggested status. */
export function deriveObjectiveStatus(ratings) {
  const rated = ratings.filter((r) => RATINGS.includes(r));
  if (!rated.length) return 'unrated';
  if (rated.every((r) => r === 'met')) return 'met';
  if (rated.every((r) => r === 'not_met')) return 'not_met';
  return 'partial';
}

export function formatElapsed(ms) {
  const total = Math.max(0, Math.floor((ms || 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Build a language-neutral after-action report from a session. */
export function buildReport(session, elapsedMs) {
  const s = session.scenario;
  const roleName = (id) => s.roles.find((r) => r.id === id)?.name || id;
  const injectById = new Map(s.injects.map((i) => [i.id, i]));
  const releasedAt = new Map(session.released.map((r) => [r.injectId, r]));

  const objectives = s.objectives.map((o) => {
    const observations = session.observations.filter((x) => x.objectiveId === o.id);
    const suggested = deriveObjectiveStatus(observations.map((x) => x.rating));
    const explicit = session.summary.objectiveRatings?.[o.id] || null;
    return {
      id: o.id,
      text: o.text,
      status: explicit || suggested,
      statusSource: explicit ? 'facilitator' : 'observations',
      observations,
      actions: session.actions.filter((a) => a.objectiveId === o.id).map((a) => a.id),
    };
  });

  const injects = s.injects.map((i) => ({
    id: i.id,
    title: i.title,
    offsetMinutes: i.offsetMinutes,
    released: releasedAt.has(i.id),
    releasedElapsedMs: releasedAt.get(i.id)?.elapsedMs ?? null,
    questions: i.questions,
    roles: i.roles.map(roleName),
    decisions: session.decisions.filter((d) => d.injectId === i.id).map((d) => ({ ...d, roleName: roleName(d.roleId) })),
    observations: session.observations.filter((o) => o.injectId === i.id),
  }));

  const chronology = [];
  for (const t of session.timeline) {
    if (t.type === 'created') continue;
    const entry = { type: t.type, at: t.at, elapsedMs: t.elapsedMs };
    if (t.type === 'inject_released') entry.text = injectById.get(t.injectId)?.title || t.injectId;
    if (t.type === 'participant_joined') entry.text = `${t.name} (${roleName(t.roleId)})`;
    if (t.reason) entry.reason = t.reason;
    chronology.push(entry);
  }
  for (const d of session.decisions) {
    chronology.push({ type: 'decision', at: d.at, elapsedMs: d.elapsedMs, role: roleName(d.roleId), author: d.author, text: d.text });
  }
  for (const a of session.announcements || []) {
    chronology.push({ type: 'announcement', at: a.at, elapsedMs: a.elapsedMs, text: a.roleId ? `${roleName(a.roleId)}: ${a.text}` : a.text });
  }
  for (const o of session.observations) {
    chronology.push({ type: 'observation', at: o.at, elapsedMs: o.elapsedMs, text: o.text, rating: o.rating });
  }
  chronology.sort((a, b) => a.at.localeCompare(b.at));

  const byRole = s.roles.map((r) => ({
    role: r.name,
    participants: session.participants.filter((p) => p.roleId === r.id).map((p) => p.name),
    decisions: session.decisions.filter((d) => d.roleId === r.id).length,
  }));

  const order = { high: 0, medium: 1, low: 2 };
  const actions = [...session.actions]
    .sort((a, b) => order[a.priority] - order[b.priority] || (a.due || '9999').localeCompare(b.due || '9999'))
    .map((a) => ({ ...a, objective: s.objectives.find((o) => o.id === a.objectiveId)?.text || null }));

  return {
    format: 'tabletop-lab/report',
    version: 1,
    generatedAt: new Date().toISOString(),
    meta: {
      sessionId: session.id,
      scenarioId: s.id,
      title: s.title,
      lang: s.lang,
      summary: s.summary,
      facilitator: session.facilitatorName || null,
      status: session.status,
      createdAt: session.createdAt,
      startedAt: session.startedAt || null,
      endedAt: session.endedAt || null,
      plannedMinutes: s.durationMinutes,
      elapsedMs,
      participantCount: session.participants.length,
      decisionCount: session.decisions.length,
      observationCount: session.observations.length,
      releasedCount: session.released.length,
      injectCount: s.injects.length,
    },
    roles: byRole,
    objectives,
    injects,
    chronology,
    strengths: session.summary.strengths,
    improvements: session.summary.improvements,
    actions,
  };
}

const STRINGS = {
  en: {
    report: 'After-action report',
    scenario: 'Scenario',
    facilitator: 'Facilitator',
    date: 'Date',
    duration: 'Duration',
    planned: 'planned',
    participants: 'Participants',
    overview: 'Overview',
    decisions: 'Decisions',
    observations: 'Observations',
    injectsReleased: 'Injects released',
    objectives: 'Objectives',
    status: { met: 'Met', partial: 'Partially met', not_met: 'Not met', unrated: 'Not evaluated' },
    sourceFacilitator: 'set by the facilitator',
    sourceObservations: 'suggested from observations',
    noObservations: 'No observations recorded.',
    strengths: 'What worked',
    improvements: 'What to improve',
    none: '—',
    actions: 'Improvement actions',
    action: 'Action',
    owner: 'Owner',
    due: 'Due',
    priority: 'Priority',
    priorities: { high: 'High', medium: 'Medium', low: 'Low' },
    objective: 'Objective',
    noActions: 'No actions recorded.',
    injects: 'Injects and decisions',
    notReleased: 'not released',
    releasedAt: 'released at',
    questions: 'Questions',
    noDecisions: 'No decisions recorded.',
    chronology: 'Chronology',
    time: 'Time',
    event: 'Event',
    events: {
      started: 'Exercise started', paused: 'Paused', resumed: 'Resumed', ended: 'Exercise ended',
      inject_released: 'Inject released', participant_joined: 'Joined', decision: 'Decision', observation: 'Observation', announcement: 'Announcement',
    },
    roles: 'Roles',
    role: 'Role',
    generated: 'Generated with Tabletop Lab',
  },
  es: {
    report: 'Informe posterior al ejercicio',
    scenario: 'Escenario',
    facilitator: 'Facilitador/a',
    date: 'Fecha',
    duration: 'Duración',
    planned: 'planificados',
    participants: 'Participantes',
    overview: 'Resumen',
    decisions: 'Decisiones',
    observations: 'Observaciones',
    injectsReleased: 'Novedades liberadas',
    objectives: 'Objetivos',
    status: { met: 'Cumplido', partial: 'Cumplido parcialmente', not_met: 'No cumplido', unrated: 'Sin evaluar' },
    sourceFacilitator: 'definido por quien facilitó',
    sourceObservations: 'sugerido a partir de las observaciones',
    noObservations: 'Sin observaciones registradas.',
    strengths: 'Qué funcionó',
    improvements: 'Qué mejorar',
    none: '—',
    actions: 'Acciones de mejora',
    action: 'Acción',
    owner: 'Responsable',
    due: 'Fecha límite',
    priority: 'Prioridad',
    priorities: { high: 'Alta', medium: 'Media', low: 'Baja' },
    objective: 'Objetivo',
    noActions: 'Sin acciones registradas.',
    injects: 'Novedades y decisiones',
    notReleased: 'no liberada',
    releasedAt: 'liberada en',
    questions: 'Preguntas',
    noDecisions: 'Sin decisiones registradas.',
    chronology: 'Cronología',
    time: 'Tiempo',
    event: 'Evento',
    events: {
      started: 'Inicio del ejercicio', paused: 'Pausa', resumed: 'Reanudación', ended: 'Fin del ejercicio',
      inject_released: 'Novedad liberada', participant_joined: 'Ingreso', decision: 'Decisión', observation: 'Observación', announcement: 'Anuncio',
    },
    roles: 'Roles',
    role: 'Rol',
    generated: 'Generado con Tabletop Lab',
  },
  'pt-BR': {
    report: 'Relatório pós-exercício',
    scenario: 'Cenário',
    facilitator: 'Facilitador(a)',
    date: 'Data',
    duration: 'Duração',
    planned: 'planejados',
    participants: 'Participantes',
    overview: 'Resumo',
    decisions: 'Decisões',
    observations: 'Observações',
    injectsReleased: 'Injeções liberadas',
    objectives: 'Objetivos',
    status: { met: 'Atendido', partial: 'Parcialmente atendido', not_met: 'Não atendido', unrated: 'Não avaliado' },
    sourceFacilitator: 'definido por quem facilitou',
    sourceObservations: 'sugerido a partir das observações',
    noObservations: 'Nenhuma observação registrada.',
    strengths: 'O que funcionou',
    improvements: 'O que melhorar',
    none: '—',
    actions: 'Ações de melhoria',
    action: 'Ação',
    owner: 'Responsável',
    due: 'Prazo',
    priority: 'Prioridade',
    priorities: { high: 'Alta', medium: 'Média', low: 'Baixa' },
    objective: 'Objetivo',
    noActions: 'Nenhuma ação registrada.',
    injects: 'Injeções e decisões',
    notReleased: 'não liberada',
    releasedAt: 'liberada em',
    questions: 'Perguntas',
    noDecisions: 'Nenhuma decisão registrada.',
    chronology: 'Cronologia',
    time: 'Tempo',
    event: 'Evento',
    events: {
      started: 'Início do exercício', paused: 'Pausa', resumed: 'Retomada', ended: 'Fim do exercício',
      inject_released: 'Injeção liberada', participant_joined: 'Entrada', decision: 'Decisão', observation: 'Observação', announcement: 'Anúncio',
    },
    roles: 'Papéis',
    role: 'Papel',
    generated: 'Gerado com Tabletop Lab',
  },
};

const mdEscape = (text) => String(text ?? '').replace(/([\\`*_{}[\]<>|#])/g, '\\$1');
const mdCell = (text) => mdEscape(text).replace(/\n+/g, ' ');
const mdBlock = (text) => mdEscape(text).split('\n').map((l) => l.trimEnd()).join('  \n');

export function reportToMarkdown(report, lang = 'en') {
  const t = STRINGS[lang] || (lang === 'pt' ? STRINGS['pt-BR'] : STRINGS.en);
  const m = report.meta;
  const out = [];
  out.push(`# ${t.report}: ${mdEscape(m.title)}`, '');
  out.push(`- **${t.scenario}:** ${mdEscape(m.title)} (\`${m.scenarioId}\`, ${m.lang})`);
  if (m.facilitator) out.push(`- **${t.facilitator}:** ${mdEscape(m.facilitator)}`);
  out.push(`- **${t.date}:** ${(m.startedAt || m.createdAt).slice(0, 10)}`);
  out.push(`- **${t.duration}:** ${formatElapsed(m.elapsedMs)} (${m.plannedMinutes} min ${t.planned})`);
  out.push(`- **${t.participants}:** ${m.participantCount} · **${t.decisions}:** ${m.decisionCount} · **${t.observations}:** ${m.observationCount} · **${t.injectsReleased}:** ${m.releasedCount}/${m.injectCount}`, '');

  out.push(`## ${t.roles}`, '', `| ${t.role} | ${t.participants} | ${t.decisions} |`, '|---|---|---|');
  for (const r of report.roles) out.push(`| ${mdCell(r.role)} | ${mdCell(r.participants.join(', ') || t.none)} | ${r.decisions} |`);
  out.push('');

  out.push(`## ${t.objectives}`, '');
  for (const o of report.objectives) {
    const source = o.status === 'unrated' ? '' : ` _(${o.statusSource === 'facilitator' ? t.sourceFacilitator : t.sourceObservations})_`;
    out.push(`### ${mdEscape(o.text)}`, '', `**${t.status[o.status]}**${source}`, '');
    if (!o.observations.length) out.push(`_${t.noObservations}_`);
    for (const ob of o.observations) {
      out.push(`- [${formatElapsed(ob.elapsedMs)}]${ob.rating ? ` (${t.status[ob.rating]})` : ''} ${mdCell(ob.text)}`);
    }
    out.push('');
  }

  out.push(`## ${t.strengths}`, '', report.strengths ? mdBlock(report.strengths) : t.none, '');
  out.push(`## ${t.improvements}`, '', report.improvements ? mdBlock(report.improvements) : t.none, '');

  out.push(`## ${t.actions}`, '');
  if (!report.actions.length) out.push(`_${t.noActions}_`);
  else {
    out.push(`| ${t.action} | ${t.owner} | ${t.due} | ${t.priority} | ${t.objective} |`, '|---|---|---|---|---|');
    for (const a of report.actions) {
      out.push(`| ${mdCell(a.text)} | ${mdCell(a.owner || t.none)} | ${a.due || t.none} | ${t.priorities[a.priority]} | ${mdCell(a.objective || t.none)} |`);
    }
  }
  out.push('');

  out.push(`## ${t.injects}`, '');
  for (const i of report.injects) {
    const when = i.released ? `${t.releasedAt} ${formatElapsed(i.releasedElapsedMs)}` : t.notReleased;
    out.push(`### ${mdEscape(i.title)} _(${when})_`, '');
    if (i.questions.length) {
      out.push(`**${t.questions}:**`);
      for (const q of i.questions) out.push(`- ${mdCell(q)}`);
      out.push('');
    }
    if (i.released) {
      out.push(`**${t.decisions}:**`);
      if (!i.decisions.length) out.push(`_${t.noDecisions}_`);
      for (const d of i.decisions) out.push(`- [${formatElapsed(d.elapsedMs)}] **${mdCell(d.roleName)}**${d.author ? ` (${mdCell(d.author)})` : ''}: ${mdCell(d.text)}`);
      out.push('');
    }
  }

  out.push(`## ${t.chronology}`, '', `| ${t.time} | ${t.event} | |`, '|---|---|---|');
  for (const c of report.chronology) {
    let detail = c.text || '';
    if (c.type === 'decision') detail = `${c.role}: ${c.text}`;
    if (c.type === 'observation' && c.rating) detail = `(${t.status[c.rating]}) ${c.text}`;
    out.push(`| ${formatElapsed(c.elapsedMs)} | ${t.events[c.type] || c.type} | ${mdCell(detail)} |`);
  }
  out.push('', `---`, `_${t.generated} · ${report.generatedAt.slice(0, 16).replace('T', ' ')} UTC_`, '');
  return out.join('\n');
}
