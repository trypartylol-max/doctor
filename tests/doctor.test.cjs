// Tests de Doctor en Chromium (tamaño iPhone). Sin cámara: la medición se alimenta con puntos sintéticos.
// Correr: npm test   (CHROMIUM_PATH=… si el Chromium de Playwright no está en su sitio por defecto)
// Capturas: SHOTS=/carpeta npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.data': 'application/octet-stream', '.tflite': 'application/octet-stream', '.binarypb': 'application/octet-stream' };
let server, base, browser;
const SHOTS = process.env.SHOTS;
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); };

before(async () => {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
});
after(async () => { await browser.close(); server.close(); });

async function newPage(t, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-ES', acceptDownloads: true, ...opts });
  t.after(() => ctx.close());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base + '?test=1');
  await page.waitForSelector('#app h1');
  return { page, errors };
}

async function createCase(page, region, side) {
  await page.click(`[data-nc-region="${region}"]`);
  await page.click(`[data-nc-side="${side}"]`);
  await page.click('[data-act=create]');
  await page.waitForSelector('[data-tab]');
}

async function tab(page, name) {
  // Todo cuelga de la pantalla de la zona ('diario'): se vuelve a ella y se entra desde ahí.
  await page.evaluate(() => { const p = location.hash.split('/'); location.hash = '#/caso/' + p[2]; });
  await page.waitForSelector('[data-tab=diario]');
  if (name !== 'diario') { await page.click(`.mas a[href$="/${name}"]`); await page.waitForSelector(`[data-tab=${name}]`); }
}

// Landmarks sintéticos: brazo derecho a "deg" grados de abducción; el izquierdo quieto abajo.
function armPose(deg, otherDeg = 8) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }));
  const put = (hip, sh, el, sx, ang, dir) => {
    const r = 0.22, a = ang * Math.PI / 180;
    lm[sh] = { x: sx, y: 0.35, visibility: 0.99 };
    lm[hip] = { x: sx, y: 0.65, visibility: 0.99 };
    lm[el] = { x: sx + dir * r * Math.sin(a), y: 0.35 + r * Math.cos(a), visibility: 0.99 };
  };
  put(24, 12, 14, 0.42, deg, -1);      // derecho de la persona
  put(23, 11, 13, 0.58, otherDeg, 1);  // izquierdo
  return lm;
}

test('inicio vacío, crear caso y guardar la historia', async t => {
  const { page, errors } = await newPage(t);
  assert.match(await page.textContent('.empty'), /Tu caso, ordenado/);
  assert.equal(await page.isDisabled('[data-act=create]'), true);
  await shot(page, '1-inicio');
  await createCase(page, 'hombro', 'D');
  assert.equal(await page.textContent('.top .t'), 'Hombro derecho');
  await page.click('[data-qc="inicio"][data-v="Caída o golpe"]');
  await page.click('[data-qc="zonas"][data-v="Costado del brazo, bajo el hombro"]');
  await page.click('[data-qc="sintomas"][data-v="Duele solo en un tramo al subir o bajar el brazo"]');
  await page.fill('[data-q="inicioTxt"]', 'Empezó después de entrenar');
  await page.locator('[data-q="dMov"]').fill('6');
  await page.waitForTimeout(400);
  await shot(page, '2-historia');
  await page.reload(); await page.waitForSelector('[data-tab]');
  assert.equal(await page.getAttribute('[data-qc="inicio"][data-v="Caída o golpe"]', 'aria-pressed'), 'true');
  assert.equal(await page.inputValue('[data-q="inicioTxt"]'), 'Empezó después de entrenar');
  assert.equal(await page.inputValue('[data-q="dMov"]'), '6');
  // Señal de alarma: aparece el aviso y la marca en el inicio
  await page.click('[data-qc="alarma"][data-v="Hormigueo o debilidad que va a más"]');
  assert.match(await page.textContent('.alarm'), /consulta pronto con un médico/);
  await page.click('[data-qc="alarma"][data-v="Hormigueo o debilidad que va a más"]');
  assert.equal(await page.locator('.alarm').count(), 0);
  // Sin desborde horizontal
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
});

