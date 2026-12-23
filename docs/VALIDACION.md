# Validación en iPhone — lista de pruebas

Con la app **instalada** (Safari → Compartir → Añadir a pantalla de inicio) y el iPhone apoyado a 2–3 m.

## 0. Preparación
- [ ] Ajustes → Instalar dice «✓ Lista para usar sin conexión».
- [ ] Modo silencio desactivado y volumen alto.

## 0b. Copia inicial
- [ ] Desde la app instalada (no desde Safari): Ajustes → Importar copia → doctor-copia-inicial.json. Aparecen los casos de la copia.
- [ ] En un caso con PDFs → Archivos. Tocar uno: se ve dentro de la app; ✕ vuelve. Compartir o guardar abre el menú del iPhone.

## 0c. PIN
- [ ] Ajustes → Activar PIN. Cerrar la app del todo y abrirla: pide el PIN. Un PIN equivocado dice «PIN incorrecto».
- [ ] Salir de la app más de 5 minutos y volver: pide el PIN.
- [ ] Exportar copia (cifrada) y borrar del iPhone la copia inicial sin cifrar (Archivos → doctor-copia-inicial.json).

## 0d. Lo nuevo de la v8
- [ ] Ajustes → con PIN activo aparece «Abrir con Face ID». Activar, bloquear y abrir con la cara. Si dice «Terminar de activar», tocarlo.
- [ ] Medir → Pruebas sin cámara: marcar resultados; tocar dos veces la misma opción la borra.
- [ ] Consultar → pegar la respuesta final de Claude: aparecen las partes A a E y el plan pasa a Diario. «Compartir» del resumen para el médico abre el menú del iPhone.
- [ ] Diario → marcar ejercicios del día; ver el gráfico de evolución después de varias entradas.

## 0e. Lo nuevo de la v9
- [ ] Hoy: marcar ejercicios, tocar una zona y elegir el dolor, y «Ya está» en el pendiente.
- [ ] Para el médico: cambiar de idioma, escribir una pregunta propia y Compartir.

## 1. Caso y historia
- [ ] Crear un caso de hombro y uno de rodilla. Completar la historia; cerrar la app y volver: todo sigue ahí.
- [ ] Marcar una señal de alarma: aparece el aviso rojo. Desmarcarla.

## 2. Medir (hombro, de frente)
- [ ] Empezar: pide la cámara una vez y carga el detector.
- [ ] Cuenta 5 → 1 y dice «Empieza». La línea verde sigue el brazo.
- [ ] Quieto ~2 s a media subida: pita y dice los grados. **Duele aquí** también marca.
- [ ] Al bajar el brazo y quedarse quieto, termina solo. El máximo tiene sentido (±10°).
- [ ] La pantalla no se apaga durante la prueba. Cámara frontal y trasera.
- [ ] Guardar: aparece en Medir y la captura en Archivos.
- [ ] Repetir con rodilla (de lado, cuerpo entero).

## 3. Archivos y consulta
- [ ] Agregar un PDF y una foto. Abrirlos.
- [ ] Consultar → Copiar consulta → Compartir archivos → Abrir Claude: pegar, adjuntar y enviar.
- [ ] Pegar la respuesta de Claude y guardarla: aparece en el caso y en «Ver el texto que se copia».

## 4. Copia de seguridad
- [ ] Ajustes → Exportar copia: abre el menú Compartir (si dice «toca otra vez», el segundo toque lo abre). Guardar en Archivos.
- [ ] Durante una medición, bloquear el teléfono y volver: muestra el resultado con lo medido.
