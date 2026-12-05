# After-action report: Ransomware during enrollment week

- **Scenario:** Ransomware during enrollment week (`ransomware-en`, en)
- **Facilitator:** Security Team
- **Date:** 2026-12-05
- **Duration:** 44:00 (45 min planned)
- **Participants:** 5 · **Decisions:** 11 · **Observations:** 5 · **Injects released:** 5/6

## Roles

| Role | Participants | Decisions |
|---|---|---|
| IT and Security | Ana, Martin | 3 |
| Leadership | Lucy | 4 |
| Communications | Paul | 1 |
| Legal | Sophie | 3 |

## Objectives

### Decide who leads the response and how teams coordinate during the first hours.

**Partially met** _(suggested from observations)_

- [39:00] (Partially met) A coordinator was named quickly, but nobody asked about a fallback channel to email until minute 12.

### Agree on criteria to isolate systems and preserve evidence without stopping operations more than necessary.

**Met** _(suggested from observations)_

- [39:00] (Met) Good call to disconnect without shutting down and to isolate backups.

### Establish what is communicated, to whom, through which channel and who approves it, internally and externally.

**Partially met** _(suggested from observations)_

- [39:00] (Partially met) The press statement was careful, but it was unclear who approves outside messages.

### Identify legal and contractual obligations: personal data protection, law enforcement reports, cyber insurance and any decision about paying.

**Met** _(suggested from observations)_

- [39:00] (Met) Legal knew the insurance policy terms and notice deadlines.

### Prioritize service restoration according to business impact and confidence in the backups.

**Not met** _(suggested from observations)_

- [39:00] (Not met) Nobody knew how long restoring the student system takes or in what order.

## What worked

Early identification and fast decision to isolate systems.  
Legal brought key information about the cyber insurance policy.  
No payment decision was taken in isolation.

## What to improve

There is no agreed fallback communication channel if email is down.  
There is no approval path for outside messages.  
Backups have no restore tests or known recovery times.

## Improvement actions

| Action | Owner | Due | Priority | Objective |
|---|---|---|---|---|
| Require MFA on all remote access | Security | 2026-12-20 | High | Agree on criteria to isolate systems and preserve evidence without stopping operations more than necessary. |
| Define and test a fallback communication channel for crises | IT lead | 2027-01-04 | High | Decide who leads the response and how teams coordinate during the first hours. |
| Run a full restore test of the student system and document recovery times | Infrastructure | 2027-01-19 | High | Prioritize service restoration according to business impact and confidence in the backups. |
| Write pre-approved messages and an approval path for outside communications | Communications | 2027-02-03 | Medium | Establish what is communicated, to whom, through which channel and who approves it, internally and externally. |

## Injects and decisions

### Several users report files they cannot open _(released at 01:00)_

**Questions:**
- Who investigates and who coordinates?
- Who is told first, and through which channel?
- What information do you need before your next decision?

**Decisions:**
- [03:00] **IT and Security** (Ana): The IT lead coordinates until Leadership appoints an incident owner. Martin checks the file server and the antivirus console.
- [05:00] **Leadership** (Lucy): We want a first update in 15 minutes. The crisis group is called by phone, not email.

### A ransom note appears _(released at 08:00)_

**Questions:**
- Which systems are isolated, and who authorizes it?
- How is evidence preserved while containing the attack?
- Do you call outside help (CSIRT, vendor, insurer)? Who makes the call?

**Decisions:**
- [10:00] **IT and Security** (Ana): We disconnect the three alerting servers from the network without shutting them down, to preserve memory. We isolate the backup server.
- [12:00] **Leadership** (Lucy): We authorize taking the student system offline. We call the CSIRT and the insurer.
- [14:00] **Legal** (Sophie): The policy requires notice within 24 hours and the use of the insurer's forensic team.

### A board member suggests paying quietly _(released at 17:00)_

**Questions:**
- Who has the authority to decide on a payment, and with what information?
- What does the cyber insurance policy require before any decision?
- What are the legal, ethical and reputational implications of paying?

