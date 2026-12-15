import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp, sourceFor } from '../server/app.mjs'

test('only approved sources and valid coordinates are accepted', () => {
 for (const query of [{}, {lat:'',lon:'0'}, {lat:'91',lon:'0'}, {lat:['8','9'],lon:'0'}, {lat:'NaN',lon:'0'}]) assert.equal(sourceFor('weather',query),null)
 assert.match(sourceFor('weather',{lat:'8.98',lon:'-79.51'})[0], /latitude=8.98/)
 assert.equal(sourceFor('__proto__'),null)
 assert.equal(sourceFor('https://example.com'),null)
 assert.equal(sourceFor('cities',{city:' '}),null)
 assert.match(sourceFor('cities',{city:'Panamá & test'})[0],/Panam%C3%A1%20%26%20test/)
})
test('deduplicates concurrent requests, preserves stale dates and expires old data', async () => {
 let calls=0, time=0, fail=false
 const app=createApp({now:()=>time,fetchSource:async()=>{calls++;await new Promise(resolve=>setTimeout(resolve,30));if(fail)throw Error('offline');return Response.json([{id:'bitcoin'}])}})
 const server=app.listen(0,'127.0.0.1');await once(server,'listening')
 const base=`http://127.0.0.1:${server.address().port}`
 try {
  const responses=await Promise.all([fetch(base+'/api/coins'),fetch(base+'/api/coins')]);assert.equal(calls,1)
  assert.equal(responses[0].headers.get('cache-control'),'no-store')
  assert.equal((await responses[0].json()).time,0)
  time=61000;fail=true;const stale=await fetch(base+'/api/coins').then(r=>r.json());assert.equal(stale.stale,true);assert.equal(stale.time,0)
  time=86400001;assert.equal((await fetch(base+'/api/coins')).status,503)
  const before=calls;assert.equal((await fetch(base+'/api/weather?lat=&lon=0')).status,400);assert.equal(calls,before)
 }finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})
