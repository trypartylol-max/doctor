# Registro de cambios — Doctor

Formato: fecha · versión de caché (sw.js) · qué cambia · estado de validación.
Estados: **validado en iPhone** · **probado en navegador** (Chromium, tamaño iPhone) · **sin probar**.

## 2026-12-27 · sin cambio de versión · Aviso al panel al publicar
- Al publicar en `main`, GitHub Actions (`.github/workflows/panel.yml`) escribe la fila de esta app en el panel «Tus proyectos» del Escritorio (fecha y título del cambio). Sin claves: usa el token firmado de GitHub. No toca la app. Sin probar en iPhone (no cambia la app).

## 2026-12-25 · v11 · Icono nuevo
- Fondo rojo con una curita, para distinguirla de las otras apps. Fuente: `tools/icono.svg`. Probado en navegador. Sin probar en iPhone.

## 2026-12-23 · v10 · Barra de abajo
- Inicio, Chequeo y Médico en una barra fija; reemplaza los dos botones de Inicio. Probado en navegador (15 tests). Sin probar en iPhone.

## 2026-12-23 · v9 · App simplificada y hoja para el médico
- Sin pestañas. **Inicio**: zonas con tendencia (mejor, igual, peor) y próximo paso. **Chequeo**: un toque por zona. **Zona**: qué se sabe, próximo paso, plan y evolución; lo demás en una lista.
- **Para el médico**: resumen y preguntas de todas las zonas, en hebreo o español, con preguntas propias, Copiar y Compartir. La respuesta más nueva de Claude reemplaza al resumen inicial.
- Datos nuevos y opcionales por caso: `brief` y `misPreg`. Las copias anteriores se siguen importando.
- Un solo aviso a la vez en Inicio (primero el PIN, después la copia).
- Probado en navegador (15 tests). Sin probar en iPhone.

## 2026-12-23 · v8 · Conclusiones ordenadas, plan diario, pruebas sin cámara, evolución, Face ID y aviso de copia
- **Conclusiones de Claude** (Consultar): la consulta pide la respuesta final con títulos fijos (A a E) y la app la separa: qué puede estar afectado, alternativas a la cirugía, plan, resumen para el médico (con Copiar y Compartir; el hebreo se alinea a la derecha) y qué volver a medir.
- **Plan de ejercicios** (Diario): la respuesta trae un bloque PLAN … FIN PLAN; al guardarla pasa a ser el plan (pregunta antes de reemplazar uno existente). Lista para marcar cada día, semana con días completos o parciales, cumplimiento de los últimos 14 días, edición a mano y «Usar su plan» en respuestas viejas. Plan y cumplimiento van en la consulta.
- **Pruebas sin cámara** (Medir): 8 de hombro y 6 de rodilla, con pasos y opciones propias de cada una; un resultado por día, se ve el anterior. Van en la consulta. Solo anotan lo que se siente: no interpretan.
- **Evolución** (Diario): gráficos de dolor y de rango por prueba (lado lesionado y sano, referencia), con promedio semanal y cambio desde la primera medición.
- **Abrir con Face ID** (passkey con PRF): el secreto de la passkey envuelve la misma clave de datos; el PIN sigue sirviendo; cambiar el PIN no lo quita; las copias no lo llevan. Si Safari pide un segundo toque, queda el botón «Terminar de activar». Solo aparece si el teléfono lo permite.
- **Aviso de copia de seguridad** en Inicio si nunca hubo copia o pasaron 14 días; fecha de la última en Ajustes. Importar una copia cuenta como copia.
- Probado en navegador (Chromium 390×844, 14 tests, Face ID con autenticador virtual). Sin probar en iPhone.

## 2026-12-23 · v7 · Textos de ejemplo genéricos
- Los ejemplos de Ajustes e Historia ya no describen un trabajo concreto. El historial del repo se reescribió sin datos personales.
- Probado en navegador (9 tests).

## 2026-12-23 · v6 · Cifrado con PIN
- **Bloqueo con PIN** (Ajustes): cifra con AES-GCM de 256 bits los datos, cada archivo y las copias de seguridad. La clave se guarda envuelta con el PIN (PBKDF2-SHA-256, 600.000 vueltas); sin el PIN no se puede leer nada.
- Pide el PIN al abrir la app y después de 5 minutos fuera de pantalla. Botones: Bloquear ahora, Cambiar PIN (solo vuelve a envolver la clave), Quitar el PIN.
- **Copias cifradas**: se abren con el PIN que había al hacerlas. Si se importa una copia cifrada en un teléfono sin PIN, se queda con ese PIN. Las copias sin cifrar se siguen importando.
- «Olvidé el PIN»: borra todo y deja empezar de cero.
- Activar y quitar el PIN son a prueba de cortes: primero se guarda el candado y luego se cifra (o se descifra todo y el candado se borra al final).
- Repo público sin datos personales: frases de prueba genéricas, sin nombre.
- Probado en navegador (Chromium 390×844, 9 tests) y con la copia inicial real: cifrar 10 archivos tarda ~0,1 s; la copia exportada no tiene texto legible. Sin probar en iPhone.

## 2026-12-23 · v5 · Estabilidad para iPhone (antes de las primeras pruebas)
- **Compartir y Exportar copia**: los archivos se preparan antes del toque. Safari bloquea el menú Compartir si antes hay que leer archivos; si aun así lo bloquea, el botón queda listo para un segundo toque (antes, Exportar podía no hacer nada).
- **Ver PDF dentro de la app**, con botones Compartir o guardar y ✕. Antes se abría en otra ventana, que en la app instalada no tiene forma de volver. En iPhone el visor muestra solo la primera página; para verlo entero: Compartir o guardar → Guardar en Archivos.
- **Archivos guardados como bytes** en IndexedDB, no como File: evita el error de iPhone en que un archivo guardado deja de leerse. Lee también el formato anterior.
- **Importar**: mensaje claro si el archivo no es una copia; borra los archivos viejos que quedan sin caso.
- **Medición**: la captura del máximo reutiliza un solo lienzo y se toma como mucho 4 veces por segundo (antes creaba lienzos grandes en cada cuadro y podía agotar la memoria del iPhone). Si la app pasa a segundo plano durante la prueba, termina con lo medido. Aviso de volumen y modo silencio.
- **Aviso en Safari sin instalar**: los datos de Safari y de la app instalada son distintos.
- Probado en navegador (Chromium 390×844, 8 tests) y con la copia inicial real (3 casos, 10 archivos); sin probar en iPhone.

## 2026-12-21 · v4 · Dominio propio
- La app se publica en **https://doctor.dafhq.com** (GitHub Pages con dominio propio; archivo `CNAME`). La app no cambia.

## 2026-12-21 · v4 · Primera versión
- Casos por lesión, historia guiada con señales de alarma, medición con cámara (hombro y rodilla) con marcas de dolor, diario, archivos, paquete de consulta para Claude, ajustes y copia de seguridad. Funciona sin conexión. Probado en navegador (Chromium 390×844, 5 tests); sin probar en iPhone.
