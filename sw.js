// Doctor · service worker: guarda la app (incluido el detector de pose, ~25 MB) para usarla sin conexión.
// La lista de archivos y la versión las escribe tools/version.py.
const assets=["./app.css?v=5eab3e03","./data.js?v=5f3b6b30","./store.js?v=c22eb627","./consult.js?v=4c2bb787","./progreso.js?v=845ba83d","./simple.js?v=70e92c19","./measure.js?v=997b605a","./app.js?v=2140e323","./","./index.html","./manifest.webmanifest","./pose.js","./doctor-180.png","./doctor-192.png","./doctor-512.png","./doctor-maskable-512.png","./pose_landmark_full.tflite","./pose_solution_packed_assets.data","./pose_solution_packed_assets_loader.js","./pose_solution_simd_wasm_bin.js","./pose_solution_simd_wasm_bin.wasm","./pose_solution_wasm_bin.js","./pose_solution_wasm_bin.wasm","./pose_web.binarypb","./fonts/inter-latin-400-normal.woff2","./fonts/inter-latin-500-normal.woff2","./fonts/inter-latin-600-normal.woff2","./fonts/outfit-latin-600-normal.woff2","./fonts/outfit-latin-700-normal.woff2"];
const CACHE='doctor-v10';
const urls=assets.map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  for(const url of urls){
    const r=await fetch(url,{cache:'reload',redirect:'error'});
    if(!r.ok||(!url.endsWith('/')&&!url.endsWith('.html')&&/text\/html/i.test(r.headers.get('Content-Type')||'')))throw Error('Falta '+url);
    await cache.put(url,r);
  }
  await self.skipWaiting();
})()));
// Borra las cachés de versiones anteriores.
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('doctor-v')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='check')e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const found=new Set((await cache.keys()).map(r=>r.url));
  e.ports[0].postMessage(urls.every(u=>found.has(u)));
})())});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  // Las rutas internas (#/caso/…) no llegan aquí; la página siempre es index.html.
  const key=e.request.mode==='navigate'&&u.origin===location.origin?new URL('./',self.registration.scope).href:e.request.url;
  if(urls.includes(key))e.respondWith(caches.open(CACHE).then(async c=>await c.match(key)||fetch(e.request)));
});
