# Tabletop Lab

[![CI](https://github.com/danntesilva/tabletop-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/danntesilva/tabletop-lab/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/c%C3%B3digo-MIT-blue.svg)](LICENSE)
[![Escenarios: CC BY 4.0](https://img.shields.io/badge/escenarios-CC%20BY%204.0-green.svg)](scenarios/LICENSE.md)

**Plataforma de código abierto para preparar, conducir y evaluar ejercicios de mesa (tabletop) de ciberseguridad**, pensada para organizaciones pequeñas y universidades, en español e inglés.

[Read in English](README.md)

Quien facilita elige un escenario (por ejemplo, ransomware) y abre una sala. Los participantes entran desde su celular o computadora con un código de seis letras y un rol (TI, Dirección, Comunicaciones, Legales). Quien facilita libera **novedades** (injects), el equipo registra sus decisiones y quien facilita anota observaciones vinculadas a los objetivos. Al terminar, Tabletop Lab genera un informe con la cronología, las decisiones, la evaluación y las acciones de mejora.

Permite conducir un ejercicio completo **sin servicios externos, sin APIs pagas y sin dependencias que instalar**.

![Sala del facilitador](docs/screenshots/facilitator-es.png)

| Vista del participante (celular) | Informe posterior al ejercicio |
|---|---|
| ![Vista del participante](docs/screenshots/participant-es.png) | ![Informe](docs/screenshots/report-es.png) |

Más: [inicio](docs/screenshots/home-es.png) · [editor de escenarios](docs/screenshots/editor-es.png) · [informe de ejemplo (Markdown)](docs/examples/informe-ejemplo.md)

## Probalo en un minuto

Necesitás [Node.js](https://nodejs.org) 20 o superior.

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
npm run demo
```

La demo arranca con datos de ejemplo y muestra cuatro enlaces: el inicio, un **ejercicio terminado con su informe completo**, la **sala del facilitador** de un ejercicio en curso y un **enlace de participante** para unirte (abrilo en el celular o en otro navegador). Los datos de la demo se guardan en una carpeta temporal y se borran al detenerla con `Ctrl+C`.

## Funciones

### Disponibles hoy (v0.2)

| Área | Qué podés hacer |
|---|---|
| **Editor de escenarios** | Escribir el contexto, los objetivos, los roles y las novedades. Dirigir una novedad solo a algunos roles (asimetría de información). Agregar preguntas para discutir y notas privadas para quien facilita. Validación con mensajes claros. |
| **Sala del facilitador** | Código y enlace para unirse, reloj, iniciar / pausar / reanudar / finalizar. Liberar novedades con aviso de "sugerida ahora". Decisiones en vivo, indicador de qué roles respondieron, registro de decisiones en nombre de un rol, anuncios a todos o a un rol, enlace para co-facilitar. |
| **Vista de participantes** | Funciona en el celular, sin instalar nada ni crear cuentas. Muestra el contexto, las novedades de su rol y los anuncios. Se actualiza en vivo, conserva los borradores y avisa en la pestaña. |
| **Evaluación** | Observaciones vinculadas a objetivos y decisiones, con calificación cumplido / parcial / no cumplido. Estado sugerido por objetivo y evaluación final de quien facilita. Acciones de mejora con responsable, fecha y prioridad. |
| **Informe** | Resumen, objetivos, qué funcionó, qué mejorar, acciones, roles, novedades con sus decisiones y cronología completa. Impresión a PDF, descarga en Markdown y exportación de la sesión en JSON. |
| **Escenarios compartibles** | Importación y exportación en JSON, [formato](docs/scenario-format.md) documentado, [JSON Schema](schema/scenario.schema.json) y validador por línea de comandos. |
| **Catálogo** | Tres escenarios originales en español e inglés: ransomware en semana de inscripciones, compromiso de correo corporativo con fraude en pagos y caída de un proveedor crítico en semana de exámenes. |
| **Idiomas** | Interfaz e informes completos en español e inglés. |
| **Operación** | Un solo proceso Node.js, datos en archivos JSON, imagen Docker, chequeo de salud, clave de administración opcional, límites de solicitudes, borrado automático por antigüedad y eliminación de ejercicios. |

### Previstas

Estas funciones **todavía no están disponibles**. El detalle y el estado están en la [hoja de ruta](ROADMAP.md).

- **Novedades con ramificaciones**: elegir la siguiente novedad según la decisión del grupo.
- **Confirmación de lectura**: ver qué participantes leyeron cada novedad.
- **Comparación de ejecuciones** del mismo escenario a lo largo del tiempo.
- **Más escenarios y paquetes por sector** (salud, educación, gobierno local, ONG) y **traducción al portugués**, idealmente aportados por la comunidad.
- **Asistencia opcional con IA**: redactar escenarios, proponer ramificaciones y preparar un borrador del informe, siempre revisado por quien facilita. La plataforma seguirá funcionando sin ella.
- **Cuentas de usuario y organizaciones** para instalaciones compartidas.

## Instalación

¿No podés entrar a la sala? Consultá la guía de conexión en [español](docs/solucion-de-problemas.md) o en [inglés](docs/troubleshooting.md).

### Con Node.js

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
npm start
```

Abrí <http://localhost:3000>. La terminal muestra la dirección de red para que se unan los participantes conectados a la misma red; la sala del facilitador la muestra junto al código.

### Con Docker

```bash
git clone https://github.com/danntesilva/tabletop-lab.git
cd tabletop-lab
docker compose up -d
```

Los ejercicios y escenarios propios se guardan en el volumen `tabletop-data`.

### Configuración

| Variable | Por defecto | Para qué sirve |
|---|---|---|
| `PORT` | `3000` | Puerto HTTP |
| `HOST` | `0.0.0.0` | Interfaz de red (`127.0.0.1` lo limita a esta computadora) |
| `DATA_DIR` | `./data` | Dónde se guardan escenarios propios y ejercicios (archivos JSON) |
| `PUBLIC_URL` | — | Dirección a mostrar si corre detrás de un dominio o proxy |
| `ADMIN_KEY` | — | Si se define, crear ejercicios y modificar escenarios requiere esta clave (el navegador la pide una vez) |
| `SESSION_RETENTION_DAYS` | — | Borra los ejercicios terminados o abandonados con más de esa cantidad de días |
| `TRUST_PROXY` | — | Poné `1` detrás de un proxy inverso para que los límites usen la dirección real del cliente (la última entrada de `X-Forwarded-For`, que tu proxy debe agregar) |

## Cómo conducir un ejercicio

1. **Prepará**: elegí o adaptá un escenario y leé las notas para facilitar de cada novedad.
2. **Abrí la sala**: *Iniciar ejercicio* en la página de inicio. Compartí el código o el enlace.
3. **Conducí**: los participantes entran y leen el contexto. Presioná *Iniciar* y liberá las novedades a medida que avanza la discusión. Usá *Observar* sobre una decisión para anotar una observación vinculada.
4. **Cerrá**: en *Evaluación y cierre*, escribí qué funcionó y qué mejorar, confirmá la evaluación de cada objetivo y agregá acciones con responsables y fechas. Presioná *Finalizar*.
5. **Compartí**: *Ver informe*, e imprimilo como PDF o descargá el Markdown.

La [guía para facilitar](docs/guia-facilitacion.md) incluye una agenda de 45 minutos, reglas para el grupo y preguntas de cierre.

## Seguridad

Tabletop Lab está pensado para usarse en una red de confianza durante el ejercicio.

- El acceso de facilitadores y participantes usa claves aleatorias; solo se guarda su hash SHA-256. Los participantes reciben únicamente las novedades de su rol y nunca ven las notas ni las observaciones de quien facilita.
- Política de seguridad de contenido estricta, sin scripts en línea ni recursos de terceros; el texto ingresado se muestra siempre como texto, nunca como HTML.
- Sin `ADMIN_KEY`, cualquiera que llegue al servidor puede crear ejercicios y escenarios propios. **Antes de exponer una instancia a internet**, configurá `ADMIN_KEY`, usá HTTPS con un proxy inverso y `TRUST_PROXY=1`.
- Los ejercicios pueden contener discusiones sensibles y se guardan como JSON. Eliminalos desde la sala del facilitador o configurá `SESSION_RETENTION_DAYS`.

Para reportar una vulnerabilidad, mirá [SECURITY.md](SECURITY.md).

## Desarrollo

```bash
npm run dev        # reinicia ante cambios
npm test           # pruebas unitarias y HTTP (node:test)
npm run validate   # valida el catálogo (o: npm run validate -- mi-escenario.json)
npm run demo       # arranca con datos de ejemplo
```

## Cómo contribuir

No hace falta programar: escenarios nuevos, traducciones, variantes por sector, preguntas para facilitar y experiencias de ejercicios reales son bienvenidos. Mirá [CONTRIBUTING.md](CONTRIBUTING.md), el [formato de escenarios](docs/scenario-format.md) y el [código de conducta](CODE_OF_CONDUCT.md).

## Licencia

Código: [MIT](LICENSE). Escenarios en `scenarios/`: [CC BY 4.0](scenarios/LICENSE.md). Todas las organizaciones de los escenarios son ficticias.
