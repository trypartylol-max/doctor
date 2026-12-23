// Doctor · interfaz. Inicio (zonas), Chequeo, Para el médico, zona (lo demás cuelga de ella) y Ajustes.
(() => {
  DOC.VERSION = 'v1.0';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };
  const fmtSize = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
  const app = () => $('#app');
  const TABS = [['historia', 'Historia'], ['medir', 'Medir'], ['diario', 'Diario'], ['archivos', 'Archivos'], ['consultar', 'Consultar']];

  DOC.isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

  DOC.toast = msg => {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(DOC._tt); DOC._tt = setTimeout(() => { t.hidden = true; }, 2600);
  };

  let saveT = null;
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(DOC.save, 300); };

  const route = () => {
    if (DOC.lock.locked()) return { view: 'lock' };
    const h = location.hash.replace(/^#\/?/, '').split('/');
    if (h[0] === 'caso' && DOC.caseById(h[1])) return { view: 'caso', id: h[1], tab: TABS.some(t => t[0] === h[2]) ? h[2] : 'diario' };
    if (h[0] === 'ajustes') return { view: 'ajustes' };
    if ((h[0] === 'chequeo' || h[0] === 'medico') && DOC.data.cases.length) return { view: h[0] };
    return { view: 'inicio' };
  };

  // ---------- piezas ----------
  const chips = (field, options, selected, multi) => `<div class="chips" role="group">${options.map(o => {
    const on = multi ? (selected || []).includes(o) : selected === o;
    return `<button type="button" class="chip${on ? ' on' : ''}" data-qc="${field}" data-v="${esc(o)}" ${multi ? 'data-multi' : ''} aria-pressed="${on}">${esc(o)}</button>`;
  }).join('')}</div>`;
  const field = (label, html, hint) => `<div class="field"><div class="lbl">${label}</div>${hint ? `<p class="hint">${hint}</p>` : ''}${html}</div>`;
  const text = (f, v, ph, rows) => rows ? `<textarea data-q="${f}" rows="${rows}" placeholder="${esc(ph || '')}">${esc(v || '')}</textarea>` : `<input data-q="${f}" value="${esc(v || '')}" placeholder="${esc(ph || '')}">`;
  const slider = (f, v, label) => `<label class="slider"><span>${label}</span><input type="range" min="0" max="10" step="1" data-q="${f}" value="${v ?? 0}" data-touched="${v != null}"><output>${v ?? '—'}</output></label>`;

  const lastMed = (c, test, side) => (c.meds || []).filter(m => m.test === test && m.side === side).sort((a, b) => b.date.localeCompare(a.date))[0];

  // Días desde la última copia si ya toca hacer otra (14 o más), -1 si nunca hubo, null si no toca.
  const BACKUP_DAYS = 14;
  const backupDue = () => {
    const lb = DOC.data.lastBackup; if (!lb) return -1;
    const d = Math.floor((Date.now() - Date.parse(lb)) / 864e5);
    return d >= BACKUP_DAYS ? d : null;
  };

  // ---------- inicio ----------
  function viewInicio() {
    const cases = DOC.data.cases.slice().sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    return `
    <header class="top"><h1>Doctor</h1><a class="iconbtn" href="#/ajustes" aria-label="Ajustes">⚙︎</a></header>
    <main class="wrap">
      ${DOC.isIOS && !installed() ? `<div class="install"><b>Instálala antes de usarla:</b> Compartir → Añadir a pantalla de inicio, y ábrela desde el ícono. Lo que guardes aquí en Safari no pasa a la app instalada.</div>` : ''}
      ${cases.length && !DOC.lock.enabled() ? `<a class="install" href="#/ajustes">Ponle un PIN para cifrar tus datos en este teléfono →</a>` : ''}
      ${cases.length && DOC.lock.enabled() && backupDue() != null ? `<a class="install" href="#/ajustes">${backupDue() < 0 ? 'Todavía no tienes una copia de seguridad.' : `Tu última copia es de hace ${backupDue()} días.`} Guarda una ahora →</a>` : ''}
      ${cases.length ? DOC.ui.zonas(cases) : `
      <div class="empty"><h2>Tu caso, ordenado</h2>
        <ol><li>Crea una zona por cada cosa que te duela.</li><li>Haz un chequeo un par de veces por semana.</li><li>Lleva el resumen y las preguntas a tu médico.</li></ol><p>¿Tienes una copia? <a href="#/ajustes">Impórtala en Ajustes</a>.</p></div>`}
      ${cases.length ? '<details class="card"><summary>Agregar zona</summary>' : ''}<section class="new" id="newCase">
        ${cases.length ? '' : '<h2>Primera zona</h2>'}
        <div class="lbl">Zona</div>
        <div class="chips">${Object.entries(DOC.REGIONS).map(([k, r]) => `<button type="button" class="chip" data-nc-region="${k}" aria-pressed="false">${r.name}</button>`).join('')}</div>
        <div class="lbl">Lado</div>
        <div class="chips">${Object.entries(DOC.SIDES).map(([k, s]) => `<button type="button" class="chip" data-nc-side="${k}" aria-pressed="false">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}<button type="button" class="chip" data-nc-side="" aria-pressed="false">No aplica</button></div>
        <button class="primary" data-act="create" disabled>Crear</button>
      </section>${cases.length ? '</details>' : ''}
      <p class="disc">${DOC.DISCLAIMER} Tus datos se guardan solo en este teléfono${DOC.lock.enabled() ? ', cifrados' : ''}: la página no guarda nada.</p>
    </main>`;
  }

  // ---------- bloqueo ----------
  function viewLock() {
    return `<header class="top"><h1>Doctor</h1></header>
    <main class="wrap">
      ${DOC.bio.enabled() ? '<button class="primary big" data-act="biounlock">Abrir con Face ID</button>' : ''}
      <form class="card" id="unlockF" autocomplete="off"><h3>${DOC.bio.enabled() ? 'O escribe tu PIN' : 'Escribe tu PIN'}</h3>
        <input type="password" id="pinIn" inputmode="numeric" autocomplete="off" enterkeyhint="go" aria-label="PIN">
        <p class="status" id="pinErr" role="alert"></p>
        <button class="${DOC.bio.enabled() ? '' : 'primary'}" type="submit">Abrir</button></form>
      <details class="card"><summary>Olvidé el PIN</summary>
        <p class="hint">Sin el PIN no hay forma de leer los datos: están cifrados. Puedes borrar todo y empezar de cero, y después importar una copia si tienes una (pide el PIN que tenía la app cuando se hizo).</p>
        <button class="danger" data-act="reset">Borrar todo y empezar de cero</button></details>
      <p class="disc">Tus datos están cifrados en este teléfono.</p>
    </main>`;
  }

  // Pide un PIN en un cuadro propio (no el prompt del navegador, que lo muestra en claro).
  DOC.askPin = ({ title, hint = '', twice = false, error = '' }) => new Promise(done => {
    const p = $('#pin');
    p.innerHTML = `<form class="card pinbox" autocomplete="off"><h3>${esc(title)}</h3>${hint ? `<p class="hint">${hint}</p>` : ''}
      <input type="password" name="a" inputmode="numeric" autocomplete="off" placeholder="PIN" aria-label="PIN">
      ${twice ? '<input type="password" name="b" inputmode="numeric" autocomplete="off" placeholder="Repite el PIN" aria-label="Repite el PIN">' : ''}
      <p class="status" role="alert">${esc(error)}</p>
      <div class="row"><button type="button" data-pincancel>Cancelar</button><button class="primary" type="submit">Aceptar</button></div></form>`;
    p.hidden = false;
    const f = p.querySelector('form'), st = f.querySelector('.status');
    const end = v => { p.hidden = true; p.innerHTML = ''; done(v); };
    f.querySelector('[data-pincancel]').onclick = () => end(null);
    f.onsubmit = e => {
      e.preventDefault();
      const a = f.a.value, b = twice ? f.b.value : a;
      if (!a) return;
      if (twice && a.length < 6) { st.textContent = 'Mínimo 6 caracteres.'; return; }
      if (a !== b) { st.textContent = 'No coinciden.'; return; }
      end(a);
    };
    f.a.focus(); // enseguida: con retraso le quita el cursor a quien ya está escribiendo
  });
  async function askCurrent() {
    let error = '';
    for (;;) {
      const pin = await DOC.askPin({ title: 'Tu PIN actual', error });
      if (pin == null) return null;
      if (await DOC.lock.check(pin)) return pin;
      error = 'PIN incorrecto.';
    }
  }
  async function lockNow() {
    const v = $('#viewer'); v.hidden = true; v.innerHTML = '';
    if (DOC.measure.session) DOC.measure.close();
    document.body.classList.remove('noscroll');
    await DOC.lock.lockNow();
    DOC.render();
  }
  // Se bloquea sola si la app estuvo más de 5 minutos fuera de pantalla (y siempre al abrirla).
  const AUTOLOCK = 5 * 60e3;
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && DOC.lock.enabled() && !DOC.lock.locked() && Date.now() - hiddenAt > AUTOLOCK) lockNow();
  });
  DOC.lockNow = lockNow;

  // ---------- caso ----------
  function viewCaso(c, tab) {
    const al = (c.q && c.q.alarma) || [];
    return `
    <header class="top"><a class="iconbtn" href="#/${tab === 'diario' ? '' : 'caso/' + c.id}" aria-label="Volver">‹</a><h1 class="t">${esc(c.title)}</h1><span></span></header>
    ${al.length ? `<div class="alarm" role="alert"><b>Señales de alarma:</b> ${esc(al.join('; '))}. Esto no debe esperar a la app: consulta pronto con un médico, o ve a urgencias si es fuerte, repentino o va a más.</div>` : ''}
    <main class="wrap" id="tab" data-tab="${tab}">${tab === 'diario' ? '' : `<h2 class="sub">${TABS.find(t => t[0] === tab)[1]}</h2>`}${({ historia: tabHistoria, medir: tabMedir, diario: tabDiario, archivos: tabArchivos, consultar: tabConsultar })[tab](c)}</main>`;
  }

  function tabHistoria(c) {
    const R = DOC.REGIONS[c.region], q = c.q || {};
    return `<form class="hist" autocomplete="off" onsubmit="return false">
      ${field('Nombre del caso', `<input data-case="title" value="${esc(c.title)}">`)}
      ${field('¿Cómo empezó?', chips('inicio', DOC.INICIO, q.inicio) + text('inicioTxt', q.inicioTxt, 'Cuéntalo: cómo fue, qué sentiste en el momento', 3))}
      ${field('¿Desde cuándo?', `<input type="month" data-q="desde" value="${esc(q.desde || '')}">`)}
      ${field('¿Dónde duele exactamente?', (R.zonas.length ? chips('zonas', R.zonas, q.zonas, true) : '') + text('zonasTxt', q.zonasTxt, 'Señala con palabras: ej. dos dedos bajo la punta del hombro, por fuera', 2), 'Marca todas las que apliquen.')}
      ${field('Dolor de 0 a 10', slider('dReposo', q.dReposo, 'En reposo') + slider('dMov', q.dMov, 'Al moverlo') + slider('dNoche', q.dNoche, 'De noche'))}
      ${field('¿Qué notas?', chips('sintomas', R.sintomas, q.sintomas, true))}
      ${field('¿Qué lo empeora?', text('empeora', q.empeora, 'Movimientos, posturas, momentos del día, trabajo…', 2))}
      ${field('¿Qué lo alivia?', text('alivia', q.alivia, 'Reposo, calor, ciertas posiciones…', 2))}
      ${field('¿Qué se ha hecho hasta ahora?', chips('hecho', DOC.HECHO, q.hecho, true))}
      ${field('¿Qué te dijeron los médicos?', text('dijeron', q.dijeron, 'Diagnóstico, recomendaciones, palabras exactas si las recuerdas', 3))}
      ${field('¿Te propusieron cirugía?', chips('cirugia', DOC.CIRUGIA, q.cirugia) + text('cirugiaTxt', q.cirugiaTxt, 'Qué cirugía, quién, cuándo', 2))}
      ${field('¿Qué quieres volver a hacer?', text('objetivo', q.objetivo, 'Ej: entrenar sin dolor, cargar peso, dormir de ese lado', 2))}
      ${field('Señales de alarma', chips('alarma', R.alarma, q.alarma, true), 'Si marcas alguna, ve al médico sin esperar.')}
      <p class="mute">Se guarda solo mientras escribes.</p>
      <button type="button" class="danger" data-act="delcase">Borrar este caso</button>
    </form>`;
  }

  function tabMedir(c) {
    const R = DOC.REGIONS[c.region];
    if (!R.tests.length) return '<p class="mute">Por ahora la medición con cámara funciona para hombro y rodilla.</p>' + DOC.ui.pruebas(c);
    const inj = c.side || 'D', oth = inj === 'D' ? 'I' : 'D';
    const cards = R.tests.map(k => {
      const T = DOC.TESTS[k], a = lastMed(c, k, inj), b = lastMed(c, k, oth);
      const res = s => { const m = lastMed(c, k, s); return m ? `<b>${m.max}°</b> <small>${fmtDate(m.date)}${(m.marks || []).some(x => x.pain) ? ' · dolor en ' + m.marks.filter(x => x.pain).map(x => x.a + '°').join(', ') : ''}</small>` : '<small>sin medir</small>'; };
      return `<section class="card test">
        <h3>${esc(T.name)}</h3><p class="mute">${esc(T.view)}</p>
        <div class="sides"><div><span>${DOC.SIDES[inj][0].toUpperCase() + DOC.SIDES[inj].slice(1)}${c.side ? ' (lesión)' : ''}</span>${res(inj)}</div><div><span>${DOC.SIDES[oth][0].toUpperCase() + DOC.SIDES[oth].slice(1)}</span>${res(oth)}</div></div>
        ${a && b ? `<p class="diff">Diferencia: <b>${Math.abs(a.max - b.max)}°</b></p>` : ''}
        <div class="row"><button class="primary" data-meas="${k}" data-side="${inj}">Medir ${DOC.SIDES[inj]}</button><button data-meas="${k}" data-side="${oth}">Medir ${DOC.SIDES[oth]}</button></div>
      </section>`;
    }).join('');
    const hist = (c.meds || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    return `<p class="hint">Mide los dos lados: la diferencia entre el sano y el lesionado es el dato más útil. Teléfono apoyado, buena luz y ropa ajustada.</p>${cards}
      ${hist.length ? `<details class="card"><summary>Historial (${hist.length})</summary><ul class="rows">${hist.map(m => `<li><div><b>${esc(DOC.TESTS[m.test].short)} ${DOC.SIDES[m.side]} · ${m.max}°</b><small>${fmtDate(m.date)}${m.note ? ' · ' + esc(m.note) : ''}</small></div><button class="ghost sm" data-delmed="${m.id}" aria-label="Borrar medición">Borrar</button></li>`).join('')}</ul></details>` : ''}
      ${DOC.ui.pruebas(c)}`;
  }

  function tabDiario(c) {
    const d = (c.diary || []).slice().reverse();
    return `${DOC.ui.brief(c)}${c.plan && c.plan.items.length ? DOC.ui.plan(c) : ''}${DOC.ui.evolucion(c)}
      ${d.length ? `<details class="card"><summary>Chequeos (${d.length})</summary><ul class="rows">${d.map(x => `<li><div><b>${x.pain}/10</b><small>${fmtDate(x.date)}${x.note ? ' · ' + esc(x.note) : ''}</small></div><button class="ghost sm" data-deldiary="${x.id}">Borrar</button></li>`).join('')}</ul></details>` : ''}
      ${DOC.ui.mas(c)}${c.plan && c.plan.items.length ? '' : DOC.ui.plan(c)}`;
  }

  function tabArchivos(c) {
    const f = (c.files || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    return `<label class="btn primary">Agregar archivos<input type="file" id="fileIn" accept="image/*,application/pdf" multiple></label>
      <p class="hint">Informes, resultados, resonancias en PDF o fotos de papeles. Quedan solo en este teléfono.</p>
      ${f.length ? `<ul class="files">${f.map(x => `<li><button class="thumb" data-open="${x.id}" aria-label="Ver ${esc(x.name)}">${x.type.startsWith('image/') ? `<img data-thumb="${x.id}" alt="">` : '<span>PDF</span>'}</button>
        <div><b>${esc(x.name)}</b><small>${fmtDate(x.date)} · ${fmtSize(x.size)}${x.kind === 'medicion' ? ' · medición' : ''}</small></div>
        <button class="ghost sm" data-delfile="${x.id}">Borrar</button></li>`).join('')}</ul>` : '<p class="mute">Todavía no hay archivos.</p>'}`;
  }

  function tabConsultar(c) {
    const q = c.q || {}, keys = ['inicio', 'desde', 'zonas', 'dMov', 'sintomas', 'empeora', 'hecho', 'dijeron', 'cirugia', 'objetivo'];
    const done = keys.filter(k => q[k] != null && q[k] !== '' && !(Array.isArray(q[k]) && !q[k].length)).length;
    const nf = (c.files || []).length, nm = (c.meds || []).length, nd = (c.diary || []).length;
    const prev = (c.consults || []).slice().reverse();
    return `${DOC.ui.conclusiones(c)}<section class="card"><h3>Qué va en la consulta</h3>
      <ul class="check"><li class="${done >= 7 ? 'ok' : ''}">Historia: ${done} de ${keys.length} respuestas clave</li><li class="${nm ? 'ok' : ''}">Mediciones: ${nm}</li><li class="${nf ? 'ok' : ''}">Archivos: ${nf}</li><li class="${nd ? 'ok' : ''}">Chequeos: ${nd}</li></ul>
      ${done < 7 ? '<p class="hint">Cuanto más completa la historia, menos preguntas tendrá que hacerte Claude.</p>' : ''}</section>
      <ol class="steps">
        <li><button class="primary" data-act="copy">1 · Copiar consulta</button></li>
        <li><button data-act="share" ${nf ? '' : 'disabled'}>2 · Compartir archivos (${nf})</button><small>Elige la app de Claude. Si no aparece, guárdalos en Archivos y adjúntalos desde Claude.</small></li>
        <li><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">3 · Abrir Claude</a><small>Pega el texto, adjunta los archivos y envía. Responde sus preguntas allí.</small></li>
      </ol>
      <section class="card"><h3>4 · Guarda la respuesta</h3><p class="hint">Pega aquí el resumen final de Claude. Queda en el caso y va en la próxima consulta.</p>
        <textarea id="cResp" rows="5" placeholder="Pega aquí la respuesta de Claude"></textarea>
        <button class="primary" data-act="saveresp">Guardar respuesta</button></section>
      ${prev.map(p => `<details class="card"><summary>Respuesta del ${fmtDate(p.date)}</summary><div class="resp">${esc(p.text)}</div><div class="row">${DOC.plan.parse(p.text) ? `<button class="sm" data-useplan="${p.id}">Usar su plan de ejercicios</button>` : ''}<button class="ghost sm" data-delresp="${p.id}">Borrar</button></div></details>`).join('')}
      <details class="card"><summary>Ver el texto que se copia</summary><pre class="pkg" id="pkg">${esc(DOC.buildConsult(c))}</pre></details>`;
  }

  // ---------- ajustes ----------
  function viewAjustes() {
    const p = DOC.data.profile || {}, s = DOC.data.settings || {};
    const pf = (k, label, ph) => `<div class="field"><div class="lbl">${label}</div><input data-p="${k}" value="${esc(p[k] || '')}" placeholder="${esc(ph || '')}"></div>`;
    return `<header class="top"><a class="iconbtn" href="#/" aria-label="Volver">‹</a><h1 class="t">Ajustes</h1><span></span></header>
    <main class="wrap">
      <section class="card"><h3>Sobre ti</h3><p class="hint">Va en todas las consultas. Solo en este teléfono.</p>
        ${pf('edad', 'Edad', 'Ej: 34')}${pf('sexo', 'Sexo', '')}${pf('mano', 'Mano dominante', 'Derecha / izquierda')}
        ${pf('trabajo', 'Trabajo o actividad diaria', 'Ej: oficina, de pie todo el día, cargo peso')}${pf('deporte', 'Deporte o entrenamiento', 'Qué, cuántas veces por semana')}
        ${pf('otras', 'Otras condiciones o medicación', 'Lo que un médico debería saber')}</section>
      <section class="card"><h3>Medición</h3><label class="chk"><input type="checkbox" data-s="voz" ${s.voz === false ? '' : 'checked'}> Decir en voz alta los ángulos marcados</label></section>
      <section class="card"><h3>Bloqueo con PIN</h3>${DOC.lock.enabled()
        ? `<p class="hint">Activado: los datos, los archivos y las copias están cifrados. Se pide el PIN al abrir la app y después de 5 minutos fuera.</p>
          <div class="row"><button data-act="locknow">Bloquear ahora</button><button data-act="pinchange">Cambiar PIN</button></div>
          <div class="bio">${DOC.bio.enabled() ? '<p class="mute">✓ Se abre con Face ID. El PIN sigue sirviendo.</p><button class="ghost sm" data-act="biooff">Quitar Face ID</button>'
            : DOC.bio.pending() ? '<button class="primary" data-act="biofinish">Terminar de activar Face ID</button>'
            : '<button data-act="bioon" id="bioBtn" hidden>Abrir con Face ID</button>'}</div>
          <button class="ghost sm" data-act="pinoff">Quitar el PIN</button>`
        : `<p class="hint">Cifra los datos y archivos guardados en este teléfono, y las copias. Se pide al abrir la app y después de 5 minutos fuera. Si olvidas el PIN, no hay forma de recuperar los datos.</p>
          <button class="primary" data-act="pinon">Activar PIN</button>`}</section>
      <section class="card"><h3>Copia de seguridad</h3><p class="hint">Todo vive en este teléfono. Guarda una copia de vez en cuando (incluye los archivos). ${DOC.lock.enabled() ? 'La copia va cifrada: se abre con el PIN que tengas al hacerla.' : '<b>La copia no va cifrada</b>: activa el PIN para cifrarla.'}</p>
        <p class="mute">${DOC.data.lastBackup ? 'Última copia: ' + fmtDate(DOC.data.lastBackup) : 'Todavía no hiciste ninguna copia.'}</p>
        <div class="row"><button data-act="export">Exportar copia</button><label class="btn">Importar copia<input type="file" id="impIn" accept="application/json,.json"></label></div></section>
      <section class="card"><h3>Instalar</h3><p class="hint">En Safari: Compartir → Añadir a pantalla de inicio. Así funciona sin conexión y a pantalla completa.</p><p class="mute" id="offline"></p></section>
      <button class="danger" data-act="wipe">Borrar todos los datos</button>
      <p class="disc">Doctor ${DOC.VERSION}. ${DOC.DISCLAIMER} La detección de pose usa MediaPipe (Google, Apache 2.0) y funciona en el teléfono, sin enviar imágenes.</p>
    </main>`;
  }

  // ---------- render ----------
  const urls = [];
  DOC.render = () => {
    urls.splice(0).forEach(u => URL.revokeObjectURL(u));
    const r = route();
    const scrollKey = location.hash;
    if (r.view === 'caso') app().innerHTML = viewCaso(DOC.caseById(r.id), r.tab);
    else if (r.view === 'ajustes') app().innerHTML = viewAjustes();
    else if (r.view === 'chequeo') app().innerHTML = DOC.ui.chequeo(DOC.data.cases);
    else if (r.view === 'medico') app().innerHTML = DOC.ui.medico(DOC.data.cases, medLang());
    else if (r.view === 'lock') app().innerHTML = viewLock();
    else app().innerHTML = viewInicio();
    const conBarra = r.view !== 'lock' && DOC.data.cases.length > 0;
    if (conBarra) app().insertAdjacentHTML('beforeend', DOC.ui.bar(r.view));
    document.body.classList.toggle('conbarra', conBarra);
    if (DOC._lastHash !== scrollKey) window.scrollTo(0, 0);
    DOC._lastHash = scrollKey;
    $$('img[data-thumb]').forEach(async img => { const b = await DOC.blobs.get(img.dataset.thumb).catch(() => null); if (b) { const u = URL.createObjectURL(b); urls.push(u); img.src = u; } });
    if (r.view === 'ajustes') { offlineStatus(); const bb = $('#bioBtn'); if (bb) DOC.bio.supported().then(ok => { bb.hidden = !ok; }); }
    // Los archivos para Compartir se preparan al entrar en Consultar (ver shareFiles).
    ready.files = null; ready.key = ''; ready.backup = null;
    if (r.view === 'caso' && r.tab === 'consultar') { const k = r.id + location.hash; ready.key = k; filesOf(DOC.caseById(r.id)).then(f => { if (ready.key === k) ready.files = f; }); }
  };

  // En iPhone el menú Compartir solo se abre justo después de un toque: si antes hay que leer
  // archivos o armar la copia, Safari lo bloquea (NotAllowedError). Por eso los archivos se
  // preparan antes y, si aun así lo bloquea, el botón queda listo para un segundo toque.
  const ready = { files: null, key: '', backup: null };
  async function filesOf(c) {
    const out = [];
    for (const f of (c && c.files) || []) { const b = await DOC.blobs.get(f.id).catch(() => null); if (b) out.push(new File([b], f.name, { type: f.type })); }
    return out;
  }
  function download(file) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // Devuelve 'ok' | 'cancel' | 'retry' | 'download' | 'error'.
  async function shareFiles(files, title, downloaded) {
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, title }); return 'ok'; }
      catch (err) {
        if (err && err.name === 'AbortError') return 'cancel';
        if (err && err.name === 'NotAllowedError') { DOC.toast('Listo: toca otra vez para compartir.'); return 'retry'; }
        DOC.toast('No se pudo compartir'); return 'error';
      }
    }
    files.forEach(download); DOC.toast(downloaded); return 'download';
  }
  window.addEventListener('hashchange', DOC.render);

  function offlineStatus() {
    const el = $('#offline'); if (!el || !navigator.serviceWorker || !navigator.serviceWorker.controller) return;
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { el.textContent = e.data ? '✓ Lista para usar sin conexión.' : 'Descargando para uso sin conexión…'; };
    navigator.serviceWorker.controller.postMessage('check', [ch.port2]);
  }

  const medLang = () => (DOC.data.settings || {}).medLang || 'he';
  const cur = () => { const r = route(); return r.view === 'caso' ? DOC.caseById(r.id) : null; };
  const touch = c => { c.updated = new Date().toISOString(); };

  // ---------- eventos ----------
  let nc = { region: null, side: null };
  document.addEventListener('click', async e => {
    const t = e.target.closest('button, a');
    if (!t || t.closest('#measure')) return;
    const c = cur();

    if (t.dataset.ncRegion != null || t.dataset.ncSide != null) {
      const k = t.dataset.ncRegion != null ? 'region' : 'side';
      nc[k] = t.dataset.ncRegion ?? t.dataset.ncSide;
      $$(k === 'region' ? '[data-nc-region]' : '[data-nc-side]').forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('[data-act=create]').disabled = !(nc.region && nc.side != null);
      return;
    }
    if (t.dataset.qc) {
      const q = (c.q = c.q || {}), f = t.dataset.qc, v = t.dataset.v;
      if (t.hasAttribute('data-multi')) {
        const a = (q[f] = q[f] || []), i = a.indexOf(v);
        if (i >= 0) a.splice(i, 1); else a.push(v);
        t.classList.toggle('on', i < 0); t.setAttribute('aria-pressed', i < 0);
      } else {
        const on = q[f] !== v; q[f] = on ? v : null;
        $$(`[data-qc="${f}"]`, t.parentNode).forEach(b => { const x = b === t && on; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); });
      }
      touch(c); DOC.save();
      if (f === 'alarma') DOC.render();
      return;
    }
    if (t.dataset.pain != null) {
      const on = t.getAttribute('aria-pressed') !== 'true';
      $$('[data-pain]', t.parentNode).forEach(b => b.setAttribute('aria-pressed', on && b === t));
      $('[data-act=chksave]').disabled = !$('[data-pain][aria-pressed=true]'); return;
    }
    if (t.dataset.lang) { DOC.data.settings = Object.assign(DOC.data.settings || {}, { medLang: t.dataset.lang }); DOC.save(); DOC.render(); return; }
    if (t.dataset.meas) { DOC.measure.open(c.id, t.dataset.meas, t.dataset.side); return; }
    if (t.dataset.delmed) { if (confirm('¿Borrar esta medición?')) { const m = c.meds.find(x => x.id === t.dataset.delmed); c.meds = c.meds.filter(x => x !== m); DOC.save(); DOC.render(); } return; }
    if (t.dataset.deldiary) { c.diary = c.diary.filter(x => x.id !== t.dataset.deldiary); DOC.save(); DOC.render(); return; }
    if (t.dataset.delresp) { if (confirm('¿Borrar esta respuesta?')) { c.consults = c.consults.filter(x => x.id !== t.dataset.delresp); DOC.save(); DOC.render(); } return; }
    if (t.dataset.delfile) {
      if (!confirm('¿Borrar este archivo del teléfono?')) return;
      await DOC.blobs.del(t.dataset.delfile).catch(() => {});
      c.files = c.files.filter(x => x.id !== t.dataset.delfile); DOC.save(); DOC.render(); return;
    }
    if (t.dataset.open) { openFile(c, t.dataset.open); return; }
    if (t.dataset.prueba) { DOC.setPrueba(c, t.dataset.prueba, t.dataset.v); touch(c); DOC.save(); DOC.render(); return; }
    if (t.dataset.plandone) { DOC.plan.toggle(c, t.dataset.plandone); touch(c); DOC.save(); DOC.render(); return; }
    if (t.dataset.plandel) {
      c.plan.items = c.plan.items.filter(i => i.id !== t.dataset.plandel);
      if (!c.plan.items.length) c.plan = null;
      DOC.ui.editOpen = !!c.plan; touch(c); DOC.save(); DOC.render(); return;
    }
    if (t.dataset.useplan) {
      const items = DOC.plan.parse((c.consults.find(x => x.id === t.dataset.useplan) || {}).text);
      if (items && (!c.plan || confirm(`¿Reemplazar tu plan por este (${items.length} ejercicios)?`))) { setPlan(c, items); DOC.toast('Plan actualizado'); DOC.render(); }
      return;
    }

    const act = t.dataset.act;
    if (act === 'create') {
      const c2 = { id: DOC.uid(), region: nc.region, side: nc.side || null, title: DOC.zoneName(nc.region, nc.side), created: new Date().toISOString(), q: {}, meds: [], diary: [], files: [], consults: [] };
      c2.updated = c2.created; DOC.data.cases.push(c2); DOC.save(); nc = { region: null, side: null };
      location.hash = `#/caso/${c2.id}/historia`;
    } else if (act === 'delcase') {
      if (!confirm(`¿Borrar «${c.title}» con todo lo que tiene? No se puede deshacer.`)) return;
      for (const f of c.files || []) await DOC.blobs.del(f.id).catch(() => {});
      DOC.data.cases = DOC.data.cases.filter(x => x !== c); DOC.save(); location.hash = '#/';
    } else if (act === 'chksave') {
      const note = $('#chkNote').value.trim(), date = new Date().toISOString();
      $$('[data-chk]').forEach(b => {
        const on = $('[aria-pressed=true]', b), k = on && DOC.caseById(b.dataset.chk);
        if (k) { (k.diary = k.diary || []).push({ id: DOC.uid(), date, pain: +on.dataset.pain, note }); touch(k); }
      });
      DOC.save(); location.hash = '#/'; DOC.toast('Chequeo guardado');
    } else if (act === 'medcopy' || act === 'medshare') {
      const txt = DOC.medicoText(DOC.data.cases, medLang());
      if (act === 'medshare' && navigator.share) { try { await navigator.share({ text: txt }); } catch {} return; }
      try { await navigator.clipboard.writeText(txt); DOC.toast('Copiado'); } catch { DOC.toast('No pude copiar'); }
    } else if (act === 'copy') {
      const txt = DOC.buildConsult(c);
      try { await navigator.clipboard.writeText(txt); DOC.toast('Consulta copiada'); }
      catch { const p = $('#pkg'); p.closest('details').open = true; const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); DOC.toast('Selecciona y copia el texto'); }
    } else if (act === 'share') {
      let files = ready.files;
      if (!files) { files = await filesOf(c); ready.files = files; }
      await shareFiles(files, c.title, files.length === 1 ? 'Archivo descargado' : 'Archivos descargados');
    } else if (act === 'saveresp') {
      const v = $('#cResp').value.trim(); if (!v) return;
      (c.consults = c.consults || []).push({ id: DOC.uid(), date: new Date().toISOString(), text: v });
      // Si trae un bloque PLAN, pasa a ser el plan de ejercicios (pregunta antes de reemplazar uno que ya existe).
      const items = DOC.plan.parse(v);
      const usar = items && (!c.plan || confirm(`La respuesta trae un plan de ${items.length} ejercicios. ¿Usarlo en vez del actual?`));
      if (usar) setPlan(c, items);
      touch(c); DOC.save(); DOC.render(); DOC.toast(usar ? 'Respuesta guardada. El plan está en la zona.' : 'Respuesta guardada');
    } else if (act === 'copyresumen' || act === 'shareresumen') {
      const k = DOC.conclusions((c.consults.slice(-1)[0] || {}).text), txt = k && k.D;
      if (!txt) return;
      if (act === 'shareresumen' && navigator.share) { try { await navigator.share({ title: 'Resumen para el médico', text: txt }); } catch {} return; }
      try { await navigator.clipboard.writeText(txt); DOC.toast('Resumen copiado'); } catch { DOC.toast('No pude copiar'); }
    } else if (act === 'planadd') {
      if (!c.plan) c.plan = { items: [], from: new Date().toISOString(), log: {} };
      c.plan.items.push({ id: DOC.uid(), name: '', dose: '' });
      DOC.ui.editOpen = true; touch(c); DOC.save(); DOC.render();
      const ins = $$('[data-planname]'); if (ins.length) ins[ins.length - 1].focus();
    } else if (act === 'planclear') {
      if (!confirm('¿Borrar el plan de ejercicios y lo marcado?')) return;
      c.plan = null; DOC.ui.editOpen = false; touch(c); DOC.save(); DOC.render();
    } else if (act === 'bioon') {
      try {
        const r = await DOC.bio.enable();
        DOC.toast(r === 'ok' ? 'Listo: se abre con Face ID' : 'Falta un paso: toca «Terminar de activar».');
      } catch (err) { DOC.toast(bioError(err)); }
      DOC.render();
    } else if (act === 'biofinish') {
      try { await DOC.bio.finish(); DOC.toast('Listo: se abre con Face ID'); } catch (err) { DOC.toast(bioError(err)); }
      DOC.render();
    } else if (act === 'biooff') {
      DOC.bio.disable(); DOC.render(); DOC.toast('Face ID quitado: se abre con el PIN');
    } else if (act === 'biounlock') {
      const err = $('#pinErr');
      try {
        if (await DOC.bio.unlock()) { DOC.render(); return; }
        if (err) err.textContent = 'No se pudo abrir con Face ID. Usa tu PIN.';
      } catch (e) { if (err) err.textContent = bioError(e) + ' Usa Face ID otra vez o tu PIN.'; }
    } else if (act === 'export') {
      if (!ready.backup) {
        t.disabled = true; t.textContent = 'Preparando…';
        try { ready.backup = new File([await DOC.exportAll()], `doctor-copia-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' }); }
        catch { DOC.toast('No pude armar la copia'); }
        t.disabled = false; t.textContent = 'Exportar copia';
        if (!ready.backup) return;
      }
      const res = await shareFiles([ready.backup], 'Copia de Doctor', 'Copia descargada');
      if (res === 'retry') t.textContent = 'Guardar la copia (lista)'; else ready.backup = null;
      if (res === 'ok' || res === 'download') { DOC.data.lastBackup = new Date().toISOString(); DOC.save(); DOC.render(); }
    } else if (act === 'wipe' || act === 'reset') {
      if (confirm('¿Borrar TODOS los casos, mediciones, archivos y el PIN de este teléfono?') && confirm('Última confirmación: no se puede deshacer.')) { await DOC.lock.reset(); location.hash = '#/'; DOC.render(); }
    } else if (act === 'pinon') {
      const pin = await DOC.askPin({ title: 'Elige un PIN', hint: 'Mínimo 6 caracteres. <b>Si lo olvidas, no hay forma de recuperar los datos.</b>', twice: true });
      if (!pin) return;
      t.disabled = true; t.textContent = 'Cifrando…';
      try { await DOC.lock.enable(pin); DOC.toast('PIN activado: todo cifrado'); } catch { DOC.toast('No pude activar el PIN'); }
      DOC.render();
    } else if (act === 'pinchange') {
      if (!await askCurrent()) return;
      const pin = await DOC.askPin({ title: 'PIN nuevo', hint: 'Mínimo 6 caracteres. Las copias viejas se siguen abriendo con el PIN anterior.', twice: true });
      if (!pin) return;
      await DOC.lock.change(pin); DOC.toast('PIN cambiado');
    } else if (act === 'pinoff') {
      if (!confirm('¿Quitar el PIN? Los datos quedarán sin cifrar en este teléfono.')) return;
      if (!await askCurrent()) return;
      t.disabled = true; t.textContent = 'Descifrando…';
      await DOC.lock.disable(); DOC.render(); DOC.toast('PIN quitado');
    } else if (act === 'locknow') {
      await lockNow();
    }
  });

  function setPlan(c, items) { c.plan = { items, from: new Date().toISOString(), log: (c.plan && c.plan.log) || {} }; DOC.ui.editOpen = false; }
  function bioError(err) {
    const n = err && (err.name || err.message);
    if (n === 'NotAllowedError' || n === 'AbortError') return 'Cancelado.';
    if (n === 'noprf') return 'Este teléfono no permite abrir Doctor con Face ID. Sigue con el PIN.';
    if (n === 'bloqueada') return 'Primero abre la app con el PIN.';
    return 'No se pudo usar Face ID.';
  }

  async function openFile(c, id) {
    const f = c.files.find(x => x.id === id), b = await DOC.blobs.get(id).catch(() => null);
    if (!f || !b) { DOC.toast('No encuentro el archivo'); return; }
    // Se ve dentro de la app: en la app instalada de iPhone, abrir otra ventana deja al usuario sin forma de volver.
    const u = URL.createObjectURL(b), file = new File([b], f.name, { type: f.type }), img = f.type.startsWith('image/');
    urls.push(u);
    const v = $('#viewer');
    v.innerHTML = `<div class="vbar"><button class="sm" data-vshare>Compartir o guardar</button><button class="iconbtn" data-vclose aria-label="Cerrar">✕</button></div>
      ${img ? `<img src="${u}" alt="${esc(f.name)}">` : `<iframe src="${u}" title="${esc(f.name)}"></iframe>${DOC.isIOS ? '<p class="vnote">El iPhone muestra aquí solo la primera página. Para verlo entero: Compartir o guardar → Guardar en Archivos.</p>' : ''}`}`;
    v.hidden = false; document.body.classList.add('noscroll');
    v.onclick = e => {
      if (e.target.closest('[data-vshare]')) { shareFiles([file], f.name, 'Archivo descargado'); return; }
      if (e.target.closest('[data-vclose]') || e.target === v || e.target.tagName === 'IMG') { v.hidden = true; v.innerHTML = ''; v.onclick = null; document.body.classList.remove('noscroll'); }
    };
  }

  document.addEventListener('input', e => {
    const t = e.target, c = cur();
    if (t.dataset.q && c) {
      const q = (c.q = c.q || {});
      q[t.dataset.q] = t.type === 'range' ? +t.value : t.value;
      if (t.type === 'range') { t.nextElementSibling.textContent = t.value; t.dataset.touched = 'true'; }
      touch(c); saveSoon();
    } else if (t.dataset.case && c) {
      c[t.dataset.case] = t.value; $('.top .t').textContent = t.value || '—'; touch(c); saveSoon();
    } else if ((t.dataset.planname || t.dataset.plandose) && c && c.plan) {
      const it = c.plan.items.find(i => i.id === (t.dataset.planname || t.dataset.plandose));
      if (it) { it[t.dataset.planname ? 'name' : 'dose'] = t.value; touch(c); saveSoon(); }
    } else if (t.dataset.p) {
      (DOC.data.profile = DOC.data.profile || {})[t.dataset.p] = t.value.trim(); saveSoon();
    } else if (t.dataset.mispreg) { const k = DOC.caseById(t.dataset.mispreg); k.misPreg = t.value.split('\n').map(x => x.trim()).filter(Boolean); saveSoon(); }
  });

  document.addEventListener('submit', async e => {
    if (e.target.id !== 'unlockF') return;
    e.preventDefault();
    const inp = $('#pinIn'), err = $('#pinErr'), btn = e.target.querySelector('[type=submit]');
    if (!inp.value) return;
    btn.disabled = true; err.textContent = 'Abriendo…';
    const ok = await DOC.lock.unlock(inp.value).catch(() => false);
    if (ok) { DOC.render(); return; }
    btn.disabled = false; err.textContent = 'PIN incorrecto.'; inp.value = ''; inp.focus();
  });

  document.addEventListener('change', async e => {
    const t = e.target, c = cur();
    if (t.dataset.s) { DOC.data.settings = Object.assign(DOC.data.settings || {}, { [t.dataset.s]: t.checked }); DOC.save(); }
    if (t.dataset.mispreg) { setTimeout(() => { if (route().view === 'medico' && !document.activeElement.dataset.mispreg) DOC.render(); }, 350); return; } // con pausa: redibujar enseguida se come el toque en otro botón
    if (t.id === 'fileIn' && c) {
      const list = [...t.files]; t.value = '';
      for (const file of list) {
        const f = { id: DOC.uid(), name: file.name || 'archivo', type: file.type || 'application/octet-stream', size: file.size, date: new Date().toISOString(), kind: 'informe' };
        try { await DOC.blobs.put(f.id, file); (c.files = c.files || []).push(f); } catch { DOC.toast('No pude guardar ' + f.name); }
      }
      touch(c); DOC.save(); DOC.render(); if (list.length) DOC.toast(list.length === 1 ? 'Archivo agregado' : `${list.length} archivos agregados`);
    }
    if (t.id === 'impIn' && t.files[0]) {
      if (!confirm('Importar reemplaza todos los datos actuales por los de la copia. ¿Seguir?')) { t.value = ''; return; }
      const ask = wrong => DOC.askPin({ title: 'PIN de la copia', hint: 'Esta copia está cifrada: escribe el PIN que tenía la app cuando se hizo.', error: wrong ? 'PIN incorrecto.' : '' });
      try { await DOC.importAll(t.files[0], ask); DOC.toast('Copia importada'); location.hash = '#/'; DOC.render(); }
      catch (err) { DOC.toast(err.message || 'No pude importar la copia'); }
      t.value = '';
    }
  });

  if ('serviceWorker' in navigator && location.protocol === 'https:' && !DOC.testMode) navigator.serviceWorker.register('./sw.js').catch(() => {});
  DOC.render();
})();
