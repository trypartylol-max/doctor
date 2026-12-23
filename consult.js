// Doctor · paquete de consulta: instrucciones para Claude + el caso completo en texto.
// Como en Coach, la app no llama a ninguna API: el texto se copia y se pega en Claude con los archivos.
(() => {
  const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return iso; } };
  const list = a => (a && a.length ? a.join('; ') : '—');
  const val = x => (x == null || x === '' ? '—' : x);

  DOC.INSTRUCTIONS = `Actúa como un médico especialista en traumatología y medicina deportiva, con apoyo de fisioterapia, que me da una segunda opinión. No reemplazas una consulta presencial: tu trabajo es ayudarme a entender mi lesión, ver opciones antes de una cirugía y llegar mejor preparado al médico.

Cómo trabajar conmigo:
1. Lee todo: mis datos, las mediciones con cámara y los archivos adjuntos. Si hay informes en hebreo o en inglés, tradúcelos y explícalos en simple.
2. Antes de concluir, hazme preguntas de seguimiento específicas para mi caso, no generales: de 3 a 5 por turno, hasta tener lo necesario. Usa las pruebas sin cámara que ya anoté; si necesitas otras, explícamelas paso a paso. También puedes decirme qué volver a medir con la app.
3. Si ves señales de alarma, dilo primero y claro, y dime qué tan urgente es.
4. Sé directo con la incertidumbre: separa lo que sale de mis datos de lo que supones.

Cuando tengas suficiente información, entrega tu respuesta final con estos cinco títulos, escritos tal cual y cada uno en su propia línea (la app los usa para ordenar la respuesta):

## A · Qué puede estar afectado
Qué estructura es más probable que esté afectada y por qué: hipótesis ordenadas por probabilidad, con lo que apoya y lo que contradice cada una, y qué prueba la confirmaría (ecografía, resonancia u otra).

## B · Alternativas a la cirugía
Para cada una: en qué consiste, a quién le funciona, cuánto tarda en notarse, pros, contras y qué tan sólida es la evidencia. Di también en qué casos la cirugía sí sería la mejor opción.

## C · Plan de ejercicios
De 4 a 6 semanas por fases: ejercicios, series, repeticiones y frecuencia, criterios para avanzar y señales para parar. Al final de esta parte, repite los ejercicios de la fase que empiezo ahora en este formato exacto, para cargarlos en la app:
PLAN
- Nombre del ejercicio | series, repeticiones y cada cuánto
FIN PLAN

## D · Resumen para el ortopedista
En hebreo y en español, de media página: historia, hallazgos, mediciones, qué pruebas pido y preguntas concretas para hacerle.

## E · Qué volver a medir
Qué medir de nuevo con la app y cada cuánto.

Notas sobre los datos: las mediciones con cámara son aproximadas (±10°). Las marcas de dolor son los ángulos donde me quedé quieto porque dolía. Compara siempre con el lado sano si está medido.`;

  DOC.buildConsult = c => {
    const R = DOC.REGIONS[c.region], q = c.q || {}, p = DOC.data.profile || {}, L = [];
    L.push(DOC.INSTRUCTIONS, '', '---', '', `# Mi caso: ${c.title}`, `Fecha de hoy: ${fmtDate(new Date().toISOString())}`, '');
    const prof = [['Edad', p.edad], ['Sexo', p.sexo], ['Mano dominante', p.mano], ['Trabajo o actividad diaria', p.trabajo], ['Deporte o entrenamiento', p.deporte], ['Otras condiciones o medicación', p.otras]].filter(x => x[1]);
    if (prof.length) { L.push('## Sobre mí'); prof.forEach(([k, v]) => L.push(`- ${k}: ${v}`)); L.push(''); }
    L.push('## Historia');
    L.push(`- Zona: ${DOC.zoneName(c.region, c.side)}`);
    L.push(`- Cómo empezó: ${val(q.inicio)}${q.inicioTxt ? ' — ' + q.inicioTxt : ''}`);
    L.push(`- Desde: ${val(DOC.fmtMonth(q.desde))}`);
    L.push(`- Dónde duele: ${list(q.zonas)}${q.zonasTxt ? ' — ' + q.zonasTxt : ''}`);
    L.push(`- Dolor de 0 a 10: en reposo ${val(q.dReposo)}, al moverlo ${val(q.dMov)}, de noche ${val(q.dNoche)}`);
    L.push(`- Qué noto: ${list(q.sintomas)}`);
    L.push(`- Lo empeora: ${val(q.empeora)}`);
    L.push(`- Lo alivia: ${val(q.alivia)}`);
    L.push(`- Qué se ha hecho: ${list(q.hecho)}`);
    L.push(`- Lo que me dijeron los médicos: ${val(q.dijeron)}`);
    L.push(`- Cirugía: ${val(q.cirugia)}${q.cirugiaTxt ? ' — ' + q.cirugiaTxt : ''}`);
    L.push(`- Qué quiero volver a hacer: ${val(q.objetivo)}`);
    L.push(`- Señales de alarma marcadas: ${list(q.alarma)}`);
    L.push('');
    const meds = (c.meds || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    if (meds.length) {
      L.push('## Mediciones con cámara (rango de movimiento)');
      for (const key of R.tests) {
        const T = DOC.TESTS[key], rows = meds.filter(m => m.test === key);
        if (!rows.length) continue;
        L.push(`### ${T.name} (${T.short})${T.ref ? ` · referencia sana ~${T.ref}°` : ''}`);
        for (const m of rows) {
          const pain = (m.marks || []).filter(k => k.pain).map(k => k.a + '°'), noPain = (m.marks || []).filter(k => !k.pain).map(k => k.a + '°');
          L.push(`- ${fmtDate(m.date)} · lado ${DOC.SIDES[m.side]}: máximo ${m.max}°` + (pain.length ? ` · dolor en ${pain.join(', ')}` : '') + (noPain.length ? ` · sin dolor en ${noPain.join(', ')}` : '') + (m.note ? ` · nota: ${m.note}` : ''));
        }
        const last = s => rows.filter(m => m.side === s).pop();
        const a = last('D'), b = last('I');
        if (a && b) L.push(`- Última comparación: derecho ${a.max}° vs izquierdo ${b.max}° (diferencia ${Math.abs(a.max - b.max)}°)`);
      }
      L.push('');
    }
    const pr = (c.pruebas || []).slice().sort((a, b) => a.date.localeCompare(b.date)), PR = DOC.PRUEBAS[c.region] || [];
    if (pr.length) {
      L.push(`## Pruebas sin cámara (las hice yo solo${c.side ? ', lado ' + DOC.SIDES[c.side] : ''})`);
      for (const P of PR) {
        const mine = pr.filter(h => h.key === P.key); if (!mine.length) continue;
        const last = mine[mine.length - 1], prev = mine.slice(0, -1).reverse().find(h => h.res !== last.res);
        L.push(`- ${P.name}: ${last.res} (${fmtDate(last.date)})${prev ? ` · antes: ${prev.res} (${fmtDate(prev.date)})` : ''}`);
      }
      L.push('');
    }
    if (c.plan && c.plan.items.length) {
      L.push(`## Plan de ejercicios que estoy haciendo (desde el ${fmtDate(c.plan.from)})`);
      c.plan.items.forEach(i => L.push(`- ${i.name || 'Ejercicio sin nombre'}${i.dose ? ' — ' + i.dose : ''}`));
      const a = DOC.plan.adherence(c);
      if (a && a.days > 1) L.push(`- Cumplimiento de los últimos ${a.days} días: completo ${a.full}, una parte ${a.part}, nada ${a.none}`);
      L.push('');
    }
    const diary = (c.diary || []).slice(-15);
    if (diary.length) {
      L.push('## Diario de dolor (últimas entradas)');
      diary.forEach(d => L.push(`- ${fmtDate(d.date)}: ${d.pain}/10${d.note ? ' — ' + d.note : ''}`));
      L.push('');
    }
    const files = c.files || [];
    if (files.length) {
      L.push('## Archivos que adjunto');
      files.forEach(f => L.push(`- ${f.name}${f.kind === 'medicion' ? ' (captura de la medición en el máximo)' : ''}`));
      L.push('');
    }
    const prev = (c.consults || []).slice(-1)[0];
    if (prev) {
      L.push(`## Tu respuesta anterior (${fmtDate(prev.date)})`);
      L.push(prev.text.length > 4000 ? prev.text.slice(0, 4000) + '\n[…recortada]' : prev.text);
      L.push('', 'Actualiza tu análisis con lo nuevo y dime qué cambió.');
    }
    return L.join('\n');
  };
})();
