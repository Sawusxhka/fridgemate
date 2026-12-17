const prefix="fm-"+self.registration.scope+"-",version=prefix+"1.1.0";
const assets=["./","index.html","styles.css","app.js","logic.js","reminders.js","scan.js","manifest.webmanifest","icon.svg","index.min.js","tesseract.min.js","worker.min.js","tesseract-core-lstm.wasm.js","eng.traineddata.gz"].map(f=>new URL(f,self.registration.scope).href);
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll(assets.map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  if(e.request.method==="GET"&&assets.includes(e.request.url))
    e.respondWith(caches.open(version).then(async c=>await c.match(e.request)||fetch(e.request)));
});

self.addEventListener("notificationclick",e=>{
  e.notification.close();
  e.waitUntil((async()=>{
    const url=self.registration.scope;
    for(const client of await self.clients.matchAll({type:"window",includeUncontrolled:true})){
      if(client.url.startsWith(url)){await client.focus();return;}
    }
    await self.clients.openWindow(url);
  })());
});
