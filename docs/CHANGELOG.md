# Registro de cambios — Doctor

Formato: fecha · versión de caché (sw.js) · qué cambia · estado de validación.
Estados: **validado en iPhone** · **probado en navegador** (Chromium, tamaño iPhone) · **sin probar**.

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
