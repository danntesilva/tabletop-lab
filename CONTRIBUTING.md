# Contributing / Cómo contribuir

Thanks for helping! Tabletop Lab has two kinds of contributions: **scenarios** (no programming needed) and **software**.

¡Gracias por sumarte! Se puede contribuir con **escenarios** (no hace falta programar) o con **software**.

## Scenarios / Escenarios

1. Create or adapt a scenario in the editor (`/editor.html`) and use **Download JSON**, or write the file by hand following [docs/scenario-format.md](docs/scenario-format.md).
2. Save it as `scenarios/<lang>/<name>.json`. The `id` must be unique; by convention it ends with the language (`ransomware-es`).
3. Run `npm run validate`.
4. Open a pull request describing the audience, the objectives and, if you ran it, what you learned.

Also welcome / También son bienvenidos:

- **Translations** of existing scenarios (keep the same objective, role and inject ids).
- **Sector variants**: health, education, local government, retail, NGOs.
- **Facilitator questions and notes** that worked in real exercises.
- **Feedback from exercises you ran**: open an issue with what worked and what did not. Please remove any information about your organization.

Scenarios are published under CC BY 4.0. Only contribute content you wrote or are allowed to share, use fictional organizations, and never include real incident data, personal data or confidential details.

Los escenarios se publican con licencia CC BY 4.0. Aportá solo contenido propio o que puedas compartir, usá organizaciones ficticias y nunca incluyas datos reales de incidentes, datos personales ni información confidencial.

## Software

- Node.js 20+, no runtime dependencies, no build step. Please keep it that way unless there is a strong reason: easy installation is a core goal.
- Run `npm test` before sending a pull request and add tests for new behavior.
- UI text goes through `public/js/i18n.js` (Spanish and English). Add both.
- Never render user-provided text as HTML: use the `h()` helper in `public/js/common.js`. Inline scripts and styles are blocked by the Content Security Policy.
- Report security issues privately to the maintainers instead of opening a public issue.