**Decisions:**
- [19:00] **Leadership** (Lucy): No payment decision now. We bring it to the full crisis team and wait for the forensic analysis.
- [21:00] **Legal** (Sophie): Any payment requires consulting the insurer and checking legal restrictions first.

### A journalist asks about a data leak _(released at 24:00)_

**Questions:**
- Who speaks, and what can be confirmed right now?
- What do you tell staff and students before they read it in the news?
- Who approves the messages, and how quickly?

**Decisions:**
- [26:00] **Communications** (Paul): Short statement: we confirm an IT incident under investigation, no speculation about data. Next update at 2 p.m.
- [28:00] **Leadership** (Lucy): The president is the only official voice. Internal email to staff first.

### Personal data theft is confirmed _(released at 31:00)_

**Questions:**
- What notification obligations apply (data protection authority, affected people, insurer, contracts)?
- What immediate measures do you take on remote access and credentials?
- How do you document what is known and what is not yet known?

**Decisions:**
- [33:00] **IT and Security** (Ana): We block the compromised VPN account, force credential resets and enable MFA for the remaining 40 accounts.
- [35:00] **Legal** (Sophie): We prepare the notification to the data protection authority and to affected people.

### The latest backup has never been validated _(not released)_

**Questions:**
- How do you decide what to restore first?
- How do you confirm the attacker no longer has access before restoring?
- Which manual workarounds keep enrollment and payroll going in the meantime?

## Chronology

| Time | Event | |
|---|---|---|
| 00:00 | Joined | Ana (IT and Security) |
| 00:00 | Joined | Martin (IT and Security) |
| 00:00 | Joined | Lucy (Leadership) |
| 00:00 | Joined | Paul (Communications) |
| 00:00 | Joined | Sophie (Legal) |
| 00:00 | Exercise started |  |
| 01:00 | Inject released | Several users report files they cannot open |
| 03:00 | Decision | IT and Security: The IT lead coordinates until Leadership appoints an incident owner. Martin checks the file server and the antivirus console. |
| 05:00 | Decision | Leadership: We want a first update in 15 minutes. The crisis group is called by phone, not email. |
| 08:00 | Inject released | A ransom note appears |
| 10:00 | Decision | IT and Security: We disconnect the three alerting servers from the network without shutting them down, to preserve memory. We isolate the backup server. |
| 12:00 | Decision | Leadership: We authorize taking the student system offline. We call the CSIRT and the insurer. |
| 14:00 | Decision | Legal: The policy requires notice within 24 hours and the use of the insurer's forensic team. |
| 17:00 | Inject released | A board member suggests paying quietly |
| 19:00 | Decision | Leadership: No payment decision now. We bring it to the full crisis team and wait for the forensic analysis. |
| 21:00 | Decision | Legal: Any payment requires consulting the insurer and checking legal restrictions first. |
| 24:00 | Inject released | A journalist asks about a data leak |
| 26:00 | Decision | Communications: Short statement: we confirm an IT incident under investigation, no speculation about data. Next update at 2 p.m. |
| 28:00 | Decision | Leadership: The president is the only official voice. Internal email to staff first. |
| 31:00 | Inject released | Personal data theft is confirmed |
| 33:00 | Decision | IT and Security: We block the compromised VPN account, force credential resets and enable MFA for the remaining 40 accounts. |
| 35:00 | Decision | Legal: We prepare the notification to the data protection authority and to affected people. |
| 39:00 | Observation | (Partially met) A coordinator was named quickly, but nobody asked about a fallback channel to email until minute 12. |
| 39:00 | Observation | (Met) Good call to disconnect without shutting down and to isolate backups. |
| 39:00 | Observation | (Partially met) The press statement was careful, but it was unclear who approves outside messages. |
| 39:00 | Observation | (Met) Legal knew the insurance policy terms and notice deadlines. |
| 39:00 | Observation | (Not met) Nobody knew how long restoring the student system takes or in what order. |
| 44:00 | Exercise ended |  |

---
_Generated with Tabletop Lab · 2026-12-05 17:48 UTC_
