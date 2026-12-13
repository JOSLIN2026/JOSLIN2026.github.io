const prefix='skido-fieldbook:'+self.registration.scope+':';
const current=prefix+'2026-12-13-canopy-2';
const files=['./','./notebook.html','./canopy.js','./canopy.css','./index.html','./app.js','./scanner.js','./vision.js','./leaf-marks.js','./paddy-spots.js','./selected-spot.js','./data.js','./styles.css','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png','./assets/paddy.webp','./assets/paddy-field-2026-11-05.webp','./assets/paddy-leaves-2026-11-10.webp','./vendor/tf.min.js',...['watch','inspect','routine','unknown'].map(k=>'./assets/audio/'+k+'.mp3')];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(current);await cache.addAll(files.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})));await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==current)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;event.respondWith((async()=>{const cache=await caches.open(current);const hit=await cache.match(req,{ignoreSearch:true});if(hit)return hit;try{return await fetch(req);}catch(err){if(req.mode==='navigate')return await cache.match(new URL('./index.html',self.registration.scope));throw err;}})());});


