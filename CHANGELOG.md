# Changelog

All notable changes are listed here. The project follows [semantic versioning](https://semver.org/).

## [Unreleased]

### Fixed
- With `TRUST_PROXY`, rate limits now use the last `X-Forwarded-For` entry (the address your proxy saw), so a client cannot dodge them by forging the header.

## [0.2.0] — 2026-12-05

### Added
- Demo mode: `npm run demo` starts the server with a finished example exercise (full report) and a running one to join.
- Announcements from the facilitator to all participants or to one role; they appear in the report chronology.
- "Responded" indicator per inject showing which target roles have recorded a decision.
- Delete an exercise from the facilitator room.
- Optional `ADMIN_KEY` to require a key for creating exercises and changing scenarios.
- Optional `SESSION_RETENTION_DAYS` to delete old exercises automatically.
- Rate limiting for join-code lookups, joins and write requests; `TRUST_PROXY` for deployments behind a proxy.
- `/api/health` endpoint, Dockerfile and docker-compose.
- Report page accepts the co-facilitator link key.
- Facilitator guide (EN/ES), example reports, screenshots, issue and pull request templates, security policy and code of conduct.

### Changed
- Session timestamps use the same clock as the exercise timer.
- Participants see when an exercise was deleted instead of an error.

## [0.1.0] — 2026-12-05

### Added
- Scenario editor with objectives, roles and role-targeted injects.
- Facilitator room, participant view with live updates, manual evaluation and after-action report (print, Markdown, JSON).
- Scenario import and export as JSON, JSON Schema and validator.
- Three original scenarios in Spanish and English: ransomware, business email compromise, critical vendor outage.
