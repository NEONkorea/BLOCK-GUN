const {chromium}=require('playwright')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1152,height:648}})
p.on('pageerror',console.error);p.on('console',m=>console.log(m.text()))
await p.route('**/game.js',async r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('game.js','utf8')+`
window.probe=()=>{
 const result=[]
 renderer.setAnimationLoop(null)
 for(const [left,right,near] of [[-50,-39,38],[32,50,36]]){
  for(let x=left+.5;x<right;x++)for(let z=near+.5;z<50;z++){
   if(Math.abs(floor(x,z)-5)>.001||surfaceAt(V(x,5,z),5,5)?.lo.y!==5)throw Error('uneven paving '+x+','+z)
  }
 }
 for(const side of [1,-1]){
  wins=side===1?0:1;losses=0
  round()
  if(player.x*side>-43||player.z*side<35||peer.x*side<43||peer.z*side>-35)throw Error('diagonal spawn')
  for(const pos of [player,peer]){
   if(pos.y!==5||Math.abs(floor(pos.x,pos.z)-pos.y)>.001)throw Error('unsupported spawn')
  }
 }
 wins=0
 round(); tick(.016)
 const cone=()=>{
  const axis=camera.getWorldDirection(V())
  let max=0,mean=0
  for(let i=0;i<4000;i++){
   const degrees=T.MathUtils.radToDeg(axis.angleTo(shotDirection()))
   mean+=degrees/4000;max=Math.max(max,degrees)
  }
  return {mean,max}
 }
 for(const [state,angle] of [['idle',7.5],['walking',10.5],['sprint',13],['air',15],['scope',0]]){
  if(state==='walking')velocity.x=4.317
  if(state==='sprint')sprint=true
  if(state==='air')ground=false
  if(state==='scope')zoom=1
  const stats=cone()
  console.log(state,stats.max.toFixed(2),stats.mean.toFixed(2))
  if(stats.max>angle+.001||stats.max<angle*.97||stats.mean<angle*.6)throw Error(state)
 }
 round();tick(.02);camera.lookAt(0,30,0);fire();fire()
 if(ammo!==4)throw Error('cycle')
 for(let i=0;i<18;i++)tick(.1)
 fire();if(ammo!==4)throw Error('early cycle')
 tick(.11);fire();if(ammo!==3)throw Error('cycle did not release')
 for(const y of [1.6,1.04,.32]){
 wins=0;round();peer.set(player.x,5,0);remotePos.copy(peer);aim=true;zoom=1;tick(.02);actor.updateMatrixWorld(true);camera.lookAt(peer.clone().add(V(0,y,0)));fire()
 result.push([y,enemy,player.toArray(),peer.toArray()])
 }
 wins=0;round();tick(.02)
 camera.lookAt(0,30,0)
 for(let i=0;i<6;i++){cool=0;fire()}
 result.push(ammo)
 onkeydown({code:'KeyR',preventDefault(){}})

 for(let i=0;i<10;i++)tick(.1)
 draw()
 window.check=()=>{
 for(let i=0;i<36;i++)tick(.1)
 let after=ammo
 keys.add('KeyW')
 for(let i=0;i<10;i++)tick(.1)
 let walked=player.toArray()
 keys.clear();keys.add('Space')
 for(let i=0;i<3;i++)tick(.1)
 let jumped=player.y
 keys.clear()
 for(let i=0;i<10;i++)tick(.1)
 return {after,walked,jumped,hp,mode}
 }
 return result
}
`}))
await require('./fixture.cjs')(p)
await p.click('#play')
await p.waitForTimeout(350)
const assert=require('node:assert/strict');const hits=await p.evaluate(()=>probe());assert.deepEqual(hits.slice(0,3).map(a=>a[1]),[0,10,15]);assert.equal(hits[3],0)
await p.screenshot({path:'tests/reload.jpg'})
const out=await p.evaluate(()=>check());assert.equal(out.after,5);assert.ok(out.jumped>6);assert.ok(out.walked[2]<43);console.log(out)
}finally{await browser.close()}
})()


