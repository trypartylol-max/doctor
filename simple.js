// Doctor · vistas simples: Hoy, Para el médico y la lista de zonas (en Más).
// El norte: abrir y saber en 10 segundos qué hago hoy y si voy mejor.
// c.brief = { sabe, paso, es, he, preg: { es: [], he: [] } } es lo que ya se concluyó del caso; c.misPreg son las preguntas propias.
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ui = DOC.ui, avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const top = t => `<header class="top"><h1>${t}</h1></header>`;
  // Barra fija de abajo: Hoy, Médico y Más (zonas y ajustes).
  const ic = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const BAR = [['', 'Hoy', '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'], ['medico', 'Médico', '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M9.5 11.5h6M9.5 15.5h6"/>'], ['mas', 'Más', '<path d="M5 7h14M5 12h14M5 17h14"/>']];
  ui.bar = view => `<nav class="bar" aria-label="Principal">${BAR.map(([k, n, d]) => `<a href="#/${k}"${(k || 'inicio') === (view === 'caso' || view === 'ajustes' ? 'mas' : view) ? ' aria-current="page"' : ''}>${ic(d)}<span>${n}</span></a>`).join('')}</nav>`;

  // Tendencia del dolor en los últimos 30 días: compara el principio con el final. 1 punto o más de cambio cuenta.
  DOC.trend = c => {
    const d = (c.diary || []).filter(x => Date.now() - Date.parse(x.date) < 30 * 864e5).sort((a, b) => a.date.localeCompare(b.date)).map(x => x.pain);
    if (d.length < 2) return { k: 'nada', txt: d.length ? 'Primer registro' : 'Sin registros' };
    const n = d.length >= 4 ? 2 : 1, dif = avg(d.slice(-n)) - avg(d.slice(0, n));
    return dif <= -1 ? { k: 'mejor', txt: 'Mejor' } : dif >= 1 ? { k: 'peor', txt: 'Peor' } : { k: 'igual', txt: 'Igual' };
  };
  const paso = c => (c.brief && c.brief.paso) || (c.plan && c.plan.items.length ? 'Seguir con el plan de ejercicios.' : '');

  ui.zonas = cases => `<ul class="cases">${cases.map(c => {
      const t = DOC.trend(c), al = ((c.q && c.q.alarma) || []).length;
      return `<li><a class="case" href="#/caso/${c.id}"><div><b>${esc(c.title)}</b><span class="est ${al ? 'peor' : t.k}">${al ? 'Señal de alarma' : t.txt}</span></div>${paso(c) ? `<small>${esc(paso(c))}</small>` : ''}</a></li>`;
    }).join('')}</ul>`;

  const hoyDe = c => (c.diary || []).filter(x => DOC.dayKey(new Date(x.date)) === DOC.dayKey()).slice(-1)[0];
  // Un valor por zona y por día: tocar otro número lo cambia; tocar el mismo lo borra.
  DOC.setPain = (c, n) => {
    const h = hoyDe(c); c.diary = c.diary || [];
    if (h && h.pain === n) c.diary = c.diary.filter(x => x !== h);
    else if (h) h.pain = n;
    else c.diary.push({ id: DOC.uid(), date: new Date().toISOString(), pain: n, note: '' });
  };
  ui.hoy = (cases, avisos) => {
    const planes = cases.filter(c => c.plan && c.plan.items.length), pend = cases.find(c => c.brief && c.brief.paso && !c.brief.pasoHecho);
    const tot = planes.flatMap(c => c.plan.items).length, ok = planes.reduce((s, c) => s + c.plan.items.filter(i => DOC.plan.done(c).includes(i.id)).length, 0);
    return `${top('Hoy')}<main class="wrap">
      ${planes.length ? `<section class="card"><h3>Ejercicios <small>${ok === tot ? 'listo por hoy' : `${ok} de ${tot}`}</small></h3><ul class="pl hoy">${planes.map(c => c.plan.items.map(it => { const on = DOC.plan.done(c).includes(it.id); return `<li><button type="button" class="pchk${on ? ' on' : ''}" data-plandone="${it.id}" data-case="${c.id}" aria-pressed="${on}"><span class="box" aria-hidden="true">${on ? '✓' : ''}</span><b>${esc(it.name || 'Ejercicio sin nombre')}</b></button></li>`; }).join('')).join('')}</ul>
        ${planes.map(c => `<a class="como" href="#/caso/${c.id}">Cómo se hacen${planes.length > 1 ? ': ' + esc(c.title) : ''} ›</a>`).join('')}</section>` : ''}
      <section class="card"><h3>¿Cómo voy?</h3><ul class="cases voy">${cases.map(c => { const h = hoyDe(c), t = DOC.trend(c), al = ((c.q && c.q.alarma) || []).length;
        return `<li><details><summary><b>${esc(c.title)}</b><span class="est ${al ? 'peor' : t.k}">${al ? 'Señal de alarma' : [h ? h.pain + '/10' : '', t.k === 'nada' ? '' : t.txt].filter(Boolean).join(' · ') || '¿Duele?'}</span></summary>
          <div class="nums" role="group" aria-label="Dolor hoy en ${esc(c.title)}, de 0 a 10">${Array.from({ length: 11 }, (_, n) => `<button type="button" data-pain="${n}" data-case="${c.id}" aria-pressed="${!!h && h.pain === n}">${n}</button>`).join('')}</div></details></li>`; }).join('')}</ul></section>
      ${pend ? `<section class="card"><h3>Pendiente</h3><p class="pend">${esc(pend.brief.paso)}</p><button data-act="pasohecho" data-case="${pend.id}">Ya está</button></section>` : ''}
      ${avisos}</main>`;
  };

  ui.brief = c => {
    const b = c.brief;
    return b && (b.sabe || b.paso) ? `<section class="card brief">${b.sabe ? `<h3>Qué se sabe</h3><p>${esc(b.sabe)}</p>` : ''}${b.paso ? `<h3>Próximo paso</h3><p>${esc(b.paso)}</p>` : ''}</section>` : '';
  };
  ui.mas = c => `<nav class="mas" aria-label="Más">${[['historia', 'Historia'], ['archivos', `Archivos (${(c.files || []).length})`], ['medir', 'Medir y probar'], ['consultar', 'Consultar a Claude']].map(([k, n]) => `<a href="#/caso/${c.id}/${k}"><span>${n}</span><span aria-hidden="true">›</span></a>`).join('')}</nav>`;

  // ---------- para el médico ----------
  const L = {
    es: { sum: 'Resumen', q: 'Preguntas', name: c => c.title, none: 'Todavía no hay resumen de esta zona.', pain: 'Dolor en el último chequeo' },
    he: { sum: 'סיכום', q: 'שאלות', name: c => (c.brief && c.brief.heName) || c.title, none: 'Falta el resumen en hebreo: sale de la consulta con Claude.', pain: 'כאב בבדיקה האחרונה' }
  };
  function auto(c) {
    const q = c.q || {}, x = [];
    if (q.inicioTxt || q.inicio) x.push(q.inicioTxt || q.inicio);
    if (q.desde) x.push('Desde ' + DOC.fmtMonth(q.desde) + '.');
    if (q.zonasTxt || (q.zonas || []).length) x.push('Duele en: ' + (q.zonasTxt || q.zonas.join(', ')) + '.');
    if (q.cirugiaTxt) x.push('Cirugía: ' + q.cirugiaTxt);
    return x.join('\n');
  }
  // La respuesta más nueva de Claude reemplaza al resumen inicial.
  function partes(c, lang) {
    const last = (c.consults || []).slice(-1)[0], k = last && DOC.conclusions(last.text);
    const b = c.brief || {}, own = !(k && k.D);
    return { sum: own ? (b[lang] || (lang === 'es' ? auto(c) : '')) : k.D, preg: (own && b.preg && b.preg[lang]) || [], mias: c.misPreg || [] };
  }
  const lastPain = c => (c.diary || []).slice().sort((a, b) => a.date.localeCompare(b.date)).slice(-1)[0];
  DOC.medicoText = (cases, lang) => cases.map(c => {
    const p = partes(c, lang), t = L[lang], d = lastPain(c), qs = p.preg.concat(p.mias);
    if (!p.sum && !qs.length) return '';
    return [`${t.name(c)}`, p.sum, d ? `${t.pain}: ${d.pain}/10` : '', qs.length ? `${t.q}:\n` + qs.map((q, i) => `${i + 1}. ${q}`).join('\n') : ''].filter(Boolean).join('\n');
  }).filter(Boolean).join('\n\n');
  ui.medico = (cases, lang) => {
    const t = L[lang], dir = lang === 'he' ? 'rtl' : 'ltr';
    return `${top('Para el médico')}<main class="wrap">
      <div class="seg" role="group" aria-label="Idioma">${[['he', 'עברית'], ['es', 'Español']].map(([k, n]) => `<button data-lang="${k}" aria-pressed="${k === lang}">${n}</button>`).join('')}</div>
      ${cases.map(c => { const p = partes(c, lang), d = lastPain(c), qs = p.preg.concat(p.mias);
        return `<section class="card med"><div dir="${dir}" lang="${lang}"><h3>${esc(t.name(c))}</h3>
          ${p.sum ? p.sum.split('\n').filter(Boolean).map(x => `<p dir="auto">${esc(x.replace(/\*\*|^#+\s*/g, ''))}</p>`).join('') : `<p class="mute" dir="auto">${t.none}</p>`}
          ${d ? `<p>${t.pain}: <b dir="ltr">${d.pain}/10</b></p>` : ''}
          ${qs.length ? `<h4>${t.q}</h4><ol>${qs.map(q => `<li dir="auto">${esc(q)}</li>`).join('')}</ol>` : ''}</div>
          <details><summary>Mis preguntas</summary><textarea data-mispreg="${c.id}" rows="3" placeholder="Una por línea" aria-label="Mis preguntas sobre ${esc(c.title)}">${esc((c.misPreg || []).join('\n'))}</textarea></details></section>`; }).join('')}
      <div class="row"><button data-act="medcopy">Copiar</button><button class="primary" data-act="medshare">Compartir</button></div>
      <p class="disc">Preparado con tus informes y lo que contaste. No es un diagnóstico.</p></main>`;
  };
})();
