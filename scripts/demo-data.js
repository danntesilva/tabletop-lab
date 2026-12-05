// Builds two example sessions for the demo: one finished exercise with a full report,
// and one running exercise that visitors can join as participants.
import { SessionManager } from '../src/sessions.js';

const CONTENT = {
  es: {
    scenario: 'ransomware-es',
    facilitator: 'Equipo de Seguridad',
    people: [['Ana', 'ti'], ['Martín', 'ti'], ['Lucía', 'direccion'], ['Pablo', 'comunicaciones'], ['Sofía', 'legales']],
    decisions: {
      'archivos-inaccesibles': [
        ['ti', 'La jefa de TI coordina hasta que Dirección designe responsable. Martín revisa el servidor de archivos y la consola del antivirus.'],
        ['direccion', 'Pedimos un primer informe en 15 minutos. Se activa el grupo de crisis por teléfono, no por correo.'],
      ],
      'nota-de-rescate': [
        ['ti', 'Desconectamos de la red los tres servidores con alertas, sin apagarlos, para preservar la memoria. Aislamos el servidor de respaldos.'],
        ['direccion', 'Autorizamos sacar de línea el sistema académico. Llamamos al CSIRT y a la aseguradora.'],
        ['legales', 'Revisamos la póliza: exige aviso dentro de las 24 horas y usar su equipo forense.'],
      ],
      'propuesta-de-pago': [
        ['direccion', 'No se decide ningún pago ahora. Lo informamos al comité de crisis completo y esperamos el análisis forense.'],
        ['legales', 'Antes de cualquier pago hay que consultar a la aseguradora y verificar restricciones legales.'],
      ],
      'consulta-periodista': [
        ['comunicaciones', 'Respondemos con un mensaje breve: confirmamos un incidente informático en investigación, sin especular sobre datos. Próxima actualización a las 14.'],
        ['direccion', 'El rector es la única voz oficial. Antes, mail interno al personal y aviso en el campus.'],
      ],
      'datos-confirmados': [
        ['ti', 'Bloqueamos la cuenta de VPN comprometida, forzamos cambio de credenciales y activamos doble factor para las 40 cuentas restantes.'],
        ['legales', 'Preparamos la notificación a la autoridad de protección de datos y a las personas afectadas.'],
      ],
    },
    observations: [
      ['coordinacion', 'partial', 'Se definió rápido quién coordina, pero recién a los 12 minutos alguien preguntó por un canal alternativo al correo.', 'archivos-inaccesibles'],
      ['contencion', 'met', 'Buena decisión de desconectar sin apagar y de aislar los respaldos.', 'nota-de-rescate'],
      ['comunicacion', 'partial', 'El mensaje a la prensa fue prudente, pero no estaba claro quién aprobaba los textos.', 'consulta-periodista'],
      ['legal', 'met', 'Legales conocía las condiciones de la póliza y los plazos de aviso.', 'nota-de-rescate'],
      ['recuperacion', 'not_met', 'Nadie sabía cuánto tarda restaurar el sistema académico ni en qué orden.', null],
    ],
    strengths: 'Identificación temprana del incidente y decisión rápida de aislar sistemas.\nLegales aportó información clave sobre la póliza de ciberseguro.\nNinguna decisión de pago se tomó en forma aislada.',
    improvements: 'No hay un canal de comunicación alternativo acordado si el correo cae.\nFalta un circuito de aprobación de mensajes externos.\nLos respaldos no tienen pruebas de restauración ni tiempos conocidos.',
    actions: [
      ['Definir y probar un canal alternativo de comunicación para crisis', 'Jefa de TI', 'high', 'coordinacion', 30],
      ['Hacer una prueba completa de restauración del sistema académico y documentar tiempos', 'Infraestructura', 'high', 'recuperacion', 45],
      ['Redactar mensajes preaprobados y un circuito de aprobación para comunicaciones externas', 'Comunicaciones', 'medium', 'comunicacion', 60],
      ['Exigir doble factor en todos los accesos remotos', 'Seguridad', 'high', 'contencion', 15],
    ],
    live: {
      scenario: 'bec-es',
      announcement: 'Bienvenidos. Este ejercicio de demostración está en curso: elegí un rol y registrá una decisión.',
    },
  },
  en: {
    scenario: 'ransomware-en',
    facilitator: 'Security Team',
    people: [['Ana', 'ti'], ['Martin', 'ti'], ['Lucy', 'direccion'], ['Paul', 'comunicaciones'], ['Sophie', 'legales']],
    decisions: {
      'archivos-inaccesibles': [
        ['ti', 'The IT lead coordinates until Leadership appoints an incident owner. Martin checks the file server and the antivirus console.'],
        ['direccion', 'We want a first update in 15 minutes. The crisis group is called by phone, not email.'],
      ],
      'nota-de-rescate': [
        ['ti', 'We disconnect the three alerting servers from the network without shutting them down, to preserve memory. We isolate the backup server.'],
        ['direccion', 'We authorize taking the student system offline. We call the CSIRT and the insurer.'],
        ['legales', 'The policy requires notice within 24 hours and the use of the insurer\'s forensic team.'],
      ],
      'propuesta-de-pago': [
        ['direccion', 'No payment decision now. We bring it to the full crisis team and wait for the forensic analysis.'],
        ['legales', 'Any payment requires consulting the insurer and checking legal restrictions first.'],
      ],
      'consulta-periodista': [
        ['comunicaciones', 'Short statement: we confirm an IT incident under investigation, no speculation about data. Next update at 2 p.m.'],
        ['direccion', 'The president is the only official voice. Internal email to staff first.'],
      ],
      'datos-confirmados': [
        ['ti', 'We block the compromised VPN account, force credential resets and enable MFA for the remaining 40 accounts.'],
        ['legales', 'We prepare the notification to the data protection authority and to affected people.'],
      ],
    },
    observations: [
      ['coordinacion', 'partial', 'A coordinator was named quickly, but nobody asked about a fallback channel to email until minute 12.', 'archivos-inaccesibles'],
      ['contencion', 'met', 'Good call to disconnect without shutting down and to isolate backups.', 'nota-de-rescate'],
      ['comunicacion', 'partial', 'The press statement was careful, but it was unclear who approves outside messages.', 'consulta-periodista'],
      ['legal', 'met', 'Legal knew the insurance policy terms and notice deadlines.', 'nota-de-rescate'],
      ['recuperacion', 'not_met', 'Nobody knew how long restoring the student system takes or in what order.', null],
    ],
    strengths: 'Early identification and fast decision to isolate systems.\nLegal brought key information about the cyber insurance policy.\nNo payment decision was taken in isolation.',
    improvements: 'There is no agreed fallback communication channel if email is down.\nThere is no approval path for outside messages.\nBackups have no restore tests or known recovery times.',
    actions: [
      ['Define and test a fallback communication channel for crises', 'IT lead', 'high', 'coordinacion', 30],
      ['Run a full restore test of the student system and document recovery times', 'Infrastructure', 'high', 'recuperacion', 45],
      ['Write pre-approved messages and an approval path for outside communications', 'Communications', 'medium', 'comunicacion', 60],
      ['Require MFA on all remote access', 'Security', 'high', 'contencion', 15],
    ],
    live: {
      scenario: 'bec-en',
      announcement: 'Welcome! This demo exercise is running: pick a role and record a decision.',
    },
  },
};