test('medición con cámara: máximo, marca de dolor y fin automático', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'hombro', 'D');
  await tab(page, 'medir');
  await shot(page, '3-medir');
  await page.click('[data-meas="hombro_abd"][data-side="D"]');
  await page.waitForSelector('#measure .mintro');
  await shot(page, '4-medir-intro');
  await page.click('[data-m=start]');
  await page.waitForSelector('#measure .mlive:not([hidden])');
  // Guion: reposo → sube a 90 y se queda (dolor) → sube a 150 y se queda (tope) → baja → reposo
  const plan = [];
  const seg = (from, to, secs) => { const n = Math.round(secs * 30); for (let i = 0; i < n; i++) plan.push(from + (to - from) * i / n); };
  seg(10, 10, 0.5); seg(10, 90, 2); seg(90, 90, 2); seg(90, 150, 1.5); seg(150, 150, 2); seg(150, 10, 2); seg(10, 10, 3.2);
  const done = await page.evaluate(({ plan, frames }) => {
    for (let i = 0; i < plan.length; i++) {
      if (!DOC.measure.session || !DOC.measure.session.running) return i;
      DOC.measure.frame(i / 30, frames[i], 720, 720);
    }
    return -1;
  }, { plan, frames: plan.map(d => armPose(d)) });
  assert.ok(done > 0, 'la prueba debió terminar sola al volver al reposo');
  await page.waitForSelector('#measure .mres:not([hidden])');
  const big = +(await page.textContent('.bigang')).replace('°', '');
  assert.ok(big >= 146 && big <= 152, 'máximo ' + big);
  const marks = await page.locator('#rMarks .chip').allTextContents();
  assert.equal(marks.length, 2, marks.join(' | '));
  assert.match(marks[0], /^(8[89]|9[0-2])° · dolía$/);
  assert.match(marks[1], /tope · sin dolor$/);
  await page.fill('#rNote', 'pinchazo a media subida');
  await shot(page, '5-medir-resultado');
  await page.click('[data-m=save]');
  await page.waitForSelector('#measure', { state: 'hidden' });
  assert.match(await page.textContent('#toast'), /Guardado/);
  assert.match(await page.textContent('.test .sides'), new RegExp(big + '°'));
  // La captura del máximo queda en Archivos
  await tab(page, 'archivos');
  assert.match(await page.textContent('.files'), /medicion-hombro_abd-D/);
  // Y la consulta la incluye
  await tab(page, 'consultar');
  const pkg = await page.textContent('#pkg');
  assert.match(pkg, /# Mi caso: Hombro derecho/);
  assert.match(pkg, new RegExp(`máximo ${big}° · dolor en \\d+°`));
  assert.match(pkg, /nota: pinchazo a media subida/);
  assert.match(pkg, /## D · Resumen para el ortopedista\nEn hebreo y en español/);
  assert.match(pkg, /PLAN\n- Nombre del ejercicio \| series, repeticiones y cada cuánto\nFIN PLAN/);
  assert.deepEqual(errors, []);
});

test('archivos en el teléfono, respuesta guardada y copia de seguridad', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  assert.match(await page.textContent('.top .t'), /^Rodilla derecha$/);
  await tab(page, 'archivos');
  await page.setInputFiles('#fileIn', [{ name: 'resonancia-rodilla.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%prueba\n') }]);
  await page.waitForSelector('.files li');
  await page.reload(); await page.waitForSelector('.files li');
  assert.match(await page.textContent('.files'), /resonancia-rodilla\.pdf/);
  await shot(page, '6-archivos');
  await tab(page, 'diario');
  const zona = await page.evaluate(() => location.hash);
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForSelector('.voy');
  await page.click('.voy summary'); await page.click('[data-pain="7"]');
  await page.click('.voy summary'); await page.click('[data-pain="4"]'); // cambia el de hoy, no agrega otro
  assert.match(await page.textContent('.voy .est'), /4\/10/);
  assert.equal(await page.evaluate(() => DOC.data.cases[0].diary.length), 1);
  await page.waitForSelector('.cases');
  await page.evaluate(h => { location.hash = h; }, zona); await page.waitForSelector('.rows', { state: 'attached' });
  assert.match(await page.textContent('.rows'), /4\/10/);
  await tab(page, 'consultar');
  await page.fill('#cResp', 'Hipótesis de prueba. Plan: ejercicios 6 semanas.');
  await page.click('[data-act=saveresp]');
  assert.match(await page.textContent('#pkg'), /Tu respuesta anterior[\s\S]*ejercicios 6 semanas/);
  assert.match(await page.textContent('#pkg'), /Diario de dolor[\s\S]*4\/10/);
  await shot(page, '7-consultar');
  // Exportar → borrar todo → importar
  const n = await page.evaluate(async () => {
    const blob = await DOC.exportAll();
    await DOC.wipe();
    const empty = DOC.data.cases.length;
    await DOC.importAll(new File([blob], 'copia.json'));
    const c = DOC.data.cases[0], b = await DOC.blobs.get(c.files[0].id);
    return { empty, cases: DOC.data.cases.length, size: b && b.size };
  });
  assert.deepEqual(n, { empty: 0, cases: 1, size: 17 });
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-p=edad]');
  await page.fill('[data-p=trabajo]', 'oficina'); await page.waitForTimeout(400);
  await shot(page, '8-ajustes');
  await page.goto(base + '?test=1#/'); await page.waitForSelector('.cases');
  await shot(page, '9-inicio-con-caso');
  assert.deepEqual(errors, []);
});

