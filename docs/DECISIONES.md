# Decisiones — Doctor

| Fecha | Decisión | Por qué |
|---|---|---|
| 2026-12-21 | Uso personal; PWA en GitHub Pages. | v1 sin sobreingeniería, como Coach. |
| 2026-12-21 | Todo en el teléfono (`localStorage` + IndexedDB). Nube como milestone futuro. | Datos médicos: privacidad primero. |
| 2026-12-21 | Sin API: el botón Consultar copia instrucciones + caso para pegar en Claude, igual que la revisión de Coach. | Gratis y privado. API dentro de la app = milestone futuro. |
| 2026-12-21 | Un caso por lesión con su historial; la última respuesta de Claude entra en la siguiente consulta. | Seguir la evolución sin repetir la historia. |
| 2026-12-21 | Cámara con MediaPipe Pose (mismos archivos que Coach). Marca de dolor por quietud (~1,3 s) o botón. | Medir sin tocar la pantalla; el dolor depende del ángulo. |
| 2026-12-21 | Pruebas v1: hombro (abducción, flexión) y rodilla (flexión de pie, sentadilla). Rotación de hombro queda fuera. | La rotación no se mide bien con puntos 2D. |
| 2026-12-21 | Entrega pedida a Claude: hipótesis + prueba que la confirma, alternativas a cirugía, plan de ejercicios, resumen para el ortopedista en hebreo y español. | Lo que quiero al final de cada sesión. |
| 2026-12-21 | Publicada en `doctor.dafhq.com` desde el inicio (no en github.io). | Los datos viven en el teléfono por dirección: cambiar de dirección después dejaría la app vacía. |
| 2026-12-23 | Cifrado opcional con PIN (AES-GCM, clave envuelta con PBKDF2); Face ID como segunda llave (passkey con PRF). | Datos médicos: que el teléfono desbloqueado o una copia no alcancen para leerlos. |
| 2026-12-23 | La respuesta final de Claude usa títulos fijos (A a E) y un bloque PLAN; la app la separa en partes. | Sin API, es la forma de que la respuesta vuelva ordenada y el plan se pueda marcar. |
| 2026-12-23 | Pruebas sin cámara: la app solo anota lo que se siente, no interpreta. | La rotación del hombro no se mide bien con puntos 2D; la app no diagnostica. |
