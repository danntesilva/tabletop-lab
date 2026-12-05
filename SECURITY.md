# Security policy / Política de seguridad

## Reporting a vulnerability / Reportar una vulnerabilidad

Please **do not open a public issue**. Use GitHub's private vulnerability reporting
(*Security* tab → *Report a vulnerability*) on this repository. Include the version, steps to reproduce
and the impact you expect. You will get an answer within 7 days.

Por favor **no abras un issue público**. Usá el reporte privado de vulnerabilidades de GitHub
(pestaña *Security* → *Report a vulnerability*). Incluí la versión, los pasos para reproducirlo y el impacto esperado.
Vas a recibir respuesta dentro de los 7 días.

## Supported versions / Versiones con soporte

Only the latest release receives security fixes. / Solo la última versión recibe correcciones de seguridad.

## Deployment notes / Notas para instalar

- Tabletop Lab is meant for a trusted network during an exercise. If you expose it to the internet, set `ADMIN_KEY`,
  serve it over HTTPS behind a reverse proxy and set `TRUST_PROXY=1` so rate limits see real client addresses.
- Exercise data is stored as plain JSON in `DATA_DIR`. Use `SESSION_RETENTION_DAYS` or delete exercises from the
  facilitator room when they are no longer needed.
- Participant and facilitator keys are bearer secrets: anyone with the co-facilitator link controls the exercise.
