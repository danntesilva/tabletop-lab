# Scenario format / Formato de escenarios

A scenario is one JSON file. The full machine-readable definition is in [`schema/scenario.schema.json`](../schema/scenario.schema.json); the server applies the same rules (see `src/scenarios.js`). Validate a file with:

```bash
npm run validate -- path/to/my-scenario.json
```

Un escenario es un archivo JSON. Las reglas completas están en el esquema; validá tu archivo con el comando de arriba.

## Example / Ejemplo

```json
{
  "format": "tabletop-lab/scenario",
  "version": 1,
  "id": "phishing-mfa-es",
  "lang": "es",
  "title": "Fatiga de MFA",
  "summary": "Una persona aprueba una notificación de MFA que no pidió.",
  "audience": "Equipos de TI y mesa de ayuda.",
  "durationMinutes": 30,
  "tags": ["phishing", "identidad"],
  "authors": ["Tu nombre"],
  "license": "CC-BY-4.0",
  "context": "Texto que todo el equipo conoce al comenzar.\n\nPárrafos separados por una línea en blanco.",
  "objectives": [
    { "id": "deteccion", "text": "Detectar y escalar un acceso sospechoso." }
  ],
  "roles": [
    { "id": "ti", "name": "TI", "description": "Administra identidades." },
    { "id": "mesa", "name": "Mesa de ayuda", "description": "Primer contacto con usuarios." }
  ],
  "injects": [
    {
      "id": "aviso",
      "title": "Un usuario reporta notificaciones extrañas",
      "offsetMinutes": 0,
      "body": "Lo que pasa en este momento.",
      "roles": ["mesa"],
      "questions": ["¿Qué le pedimos al usuario?"],
      "facilitatorNotes": "Solo lo ve quien facilita.",
      "objectives": ["deteccion"]
    }
  ]
}
```

## Fields / Campos

| Field | Required | Notes |
|---|---|---|
| `format`, `version` | no | `"tabletop-lab/scenario"` and `1`. Added automatically. |
| `id` | yes | Lowercase letters, digits, `-` and `_`, max 64. Unique in the catalog; by convention ends with the language (`-es`, `-en`). |
| `lang` | yes | Language code (`es`, `en`, `pt`, `pt-BR`…). |
| `title` | yes | Max 200 characters. |
| `summary`, `audience` | no | Shown on the scenario card. |
| `durationMinutes` | no | 5–600, default 45. |
| `tags`, `authors` | no | Lists of short strings. |
| `license` | no | Catalog scenarios use `CC-BY-4.0`. |
| `context` | yes | Starting situation, visible to participants the whole time. |
| `objectives[]` | ≥ 1 | `id`, `text`. Observations and actions link to them. |
| `roles[]` | ≥ 1 | `id`, `name`, optional `description`. |
| `injects[]` | ≥ 1 | See below. Sorted by `offsetMinutes`. |

Inject fields:

| Field | Notes |
|---|---|
| `id`, `title`, `body` | Required. |
| `offsetMinutes` | Suggested minute to release it. The facilitator always releases manually. |
| `roles` | Role ids that receive it. Empty = everyone. Use it to create information asymmetry. |
| `questions` | Discussion questions shown with the inject. |
| `facilitatorNotes` | What to watch for, hints, expected tensions. Never shown to participants. |
| `objectives` | Objective ids this inject exercises. |

## Writing good scenarios / Cómo escribir buenos escenarios

- Use **fictional organizations** and generic vendor names. Do not include real people, real companies or real incident data.
- Keep injects short: what happened, what people see, what pressure exists. Leave the decisions to the group.
- Aim for 5–7 injects in 45 minutes; the discussion takes longer than you think.
- Questions should open discussion ("Who decides…?", "What do you need to know…?"), not have a single right answer.
- Put legal and jurisdiction-specific details in `facilitatorNotes` as prompts ("which authority applies to you?") rather than as facts.
- Translations keep the same objective, role and inject ids so reports can be compared across languages.
