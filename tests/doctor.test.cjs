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

async function newPage(t) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-ES' });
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
  await page.waitForSelector('.tabs');
}

async function tab(page, name) {
  await page.click(`.tabs a[href$="/${name}"]`);
  await page.waitForSelector(`.tabs a[href$="/${name}"][aria-selected=true]`);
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
  await page.reload(); await page.waitForSelector('.tabs');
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
  assert.match(pkg, /Resumen para el ortopedista en hebreo y en español/);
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
  await page.locator('#dPain').fill('4'); await page.fill('#dNote', 'subí escaleras');
  await page.click('[data-act=diary]');
  assert.match(await page.textContent('.rows'), /4\/10/);
  await tab(page, 'consultar');
  await page.fill('#cResp', 'Hipótesis de prueba. Plan: ejercicios 6 semanas.');
  await page.click('[data-act=saveresp]');
  assert.match(await page.textContent('#pkg'), /Tu respuesta anterior[\s\S]*ejercicios 6 semanas/);
  assert.match(await page.textContent('#pkg'), /Diario de dolor[\s\S]*4\/10 — subí escaleras/);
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
