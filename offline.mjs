import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = [
  '/',
  ...readdirSync('dist', { recursive: true })
    .filter((file) => /\.(js|css|woff2|svg|webp)$/.test(file))
    .map((file) => '/' + file.replaceAll('\\', '/')),
]
const hash = createHash('sha256')
for (const file of files) hash.update(readFileSync(file === '/' ? 'dist/index.html' : 'dist' + file))
const build = hash.digest('hex').slice(0, 16)
writeFileSync(
  'dist/index.html',
  readFileSync('dist/index.html', 'utf8').replace(
    '<head>',
    `<head><meta name="bloq-build" content="${build}">`,
  ),
)
writeFileSync(
  'dist/offline.js',
  `const key='bloq-${build}'
const files=${JSON.stringify(files)}
self.oninstall=event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=event=>event.waitUntil((async()=>{
 let legacy=false
 for(const old of await caches.keys())if(old.startsWith('bloq-')&&old!==key){
  const stored=await caches.open(old)
  const previous=await stored.match('/')
  const outdatedArt=await stored.match('/quakes.webp') && !(await stored.keys()).some(request=>new URL(request.url).pathname.startsWith('/assets/seismic-fault-'))
  if(outdatedArt || (previous&&!(await previous.text()).includes('name="bloq-build"')))legacy=true
  await caches.delete(old)
 }
 await self.clients.claim()
 if(legacy)for(const client of await self.clients.matchAll({type:'window'})){
  if(new URL(client.url).pathname==='/')client.navigate(client.url).catch(()=>{})
 }
})())
self.onfetch=event=>{
 const url=new URL(event.request.url)
 if(url.origin!==location.origin||!files.includes(url.pathname)||event.request.method!=='GET')return
 if(event.request.mode==='navigate'){
  event.respondWith(fetch(event.request,{cache:'no-store'}).then(response=>response.ok?response:Promise.reject()).catch(()=>caches.match('/')))
  return
 }
 event.respondWith(caches.open(key).then(async cache=>(await cache.match(url.pathname))||fetch(event.request)))
}`,
)