test('otra zona: sin pruebas de cámara, consulta igual funciona', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'otra', '');
  await tab(page, 'medir');
  assert.match(await page.textContent('#tab'), /hombro y rodilla/);
  await tab(page, 'consultar');
  assert.match(await page.textContent('#pkg'), /Zona: Otra zona/);
  assert.deepEqual(errors, []);
});

test('el detector de pose carga desde la app (sin internet)', async t => {
  const { page, errors } = await newPage(t);
  const ok = await page.evaluate(() => new Promise((res) => {
    const s = document.createElement('script'); s.src = './pose.js';
    s.onload = async () => {
      try {
        const p = new Pose({ locateFile: f => new URL('./' + f, document.baseURI).href });
        p.setOptions({ modelComplexity: 1 });
        await p.initialize();
        const c = document.createElement('canvas'); c.width = 256; c.height = 256; c.getContext('2d').fillRect(0, 0, 256, 256);
        let got = false; p.onResults(() => { got = true; });
        await p.send({ image: c });
        res(got);
      } catch (e) { res('error: ' + e.message); }
    };
    s.onerror = () => res('no carga pose.js');
    document.body.appendChild(s);
  }));
  assert.equal(ok, true);
  assert.deepEqual(errors.filter(e => !/WebGL|GL_|gpu/i.test(e)), []);
});

test('ver archivos dentro de la app, guardado robusto y exportar copia', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  await tab(page, 'archivos');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('#fileIn', [
    { name: 'informe.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%prueba\n') },
    { name: 'papel.png', mimeType: 'image/png', buffer: png }
  ]);
  await page.waitForFunction(() => document.querySelectorAll('.files li').length === 2);
  // Se guardan los bytes, no el File; y un Blob guardado con el formato viejo se sigue leyendo.
  const st = await page.evaluate(async () => {
    const id = DOC.data.cases[0].files[0].id;
    const raw = await new Promise(ok => { const r = indexedDB.open('doctor', 1); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').get(id); q.onsuccess = () => ok(q.result); }; });
    await new Promise(ok => { const r = indexedDB.open('doctor', 1); r.onsuccess = () => { const tx = r.result.transaction('files', 'readwrite'); tx.objectStore('files').put(new Blob(['viejo'], { type: 'text/plain' }), 'viejo'); tx.oncomplete = ok; }; });
    const old = await DOC.blobs.get('viejo');
    return { buf: raw.buf instanceof ArrayBuffer, type: !!raw.type, old: old && old.size };
  });
  assert.deepEqual(st, { buf: true, type: true, old: 5 });
  // PDF: se abre dentro de la app, con botón para compartir y para cerrar
  await page.click('.files li:has-text("informe.pdf") [data-open]');
  await page.waitForSelector('#viewer:not([hidden]) iframe');
  assert.equal(await page.locator('#viewer [data-vshare]').count(), 1);
  await shot(page, '10-visor-pdf');
  await page.click('#viewer [data-vclose]');
  await page.waitForSelector('#viewer', { state: 'hidden' });
  // Foto: se abre y se cierra tocándola
  await page.click('.files li:has-text("papel.png") [data-open]');
  await page.waitForSelector('#viewer:not([hidden]) img');
  await page.click('#viewer img');
  await page.waitForSelector('#viewer', { state: 'hidden' });
  // Compartir archivos en Consultar (en Chromium de escritorio: se descargan)
  await tab(page, 'consultar');
  const [d1] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=share]')]);
  assert.match(d1.suggestedFilename(), /informe\.pdf|papel\.png/);
  // Exportar copia desde Ajustes
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-act=export]');
  const [d2] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  assert.match(d2.suggestedFilename(), /^doctor-copia-\d{4}-\d\d-\d\d\.json$/);
  const j = JSON.parse(fs.readFileSync(await d2.path(), 'utf8'));
  assert.equal(Object.keys(j.files).length, 2);
  assert.equal(await page.textContent('[data-act=export]'), 'Exportar copia');
  // Importar un archivo que no es copia: mensaje claro, en español
  await page.setInputFiles('#impIn', [{ name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('no es json') }]);
  await page.waitForFunction(() => /no es una copia de Doctor/.test(document.querySelector('#toast').textContent));
  assert.equal(await page.evaluate(() => DOC.data.cases.length), 1);
  assert.deepEqual(errors, []);
});

