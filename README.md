# Tabletop Lab

[![CI](https://github.com/danntesilva/tabletop-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/danntesilva/tabletop-lab/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Scenarios: CC BY 4.0](https://img.shields.io/badge/scenarios-CC%20BY%204.0-green.svg)](scenarios/LICENSE.md)

**Open-source platform to prepare, run and evaluate cybersecurity tabletop exercises**, built for small organizations and universities, in English and Spanish.

[Leer en español](README.es.md)

A facilitator picks a scenario (for example, ransomware) and opens a room. Participants join from their phone or laptop with a six-letter code and a role (IT, Leadership, Communications, Legal). The facilitator releases *injects* (new developments), the team records its decisions, and the facilitator writes observations linked to the exercise objectives. At the end, Tabletop Lab produces an after-action report with the chronology, decisions, evaluation and improvement actions.

It runs a complete exercise **with no external services, no paid APIs and no dependencies to install**.

![Facilitator room](docs/screenshots/facilitator-en.png)

| Participant view (phone) | After-action report |
|---|---|
| ![Participant view](docs/screenshots/participant-en.png) | ![Report](docs/screenshots/report-en.png) |

More: [home page](docs/screenshots/home-en.png) · [scenario editor](docs/screenshots/editor-en.png) · [sample report (Markdown)](docs/examples/sample-report.md)

## Try it in one minute

You need [Node.js](https://nodejs.org) 20 or later.

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
npm run demo -- --lang=en
```

The demo starts with example data and prints four links: the home page, a **finished exercise with its full report**, the **facilitator room** of a running exercise and a **participant link** to join it (open it on your phone or in another browser). Demo data lives in a temporary folder and is deleted when you stop it with `Ctrl+C`.

## Features

### Available now (v0.2)

| Area | What you can do |
|---|---|
| **Scenario editor** | Write the context, objectives, roles and injects. Target an inject to some roles only (information asymmetry). Add discussion questions and private facilitator notes. Validation with clear error messages. |
| **Facilitator room** | Join code and link, exercise clock, start / pause / resume / end. Release injects with a "due now" hint. Live decision feed, "responded" indicator per role, record decisions on behalf of a role, announcements to everyone or to one role, co-facilitator link. |
| **Participant view** | Works on phones, no install or account. Shows the context, the injects for the participant's role and announcements. Live updates, drafts preserved, notification in the tab title. |
| **Evaluation** | Observations linked to objectives and decisions, rated met / partial / not met. Suggested status per objective, with a final rating chosen by the facilitator. Improvement actions with owner, due date and priority. |
| **Report** | Overview, objectives, what worked, what to improve, actions, roles, injects with their decisions and full chronology. Print to PDF, download Markdown, export the session as JSON. |
| **Scenario sharing** | Import and export scenarios as JSON, documented [format](docs/scenario-format.md) and [JSON Schema](schema/scenario.schema.json), command-line validator. |
| **Scenario catalog** | Three original scenarios in Spanish and English: ransomware during enrollment week, business email compromise with payment fraud, critical vendor outage during exam week. |
| **Languages** | Full interface and reports in Spanish and English. |
| **Operations** | Single Node.js process, data in JSON files, Docker image, health check, optional admin key, rate limiting, automatic data retention, exercise deletion. |

### Planned

These are **not available yet**. See the [roadmap](ROADMAP.md) for details and status.

- **Branching injects**: choose the next inject according to the group's decision.
- **Read receipts**: see which participants have read each inject.
- **Comparing runs** of the same scenario over time.
- **More scenarios and sector packs** (health, education, local government, non-profits) and **Portuguese** translation, ideally from contributors.
- **Optional AI assistance**: draft scenarios, propose branches and draft the report narrative, always reviewed by the facilitator. The platform will keep working without it.
- **User accounts and organizations** for shared, hosted installations.

## Installation

Trouble joining? See the network troubleshooting guide in [English](docs/troubleshooting.md) or [Spanish](docs/solucion-de-problemas.md).

### With Node.js

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
npm start
```

Open <http://localhost:3000>. The terminal prints the network address that participants on the same Wi-Fi or LAN can use; the facilitator room shows it next to the join code.

### With Docker

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
docker compose up -d
```

Exercises and custom scenarios are kept in the `tabletop-data` volume.

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `HOST` | `0.0.0.0` | Interface to listen on (`127.0.0.1` keeps it to this computer) |
| `DATA_DIR` | `./data` | Where custom scenarios and exercises are stored (JSON files) |
| `PUBLIC_URL` | — | Join address to display when running behind a domain or proxy |
| `ADMIN_KEY` | — | If set, creating exercises and changing scenarios require this key (the browser asks for it once) |
| `SESSION_RETENTION_DAYS` | — | Delete finished or abandoned exercises older than this many days |
| `TRUST_PROXY` | — | Set to `1` behind a reverse proxy so rate limits use the real client address (the last `X-Forwarded-For` entry, which your proxy must add) |

## Running an exercise

1. **Prepare**: pick or adapt a scenario and read the facilitator notes of every inject.
2. **Open the room**: *Start exercise* on the home page. Share the code or the link.
3. **Run**: participants join and read the context. Press *Start* and release injects as the discussion advances. Use *Observe* on a decision to write an observation linked to it.
4. **Close**: in *Evaluate & close*, write what worked and what to improve, confirm each objective's rating and add actions with owners and dates. Press *End*.
5. **Share**: *View report*, then print it to PDF or download the Markdown.

The [facilitator guide](docs/facilitator-guide.md) has a 45-minute agenda, ground rules and debrief questions.

## Security

Tabletop Lab is designed for a trusted network during an exercise.

- Facilitator and participant access uses random keys; only their SHA-256 hashes are stored. Participants only receive the injects for their role and never see facilitator notes or observations.
- Strict Content Security Policy, no inline scripts, no third-party resources; user text is always rendered as text, never as HTML.
- Without `ADMIN_KEY`, anyone who can reach the server can create exercises and custom scenarios. **Before exposing an instance to the internet**, set `ADMIN_KEY`, use HTTPS through a reverse proxy and set `TRUST_PROXY=1`.
- Exercises can contain sensitive discussions and are stored as plain JSON. Delete them from the facilitator room or set `SESSION_RETENTION_DAYS`.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Development

```bash
npm run dev        # restart on changes
npm test           # unit and HTTP tests (node:test)
npm run validate   # validate the scenario catalog (or: npm run validate -- my-scenario.json)
npm run demo       # start with example data
```

```
server.js            entry point
src/                 HTTP server, scenario validation, exercise logic, report builder
public/              browser UI (plain HTML, CSS and JavaScript modules, no build step)
scenarios/<lang>/    scenario catalog (CC BY 4.0)
schema/              JSON Schema of the scenario format
scripts/             validator and demo
docs/                guides, scenario format, screenshots, example reports
test/                test suites
```

## Contributing

You do not need to program to contribute: new scenarios, translations, sector variants, facilitator questions and feedback from real exercises are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), the [scenario format](docs/scenario-format.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## License

Code: [MIT](LICENSE). Scenarios in `scenarios/`: [CC BY 4.0](scenarios/LICENSE.md). All organizations in the scenarios are fictional.
