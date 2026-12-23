// Doctor · progreso: gráficos de evolución, plan de ejercicios y pruebas sin cámara.
// Solo arma HTML y datos; los toques se manejan en app.js.
(() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const day = iso => { try { return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' }); } catch { return ''; } };
  const DAY = 864e5;
  // Fecha local como «2026-12-23» (el día del teléfono, no el de UTC).
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  DOC.dayKey = dayKey;
  const C = { ok: '#3ddc97', mute: '#93a4b8', line: '#223040', warn: '#ffb84d', red: '#ff6b6b', text: '#e8eef6' };
  const ui = DOC.ui = {};

  // ---------- gráfico de líneas en el tiempo ----------
  // series: [{ pts: [{t, v}], color, name }]. Escala de tiempo real; mínimo una semana de ancho.
  function lineChart({ series, yMin, yMax, ticks, ref, unit = '', label }) {
    const pts = series.flatMap(s => s.pts);
    if (!pts.length) return '';
    const W = 320, H = 136, L = 30, R = 12, T = 12, B = 22;
    let t0 = Math.min(...pts.map(p => p.t)), t1 = Math.max(...pts.map(p => p.t));
    if (t1 - t0 < 7 * DAY) { const m = (t0 + t1) / 2; t0 = m - 3.5 * DAY; t1 = m + 3.5 * DAY; }
    const X = t => L + (W - L - R) * (t - t0) / (t1 - t0);
    const Y = v => H - B - (H - T - B) * (Math.min(yMax, Math.max(yMin, v)) - yMin) / (yMax - yMin);
    const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${C.line}" stroke-width="1"/><text x="${L - 5}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end" fill="${C.mute}" font-size="10">${v}${unit}</text>`).join('');
    const refl = ref != null && ref <= yMax ? `<line x1="${L}" x2="${W - R}" y1="${Y(ref).toFixed(1)}" y2="${Y(ref).toFixed(1)}" stroke="${C.mute}" stroke-dasharray="4 5" stroke-width="1"/><text x="${W - R}" y="${(Y(ref) - 4).toFixed(1)}" text-anchor="end" fill="${C.mute}" font-size="10">referencia ${ref}${unit}</text>` : '';
    const lines = series.map(s => {
      const p = s.pts.slice().sort((a, b) => a.t - b.t);
      const d = p.length > 1 ? `<path d="${p.map((q, i) => (i ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + Y(q.v).toFixed(1)).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : '';
      return d + p.map(q => `<circle cx="${X(q.t).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="3.5" fill="${s.color}"/>`).join('');
    }).join('');
    const xl = `<text x="${L}" y="${H - 6}" fill="${C.mute}" font-size="10">${day(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" fill="${C.mute}" font-size="10">${day(t1)}</text>`;
    return `<svg class="chart evo" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${grid}${refl}${lines}${xl}</svg>`;
  }
  const avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const fmt1 = n => n.toFixed(1).replace('.', ',');
  const round10 = (v, up) => (up ? Math.ceil : Math.floor)(v / 10) * 10;

  // ---------- evolución (pestaña Diario) ----------
  ui.evolucion = c => {
    const out = [];
    const diary = (c.diary || []).map(x => ({ t: Date.parse(x.date), v: x.pain })).filter(p => isFinite(p.t)).sort((a, b) => a.t - b.t);
    if (diary.length) {
      let trend = '';
      const now = Date.now(), last7 = diary.filter(p => p.t > now - 7 * DAY), prev7 = diary.filter(p => p.t <= now - 7 * DAY && p.t > now - 14 * DAY);
      if (last7.length && prev7.length) trend = `Promedio de los últimos 7 días: <b>${fmt1(avg(last7.map(p => p.v)))}</b> · la semana anterior: ${fmt1(avg(prev7.map(p => p.v)))}`;
      else if (diary.length > 1) trend = `De <b>${diary[0].v}</b> a <b>${diary[diary.length - 1].v}</b> desde el ${day(diary[0].t)}`;
      out.push(`<div class="evob"><h4>Dolor <small>(0 a 10)</small></h4>${lineChart({ series: [{ pts: diary, color: C.warn }], yMin: 0, yMax: 10, ticks: [0, 5, 10], label: 'Dolor en el tiempo' })}${trend ? `<p class="mute">${trend}</p>` : ''}</div>`);
    }
    const R = DOC.REGIONS[c.region], inj = c.side || 'D', oth = inj === 'D' ? 'I' : 'D';
    for (const k of R.tests) {
      const T = DOC.TESTS[k], meds = (c.meds || []).filter(m => m.test === k);
      if (!meds.length) continue;
      const pts = s => meds.filter(m => m.side === s).map(m => ({ t: Date.parse(m.date), v: m.max })).sort((a, b) => a.t - b.t);
      const a = pts(inj), b = pts(oth), all = a.concat(b).map(p => p.v);
      const yMax = round10(Math.max(...all, T.ref || 0) + 10, true), yMin = Math.max(0, round10(Math.min(...all) - 20));
      const mid = Math.round((yMin + yMax) / 20) * 10;
      let note = '';
      if (a.length > 1) { const d = a[a.length - 1].v - a[0].v; note = `Lado ${DOC.SIDES[inj]}: de <b>${a[0].v}°</b> a <b>${a[a.length - 1].v}°</b> (${d > 0 ? '+' : ''}${d}°) desde el ${day(a[0].t)}`; }
      else if (a.length === 1) note = 'Una sola medición del lado lesionado: vuelve a medir en unos días para ver si cambia.';
      if (a.length && b.length) note += `${note ? '. ' : ''}Diferencia con el otro lado hoy: <b>${Math.abs(a[a.length - 1].v - b[b.length - 1].v)}°</b>`;
      out.push(`<div class="evob"><h4>${esc(T.name)}</h4>${lineChart({ series: [{ pts: b, color: C.mute }, { pts: a, color: C.ok }], yMin, yMax, ticks: [yMin, mid, yMax], ref: T.ref, unit: '°', label: T.name + ' en el tiempo' })}
        <p class="legend"><span style="--c:${C.ok}">${DOC.SIDES[inj]}${c.side ? ' (lesión)' : ''}</span><span style="--c:${C.mute}">${DOC.SIDES[oth]}</span></p>${note ? `<p class="mute">${note}</p>` : ''}</div>`);
    }
    return `<section class="card"><h3>Evolución</h3>${out.length ? out.join('') : '<p class="mute">Cuando anotes el dolor o te midas con la cámara, aquí vas a ver cómo cambia con las semanas.</p>'}</section>`;
  };

  // ---------- plan de ejercicios ----------
  // Claude lo entrega en un bloque «PLAN … FIN PLAN», una línea por ejercicio: «- nombre | dosis».
  DOC.plan = {
    parse(text) {
      const lines = String(text || '').split(/\r?\n/);
      const start = lines.findIndex(l => /^[\s`*#>_]*PLAN[\s`*#:_]*$/i.test(l));
      if (start < 0) return null;
      const end = lines.findIndex((l, i) => i > start && /^[\s`*#>_]*FIN(\s+DEL)?\s+PLAN[\s`*#:._]*$/i.test(l));
      const items = lines.slice(start + 1, end < 0 ? undefined : end)
        .map(l => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').replace(/\*\*|__|`/g, '').trim())
        .filter(l => l && !/^[`~]+$/.test(l))
        .map(l => { const [name, ...rest] = l.split('|'); return { id: DOC.uid(), name: name.trim(), dose: rest.join('|').trim() }; })
        .filter(x => x.name);
      return items.length ? items : null;
    },
    done: (c, k = dayKey()) => ((c.plan && c.plan.log) || {})[k] || [],
    toggle(c, id) {
      const k = dayKey(), log = (c.plan.log = c.plan.log || {}), a = log[k] = (log[k] || []).filter(x => c.plan.items.some(i => i.id === x));
      const i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id);
      if (!a.length) delete log[k];
    },
    // Días de los últimos n (contando hoy) con el plan completo, con una parte y sin nada (desde que empezó el plan).
    adherence(c, n = 14) {
      const p = c.plan; if (!p || !p.items.length) return null;
      const startT = p.from ? Date.parse(p.from) : Date.now(), r = { full: 0, part: 0, none: 0, days: 0 };
      for (let i = 0; i < n; i++) {
        const d = new Date(Date.now() - i * DAY); if (dayKey(d) < dayKey(new Date(startT))) break;
        const x = (p.log || {})[dayKey(d)] || []; r.days++;
        if (x.length >= p.items.length) r.full++; else if (x.length) r.part++; else r.none++;
      }
      return r;
    }
  };
  const WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  ui.plan = c => {
    const p = c.plan;
    if (!p || !p.items.length) return `<section class="card plan"><h3>Plan de ejercicios</h3>
      <p class="hint">Cuando Claude te dé el plan, guarda su respuesta en <b>Consultar</b> y aparece aquí para marcarlo cada día. También puedes armarlo a mano.</p>
      <button data-act="planadd">Armar el plan a mano</button></section>`;
    const done = DOC.plan.done(c), n = p.items.filter(i => done.includes(i.id)).length;
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(Date.now() - (6 - i) * DAY), x = DOC.plan.done(c, dayKey(d));
      const cls = x.length >= p.items.length ? 'full' : x.length ? 'part' : '';
      return `<span class="wd ${cls}${i === 6 ? ' hoy' : ''}" title="${day(d)}"><i></i>${WD[d.getDay()]}</span>`;
    }).join('');
    const a = DOC.plan.adherence(c);
    return `<section class="card plan"><h3>Plan de hoy <small>${n} de ${p.items.length}</small></h3>
      <ul class="pl">${p.items.map(it => { const on = done.includes(it.id); return `<li><button type="button" class="pchk${on ? ' on' : ''}" data-plandone="${it.id}" aria-pressed="${on}"><span class="box" aria-hidden="true">${on ? '✓' : ''}</span><span class="pt"><b>${esc(it.name || 'Ejercicio sin nombre')}</b>${it.dose ? `<small>${esc(it.dose)}</small>` : ''}</span></button></li>`; }).join('')}</ul>
      <div class="week" aria-label="Últimos 7 días">${week}</div>
      ${a && a.days > 1 ? `<p class="mute">Últimos ${a.days} días: completo ${a.full}, una parte ${a.part}, nada ${a.none}.</p>` : ''}
      <details class="pedit"${ui.editOpen ? ' open' : ''}><summary>Editar el plan</summary>
        ${p.items.map(it => `<div class="pe"><input data-planname="${it.id}" value="${esc(it.name)}" placeholder="Ejercicio" aria-label="Ejercicio"><input data-plandose="${it.id}" value="${esc(it.dose)}" placeholder="Series, repeticiones, cada cuánto" aria-label="Dosis"><button type="button" class="ghost sm" data-plandel="${it.id}" aria-label="Quitar ${esc(it.name)}">Quitar</button></div>`).join('')}
        <div class="row"><button data-act="planadd">Agregar ejercicio</button><button class="ghost" data-act="planclear">Borrar el plan</button></div>
        <p class="mute">Desde el ${day(p.from)}.</p></details></section>`;
  };

  // ---------- conclusiones de Claude (pestaña Consultar) ----------
  // La respuesta final viene con títulos «## A · …» a «## E · …»; se separa en partes para mostrarlas.
  const SECS = [
    ['A', 'Qué puede estar afectado', /afectad/i],
    ['B', 'Alternativas a la cirugía', /alternativas/i],
    ['C', 'Plan de ejercicios', /plan\s+de\s+ejercicios/i],
    ['D', 'Resumen para el médico', /resumen\s+para\s+(el\s+)?(ortopedista|m[eé]dico)/i],
    ['E', 'Qué volver a medir', /(volver\s+a\s+)?medir/i]
  ];
  DOC.conclusions = text => {
    const lines = String(text || '').split(/\r?\n/), out = {};
    let curK = null;
    for (const l of lines) {
      const m = /^\s*(?:#{1,4}\s*)?(?:\*\*)?\s*([A-E])\s*[·.:)\-–—]\s*(.{3,80}?)\s*(?:\*\*)?\s*$/.exec(l);
      const sec = m && SECS.find(x => x[0] === m[1] && x[2].test(m[2]));
      if (sec) { curK = sec[0]; out[curK] = []; continue; }
      if (curK) out[curK].push(l);
    }
    const res = {};
    for (const k of Object.keys(out)) { const t = out[k].join('\n').trim(); if (t) res[k] = t; }
    return Object.keys(res).length >= 2 ? res : null;
  };
  // Markdown sencillo → párrafos; dir="auto" para que el hebreo se alinee a la derecha.
  const prose = t => t.split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^(PLAN|FIN\s+(DEL\s+)?PLAN)$/i.test(l) && !/^[-|:\s]+$/.test(l))
    .map(l => { const h = /^#{1,6}\s*(.*)$/.exec(l), b = /^(?:[-*•·]|\d+[.)])\s+(.*)$/.exec(l), x = (h ? h[1] : b ? b[1] : l).replace(/\*\*|__/g, '');
      return `<p dir="auto" class="${h ? 'h' : b ? 'li' : ''}">${esc(x)}</p>`; }).join('');
  ui.conclusiones = c => {
    const last = (c.consults || []).slice(-1)[0], k = last && DOC.conclusions(last.text);
    if (!k) return '';
    const part = (key, open, extra = '') => k[key] ? `<details class="sec-${key}"${open ? ' open' : ''}><summary>${SECS.find(x => x[0] === key)[1]}</summary><div class="prose">${prose(k[key])}</div>${extra}</details>` : '';
    return `<section class="card concl"><h3>Lo que concluyó Claude <small>${day(last.date)}</small></h3>
      ${part('A', true)}${part('B')}
      ${k.C ? `<details><summary>Plan de ejercicios</summary><div class="prose">${prose(k.C)}</div>${c.plan ? '<p class="mute">Para marcarlo cada día: pestaña Diario.</p>' : ''}</details>` : ''}
      ${part('D', false, '<div class="row"><button data-act="copyresumen">Copiar</button><button data-act="shareresumen">Compartir</button></div>')}
      ${part('E')}
      <p class="mute">Es una opinión con tus datos, no un diagnóstico: confírmala con tu médico.</p></section>`;
  };

  // ---------- pruebas sin cámara (pestaña Medir) ----------
  const pruebasDe = c => (c.pruebas || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  ui.pruebas = c => {
    const list = DOC.PRUEBAS[c.region];
    if (!list) return '';
    const hist = pruebasDe(c), today = dayKey();
    return `<h2 class="sec">Pruebas sin cámara</h2>
      <p class="hint">Hazlas despacio y sin forzar. Si algo duele fuerte, para. No dan un diagnóstico: anotan lo que sientes para Claude y para tu médico. Compara siempre con el otro lado.</p>
      ${list.map(P => {
        const mine = hist.filter(h => h.key === P.key), now = mine.find(h => dayKey(new Date(h.date)) === today), before = mine.find(h => h !== now);
        return `<section class="card prueba"><h3>${esc(P.name)}</h3>
          <details><summary>Cómo se hace</summary><ol>${P.how.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>
          <div class="chips" role="group" aria-label="Resultado">${P.opts.map(o => `<button type="button" class="chip${now && now.res === o ? ' on' : ''}" data-prueba="${P.key}" data-v="${esc(o)}" aria-pressed="${!!(now && now.res === o)}">${esc(o)}</button>`).join('')}</div>
          ${before ? `<p class="mute">Antes: ${esc(before.res)} · ${day(before.date)}</p>` : ''}</section>`;
      }).join('')}`;
  };
  // Un resultado por prueba y por día: tocar otra opción lo cambia; tocar la misma lo borra.
  DOC.setPrueba = (c, key, res) => {
    const today = dayKey(), a = (c.pruebas = c.pruebas || []);
    const i = a.findIndex(h => h.key === key && dayKey(new Date(h.date)) === today);
    if (i >= 0 && a[i].res === res) a.splice(i, 1);
    else if (i >= 0) { a[i].res = res; a[i].date = new Date().toISOString(); }
    else a.push({ id: DOC.uid(), key, res, date: new Date().toISOString() });
  };
})();
