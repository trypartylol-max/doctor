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
  // Se guardan los bytes (ArrayBuffer), no el File/Blob: en iPhone un File guardado tal cual
  // puede dejar de leerse después ("WebKitBlobResource error"). get() acepta también el formato viejo.
  DOC.blobs = {
    put: async (id, blob) => {
      const rec = { type: blob.type || 'application/octet-stream', buf: await blob.arrayBuffer() };
      return tx('readwrite', s => s.put(rec, id));
    },
    get: id => tx('readonly', s => s.get(id)).then(v => v && v.buf ? new Blob([v.buf], { type: v.type }) : v),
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
    let j = null;
    try { j = JSON.parse(await file.text()); } catch {}
    if (!j || j.app !== 'doctor' || !j.data || !Array.isArray(j.data.cases)) throw new Error('Este archivo no es una copia de Doctor.');
    const old = DOC.data.cases.flatMap(c => (c.files || []).map(f => f.id));
    for (const [id, url] of Object.entries(j.files || {})) await DOC.blobs.put(id, await (await fetch(url)).blob());
    DOC.data = j.data;
    DOC.save();
    // Los archivos de antes que no vienen en la copia ya no tienen caso: se borran.
    for (const id of old) if (!(j.files || {})[id]) await DOC.blobs.del(id).catch(() => {});
  };
  DOC.wipe = async () => {
    for (const c of DOC.data.cases) for (const f of c.files || []) await DOC.blobs.del(f.id).catch(() => {});
    DOC.data = blank();
    DOC.save();
  };
})();
