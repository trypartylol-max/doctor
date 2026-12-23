# Doctor

PWA personal para ordenar una lesión, medirla con la cámara y preparar la consulta con Claude y con el ortopedista.

App: **https://doctor.dafhq.com** (GitHub Pages con dominio propio).

**No diagnostica.** Ordena la información, mide el rango de movimiento y arma un paquete para pedir una segunda opinión.

## Qué hace (v1)
- **Casos por lesión** (hombro, rodilla u otra zona; lado derecho o izquierdo), cada uno con su historial.
- **Historia guiada:** cómo empezó, desde cuándo, dónde duele, dolor 0–10, síntomas, qué se ha hecho, qué dijeron los médicos, cirugía propuesta, objetivo y **señales de alarma** (si marcas alguna, la app avisa que vayas al médico).
- **Pruebas sin cámara**: maniobras simples de hombro y rodilla con pasos; se anota lo que se siente.
- **Conclusiones**: la respuesta final de Claude se separa en partes (afectado, alternativas, plan, resumen para el médico, qué medir).
- **Plan de ejercicios** para marcar cada día, con semana y cumplimiento; **evolución** en gráficos de dolor y rango.
- **Bloqueo con PIN** (opcional): cifra en el teléfono los datos, los archivos y las copias (AES-GCM; clave envuelta con el PIN). Se puede abrir con **Face ID** (passkey con PRF).
- **Medir con cámara** (MediaPipe Pose, todo en el teléfono): abducción y flexión de hombro, flexión de rodilla y sentadilla. Muestra el ángulo en vivo; si te quedas quieto ~1,3 s en un ángulo, pita y lo marca (o tocas **Duele aquí**). Compara lado sano y lesionado y guarda una captura en el máximo.
- **Diario de dolor** (una entrada al día).
- **Archivos:** PDF e imágenes de informes, guardados en el teléfono (IndexedDB).
- **Consultar:** copia un texto con instrucciones de médico + todo el caso, comparte los archivos y abre Claude. Claude hace las preguntas de seguimiento y entrega hipótesis, alternativas a la cirugía, plan de ejercicios, resumen para el ortopedista (hebreo y español) y qué volver a medir. La respuesta final se pega de vuelta en el caso y entra en la siguiente consulta.
- **Ajustes:** datos personales que van en todas las consultas, voz en la medición, copia de seguridad (exportar/importar JSON con archivos) y borrar todo.

Funciona sin conexión una vez instalada (Safari → Compartir → Añadir a pantalla de inicio).

## Privacidad
Todo queda en el teléfono: `localStorage` (`doctor-v1`) para los datos e IndexedDB (`doctor`) para los archivos. La app no llama a ninguna API. Lo que se manda a Claude es lo que tú copias y adjuntas.

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | Página única |
| `app.css` | Estilo (oscuro, mínimo) |
| `data.js` | Regiones, preguntas, señales de alarma y pruebas de cámara |
| `store.js` | Guardado local, archivos, copia de seguridad |
| `consult.js` | Instrucciones para Claude y armado del paquete de consulta |
| `measure.js` | Medición con cámara: detector, seguimiento de ángulo, marcas de dolor, resultado |
| `app.js` | Interfaz y navegación |
| `sw.js` | Uso sin conexión (lo actualiza `tools/version.py`) |
| `pose*` | MediaPipe Pose, sin modificar (Apache 2.0, ver `THIRD_PARTY_NOTICES.md`) |

## Desarrollo
```sh
python3 tools/version.py     # cache-busting + versión de sw.js (correr tras cada cambio)
npm test                     # tests en Chromium (Playwright)
python3 -m http.server 8000  # abrir http://localhost:8000/?test=1 para probar sin cámara
```
Reglas de trabajo en `CLAUDE.md`. Decisiones en `docs/DECISIONES.md`, cambios en `docs/CHANGELOG.md`.