test('si la app pasa a segundo plano durante la medición, termina con lo medido', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'hombro', 'D');
  await tab(page, 'medir');
  await page.click('[data-meas="hombro_abd"][data-side="D"]');
  await page.click('[data-m=start]');
  await page.waitForSelector('#measure .mlive:not([hidden])');
  const plan = []; for (let i = 0; i < 90; i++) plan.push(10 + 110 * i / 90);
  await page.evaluate(({ frames }) => { frames.forEach((lm, i) => DOC.measure.frame(i / 30, lm, 720, 720)); }, { frames: plan.map(d => armPose(d)) });
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForSelector('#measure .mres:not([hidden])');
  const big = +(await page.textContent('.bigang')).replace('°', '');
  assert.ok(big >= 112 && big <= 120, 'máximo ' + big);
  assert.equal(await page.locator('#measure .snap').count(), 1);
  assert.deepEqual(errors, []);
});

test('en Safari del iPhone sin instalar, avisa que hay que instalarla', async t => {
  const { page, errors } = await newPage(t, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  assert.match(await page.textContent('.install'), /Añadir a pantalla de inicio/);
  await shot(page, '11-aviso-instalar');
  assert.deepEqual(errors, []);
});

async function pinDialog(page, a, b) {
  await page.waitForSelector('#pin:not([hidden]) form');
  await page.fill('#pin input[name=a]', a);
  if (b != null) await page.fill('#pin input[name=b]', b);
  await page.click('#pin [type=submit]');
}
const rawStore = page => page.evaluate(async () => {
  const ls = localStorage.getItem('doctor-v1');
  const recs = await new Promise(ok => { const r = indexedDB.open('doctor', 1); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').getAll(); q.onsuccess = () => ok(q.result); }; });
  return { ls, lock: !!localStorage.getItem('doctor-lock'), recs: recs.map(x => ({ enc: !!x.enc, buf: !!x.buf, txt: x.buf ? new TextDecoder().decode(x.buf) : new TextDecoder().decode(x.ct) })) };
});

test('PIN: cifra datos, archivos y copia; bloquea, cambia, se olvida y se quita', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  await page.fill('[data-q="dijeron"]', 'texto-secreto-del-medico');
  await tab(page, 'archivos');
  await page.setInputFiles('#fileIn', [{ name: 'informe.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%contenido-secreto\n') }]);
  await page.waitForSelector('.files li');
  // Activar
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-act=pinon]');
  await page.click('[data-act=pinon]');
  await pinDialog(page, '123', '123');
  assert.match(await page.textContent('#pin .status'), /Mínimo 6/);
  await page.fill('#pin input[name=a]', '246810'); await page.fill('#pin input[name=b]', '246811'); await page.click('#pin [type=submit]');
  assert.match(await page.textContent('#pin .status'), /No coinciden/);
  await page.fill('#pin input[name=b]', '246810'); await page.click('#pin [type=submit]');
  await page.waitForSelector('[data-act=locknow]');
  await page.evaluate(() => DOC.flush());
  let raw = await rawStore(page);
  assert.equal(raw.lock, true);
  assert.ok(JSON.parse(raw.ls).enc && !/secreto|Rodilla/.test(raw.ls), 'datos cifrados');
  assert.deepEqual(raw.recs.map(r => [r.enc, r.buf]), [[true, false]]);
  assert.ok(!raw.recs[0].txt.includes('contenido-secreto'), 'archivo cifrado');
  await shot(page, '12-ajustes-pin');
  // La copia va cifrada
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  const backup = fs.readFileSync(await d.path(), 'utf8');
  assert.ok(JSON.parse(backup).enc && !/secreto|Rodilla|PDF/.test(backup), 'copia cifrada');
  // Al volver a abrir: pide el PIN
  await page.reload(); await page.waitForSelector('#unlockF');
  assert.equal(await page.locator('.cases').count(), 0);
  await shot(page, '13-bloqueo');
  await page.fill('#pinIn', '000000'); await page.click('#unlockF [type=submit]');
  await page.waitForFunction(() => /incorrecto/.test(document.querySelector('#pinErr')?.textContent));
  await page.fill('#pinIn', '246810'); await page.click('#unlockF [type=submit]');
  await page.waitForSelector('[data-act=locknow]'); // vuelve a donde estaba (Ajustes)
  assert.equal(await page.evaluate(() => DOC.data.cases[0].q.dijeron), 'texto-secreto-del-medico');
  // Los archivos se leen descifrados
  assert.equal(await page.evaluate(async () => (await DOC.blobs.get(DOC.data.cases[0].files[0].id)).size), 28);
  // Cambiar el PIN
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-act=pinchange]');
  await page.click('[data-act=pinchange]');
  await pinDialog(page, '999999');
  await page.waitForFunction(() => /incorrecto/.test(document.querySelector('#pin .status')?.textContent));
  await page.fill('#pin input[name=a]', '246810'); await page.click('#pin [type=submit]');
  await page.waitForSelector('#pin input[name=b]');
  await page.fill('#pin input[name=a]', 'nuevo-pin-7'); await page.fill('#pin input[name=b]', 'nuevo-pin-7'); await page.click('#pin [type=submit]');
  await page.waitForFunction(() => /PIN cambiado/.test(document.querySelector('#toast').textContent));
  // Bloquear ahora → abre con el PIN nuevo, no con el viejo
  await page.click('[data-act=locknow]'); await page.waitForSelector('#unlockF');
  await page.fill('#pinIn', '246810'); await page.click('#unlockF [type=submit]');
  await page.waitForFunction(() => /incorrecto/.test(document.querySelector('#pinErr')?.textContent));
  await page.fill('#pinIn', 'nuevo-pin-7'); await page.click('#unlockF [type=submit]');
  await page.waitForSelector('[data-act=pinoff]');
  // Olvidé el PIN → borrar todo
  await page.click('[data-act=locknow]'); await page.waitForSelector('#unlockF');
  await page.click('details.card summary'); await page.click('[data-act=reset]');
  await page.waitForSelector('.empty');
  raw = await rawStore(page);
  assert.deepEqual([raw.ls, raw.lock, raw.recs.length], [null, false, 0]);
  // Importar la copia cifrada en un teléfono sin PIN: pide el PIN de la copia y se queda con él
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('#impIn');
  await page.setInputFiles('#impIn', [{ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(backup) }]);
  await pinDialog(page, '111111');
  await page.waitForFunction(() => /incorrecto/.test(document.querySelector('#pin .status')?.textContent));
  await page.fill('#pin input[name=a]', '246810'); await page.click('#pin [type=submit]');
  await page.waitForSelector('.cases');
  assert.equal(await page.evaluate(() => DOC.lock.enabled()), true);
  await page.evaluate(() => DOC.flush());
  raw = await rawStore(page);
  assert.ok(JSON.parse(raw.ls).enc && raw.recs.every(r => r.enc), 'lo importado queda cifrado');
  assert.match(await page.textContent('.cases'), /Rodilla derecha/);
  // Quitar el PIN: todo vuelve a estar sin cifrar y se sigue leyendo
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-act=pinoff]');
  await page.click('[data-act=pinoff]');
  await pinDialog(page, '246810');
  await page.waitForSelector('[data-act=pinon]');
  raw = await rawStore(page);
  assert.equal(raw.lock, false);
  assert.match(raw.ls, /texto-secreto-del-medico/);
  assert.deepEqual(raw.recs.map(r => [r.enc, r.buf, r.txt.includes('contenido-secreto')]), [[false, true, true]]);
  await page.reload(); await page.waitForSelector('[data-act=pinon]');
  assert.deepEqual(errors, []);
});


