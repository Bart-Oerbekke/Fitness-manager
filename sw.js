const CACHE="fitness-manager-shell-v48";
// Production build fills this with content hashes for the local illustrations.
const MEDIA_SHA256={};
const ASSETS=["./index.html","./src/style.css","./src/app.mjs","./src/analysis.mjs","./src/sync-data.mjs","./src/sync-client.mjs","./src/private-coach.mjs","./src/coach-chat.mjs","./src/coach-sync.mjs","./src/coach-view.mjs","./src/foundation.mjs","./src/iphone-ux.mjs","./src/core.mjs","./src/library.mjs","./src/storage.mjs","./manifest.webmanifest","./icon.svg","./src/exercise-details.mjs","./LICENSES.md","./media/exercises/LICENSE.md","./media/exercises/bench-dips-1.png","./media/exercises/bench-dips-2.png","./media/exercises/push-ups-1.png","./media/exercises/push-ups-2.png","./media/exercises/bench-press-2.png","./media/exercises/bench-press-1.png","./media/exercises/incline-bench-press-2.png","./media/exercises/incline-bench-press-1.png","./media/exercises/pull-ups-1.png","./media/exercises/pull-ups-2.png","./media/exercises/leg-press-1.png","./media/exercises/leg-press-2.png","./media/exercises/seated-leg-curl-1.png","./media/exercises/seated-leg-curl-2.png","./media/exercises/side-plank-1.png","./media/exercises/barbell-good-mornings-1.png","./media/exercises/barbell-good-mornings-2.png","./media/exercises/barbell-squat-1.png","./media/exercises/barbell-squat-2.png","./media/exercises/lying-leg-curl-machine-1.png","./media/exercises/lying-leg-curl-machine-2.png","./media/exercises/dumbbell-incline-bench-press-1.png","./media/exercises/dumbbell-incline-bench-press-2.png","./media/exercises/lateral-dumbbell-raises-2.png","./media/exercises/lateral-dumbbell-raises-1.png","./media/exercises/front-squat-with-barbell-1.png","./media/exercises/front-squat-with-barbell-2.png","./media/exercises/leg-extensions-1.png","./media/exercises/leg-extensions-2.png","./media/exercises/arnold-press-1.png","./media/exercises/arnold-press-2.png","./media/exercises/crunches-1.png","./media/exercises/crunches-2.png","./media/exercises/biceps-curl-with-dumbbell-1.png","./media/exercises/biceps-curl-with-dumbbell-2.png","./media/exercises/bicep-hammer-curl-with-dumbbell-1.png","./media/exercises/bicep-hammer-curl-with-dumbbell-2.png","./media/exercises/bridging-1.png","./media/exercises/bridging-2.png","./media/exercises/close-grip-barbell-bench-press-2.png","./media/exercises/close-grip-barbell-bench-press-1.png","./media/exercises/seated-cable-rows-2.png","./media/exercises/seated-cable-rows-1.png","./media/exercises/dumbbell-shoulder-press-1.png","./media/exercises/dumbbell-shoulder-press-2.png","./media/exercises/romanian-dead-lift-1.png","./media/exercises/romanian-dead-lift-2.png","./media/exercises/triceps-pushdown-with-cable-1.png","./media/exercises/triceps-pushdown-with-cable-2.png","./media/exercises/rear-lunges-with-dumbbell-1.png","./media/exercises/rear-lunges-with-dumbbell-2.png","./media/exercises/walking-lunges-1.png","./media/exercises/walking-lunges-2.png","./media/exercises/step-ups-with-dumbbells-1.png","./media/exercises/step-ups-with-dumbbells-2.png","./media/exercises/chin-ups-1.png","./media/exercises/chin-ups-2.png","./media/exercises/body-row-2.png","./media/exercises/body-row-1.png","./media/exercises/butterfly-machine-1.png","./media/exercises/butterfly-machine-2.png","./media/exercises/chest-dips-1.png","./media/exercises/chest-dips-2.png","./media/exercises/front-dumbbell-raise-1.png","./media/exercises/front-dumbbell-raise-2.png","./media/exercises/front-cable-raises-1.png","./media/exercises/front-cable-raises-2.png","./media/exercises/seated-shoulder-press-machine-1.png","./media/exercises/seated-shoulder-press-machine-2.png","./media/exercises/bicep-curls-with-barbell-1.png","./media/exercises/bicep-curls-with-barbell-2.png","./media/exercises/standing-biceps-curl-with-cable-1.png","./media/exercises/standing-biceps-curl-with-cable-2.png","./media/exercises/preacher-curl-with-machine-1.png","./media/exercises/preacher-curl-with-machine-2.png","./media/exercises/triceps-extensions-using-machine-1.png","./media/exercises/triceps-extensions-using-machine-2.png","./media/exercises/straight-arm-push-down-1.png","./media/exercises/straight-arm-push-down-2.png","./media/exercises/machine-bench-press-1.png","./media/exercises/machine-bench-press-2.png","./media/exercises/side-bend-with-dumbbell-1.png","./media/exercises/side-bend-with-dumbbell-2.png"];
async function copyUnchangedMedia(target,request,asset,previousCaches){
 const expected=MEDIA_SHA256[asset];if(!expected)return false;
 try{
  for(const old of previousCaches){
   const response=await old.match(request);if(!response?.ok)continue;
   const digest=await crypto.subtle.digest("SHA-256",await response.clone().arrayBuffer());
   const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
   if(hex===expected){await target.put(request,response);return true}
  }
 }catch{} // Cache corruption/read/quota errors fall back to a normal fetch.
 return false;
}
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 try{
  const names=(await caches.keys()).filter(k=>k.startsWith("fitness-manager-shell-")&&k!==CACHE);
  const old=await Promise.all(names.map(k=>caches.open(k)));
  // Bound requests, hash-check reused illustrations, and always fetch changed
  // images and current code. Never cache or reuse API responses.
  for(let i=0;i<ASSETS.length;i+=6){
   const batch=ASSETS.slice(i,i+6).map(a=>({a,request:new Request(a,{cache:"reload"})}));
   const reused=await Promise.all(batch.map(({a,request})=>copyUnchangedMedia(c,request,a,old)));
   const missing=batch.filter((_,j)=>!reused[j]).map(x=>x.request);
   if(missing.length)await c.addAll(missing);
  }
 }catch(e){await caches.delete(CACHE);throw e}
})()));
// Do not skip waiting: keep existing clients on their coherent shell until closed.
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("fitness-manager-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||new URL(e.request.url).origin!==self.location.origin)return;
  const u=new URL(e.request.url),root=new URL(self.registration.scope);
  if(e.request.mode==="navigate"&&(u.pathname===root.pathname||u.pathname===new URL("index.html",root).pathname)){
    e.respondWith(caches.open(CACHE).then(c=>c.match("./index.html")).then(r=>r||fetch(e.request)));return;
  }
  if(!ASSETS.some(a=>new URL(a,root).pathname===u.pathname))return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});

// Explicit activation only when the requesting app is the sole open window in scope.
// The page has already frozen input and flushed its IndexedDB queue.
self.addEventListener("message",e=>{
 if(e.data?.type!=="FM_ACTIVATE"||!e.ports[0])return;
 const port=e.ports[0];
 e.waitUntil((async()=>{
  try{
   const windows=(await self.clients.matchAll({type:"window",includeUncontrolled:true})).filter(c=>c.url.startsWith(self.registration.scope));
   if(windows.length!==1||windows[0].id!==e.source?.id){port.postMessage({ok:false,reason:"Sluit andere Fitness Manager-vensters en probeer opnieuw."});return}
   port.postMessage({ok:true});await self.skipWaiting();
  }catch{port.postMessage({ok:false,reason:"Bijwerken mislukt. Probeer opnieuw."})}
 })());
});
