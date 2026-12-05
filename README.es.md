# Tabletop Lab

**Plataforma de código abierto para preparar, conducir y evaluar ejercicios de mesa (tabletop) de ciberseguridad**, pensada para equipos pequeños y universidades, en español e inglés.

[Read in English](README.md)

Quien facilita elige un escenario (por ejemplo, ransomware) y abre una sala. Los participantes entran desde su celular o computadora con un código de seis letras y un rol: TI, Dirección, Comunicaciones, Legales. Durante el ejercicio, quien facilita libera **novedades** (injects), el equipo registra qué decisiones tomaría y quien facilita anota observaciones vinculadas a los objetivos. Al terminar, Tabletop Lab genera un informe con la cronología, las decisiones, la evaluación y las acciones de mejora con responsables y fechas.

Permite conducir un ejercicio completo de 45 minutos **sin servicios externos ni APIs pagas**.

## Funciones

- **Editor de escenarios**: contexto, objetivos, roles y novedades. Cada novedad puede ir a todos los roles o solo a algunos, e incluye preguntas para discutir y notas privadas para quien facilita.
- **Sala del facilitador**: código y enlace para unirse, reloj del ejercicio, iniciar / pausar / reanudar / finalizar, liberar novedades (con aviso de "sugerida ahora" según el minuto previsto), decisiones en vivo y registro de decisiones en nombre de un rol.
- **Vista de participantes**: funciona en el celular; muestra el contexto, las novedades dirigidas a su rol y un formulario para registrar decisiones. Se actualiza en vivo, sin instalar nada.
- **Evaluación manual**: observaciones vinculadas a objetivos y decisiones, con calificación cumplido / parcial / no cumplido; un estado sugerido por objetivo que quien facilita puede corregir.
- **Informe exportable**: imprimible (PDF desde el navegador), descargable en Markdown, y la sesión completa en JSON.
- **Escenarios compartibles**: importación y exportación en JSON para compartirlos y revisarlos en GitHub.
- **Tres escenarios originales en ES y EN**: ransomware, compromiso de correo corporativo y caída de un proveedor crítico.

## Inicio rápido

Requiere [Node.js](https://nodejs.org) 20 o superior. No hay dependencias que instalar.

```bash
git clone <este repositorio>
cd tabletop-lab
npm start
```

Abrí <http://localhost:3000>. La terminal también muestra la dirección de red para que los participantes conectados a la misma red se unan; la sala del facilitador la muestra junto al código.

| Variable     | Valor por defecto | Para qué sirve                                                    |
|--------------|-------------------|-------------------------------------------------------------------|
| `PORT`       | `3000`            | Puerto HTTP                                                       |
| `HOST`       | `0.0.0.0`         | Interfaz de red (`127.0.0.1` para limitarlo a esta computadora)   |
| `DATA_DIR`   | `./data`          | Dónde se guardan escenarios propios y sesiones (archivos JSON)    |
| `PUBLIC_URL` | —                 | Dirección a mostrar si corre detrás de un proxy o dominio         |

## Cómo conducir un ejercicio

1. **Antes**: elegí o adaptá un escenario y leé las notas para facilitar de cada novedad.
2. **Abrí la sala**: "Iniciar ejercicio" en la página de inicio. Compartí el código o el enlace.
3. **Conducí**: los participantes entran y leen el contexto. Presioná *Iniciar* y liberá cada novedad cuando la discusión esté lista. Usá *Observar* sobre una decisión para anotar una observación vinculada.
4. **Cerrá**: en *Evaluación y cierre*, escribí qué funcionó y qué mejorar, confirmá la evaluación de cada objetivo y agregá acciones con responsables y fechas. Presioná *Finalizar*.
5. **Informe**: *Ver informe*, e imprimilo como PDF o descargá el Markdown para compartirlo.

## Modelo de seguridad

Tabletop Lab está pensado para usarse en una red de confianza durante el ejercicio.

- El acceso de facilitadores y participantes usa claves aleatorias; solo se guarda su hash SHA-256. Los participantes reciben únicamente las novedades dirigidas a su rol y nunca ven las notas ni las observaciones de quien facilita.
- Política de seguridad de contenido estricta, sin scripts en línea ni recursos de terceros; todo texto ingresado se muestra como texto, nunca como HTML.
- **La edición de escenarios no requiere autenticación**: cualquiera que llegue al servidor puede crear o borrar escenarios propios (los del catálogo son de solo lectura). No expongas una instancia a internet sin autenticación delante (por ejemplo un proxy inverso con SSO o autenticación básica) y HTTPS.
- Las sesiones pueden contener discusiones sensibles. Se guardan como JSON en `DATA_DIR`: borralas cuando ya no las necesites.

## Desarrollo

```bash
npm run dev        # reinicia ante cambios
npm test           # pruebas unitarias y HTTP
npm run validate   # valida el catálogo (o: npm run validate -- mi-escenario.json)
```

## Cómo contribuir

No hace falta programar: escenarios nuevos, traducciones, variantes por sector, preguntas para facilitar y aprendizajes de ejercicios reales son bienvenidos. Mirá [CONTRIBUTING.md](CONTRIBUTING.md) y el [formato de escenarios](docs/scenario-format.md).

## Hoja de ruta

Ver [ROADMAP.md](ROADMAP.md). La asistencia con IA (redactar escenarios, proponer ramificaciones y preparar un borrador del informe, siempre revisado por quien facilita) está prevista como complemento opcional; la plataforma seguirá funcionando sin ella.

## Licencia

Código: [MIT](LICENSE). Escenarios en `scenarios/`: [CC BY 4.0](scenarios/LICENSE.md). Todas las organizaciones de los escenarios son ficticias.
