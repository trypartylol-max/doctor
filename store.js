// Doctor · guardado local: datos en localStorage, archivos (PDF, fotos, capturas) en IndexedDB.
// Nada sale del teléfono.
(() => {
  const KEY = 'doctor-v1';
  const blank = () => ({ v: 1, profile: {}, cases: [] });

  DOC.data = (() => {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.cases)) return d; } catch {}
    return blank();
  })();

  DOC.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(DOC.data)); return true; }
    catch (e) { DOC.toast && DOC.toast('No pude guardar: el teléfono no tiene espacio.'); return false; }
  };

  DOC.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  DOC.caseById = id => DOC.data.cases.find(c => c.id === id);

  // Pide al navegador que no borre los datos si falta espacio.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------- IndexedDB para archivos ----------
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((ok, ko) => {
      const r = indexedDB.open('doctor', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(d => new Promise((ok, ko) => {
      const t = d.transaction('files', mode), s = t.objectStore('files');
      const req = fn(s);
      t.oncomplete = () => ok(req && req.result);
      t.onerror = () => ko(t.error);
      t.onabort = () => ko(t.error);
    }));
  }
  DOC.blobs = {
    put: (id, blob) => tx('readwrite', s => s.put(blob, id)),
    get: id => tx('readonly', s => s.get(id)),
    del: id => tx('readwrite', s => s.delete(id))
  };

  // ---------- copia de seguridad ----------
  const toB64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  DOC.exportAll = async () => {
    const files = {};
    for (const c of DOC.data.cases) for (const f of c.files || []) {
      const b = await DOC.blobs.get(f.id);
      if (b) files[f.id] = await toB64(b);
    }
    return new Blob([JSON.stringify({ app: 'doctor', exported: new Date().toISOString(), data: DOC.data, files })], { type: 'application/json' });
  };
  DOC.importAll = async file => {
    const j = JSON.parse(await file.text());
    if (j.app !== 'doctor' || !j.data || !Array.isArray(j.data.cases)) throw new Error('Este archivo no es una copia de Doctor.');
    for (const [id, url] of Object.entries(j.files || {})) await DOC.blobs.put(id, await (await fetch(url)).blob());
    DOC.data = j.data;
    DOC.save();
  };
  DOC.wipe = async () => {
    for (const c of DOC.data.cases) for (const f of c.files || []) await DOC.blobs.del(f.id).catch(() => {});
    DOC.data = blank();
    DOC.save();
  };
})();
