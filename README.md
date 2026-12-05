# Tabletop Lab

**Open-source platform to prepare, run and evaluate cybersecurity tabletop exercises** — built for small organizations and universities, in English and Spanish.

[Leer en español](README.es.md)

A facilitator picks a scenario (for example, ransomware) and opens a room. Participants join from their own phone or laptop with a six-letter code and a role — IT, Leadership, Communications, Legal. During the exercise the facilitator releases *injects* (new developments), the team records the decisions it would take, and the facilitator writes observations linked to the exercise objectives. At the end, Tabletop Lab produces an after-action report with the chronology, decisions, evaluation and improvement actions with owners and due dates.

It runs a complete 45-minute exercise **without any external service or paid API**.

## Features

- **Scenario editor** — context, objectives, roles and injects; injects can target all roles or only some (information asymmetry), and carry discussion questions and private facilitator notes.
- **Facilitator room** — join code and link, exercise clock, start / pause / resume / end, release injects (with a "due now" hint based on each inject's suggested minute), live decision feed, record decisions on behalf of a role.
- **Participant view** — works on phones; shows the context, the injects released to the participant's role, and a form to record decisions. Live updates, no install.
- **Manual evaluation** — observations linked to objectives and decisions with a met / partial / not met rating; a suggested status per objective that the facilitator can override.
- **After-action report** — printable (PDF via the browser), downloadable as Markdown, and the full session as JSON.
- **Scenario sharing** — import and export scenarios as JSON files, so they can be shared and reviewed through GitHub.
- **Three original scenarios in ES and EN** — ransomware, business email compromise and a critical vendor outage.

## Quick start

Requires [Node.js](https://nodejs.org) 20 or later. There are no dependencies to install.

```bash
git clone <this repository>
cd tabletop-lab
npm start
```

Open <http://localhost:3000>. The terminal also prints the network address that participants on the same Wi-Fi or LAN can use; the facilitator room shows it next to the join code.

| Variable     | Default         | Purpose                                                           |
|--------------|-----------------|-------------------------------------------------------------------|
| `PORT`       | `3000`          | HTTP port                                                         |
| `HOST`       | `0.0.0.0`       | Interface to listen on (`127.0.0.1` to keep it to this computer)  |
| `DATA_DIR`   | `./data`        | Where custom scenarios and sessions are stored (JSON files)       |
| `PUBLIC_URL` | —               | Join address to display when running behind a proxy or domain     |

## Running an exercise

1. **Before** — pick or adapt a scenario. Read the facilitator notes of every inject.
2. **Open the room** — "Start exercise" on the home page. Share the code or the link.
3. **Run** — participants join and read the context. Press *Start*, then release injects when the discussion is ready for the next one. Use *Observe* on a decision to write an observation linked to it.
4. **Close** — in *Evaluate & close*, write what worked and what to improve, confirm the rating of each objective and add improvement actions with owners and dates. Press *End*.
5. **Report** — *View report*, then print to PDF or download Markdown to share.

## Security model

Tabletop Lab is designed to run on a trusted network for the duration of an exercise.

- Facilitator and participant access uses random bearer keys; only their SHA-256 hashes are stored. Participants only receive the injects targeted to their role and never see facilitator notes or observations.
- Strict Content Security Policy, no inline scripts, no third-party resources, and all user text is rendered as text (never as HTML).
- **Scenario editing is not authenticated**: anyone who can reach the server can create or delete custom scenarios (catalog scenarios are read-only). Do not expose an instance to the internet without putting it behind authentication (for example a reverse proxy with SSO or basic auth) and HTTPS.
- Sessions can contain sensitive discussion. They are stored as plain JSON in `DATA_DIR`; delete them when no longer needed.

## Project layout

```
server.js            entry point
src/                 HTTP server, scenario validation, session logic, report builder
public/              browser UI (plain HTML, CSS and JavaScript modules, no build step)
scenarios/<lang>/    scenario catalog (CC BY 4.0)
schema/              JSON Schema of the scenario format
docs/                scenario format documentation
test/                node:test suites
```

## Development

```bash
npm run dev        # restart on changes
npm test           # unit and HTTP tests
npm run validate   # validate the scenario catalog (or: npm run validate -- my-scenario.json)
```

## Contributing

Contributions do not require programming: new scenarios, translations, sector-specific variants, facilitator questions and feedback from real exercises are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [scenario format](docs/scenario-format.md).

## Roadmap

See [ROADMAP.md](ROADMAP.md). Optional AI assistance (drafting scenarios, proposing branches, drafting the report from what was recorded, always reviewed by the facilitator) is planned as an add-on; the platform will keep working without it.

## License

Code: [MIT](LICENSE). Scenarios in `scenarios/`: [CC BY 4.0](scenarios/LICENSE.md). All organizations in the scenarios are fictional.