// Respuesta final de Claude con los cinco títulos y el bloque PLAN (como pide la consulta).
const RESPUESTA = `Gracias por las respuestas. Con todo esto:

## A · Qué puede estar afectado
1. **Hipótesis principal**: lesión de prueba en la cara interna.
- A favor: dolor al girar.
- En contra: sin bloqueo.

## B · Alternativas a la cirugía
- Fisioterapia guiada: 6–12 semanas. Evidencia sólida.
- Infiltración: alivio corto.

## C · Plan de ejercicios
Fase 1 (semanas 1–2): control del dolor.
PLAN
- Sentadilla a la pared | 3x10, una vez al día
- **Puente de glúteo** | 3x12, una vez al día
- Bici estática | 10 minutos, día por medio
FIN PLAN

## D · Resumen para el ortopedista
סיכום: כאב בברך ימין מאז אוגוסט.
Resumen: dolor en rodilla derecha desde agosto.

## E · Qué volver a medir
- Flexión de rodilla cada 2 semanas.`;

test('conclusiones de Claude y plan de ejercicios marcado cada día', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  await tab(page, 'diario');
  assert.match(await page.textContent('.plan'), /Armar un plan/);
  await tab(page, 'consultar');
  await page.fill('#cResp', RESPUESTA);
  await page.click('[data-act=saveresp]');
  await page.waitForSelector('.concl');
  // Conclusiones separadas en partes
  assert.match(await page.textContent('.concl .sec-A'), /Hipótesis principal: lesión de prueba/);
  assert.match(await page.textContent('.concl .sec-B'), /Fisioterapia guiada/);
  assert.equal(await page.locator('.concl .sec-D p[dir=auto]').count(), 2);
  assert.match(await page.textContent('.concl .sec-E'), /cada 2 semanas/);
  assert.equal(await page.locator('.concl .prose p', { hasText: /^FIN PLAN$/ }).count(), 0);
  await page.click('.concl .sec-D summary');
  await shot(page, '14-conclusiones');
  // El plan quedó en Diario
  await tab(page, 'diario');
  assert.equal(await page.locator('.pchk').count(), 3);
  assert.match(await page.textContent('.plan h3'), /0 de 3/);
  assert.match(await page.textContent('.pchk >> nth=1'), /Puente de glúteo3x12, una vez al día/);
  await page.click('.pchk >> nth=0'); await page.click('.pchk >> nth=1');
  assert.match(await page.textContent('.plan h3'), /2 de 3/);
  assert.equal(await page.locator('.wd.hoy.part').count(), 1);
  await page.click('.pchk >> nth=2');
  assert.equal(await page.locator('.wd.hoy.full').count(), 1);
  await page.click('.pchk >> nth=2'); // desmarcar
  assert.match(await page.textContent('.plan h3'), /2 de 3/);
  // Días anteriores: uno completo y uno con una parte → cumplimiento
  await page.evaluate(() => {
    const c = DOC.data.cases[0], ids = c.plan.items.map(i => i.id), k = n => DOC.dayKey(new Date(Date.now() - n * 864e5));
    c.plan.from = new Date(Date.now() - 3 * 864e5).toISOString();
    c.plan.log[k(1)] = ids.slice(); c.plan.log[k(2)] = ids.slice(0, 1);
    DOC.save(); DOC.render();
  });
  assert.match(await page.textContent('.plan'), /Últimos 4 días: completo 1, una parte 2, nada 1/);
  await shot(page, '15-plan');
  // Editar: cambiar la dosis, agregar uno y quitar otro
  await page.click('.pedit summary');
  await page.fill('[data-plandose] >> nth=0', '3x15, una vez al día');
  await page.click('[data-act=planadd]');
  await page.fill('[data-planname] >> nth=3', 'Estiramiento de isquios');
  await page.click('[data-plandel] >> nth=2');
  await page.waitForTimeout(400);
  const items = await page.evaluate(() => DOC.data.cases[0].plan.items.map(i => i.name + '|' + i.dose));
  assert.deepEqual(items, ['Sentadilla a la pared|3x15, una vez al día', 'Puente de glúteo|3x12, una vez al día', 'Estiramiento de isquios|']);
  // La consulta lleva el plan y el cumplimiento
  await tab(page, 'consultar');
  const pkg = await page.textContent('#pkg');
  assert.match(pkg, /## Plan de ejercicios que estoy haciendo[\s\S]*- Sentadilla a la pared — 3x15, una vez al día[\s\S]*Cumplimiento de los últimos 4 días/);
  // Una respuesta nueva con otro plan pregunta antes de reemplazar (el diálogo se acepta en los tests)
  await page.fill('#cResp', 'Sigue igual.\nPLAN\n- Caminar | 20 minutos\nFIN PLAN');
  await page.click('[data-act=saveresp]');
  await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => DOC.data.cases[0].plan.items.map(i => i.name)), ['Caminar']);
  // La respuesta vieja deja volver a su plan
  await page.click('details.card:has-text("Respuesta del") >> nth=1');
  await page.click('details.card[open] [data-useplan]');
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => DOC.data.cases[0].plan.items.length), 3);
  assert.deepEqual(errors, []);
});

