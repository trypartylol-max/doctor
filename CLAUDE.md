# Doctor — reglas de trabajo

- PWA estática en GitHub Pages. Sin build, sin dependencias en el navegador, sin APIs: todo local.
- Español latino, simple, en la interfaz y en los textos para el dueño.
- La app **no diagnostica**. No agregar textos que suenen a diagnóstico; las señales de alarma siempre mandan al médico.
- Tras cualquier cambio en `.js`/`.css`: `python3 tools/version.py` (cache-busting y versión de `sw.js`).
- Tests: `npm test` (Chromium de Playwright; en la nube `CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome | head -1)`). Deben pasar antes de cada commit.
- Cada cambio va con una entrada fechada en `docs/CHANGELOG.md` (versión de caché, qué cambia, estado: validado en iPhone / probado en navegador / sin probar).
- Flujo: rama → commit → push de la rama. **Merge a `main` solo cuando el dueño dice «publica».**
- Los archivos `pose*` son MediaPipe sin modificar: no tocarlos.
- Datos guardados: `localStorage` `doctor-v1` y IndexedDB `doctor`. Si cambia el formato, migrar sin perder datos.
- Milestones futuros: sincronización en la nube (Supabase) y consulta con la API de Claude dentro de la app.
