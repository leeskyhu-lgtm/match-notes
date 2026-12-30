const name='match-notes-v1-'+self.registration.scope
const files=['./','app.js','install.js','app.webmanifest','192.png','512.png','report.json']
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files))))
self.addEventListener('fetch',e=>{
  if(!files.some(f=>new URL(f,self.registration.scope).href===e.request.url))return
  e.respondWith((async()=>{
    const cache=await caches.open(name)
    try{
      const r=await fetch(e.request,{cache:'no-store'})
      if(r.ok){
        if(e.request.url.endsWith('/report.json')){
          const data=await r.clone().json()
          if(!Array.isArray(data.predictions))throw Error()
        }
        await cache.put(e.request,r.clone()).catch(()=>{})
      }
      return r
    }catch{
      const saved=await cache.match(e.request)
      if(!saved)return Response.error()
      if(!e.request.url.endsWith('/report.json'))return saved
      const headers=new Headers(saved.headers)
      headers.set('X-Offline','1')
      return new Response(saved.body,{headers})
    }
  })())
})
