// Doctor · medición con cámara (MediaPipe Pose, todo en el navegador).
// Mide el rango de movimiento de una articulación y marca dónde duele:
// si te quedas quieto ~1,3 s en un ángulo, suena un pitido y queda marcado. Así no hace falta tocar la pantalla.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round = x => Math.round(x);

  // ---------- motor de análisis (sin cámara: se puede probar con puntos sintéticos) ----------
  function angleAt(a, b, c) {
    const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    if (!d) return null;
    return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180 / Math.PI;
  }

  const HOLD_S = 1.3, HOLD_RANGE = 5, LEAVE = 8, ALPHA = 0.4;

  class Tracker {
    constructor(test, side) {
      this.test = test; this.side = side; this.other = side === 'D' ? 'I' : 'D';
      this.s = { D: { cur: null, min: Infinity, max: -Infinity }, I: { cur: null, min: Infinity, max: -Infinity } };
      this.buf = []; this.marks = []; this.holding = null; this.series = []; this.lastSeries = -1; this.t0 = null; this.t = 0;
      this.restSince = null;
    }
    value(lm, side, w, h) {
      const [a, b, c] = this.test.pts[side], A = lm && lm[a], B = lm && lm[b], C = lm && lm[c];
      if (!A || !B || !C) return null;
      if (Math.min(A.visibility ?? 1, B.visibility ?? 1, C.visibility ?? 1) < 0.5) return null;
      const ang = angleAt({ x: A.x * w, y: A.y * h }, { x: B.x * w, y: B.y * h }, { x: C.x * w, y: C.y * h });
      if (ang == null) return null;
      return this.test.metric === 'flex' ? 180 - ang : ang;
    }
    // t en segundos. Devuelve el estado para pintar el HUD.
    push(t, lm, w, h) {
      if (this.t0 == null) this.t0 = t;
      this.t = t - this.t0;
      let mark = null;
      for (const side of ['D', 'I']) {
        const raw = this.value(lm, side, w, h), S = this.s[side];
        if (raw == null) { S.cur = null; continue; }
        S.cur = S.cur == null ? raw : S.cur + ALPHA * (raw - S.cur);
        S.min = Math.min(S.min, S.cur); S.max = Math.max(S.max, S.cur);
      }
      const S = this.s[this.side];
      if (S.cur == null) { this.buf = []; return { angle: null, max: S.max, mark: null, visible: false }; }
      if (this.t - this.lastSeries >= 0.2) { this.series.push([+this.t.toFixed(1), round(S.cur)]); this.lastSeries = this.t; }
      // quietud
      this.buf.push([this.t, S.cur]);
      while (this.buf.length && this.t - this.buf[0][0] > HOLD_S) this.buf.shift();
      const span = this.buf.length > 1 ? this.t - this.buf[0][0] : 0;
      const vals = this.buf.map(x => x[1]), lo = Math.min(...vals), hi = Math.max(...vals);
      if (this.holding != null && Math.abs(S.cur - this.holding) > LEAVE) this.holding = null;
      if (this.holding == null && span >= HOLD_S * 0.9 && hi - lo < HOLD_RANGE && S.cur >= this.test.min) {
        const a = vals.reduce((x, y) => x + y, 0) / vals.length;
        mark = { a: round(a), t: +this.t.toFixed(1), kind: 'auto' };
        this.marks.push(mark); this.holding = a;
      }
      // reposo después de haberse movido: sirve para terminar solo
      const moved = S.max >= this.test.min + 30;
      if (moved && S.cur < this.test.min) { if (this.restSince == null) this.restSince = this.t; } else this.restSince = null;
      const done = this.restSince != null && this.t - this.restSince > 2.5;
      return { angle: S.cur, max: S.max, mark, visible: true, done };
    }
    manualMark() {
      const S = this.s[this.side];
      if (S.cur == null) return null;
      const m = { a: round(S.cur), t: +this.t.toFixed(1), kind: 'manual' };
      this.marks.push(m); this.holding = S.cur;
      return m;
    }
    result() {
      const S = this.s[this.side], O = this.s[this.other];
      const max = isFinite(S.max) ? round(S.max) : null;
      const range = isFinite(S.max) ? S.max - S.min : 0, orange = isFinite(O.max) ? O.max - O.min : 0;
      const marks = this.marks.map(m => ({ a: m.a, t: m.t, kind: m.kind, top: max != null && m.a >= max - 8, pain: m.kind === 'manual' || !(max != null && m.a >= max - 8) }));
      return {
        max, marks, series: this.series, dur: +this.t.toFixed(1),
        other: orange > 30 ? { side: this.other, max: round(O.max) } : null,
        wrongSide: range < 15 && orange > 30
      };
    }
  }
  DOC.Tracker = Tracker;

  // ---------- pose ----------
  let pose = null, latest = null, pending = Promise.resolve();
  const loadScript = src => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('script')); document.body.appendChild(s); });
  async function getPose() {
    if (pose) return pose;
    if (!window.Pose) await loadScript('./pose.js');
    const p = new Pose({ locateFile: f => new URL('./' + f, document.baseURI).href });
    p.setOptions({ modelComplexity: 1, smoothLandmarks: true, enableSegmentation: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    p.onResults(r => { latest = r.poseLandmarks || null; });
    await p.initialize();
    pose = p;
    return pose;
  }
  const track = image => (pending = pending.then(async () => { const m = await getPose(); latest = null; await m.send({ image }); return latest; }).catch(() => null));

  // ---------- sonido, voz, pantalla encendida ----------
  let actx = null;
  function beep(f = 880, ms = 160, vol = 0.25) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(actx.destination);
      const t = actx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
      o.start(t); o.stop(t + ms / 1000 + 0.02);
    } catch {}
  }
  function speak(text) {
    if ((DOC.data.settings || {}).voz === false || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; u.rate = 1.05; speechSynthesis.speak(u); } catch {}
  }
  let wake = null;
  async function wakeOn() { try { wake = await navigator.wakeLock.request('screen'); } catch {} }
  function wakeOff() { try { wake && wake.release(); } catch {} wake = null; }

  // ---------- dibujo ----------
  function drawPose(g, lm, w, h, test, side, mirror, keep) {
    if (!keep) g.clearRect(0, 0, w, h);
    if (!lm) return;
    g.save();
    if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    const P = i => lm[i] && (lm[i].visibility ?? 1) > 0.5 ? { x: lm[i].x * w, y: lm[i].y * h } : null;
    const lw = Math.max(4, w / 120);
    const seg = (ids, color, width) => {
      const [a, b, c] = ids.map(P);
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
      if (a && b) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      if (b && c) { g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(c.x, c.y); g.stroke(); }
      for (const p of [a, b, c]) if (p) { g.fillStyle = '#e8eef6'; g.beginPath(); g.arc(p.x, p.y, width * 0.9, 0, 7); g.fill(); }
      return [a, b, c];
    };
    seg(test.pts[side === 'D' ? 'I' : 'D'], 'rgba(147,164,184,.45)', lw * 0.7);
    const [a, b, c] = seg(test.pts[side], '#3ddc97', lw);
    if (a && b && c) {
      const r = Math.min(w, h) / 9, a1 = Math.atan2(a.y - b.y, a.x - b.x), a2 = Math.atan2(c.y - b.y, c.x - b.x);
      let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      g.strokeStyle = '#ffb84d'; g.lineWidth = lw * 0.8; g.beginPath(); g.arc(b.x, b.y, r, a1, a1 + d, d < 0); g.stroke();
    }
    g.restore();
  }

  function chart(series, marks, max, ref) {
    if (!series.length) return '';
    const W = 320, H = 120, T = series[series.length - 1][0] || 1, top = Math.max(ref || 0, max || 0, 90) + 10;
    const X = t => 8 + (W - 16) * t / T, Y = a => H - 14 - (H - 24) * Math.max(0, a) / top;
    const d = series.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    const dots = marks.map(m => `<circle cx="${X(m.t).toFixed(1)}" cy="${Y(m.a).toFixed(1)}" r="5" fill="${m.pain ? '#ff6b6b' : '#e8eef6'}"/>`).join('');
    const refl = ref ? `<line x1="8" x2="${W - 8}" y1="${Y(ref)}" y2="${Y(ref)}" stroke="#93a4b8" stroke-dasharray="4 5" stroke-width="1"/><text x="${W - 10}" y="${Y(ref) - 4}" text-anchor="end" fill="#93a4b8" font-size="10">referencia ${ref}°</text>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ángulo durante la prueba">${refl}<path d="${d}" fill="none" stroke="#3ddc97" stroke-width="2.5" stroke-linejoin="round"/>${dots}<text x="8" y="${H - 2}" fill="#93a4b8" font-size="10">0 s</text><text x="${W - 8}" y="${H - 2}" text-anchor="end" fill="#93a4b8" font-size="10">${T.toFixed(0)} s</text></svg>`;
  }

  // ---------- sesión de medición ----------
  let S = null; // sesión activa
  const root = () => $('#measure');

  function open(caseId, testKey, side) {
    const test = DOC.TESTS[testKey], c = DOC.caseById(caseId);
    if (!test || !c) return;
    S = { caseId, testKey, test, side, facing: 'user', stream: null, running: false, tracker: null, snap: null, snapCan: null, snapMax: -1, snapT: -1, phase: 'intro', result: null };
    const el = root();
    el.hidden = false; document.body.classList.add('noscroll');
    el.innerHTML = `
      <div class="mtop"><button class="ghost" data-m="close" aria-label="Cerrar">✕</button><div><b>${esc(test.name)}</b><small>${esc(DOC.zoneName(test.region, side))}</small></div></div>
      <div class="mintro">
        <p class="mview">📷 ${esc(test.view)}</p>
        <ol>${test.how.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        <p class="hint">Al volver a la posición inicial, la prueba termina sola. También puedes tocar <b>Terminar</b>.</p>
        <p class="hint">Sube el volumen${DOC.isIOS ? ' y quita el modo silencio' : ''}: los pitidos te avisan cuándo marcó.</p>
        <div class="row"><label class="chk"><input type="checkbox" id="mBack"> Usar la cámara trasera</label><label class="chk"><input type="checkbox" id="mVoz" ${(DOC.data.settings || {}).voz === false ? '' : 'checked'}> Voz</label></div>
        <button class="primary big" data-m="start">Empezar</button>
        <p class="status" id="mStatus" role="status"></p>
      </div>
      <div class="mlive" hidden>
        <div class="stage"><video id="mVid" playsinline muted></video><canvas id="mCan"></canvas>
          <div class="hud"><div class="ang" id="mAng">—</div><div class="mx" id="mMax"></div><div class="msg" id="mMsg" role="status"></div><div class="marks" id="mMarks"></div></div>
        </div>
        <div class="mbtns"><button class="pain" data-m="pain">Duele aquí</button><button class="primary" data-m="stop">Terminar</button></div>
      </div>
      <div class="mres" hidden></div>`;
  }

  async function start() {
    const st = $('#mStatus');
    S.facing = $('#mBack').checked ? 'environment' : 'user';
    DOC.data.settings = Object.assign(DOC.data.settings || {}, { voz: $('#mVoz').checked }); DOC.save();
    beep(660, 60, 0.05); // desbloquea el audio en iOS (necesita un toque)
    if (window.speechSynthesis) try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch {}
    $('[data-m=start]').disabled = true;
    const test = DOC.testMode;
    try {
      if (!test) {
        st.textContent = 'Pidiendo la cámara…';
        S.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: S.facing, width: { ideal: 1280 }, height: { ideal: 1280 } } });
        const v = $('#mVid'); v.srcObject = S.stream; await v.play();
        st.textContent = 'Cargando el detector de pose (≈25 MB, solo la primera vez)…';
        await getPose();
      }
    } catch (e) {
      st.textContent = e && e.name === 'NotAllowedError' ? 'No tengo permiso para la cámara. Actívalo en Ajustes del iPhone → Safari → Cámara.' : 'No pude iniciar la cámara o el detector de pose en este navegador.';
      $('[data-m=start]').disabled = false; stopCamera(); return;
    }
    $('.mintro').hidden = true; $('.mlive').hidden = false;
    const mirror = S.facing === 'user';
    $('#mVid').classList.toggle('mirror', mirror); $('#mCan').classList.toggle('mirror', false);
    S.mirror = mirror;
    wakeOn();
    S.tracker = new Tracker(S.test, S.side);
    S.running = true; S.phase = 'count';
    if (!test) {
      const msg = $('#mMsg');
      for (let n = 5; n > 0 && S && S.running; n--) { msg.textContent = `Colócate… ${n}`; beep(520, 90, 0.15); await new Promise(r => setTimeout(r, 1000)); }
      if (!S || !S.running) return;
      beep(990, 220, 0.25); speak('Empieza');
    }
    S.phase = 'rec'; S.t0 = performance.now(); S.tracker = new Tracker(S.test, S.side);
    $('#mMsg').textContent = 'Sube despacio. Si duele, quédate quieto 2 segundos.';
    if (!test) loop();
  }

  async function loop() {
    if (!S || !S.running) return;
    const v = $('#mVid');
    if (v && v.readyState >= 2) {
      const lm = await track(v);
      if (S && S.running) frame((performance.now() - S.t0) / 1000, lm, v.videoWidth, v.videoHeight);
    }
    if (S && S.running) requestAnimationFrame(loop);
  }

  // Un cuadro analizado. Los tests llaman a esto directo con puntos sintéticos.
  function frame(t, lm, w, h) {
    if (!S || !S.running) return;
    const can = $('#mCan');
    if (can.width !== w || can.height !== h) { can.width = w; can.height = h; }
    const g = can.getContext('2d');
    drawPose(g, lm, w, h, S.test, S.side, S.mirror);
    if (S.phase !== 'rec') return;
    const r = S.tracker.push(t, lm, w, h);
    $('#mAng').textContent = r.angle == null ? '—' : round(r.angle) + '°';
    $('#mMax').textContent = isFinite(r.max) ? `máx ${round(r.max)}°` : '';
    if (!r.visible) $('#mMsg').textContent = 'No te veo bien: aléjate o ajusta el teléfono.';
    else if (r.mark) { beep(1175, 180, 0.3); speak(String(r.mark.a)); $('#mMsg').textContent = `Marcado en ${r.mark.a}°`; renderMarks(); }
    // Captura del máximo: solo cerca del máximo y como mucho 4 por segundo (en iPhone, crear lienzos en cada cuadro agota la memoria).
    if (r.visible && isFinite(r.max) && round(r.max) > S.snapMax && r.max >= S.test.min && r.angle >= r.max - 2 && t - S.snapT >= 0.25) { S.snapMax = round(r.max); S.snapT = t; snapshot(lm, w, h); }
    if (r.done) stop(true);
  }

  function snapshot(lm, w, h) {
    try {
      const k = Math.min(1, 540 / Math.max(w, h)), c = S.snapCan || (S.snapCan = document.createElement('canvas'));
      const cw = round(w * k), ch = round(h * k);
      if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
      const g = c.getContext('2d'), v = $('#mVid');
      if (v && v.videoWidth) { g.save(); if (S.mirror) { g.translate(cw, 0); g.scale(-1, 1); } g.drawImage(v, 0, 0, cw, ch); g.restore(); }
      else { g.fillStyle = '#0b0f14'; g.fillRect(0, 0, cw, ch); }
      drawPose(g, lm, cw, ch, S.test, S.side, S.mirror, true);
      g.fillStyle = 'rgba(11,15,20,.75)'; g.fillRect(0, 0, c.width, 34);
      g.fillStyle = '#e8eef6'; g.font = '600 18px Inter, system-ui, sans-serif';
      g.fillText(`${S.test.short} ${DOC.SIDES[S.side]}: ${round(S.tracker.s[S.side].max)}°`, 10, 23);
      S.snap = c;
    } catch {}
  }

  function renderMarks() {
    $('#mMarks').innerHTML = S.tracker.marks.map(m => `<span>${m.a}°</span>`).join('');
  }

  function stopCamera() {
    if (S && S.stream) S.stream.getTracks().forEach(t => t.stop());
    if (S) S.stream = null;
    wakeOff();
  }

  function stop(auto) {
    if (!S || !S.running) return;
    S.running = false; stopCamera();
    if (S.phase !== 'rec') { close(); return; }
    const r = S.tracker.result();
    S.result = r;
    if (r.max != null) { beep(784, 120, 0.2); setTimeout(() => beep(1046, 200, 0.25), 140); speak(`Listo. Máximo ${r.max} grados`); }
    showResult(auto);
  }

  function lastOf(c, testKey, side) {
    return (c.meds || []).filter(m => m.test === testKey && m.side === side).sort((a, b) => b.date.localeCompare(a.date))[0];
  }

  function showResult() {
    const r = S.result, c = DOC.caseById(S.caseId), test = S.test, other = S.side === 'D' ? 'I' : 'D';
    $('.mlive').hidden = true;
    const box = $('.mres'); box.hidden = false;
    if (r.max == null) {
      box.innerHTML = `<p class="big">No pude medir.</p><p>No vi bien ${esc(test.view.toLowerCase())}</p><div class="row"><button class="primary" data-m="again">Repetir</button><button data-m="close">Cerrar</button></div>`;
      return;
    }
    const prevOther = r.other ? { max: r.other.max, fresh: true } : lastOf(c, S.testKey, other);
    const cmp = prevOther ? `<p>Lado ${DOC.SIDES[other]}: <b>${prevOther.max}°</b>${prevOther.fresh ? ' (en esta misma toma)' : ''} → diferencia <b>${prevOther.max - r.max > 0 ? '−' : '+'}${Math.abs(prevOther.max - r.max)}°</b> en el lado ${DOC.SIDES[S.side]}.</p>` : `<p class="mute">Mide también el lado ${DOC.SIDES[other]} para comparar: es la mejor referencia.</p>`;
    const ref = test.ref ? `<p class="mute">Referencia aproximada en una articulación sana: ~${test.ref}°. La cámara mide con ±10° de error.</p>` : '<p class="mute">La cámara mide con ±10° de error.</p>';
    box.innerHTML = `
      ${r.wrongSide ? `<p class="warn">Parece que se movió el lado ${DOC.SIDES[other]}, no el ${DOC.SIDES[S.side]}. Si es así, repite la prueba.</p>` : ''}
      <p class="mute">${esc(test.name)} · ${DOC.SIDES[S.side]}</p>
      <div class="bigang">${r.max}°</div>
      ${cmp}${ref}
      ${chart(r.series, r.marks, r.max, test.ref)}
      <h3>¿Dónde dolió?</h3>
      ${r.marks.length ? `<p class="mute">Toca cada marca para indicar si dolía ahí.</p><div class="chips" id="rMarks">${r.marks.map((m, i) => `<button class="chip ${m.pain ? 'on painc' : ''}" data-mk="${i}" aria-pressed="${m.pain}">${m.a}°${m.top ? ' · tope' : ''} · ${m.pain ? 'dolía' : 'sin dolor'}</button>`).join('')}</div>` : '<p class="mute">No hubo marcas. Si dolió en algún punto, repite y quédate quieto 2 segundos ahí.</p>'}
      <label class="lbl" for="rNote">Nota (opcional)</label>
      <textarea id="rNote" rows="2" placeholder="Ej: pinchazo al pasar los 90°, mejor al bajar"></textarea>
      ${S.snap ? `<img class="snap" alt="Captura en el máximo" src="${S.snap.toDataURL('image/jpeg', 0.8)}">` : ''}
      <div class="row sticky"><button class="primary" data-m="save">Guardar</button><button data-m="again">Repetir</button><button class="ghost" data-m="close">Descartar</button></div>`;
  }

  async function save() {
    const c = DOC.caseById(S.caseId), r = S.result;
    const m = { id: DOC.uid(), date: new Date().toISOString(), test: S.testKey, side: S.side, max: r.max, marks: r.marks, series: r.series, dur: r.dur, note: ($('#rNote').value || '').trim() };
    if (r.other) m.otherMax = r.other.max;
    if (S.snap) {
      const blob = await new Promise(ok => S.snap.toBlob(ok, 'image/jpeg', 0.8));
      if (blob) {
        const f = { id: DOC.uid(), name: `medicion-${S.testKey}-${S.side}-${m.date.slice(0, 10)}.jpg`, type: 'image/jpeg', size: blob.size, date: m.date, kind: 'medicion' };
        try { await DOC.blobs.put(f.id, blob); (c.files = c.files || []).push(f); m.snap = f.id; } catch {}
      }
    }
    (c.meds = c.meds || []).push(m);
    if (r.other && !lastOf(c, S.testKey, r.other.side)) {
      // la otra articulación también se movió en esta toma: queda guardada como referencia
      c.meds.push({ id: DOC.uid(), date: m.date, test: S.testKey, side: r.other.side, max: r.other.max, marks: [], series: [], dur: r.dur, note: 'Medido en la misma toma' });
    }
    c.updated = m.date; DOC.save();
    close();
    DOC.toast && DOC.toast(`Guardado: ${r.max}°`);
  }

  function close() {
    if (S) { S.running = false; stopCamera(); }
    S = null;
    const el = root(); el.hidden = true; el.innerHTML = ''; document.body.classList.remove('noscroll');
    DOC.render && DOC.render();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('#measure [data-m], #measure [data-mk]');
    if (!b || !S) return;
    if (b.dataset.mk != null) {
      const m = S.result.marks[+b.dataset.mk]; m.pain = !m.pain;
      b.classList.toggle('on', m.pain); b.classList.toggle('painc', m.pain); b.setAttribute('aria-pressed', m.pain);
      b.textContent = `${m.a}°${m.top ? ' · tope' : ''} · ${m.pain ? 'dolía' : 'sin dolor'}`;
      return;
    }
    const a = b.dataset.m;
    if (a === 'close') close();
    else if (a === 'start') start();
    else if (a === 'stop') stop(false);
    else if (a === 'pain') { const m = S.tracker && S.phase === 'rec' && S.tracker.manualMark(); if (m) { beep(1175, 180, 0.3); $('#mMsg').textContent = `Marcado en ${m.a}°`; renderMarks(); } }
    else if (a === 'save') save();
    else if (a === 'again') { const { caseId, testKey, side } = S; S.running = false; stopCamera(); open(caseId, testKey, side); }
  });

  // Si la app pasa a segundo plano (llamada, bloqueo, otra app), el iPhone corta la cámara:
  // se termina la prueba con lo medido hasta ahí para no quedar colgada.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !S || !S.running) return;
    if (S.phase === 'rec') stop(false); else close();
  });

  DOC.measure = { open, close, frame: (...a) => frame(...a), stop, get session() { return S; }, chart };
})();