const isoDate = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

/** Create the demo sessions in `sessionsDir` and return how to open them. */
export async function buildDemo({ sessionsDir, scenarios, lang = 'es' }) {
  const c = CONTENT[lang] || CONTENT.es;
  let now = Date.now() - 2 * 3600 * 1000;
  const mgr = new SessionManager({ dataDir: sessionsDir, logger: console, now: () => now });
  const advance = (minutes) => { now += minutes * 60000; };

  // 1. A finished exercise with a complete report.
  const { scenario } = scenarios.get(c.scenario);
  const { session, token } = mgr.create(scenario, { facilitatorName: c.facilitator });
  const actors = {};
  for (const [name, roleId] of c.people) {
    const { token: pt } = mgr.join(session, { name, roleId });
    actors[roleId] ||= mgr.authenticate(session, pt);
  }
  mgr.control(session, 'start');
  const decisionIds = {};
  for (const inject of scenario.injects) {
    const list = c.decisions[inject.id];
    if (!list) continue;
    advance(inject.offsetMinutes === 0 ? 1 : 3);
    mgr.release(session, inject.id);
    for (const [roleId, text] of list) {
      advance(2);
      const d = mgr.addDecision(session, actors[roleId], { text, injectId: inject.id });
      decisionIds[inject.id] ||= d.id;
    }
  }
  advance(4);
  for (const [objectiveId, rating, text, injectId] of c.observations) {
    mgr.addObservation(session, { text, objectiveId, rating, decisionId: injectId ? decisionIds[injectId] : null });
  }
  advance(5);
  mgr.control(session, 'end');
  mgr.setSummary(session, { strengths: c.strengths, improvements: c.improvements });
  for (const [text, owner, priority, objectiveId, days] of c.actions) {
    mgr.addAction(session, { text, owner, priority, objectiveId, due: isoDate(days) });
  }

  // 2. A running exercise that visitors can join.
  now = Date.now() - 6 * 60000;
  const live = mgr.create(scenarios.get(c.live.scenario).scenario, { facilitatorName: c.facilitator });
  mgr.control(live.session, 'start');
  mgr.release(live.session, live.session.scenario.injects[0].id);
  mgr.addAnnouncement(live.session, { text: c.live.announcement });

  await mgr.flush();
  return {
    finished: { id: session.id, token },
    live: { id: live.session.id, code: live.session.code, token: live.token },
  };
}