test('pruebas sin cámara: un resultado por día, historial y consulta', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'hombro', 'D');
  await tab(page, 'medir');
  assert.equal(await page.locator('.prueba').count(), 8);
  await page.click('.prueba:has-text("Empujar hacia afuera") summary');
  assert.match(await page.textContent('.prueba:has-text("Empujar hacia afuera") ol'), /marco de una puerta/);
  await page.click('.prueba:has-text("Empujar hacia afuera") [data-v="Duele"]');
  await page.click('.prueba:has-text("Empujar hacia afuera") [data-v="Duele y está débil"]'); // cambia el de hoy
  await page.click('.prueba:has-text("Mano a la nuca") [data-v="Duele"]');
  await page.click('.prueba:has-text("Mano a la nuca") [data-v="Duele"]'); // tocar otra vez lo borra
  assert.equal(await page.locator('.prueba:has-text("Empujar hacia afuera") .chip.on').count(), 1);
  // Un resultado de otro día aparece como «Antes»
  await page.evaluate(() => { DOC.data.cases[0].pruebas.push({ id: 'x', key: 'rotext', res: 'Duele', date: new Date(Date.now() - 9 * 864e5).toISOString() }); DOC.save(); DOC.render(); });
  assert.match(await page.textContent('.prueba:has-text("Empujar hacia afuera")'), /Antes: Duele/);
  assert.deepEqual(await page.evaluate(() => DOC.data.cases[0].pruebas.map(p => p.key + ':' + p.res).sort()), ['rotext:Duele', 'rotext:Duele y está débil']);
  await shot(page, '16-pruebas');
  await tab(page, 'consultar');
  const pkg = await page.textContent('#pkg');
  assert.match(pkg, /## Pruebas sin cámara \(las hice yo solo, lado derecho\)\n- Empujar hacia afuera con el codo pegado: Duele y está débil \([^)]+\) · antes: Duele/);
  assert.ok(!/Mano a la nuca/.test(pkg));
  assert.deepEqual(errors, []);
});

