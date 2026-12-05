# Informe posterior al ejercicio: Ransomware en plena semana de inscripciones

- **Escenario:** Ransomware en plena semana de inscripciones (`ransomware-es`, es)
- **Facilitador/a:** Equipo de Seguridad
- **Fecha:** 2026-12-05
- **Duración:** 44:00 (45 min planificados)
- **Participantes:** 5 · **Decisiones:** 11 · **Observaciones:** 5 · **Novedades liberadas:** 5/6

## Roles

| Rol | Participantes | Decisiones |
|---|---|---|
| TI y Seguridad | Ana, Martín | 3 |
| Dirección | Lucía | 4 |
| Comunicaciones | Pablo | 1 |
| Legales | Sofía | 3 |

## Objetivos

### Definir quién lidera la respuesta y cómo se coordinan las áreas durante las primeras horas.

**Cumplido parcialmente** _(sugerido a partir de las observaciones)_

- [39:00] (Cumplido parcialmente) Se definió rápido quién coordina, pero recién a los 12 minutos alguien preguntó por un canal alternativo al correo.

### Acordar criterios para aislar sistemas y preservar evidencia sin frenar la operación más de lo necesario.

**Cumplido** _(sugerido a partir de las observaciones)_

- [39:00] (Cumplido) Buena decisión de desconectar sin apagar y de aislar los respaldos.

### Establecer qué se comunica, a quién, por qué canal y quién lo aprueba, tanto interna como externamente.

**Cumplido parcialmente** _(sugerido a partir de las observaciones)_

- [39:00] (Cumplido parcialmente) El mensaje a la prensa fue prudente, pero no estaba claro quién aprobaba los textos.

### Identificar obligaciones legales y contractuales: protección de datos personales, denuncias, ciberseguro y decisión sobre un eventual pago.

**Cumplido** _(sugerido a partir de las observaciones)_

- [39:00] (Cumplido) Legales conocía las condiciones de la póliza y los plazos de aviso.

### Priorizar la restauración de servicios según el impacto en el negocio y la confianza en los respaldos.

**No cumplido** _(sugerido a partir de las observaciones)_

- [39:00] (No cumplido) Nadie sabía cuánto tarda restaurar el sistema académico ni en qué orden.

## Qué funcionó

Identificación temprana del incidente y decisión rápida de aislar sistemas.  
Legales aportó información clave sobre la póliza de ciberseguro.  
Ninguna decisión de pago se tomó en forma aislada.

## Qué mejorar

No hay un canal de comunicación alternativo acordado si el correo cae.  
Falta un circuito de aprobación de mensajes externos.  
Los respaldos no tienen pruebas de restauración ni tiempos conocidos.

## Acciones de mejora

| Acción | Responsable | Fecha límite | Prioridad | Objetivo |
|---|---|---|---|---|
| Exigir doble factor en todos los accesos remotos | Seguridad | 2026-12-20 | Alta | Acordar criterios para aislar sistemas y preservar evidencia sin frenar la operación más de lo necesario. |
| Definir y probar un canal alternativo de comunicación para crisis | Jefa de TI | 2027-01-04 | Alta | Definir quién lidera la respuesta y cómo se coordinan las áreas durante las primeras horas. |
| Hacer una prueba completa de restauración del sistema académico y documentar tiempos | Infraestructura | 2027-01-19 | Alta | Priorizar la restauración de servicios según el impacto en el negocio y la confianza en los respaldos. |
| Redactar mensajes preaprobados y un circuito de aprobación para comunicaciones externas | Comunicaciones | 2027-02-03 | Media | Establecer qué se comunica, a quién, por qué canal y quién lo aprueba, tanto interna como externamente. |

## Novedades y decisiones

### Varios usuarios reportan archivos inaccesibles _(liberada en 01:00)_

**Preguntas:**
- ¿Quién investiga y quién coordina?
- ¿A quién se avisa primero y por qué canal?
- ¿Qué información necesitan antes de tomar la próxima decisión?

**Decisiones:**
- [03:00] **TI y Seguridad** (Ana): La jefa de TI coordina hasta que Dirección designe responsable. Martín revisa el servidor de archivos y la consola del antivirus.
- [05:00] **Dirección** (Lucía): Pedimos un primer informe en 15 minutos. Se activa el grupo de crisis por teléfono, no por correo.

### Aparece una nota de rescate _(liberada en 08:00)_

**Preguntas:**
- ¿Qué sistemas se aíslan y quién lo autoriza?
- ¿Cómo se preserva la evidencia mientras se contiene el ataque?
- ¿Se convoca ayuda externa (CSIRT, proveedor, aseguradora)? ¿Quién la llama?

**Decisiones:**
- [10:00] **TI y Seguridad** (Ana): Desconectamos de la red los tres servidores con alertas, sin apagarlos, para preservar la memoria. Aislamos el servidor de respaldos.
- [12:00] **Dirección** (Lucía): Autorizamos sacar de línea el sistema académico. Llamamos al CSIRT y a la aseguradora.
- [14:00] **Legales** (Sofía): Revisamos la póliza: exige aviso dentro de las 24 horas y usar su equipo forense.

### Un consejero propone pagar en silencio _(liberada en 17:00)_

**Preguntas:**
- ¿Quién tiene autoridad para decidir sobre un pago y con qué información?
- ¿Qué exige la póliza de ciberseguro antes de cualquier decisión?
- ¿Qué implicancias legales, éticas y reputacionales tiene pagar?

