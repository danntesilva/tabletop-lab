# Roadmap

Status of what exists and what is planned. Items under "Planned" are **not implemented yet**.

## Done

### v0.1
- [x] Scenario editor: context, objectives, roles, injects with role targeting, questions and facilitator notes
- [x] Facilitator room: start, pause, resume, end, release injects, live decisions
- [x] Participant view with role-filtered injects and decision logging
- [x] Manual evaluation: observations linked to objectives and decisions, objective ratings, improvement actions
- [x] After-action report: printable, Markdown and JSON export
- [x] Scenario import / export as JSON, JSON Schema and validator
- [x] Three original scenarios in Spanish and English

### v0.2
- [x] Demo mode with example data
- [x] Announcements to all participants or one role
- [x] "Responded" indicator per inject and role
- [x] Delete exercises; automatic retention (`SESSION_RETENTION_DAYS`)
- [x] Optional admin key for creating exercises and editing scenarios
- [x] Rate limiting, health check, Docker image and docker-compose
- [x] Facilitator guide (EN/ES), screenshots and example reports

## Planned

### Next: validate with real exercises
- [ ] Run exercises with small teams and university classes; collect feedback through issues
- [ ] Branching injects: the facilitator picks the next inject according to the group's decision
- [ ] Read receipts per inject
- [ ] Compare reports across runs of the same scenario
- [ ] Inject attachments (images such as a fake ransom note or a news headline)
- [ ] Accessibility review with screen readers

### Later
- [ ] Optional AI assistance, never required to run an exercise and always reviewed by the facilitator:
  draft a scenario from a short description, suggest branches, draft the report narrative
- [ ] User accounts and organizations for shared, hosted installations
- [ ] Export to CSV / spreadsheet for action tracking

### Community
- [ ] Scenario packs by sector and country, maintained by contributors
- [ ] Portuguese translation of the interface and scenarios