test('evolución: gráficos de dolor y de rango en el tiempo', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  await tab(page, 'diario');
  assert.equal(await page.locator('.card:has(h3:text("Evolución"))').count(), 0);
  await page.evaluate(() => {
    const c = DOC.data.cases[0], d = n => new Date(Date.now() - n * 864e5).toISOString();
    c.diary = [[13, 6], [10, 6], [8, 5], [5, 4], [3, 3], [1, 3]].map(([n, p], i) => ({ id: 'd' + i, date: d(n), pain: p, note: '' }));
    c.meds = [[20, 'D', 95], [10, 'D', 108], [1, 'D', 117], [20, 'I', 135], [1, 'I', 136]].map(([n, s, m], i) => ({ id: 'm' + i, test: 'rodilla_flex', side: s, date: d(n), max: m, marks: [] }));
    DOC.save(); DOC.render();
  });
  assert.equal(await page.locator('svg.evo').count(), 2);
  const txt = await page.textContent('.card:has(h3:text("Evolución"))');
  assert.match(txt, /Promedio de los últimos 7 días: 3,3 · la semana anterior: 5,7/);
  assert.match(txt, /Lado derecho: de 95° a 117° \(\+22°\)/);
  assert.match(txt, /Diferencia con el otro lado hoy: 19°/);
  await page.locator('svg.evo >> nth=1').scrollIntoViewIfNeeded();
  await shot(page, '17-evolucion');
  assert.deepEqual(errors, []);
});

test('aviso de copia de seguridad: nunca, al día y vencida', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'hombro', 'D');
  await page.goto(base + '?test=1#/'); await page.waitForSelector('.cases');
  assert.ok(!/Todavía no tienes una copia/.test(await page.textContent('#app'))); // primero el PIN: un aviso a la vez
  await page.evaluate(async () => { await DOC.lock.enable('123456'); DOC.render(); });
  assert.match(await page.textContent('#app'), /Todavía no tienes una copia de seguridad/);
  await page.goto(base + '?test=1#/ajustes'); await page.waitForSelector('[data-act=export]');
  assert.match(await page.textContent('#app'), /Todavía no hiciste ninguna copia/);
  await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  await page.waitForFunction(() => /Última copia:/.test(document.querySelector('#app').textContent));
  await page.goto(base + '?test=1#/'); await page.waitForSelector('.cases');
  assert.ok(!/copia de seguridad|última copia/i.test(await page.textContent('#app')));
  await page.evaluate(() => { DOC.data.lastBackup = new Date(Date.now() - 20 * 864e5).toISOString(); DOC.save(); DOC.render(); });
  assert.match(await page.textContent('#app'), /Tu última copia es de hace 20 días/);
  assert.deepEqual(errors, []);
});