**Decisiones:**
- [19:00] **Dirección** (Lucía): No se decide ningún pago ahora. Lo informamos al comité de crisis completo y esperamos el análisis forense.
- [21:00] **Legales** (Sofía): Antes de cualquier pago hay que consultar a la aseguradora y verificar restricciones legales.

### Un periodista consulta por una filtración _(liberada en 24:00)_

**Preguntas:**
- ¿Quién comunica y qué se puede confirmar en este momento?
- ¿Qué se informa al personal y a estudiantes antes de que se enteren por los medios?
- ¿Quién aprueba los mensajes y en cuánto tiempo?

**Decisiones:**
- [26:00] **Comunicaciones** (Pablo): Respondemos con un mensaje breve: confirmamos un incidente informático en investigación, sin especular sobre datos. Próxima actualización a las 14.
- [28:00] **Dirección** (Lucía): El rector es la única voz oficial. Antes, mail interno al personal y aviso en el campus.

### Se confirma la exfiltración de datos personales _(liberada en 31:00)_

**Preguntas:**
- ¿Qué obligaciones de notificación existen (autoridad de protección de datos, personas afectadas, aseguradora, contratos)?
- ¿Qué medidas inmediatas se toman sobre accesos remotos y credenciales?
- ¿Cómo se documenta lo que se sabe y lo que todavía no?

**Decisiones:**
- [33:00] **TI y Seguridad** (Ana): Bloqueamos la cuenta de VPN comprometida, forzamos cambio de credenciales y activamos doble factor para las 40 cuentas restantes.
- [35:00] **Legales** (Sofía): Preparamos la notificación a la autoridad de protección de datos y a las personas afectadas.

### El último backup todavía no fue validado _(no liberada)_

**Preguntas:**
- ¿Cómo se decide qué restaurar primero?
- ¿Cómo se valida que el atacante ya no tiene acceso antes de restaurar?
- ¿Qué alternativas manuales permiten sostener inscripciones y sueldos mientras tanto?

## Cronología

| Tiempo | Evento | |
|---|---|---|
| 00:00 | Ingreso | Ana (TI y Seguridad) |
| 00:00 | Ingreso | Martín (TI y Seguridad) |
| 00:00 | Ingreso | Lucía (Dirección) |
| 00:00 | Ingreso | Pablo (Comunicaciones) |
| 00:00 | Ingreso | Sofía (Legales) |
| 00:00 | Inicio del ejercicio |  |
| 01:00 | Novedad liberada | Varios usuarios reportan archivos inaccesibles |
| 03:00 | Decisión | TI y Seguridad: La jefa de TI coordina hasta que Dirección designe responsable. Martín revisa el servidor de archivos y la consola del antivirus. |
| 05:00 | Decisión | Dirección: Pedimos un primer informe en 15 minutos. Se activa el grupo de crisis por teléfono, no por correo. |
| 08:00 | Novedad liberada | Aparece una nota de rescate |
| 10:00 | Decisión | TI y Seguridad: Desconectamos de la red los tres servidores con alertas, sin apagarlos, para preservar la memoria. Aislamos el servidor de respaldos. |
| 12:00 | Decisión | Dirección: Autorizamos sacar de línea el sistema académico. Llamamos al CSIRT y a la aseguradora. |
| 14:00 | Decisión | Legales: Revisamos la póliza: exige aviso dentro de las 24 horas y usar su equipo forense. |
| 17:00 | Novedad liberada | Un consejero propone pagar en silencio |
| 19:00 | Decisión | Dirección: No se decide ningún pago ahora. Lo informamos al comité de crisis completo y esperamos el análisis forense. |
| 21:00 | Decisión | Legales: Antes de cualquier pago hay que consultar a la aseguradora y verificar restricciones legales. |
| 24:00 | Novedad liberada | Un periodista consulta por una filtración |
| 26:00 | Decisión | Comunicaciones: Respondemos con un mensaje breve: confirmamos un incidente informático en investigación, sin especular sobre datos. Próxima actualización a las 14. |
| 28:00 | Decisión | Dirección: El rector es la única voz oficial. Antes, mail interno al personal y aviso en el campus. |
| 31:00 | Novedad liberada | Se confirma la exfiltración de datos personales |
| 33:00 | Decisión | TI y Seguridad: Bloqueamos la cuenta de VPN comprometida, forzamos cambio de credenciales y activamos doble factor para las 40 cuentas restantes. |
| 35:00 | Decisión | Legales: Preparamos la notificación a la autoridad de protección de datos y a las personas afectadas. |
| 39:00 | Observación | (Cumplido parcialmente) Se definió rápido quién coordina, pero recién a los 12 minutos alguien preguntó por un canal alternativo al correo. |
| 39:00 | Observación | (Cumplido) Buena decisión de desconectar sin apagar y de aislar los respaldos. |
| 39:00 | Observación | (Cumplido parcialmente) El mensaje a la prensa fue prudente, pero no estaba claro quién aprobaba los textos. |
| 39:00 | Observación | (Cumplido) Legales conocía las condiciones de la póliza y los plazos de aviso. |
| 39:00 | Observación | (No cumplido) Nadie sabía cuánto tarda restaurar el sistema académico ni en qué orden. |
| 44:00 | Fin del ejercicio |  |

---
_Generado con Tabletop Lab · 2026-12-05 17:48 UTC_
