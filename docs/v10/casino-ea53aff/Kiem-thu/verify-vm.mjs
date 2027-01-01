import {bayServer} from '../../../../dist/vm/server/vm.js'
import {catFace} from '../../../../dist/vm/src/cafe/cards.js'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const root=new URL('../../../../dist/vm/client',import.meta.url).pathname
const origin='https://bay.test'
const invite='BAYTESTA1234'
const app=bayServer({origin,invite,secret:randomBytes(32).toString('hex'),root,database:':memory:'})
app.server.listen(0,'127.0.0.1')
await once(app.server, 'listening')
const base='http://127.0.0.1:'+app.server.address().port
const cookies=[]
const post=async (url,body,cookie='')=>fetch(base+url,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body})
try{
 for(let i=0;i<7;i++){
  const res=await post('/api/join',invite)
  assert.equal(res.status,204)
  cookies.push(res.headers.get('set-cookie').split(';')[0])
 }
 assert.equal(new Set(cookies).size,7)
 const headers={cookie:cookies[0]}
 const html=await(await fetch(base+'/',{headers})).text()
 const js=html.match(/\/assets\/main-[-\w]+\.js/)[0]
 const bundle=await(await fetch(base+js,{headers})).text()
 assert(bundle.includes('Ăn gian nói dối') && bundle.includes('Mèo nổ'))
 console.log('Production client',js, '7 sessions')
 async function play(floor,n,game){
  const table=5
  const ids=new Map()
  async function call(i,type='sync',opts={},error=false){
   const res=await post('/api/cafe',JSON.stringify({pose:{pet:i},floor,table,game,type,stake:10,...opts}),cookies[i])
   assert.equal(res.status,200)
   const s=await res.json()
   ids.set(s.id,i)
   if(error)assert(s.error)
   else assert(!s.error,s.error)
   const t=s.tables[table]
   if(t){
    assert(!('deck' in t) && !('loose' in t))
    for(const p of t.seats)assert.equal('hand' in p,s.id===p.id)
    if(s.id!==t.turn)assert(!('peek' in t) && !('oracle' in t))
    for (const p of t.seats)assert(!('liveWire' in p))
   }
   return t
  }
  await call(0,'sit')
  await call(0,'create')
  for(let i=1;i<n;i++)await call(i,'join')
  let t=await call(0,'start')
  assert.equal(t.seats.length,n)
  assert.equal(t.turn,t.host)
  assert.equal(t.phase,'play')
  await call(6,'join',{},true)
  if(game==='bluff'){
   const cards=t.seats[0].hand.slice(0,3)
   t=await call(0,'play',{cards,stamp:t.stamp})
   const q=ids.get(t.turn)
   for(let i=0;i<=6;i++){
    const v=await call(i)
    assert.deepEqual(v.pile,[-1,-1,-1])
    assert.deepEqual(v.event.cards,[-1,-1,-1])
   }
   t=await call(q,'challenge',{stamp:t.stamp})
   assert.equal(t.stage,'wire')
   assert.deepEqual((await call(6)).pile,cards)
   const cutId=ids.get(t.turn)
   const stamp=t.stamp
   await call(cutId,'cut',{stamp,wire:1},true)
   await pause(3550)
   t=await call(cutId)
   assert([0,1,2].includes(t.event.wire))
   assert.equal(t.stage,'pause')
   await call(cutId,'cut',{stamp,wire:2},true)
   console.log('4 player bluff, hidden cards, challenge, server-only random wire, duplicate cut rejected')
   return
  }
  assert.equal(t.bombs,5)
  assert.equal(t.stock,33)
  let draws=0,peeks=0,shields=0,magnets=0
  while(t.phase==='play' && draws<=70) {
   const i=ids.get(t.turn)
   t=await call(i)
   if(t.phase==='end')break
   const p=t.seats.find(p=>p.id===t.turn)

   if(t.stage==='pause'){
    await pause(t.event.kind==='boom'?2800:1600)
    continue
   }
   if(t.stage==='fuse'){
    if(p.hand.some(c=>catFace(c).key==='defuse')){
      t=await call(i,'defuse',{stamp:t.stamp})
      assert.equal(t.event.kind,'defuse')
      assert.equal(t.stage,'bury')
      const stamp=t.stamp,position=[1,t.stock+1,0][shields%3]
      assert.equal((await call(i)).stamp,stamp)
      await call((i+1)%6,'bury',{stamp,position},true)
      t=await call(i,'bury',{stamp,position})
      assert.equal(t.stage,'play')
      assert.equal(t.event.kind,'buried')
      await call(i,'bury',{stamp,position},true)
      assert(!('position' in (await call(6)).event))
      shields++
    }else{
      await call(i,'defuse',{stamp:t.stamp},true)
      await pause(3750)
    }
    continue
   }
   const magnet=p.hand.find(c=>catFace(c).key==='steal')
   const other=t.seats.find(q=>!q.out && q.id!==p.id && q.count)
   if(!magnets && magnet!=null && other){
    t=await call(i,'play',{stamp:t.stamp,cards:[magnet],target:other.id})
    assert.equal(t.stage,'give')
    assert.equal(t.turn,other.id)
    const giver=ids.get(other.id)
    const card=(await call(giver)).seats.find(q=>q.id===other.id).hand[0]
    t=await call(giver,'give',{stamp:t.stamp,card})
    assert.equal(t.turn,p.id)
    assert.equal(t.stage,'play')
    assert(!('cards' in (await call(6)).event))
    t=await call(i)
    assert(t.seats.find(q=>q.id===p.id).hand.includes(card))
    magnets++
   }
   const oracle=p.hand.find(c=>catFace(c).key==='oracle')
   if(oracle!=null){
    t=await call(i,'play',{stamp:t.stamp,cards:[oracle]})
    assert(t.oracle>=1 && t.oracle<=t.stock)
    await call(6)
   }
   const inspect=p.hand.find(c=>catFace(c)?.key==='peek')
   if(inspect!=null){
    t=await call(i,'play',{stamp:t.stamp,cards:[inspect]})
    assert.equal(t.peek.length,Math.min(t.stock,3))
    for(let j=0;j<=6;j++) if(i!==j)assert.equal((await call(j)).peek,undefined)
    peeks++
   }
   const expected=t.peek?.[0]
   t=await call(i,'draw',{stamp:t.stamp})
   if(expected!=null)assert.equal(catFace(expected).key==='bomb',t.stage==='fuse')
   draws++
  }
  assert.equal(t.phase,'end')
  assert.equal(t.seats.filter(p=>!p.out).length,1)
  assert.equal(t.seats.reduce((s,p)=>s+p.coins,0),3000)
  assert.equal((await call(6)).phase,'end')
  console.log('6 player cats', {draws,peeks,shields,magnets},'5 eliminated, hidden peeks + private bomb placement, chips settled')
 }
 await play(1,4,'bluff')
 await play(2,6,'cats')
}finally{await app.close()}