test('Face ID (passkey con PRF): activar, abrir, cambiar PIN y quitar', async t => {
  const { page, errors } = await newPage(t);
  // WebAuthn no acepta direcciones IP: esta prueba va por localhost, con un autenticador virtual con Face ID simulado.
  const local = base.replace('127.0.0.1', 'localhost');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable', { enableUI: false });
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true, hasPrf: true } });
  await page.goto(local + '?test=1'); await page.waitForSelector('#app h1');
  await createCase(page, 'hombro', 'D');
  await page.fill('[data-q="inicioTxt"]', 'dato-de-prueba'); await page.waitForTimeout(400);
  await page.goto(local + '?test=1#/ajustes'); await page.waitForSelector('[data-act=pinon]');
  assert.equal(await page.locator('[data-act=bioon]').count(), 0); // sin PIN no se ofrece
  await page.click('[data-act=pinon]');
  await pinDialog(page, '135790', '135790');
  await page.waitForSelector('[data-act=bioon]:not([hidden])');
  await page.click('[data-act=bioon]');
  await page.waitForSelector('[data-act=biooff]');
  assert.match(await page.textContent('.bio'), /Se abre con Face ID/);
  await shot(page, '18-faceid-ajustes');
  // La copia no lleva la passkey
  const backup = await page.evaluate(async () => JSON.parse(await (await DOC.exportAll()).text()));
  assert.ok(backup.enc && !backup.lock.bio);
  // Bloquear y abrir con Face ID
  await page.click('[data-act=locknow]'); await page.waitForSelector('[data-act=biounlock]');
  await shot(page, '19-bloqueo-faceid');
  await page.click('[data-act=biounlock]');
  await page.waitForSelector('[data-act=biooff]');
  assert.equal(await page.evaluate(() => DOC.data.cases[0].q.inicioTxt), 'dato-de-prueba');
  // Cambiar el PIN no quita Face ID
  await page.click('[data-act=pinchange]');
  await pinDialog(page, '135790');
  await page.waitForSelector('#pin input[name=b]');
  await page.fill('#pin input[name=a]', '246802'); await page.fill('#pin input[name=b]', '246802'); await page.click('#pin [type=submit]');
  await page.waitForFunction(() => /PIN cambiado/.test(document.querySelector('#toast').textContent));
  await page.reload(); await page.waitForSelector('[data-act=biounlock]');
  await page.click('[data-act=biounlock]'); await page.waitForSelector('[data-act=biooff]');
  // Quitar Face ID: vuelve a pedir solo el PIN
  await page.click('[data-act=biooff]'); await page.waitForSelector('[data-act=bioon]');
  await page.click('[data-act=locknow]'); await page.waitForSelector('#unlockF');
  assert.equal(await page.locator('[data-act=biounlock]').count(), 0);
  await page.fill('#pinIn', '246802'); await page.click('#unlockF [type=submit]');
  await page.waitForSelector('[data-act=pinoff]');
  assert.deepEqual(errors, []);
});

test('pantalla Hoy, tendencia y hoja para el médico en hebreo y español', async t => {
  const { page, errors } = await newPage(t);
  await createCase(page, 'rodilla', 'D');
  await page.evaluate(() => {
    const c = DOC.data.cases[0], d = n => new Date(Date.now() - n * 864e5).toISOString();
    c.diary = [[20, 6], [1, 3]].map(([n, p], i) => ({ id: 'd' + i, date: d(n), pain: p, note: '' }));
    c.brief = { sabe: 'Lo que se sabe.', paso: 'Pedir turno.', es: 'Resumen de prueba.', he: 'סיכום לבדיקה.', heName: 'ברך ימין', preg: { es: ['¿Pregunta uno?'], he: ['שאלה ראשונה?'] } };
    DOC.save(); location.hash = '#/';
  });
  await page.waitForSelector('.cases');
  assert.match(await page.textContent('#app'), /Pendiente\s*Pedir turno/);
  await page.click('.voy summary'); await page.click('[data-pain="2"]');
  assert.match(await page.textContent('.voy .est'), /2\/10 · Mejor/);
  await page.click('.voy summary'); await page.click('[data-pain="2"]'); // tocar otra vez lo borra
  // Los ejercicios de la zona se marcan desde Hoy
  await page.evaluate(() => { DOC.data.cases[0].plan = { items: [{ id: 'a', name: 'Puente', dose: '' }], from: new Date().toISOString(), log: {} }; DOC.save(); DOC.render(); });
  await page.click('.pchk'); assert.match(await page.textContent('#app'), /listo por hoy/);
  await page.click('[data-act=pasohecho]'); assert.ok(!/Pendiente/.test(await page.textContent('#app')));
  await page.click('.bar a[href="#/mas"]'); assert.match(await page.textContent('.case'), /Rodilla derecha\s*Mejor/);
  await page.click('a[href="#/medico"]');
  assert.equal(await page.getAttribute('.med > div', 'dir'), 'rtl');
  assert.match(await page.textContent('.med'), /ברך ימין[\s\S]*סיכום לבדיקה[\s\S]*3\/10[\s\S]*שאלה ראשונה/);
  await page.click('.med summary'); await page.fill('[data-mispreg]', '¿Puedo entrenar?\n'); await page.click('[data-lang=es]');
  await page.waitForFunction(() => /Resumen de prueba/.test(document.querySelector('.med').textContent));
  const txt = await page.evaluate(() => DOC.medicoText(DOC.data.cases, 'es'));
  assert.match(txt, /Resumen de prueba[\s\S]*1\. ¿Pregunta uno\?\n2\. ¿Puedo entrenar\?/);
  // Una respuesta nueva de Claude reemplaza al resumen inicial
  await page.evaluate(r => { DOC.data.cases[0].consults = [{ id: 'r', date: new Date().toISOString(), text: r }]; }, RESPUESTA);
  assert.match(await page.evaluate(() => DOC.medicoText(DOC.data.cases, 'he')), /כאב בברך ימין מאז אוגוסט/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
});
