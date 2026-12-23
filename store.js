// Doctor · guardado local: datos en localStorage, archivos (PDF, fotos, capturas) en IndexedDB.
// Nada sale del teléfono.
//
// Cifrado con PIN (opcional, en Ajustes):
// - Una clave de datos AES-GCM de 256 bits, al azar, cifra los datos, cada archivo y las copias.
// - Esa clave se guarda envuelta (cifrada) con otra derivada del PIN (PBKDF2-SHA-256).
//   Cambiar el PIN solo vuelve a envolver la clave; no hay que recifrar todo.
// - Al abrir la app, la clave no existe en memoria hasta escribir el PIN.
// - Sin el PIN no hay forma de leer los datos.
(() => {
  const KEY = 'doctor-v1', LOCK = 'doctor-lock', ITER = 600000;
  const blank = () => ({ v: 1, profile: {}, cases: [] });

  // ---------- cripto ----------
  const te = new TextEncoder(), td = new TextDecoder(), S = () => crypto.subtle;
  const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const AES = 'AES-GCM';
  async function derive(pin, salt, iter) {
    const base = await S().importKey('raw', te.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return S().deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' }, base, { name: AES, length: 256 }, false, ['wrapKey', 'unwrapKey']);
  }
  async function wrap(k, wk) { const iv = rnd(12); return { iv: b64(iv), ct: b64(await S().wrapKey('raw', k, wk, { name: AES, iv })) }; }
  const unwrap = (w, wk) => S().unwrapKey('raw', unb64(w.ct), wk, { name: AES, iv: unb64(w.iv) }, { name: AES }, true, ['encrypt', 'decrypt']);
  async function encBuf(buf, k) { const iv = rnd(12); return { iv, ct: await S().encrypt({ name: AES, iv }, k, buf) }; }
  const decBuf = (r, k) => S().decrypt({ name: AES, iv: r.iv }, k, r.ct);
  async function encStr(s, k) { const r = await encBuf(te.encode(s), k); return { enc: 1, iv: b64(r.iv), ct: b64(r.ct) }; }
  async function decStr(r, k) { return td.decode(await S().decrypt({ name: AES, iv: unb64(r.iv) }, k, unb64(r.ct))); }
  // Abre la clave de datos con el PIN; null si el PIN no es.
  async function openKey(L, pin) { try { return await unwrap(L.wrap, await derive(pin, L.salt, L.iter)); } catch { return null; } }

  let key = null; // clave de datos, solo en memoria y solo mientras está desbloqueada
  const lockRec = () => { try { return JSON.parse(localStorage.getItem(LOCK)); } catch { return null; } };

  // ---------- datos ----------
  const readRaw = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  DOC.data = (() => { const d = readRaw(); return d && !d.enc && Array.isArray(d.cases) && !lockRec() ? d : blank(); })();

  let chain = Promise.resolve();
  const fail = () => DOC.toast && DOC.toast('No pude guardar: el teléfono no tiene espacio.');
  DOC.save = () => {
    if (lockRec()) {
      if (!key) return false; // bloqueada: DOC.data está vacío y no debe pisar lo guardado
      const json = JSON.stringify(DOC.data), k = key;
      chain = chain.then(async () => localStorage.setItem(KEY, JSON.stringify(await encStr(json, k)))).catch(fail);
      return true;
    }
    try { localStorage.setItem(KEY, JSON.stringify(DOC.data)); return true; } catch { fail(); return false; }
  };
  DOC.flush = () => chain;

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
  // puede dejar de leerse después ("WebKitBlobResource error"). Con PIN, los bytes van cifrados.
  // get() lee los tres formatos: Blob (viejo), {buf} y {enc}.
  const toRec = async (blob, k) => {
    const type = blob.type || 'application/octet-stream', buf = await blob.arrayBuffer();
    return k ? { enc: 1, type, ...(await encBuf(buf, k)) } : { type, buf };
  };
  const fromRec = async (v, k) => {
    if (!v) return v;
    if (v.enc) { if (!k) throw new Error('bloqueada'); return new Blob([await decBuf(v, k)], { type: v.type }); }
    return v.buf ? new Blob([v.buf], { type: v.type }) : v;
  };
  DOC.blobs = {
    put: async (id, blob) => { const rec = await toRec(blob, lockRec() ? key : null); return tx('readwrite', s => s.put(rec, id)); },
    get: id => tx('readonly', s => s.get(id)).then(v => fromRec(v, key)),
    del: id => tx('readwrite', s => s.delete(id)),
    clear: () => tx('readwrite', s => s.clear()),
    keys: () => tx('readonly', s => s.getAllKeys())
  };
  // Reescribe todos los archivos con la clave k (null = sin cifrar). Uno por uno: no carga todo en memoria.
  async function rewriteAll(from, to) {
    for (const id of await DOC.blobs.keys()) {
      const v = await tx('readonly', s => s.get(id));
      if (!v || (to ? v.enc : (!v.enc && v.buf))) continue; // ya está como debe
      const rec = await toRec(await fromRec(v, from), to);
      await tx('readwrite', s => s.put(rec, id));
    }
  }

  // ---------- bloqueo ----------
  // Con la clave de datos ya abierta (por PIN o Face ID), lee los datos.
  async function openWith(k) {
    const d = readRaw();
    let data = blank();
    if (d && d.enc) data = JSON.parse(await decStr(d, k));
    else if (d && Array.isArray(d.cases)) data = d; // se cortó a mitad de activar el PIN
    key = k; DOC.data = data;
    if (!(d && d.enc)) DOC.save();
  }
  DOC.lock = {
    enabled: () => !!lockRec(),
    locked: () => !!lockRec() && !key,
    // Comprueba el PIN sin cambiar nada.
    check: async pin => { const L = lockRec(); return !!(L && await openKey(L, pin)); },
    unlock: async pin => {
      const L = lockRec(); if (!L) return true;
      const k = await openKey(L, pin); if (!k) return false;
      await openWith(k);
      return true;
    },
    lockNow: async () => { await chain; key = null; DOC.data = blank(); },
    // Activar: primero se guarda el candado (así nada queda cifrado sin forma de abrirlo), luego datos y archivos.
    enable: async pin => {
      const k = await S().generateKey({ name: AES, length: 256 }, true, ['encrypt', 'decrypt']);
      const salt = b64(rnd(16));
      localStorage.setItem(LOCK, JSON.stringify({ v: 1, salt, iter: ITER, wrap: await wrap(k, await derive(pin, salt, ITER)) }));
      key = k; DOC.save(); await chain;
      await rewriteAll(null, k);
    },
    // Cambiar: solo se vuelve a envolver la misma clave con el PIN nuevo.
    change: async pin => {
      if (!key) throw new Error('bloqueada');
      const salt = b64(rnd(16)), L = lockRec();
      Object.assign(L, { salt, iter: ITER, wrap: await wrap(key, await derive(pin, salt, ITER)) }); // Face ID se conserva
      localStorage.setItem(LOCK, JSON.stringify(L));
    },
    // Quitar: primero se descifra todo; el candado se borra al final.
    disable: async () => {
      if (!key) throw new Error('bloqueada');
      await chain; await rewriteAll(key, null);
      localStorage.setItem(KEY, JSON.stringify(DOC.data));
      localStorage.removeItem(LOCK); key = null;
    },
    // Olvidé el PIN / borrar todo: sin vuelta atrás.
    reset: async () => {
      await chain.catch(() => {});
      await DOC.blobs.clear().catch(() => {});
      localStorage.removeItem(KEY); localStorage.removeItem(LOCK);
      key = null; DOC.data = blank();
    }
  };

  // ---------- Face ID (passkey con PRF) ----------
  // Una passkey del iPhone (Face ID) entrega un secreto (extensión PRF) que solo sale tras verificar la cara.
  // De ese secreto sale otra llave que envuelve la misma clave de datos. El PIN sigue sirviendo.
  const b64url = buf => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function bioKey(secret) {
    const base = await S().importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return S().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('doctor'), info: te.encode('desbloqueo') }, base, { name: AES, length: 256 }, false, ['wrapKey', 'unwrapKey']);
  }
  async function prfGet(id, salt) {
    const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: salt } } } } });
    const r = a && a.getClientExtensionResults().prf;
    if (!r || !r.results || !r.results.first) throw new Error('noprf');
    return r.results.first;
  }
  async function saveBio(id, salt, secret) {
    const L = lockRec(); if (!L || !key) throw new Error('bloqueada');
    L.bio = { id: b64(id), salt: b64(salt), wrap: await wrap(key, await bioKey(secret)) };
    delete L.bioPending;
    localStorage.setItem(LOCK, JSON.stringify(L));
  }
  const setLock = f => { const L = lockRec(); if (L) { f(L); localStorage.setItem(LOCK, JSON.stringify(L)); } };
  DOC.bio = {
    supported: async () => {
      if (!window.PublicKeyCredential || !navigator.credentials) return false;
      try {
        if (PublicKeyCredential.getClientCapabilities) { const cap = await PublicKeyCredential.getClientCapabilities(); if (cap['extension:prf'] === false) return false; }
        return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      } catch { return false; }
    },
    enabled: () => !!(lockRec() || {}).bio,
    pending: () => !!(lockRec() || {}).bioPending,
    // 'ok' si quedó listo; 'pending' si Safari pide un segundo toque para leer el secreto.
    enable: async () => {
      if (!key) throw new Error('bloqueada');
      const salt = rnd(32);
      const cred = await navigator.credentials.create({ publicKey: {
        rp: { name: 'Doctor' }, user: { id: rnd(16), name: 'Doctor', displayName: 'Doctor' }, challenge: rnd(32),
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
        timeout: 60000, extensions: { prf: { eval: { first: salt } } } } });
      const r = cred.getClientExtensionResults().prf;
      if (!r || r.enabled === false) throw new Error('noprf');
      if (r.results && r.results.first) { await saveBio(cred.rawId, salt, r.results.first); return 'ok'; }
      setLock(L => { L.bioPending = { id: b64(cred.rawId), salt: b64(salt) }; });
      try { await DOC.bio.finish(); return 'ok'; }
      catch (e) { if (e && e.message === 'noprf') { setLock(L => { delete L.bioPending; }); throw e; } return 'pending'; }
    },
    finish: async () => {
      const L = lockRec(), p = L && L.bioPending; if (!p) return;
      try { await saveBio(unb64(p.id), unb64(p.salt), await prfGet(unb64(p.id), unb64(p.salt))); }
      catch (e) { if (e && e.message === 'noprf') setLock(L2 => { delete L2.bioPending; }); throw e; }
    },
    unlock: async () => {
      const L = lockRec(); if (!L || !L.bio) return false;
      const secret = await prfGet(unb64(L.bio.id), unb64(L.bio.salt));
      let k = null;
      try { k = await unwrap(L.bio.wrap, await bioKey(secret)); } catch { return false; }
      await openWith(k);
      return true;
    },
    disable: () => {
      const L = lockRec(), id = L && L.bio && L.bio.id;
      setLock(L2 => { delete L2.bio; delete L2.bioPending; });
      // Avisa al iPhone que esa passkey ya no sirve (si lo permite), para que no quede en Contraseñas.
      try { if (id && PublicKeyCredential.signalUnknownCredential) PublicKeyCredential.signalUnknownCredential({ rpId: location.hostname, credentialId: b64url(unb64(id)) }).catch(() => {}); } catch {}
    }
  };

  // ---------- copia de seguridad ----------
  const toB64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  // Con PIN, la copia va cifrada con la misma clave y lleva el candado: se abre con el PIN de ese momento.
  DOC.exportAll = async () => {
    const files = {};
    for (const c of DOC.data.cases) for (const f of c.files || []) {
      const b = await DOC.blobs.get(f.id);
      if (b) files[f.id] = await toB64(b);
    }
    const exported = new Date().toISOString(), L = lockRec();
    const body = L && key
      ? { app: 'doctor', exported, lock: { v: L.v, salt: L.salt, iter: L.iter, wrap: L.wrap }, ...(await encStr(JSON.stringify({ data: DOC.data, files }), key)) }
      : { app: 'doctor', exported, data: DOC.data, files };
    return new Blob([JSON.stringify(body)], { type: 'application/json' });
  };
  // askPin(): pide el PIN de una copia cifrada (lo pone la interfaz). Devuelve el PIN o null.
  DOC.importAll = async (file, askPin) => {
    let j = null;
    try { j = JSON.parse(await file.text()); } catch {}
    if (!j || j.app !== 'doctor') throw new Error('Este archivo no es una copia de Doctor.');
    const exported = j.exported;
    if (j.enc) {
      const L = lockRec(), jl = j.lock;
      if (!jl || !jl.wrap) throw new Error('La copia está dañada.');
      let k = L && key && L.salt === jl.salt && L.wrap.ct === jl.wrap.ct ? key : null, wrong = false;
      while (!k) {
        const pin = askPin ? await askPin(wrong) : null;
        if (pin == null) throw new Error(wrong ? 'PIN incorrecto.' : 'Importación cancelada.');
        k = await openKey(jl, pin); wrong = !k;
      }
      let inner = null;
      try { inner = JSON.parse(await decStr(j, k)); } catch { throw new Error('La copia está dañada.'); }
      // Si este teléfono no tenía PIN, se queda con el de la copia: los datos no quedan sin cifrar.
      if (!L) { localStorage.setItem(LOCK, JSON.stringify(jl)); key = k; }
      j = { app: 'doctor', data: inner.data, files: inner.files };
    }
    if (!j.data || !Array.isArray(j.data.cases)) throw new Error('Este archivo no es una copia de Doctor.');
    const old = await DOC.blobs.keys().catch(() => []);
    for (const [id, url] of Object.entries(j.files || {})) await DOC.blobs.put(id, await (await fetch(url)).blob());
    DOC.data = j.data;
    if (exported) DOC.data.lastBackup = exported; // esa copia existe: cuenta como la última
    DOC.save(); await chain;
    // Los archivos de antes que no vienen en la copia ya no tienen caso: se borran.
    for (const id of old) if (!(j.files || {})[id]) await DOC.blobs.del(id).catch(() => {});
  };
  DOC.wipe = () => DOC.lock.reset();
})();
