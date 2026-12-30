const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1152,height:648}})
p.on('pageerror',console.error)
await p.route('**/game.js',async r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('game.js','utf8')+`
window.testTerrain=()=>{
 renderer.setAnimationLoop(null)
 const results={}
 for(let x=-40.5;x<42;x++)for(let z=-30.5;z<30;z++){
  let h=floor(x,z),dest=floor(x+1,z),delta=Math.round((dest-h)*100)/100
  if(![.5,1,1.5,2].includes(delta)||h<3||h>10||results[delta])continue
  if(Math.abs(floor(x+2,z)-dest)>.01)continue
  let test=jump=>{
   round();player.set(x,Math.round(h*1000)/1000,z);yaw=-Math.PI/2
   keys.add('KeyW')
   for(let i=0;i<32;i++)movement(.01)
   let before=player.x,level=player.y,peak=level
   if(jump)jumpQueued=.1
   for(let i=0;i<80;i++){
    if(player.x>x+1.2)keys.clear()
    movement(.01);peak=Math.max(peak,player.y)
   }
   return {before,level,peak,end:player.toArray(),ground}
  }
  const walk=test(false),jump=test(true)
  results[delta]={x,z,h,dest,walk,jump}
 }
 return results
}
`}))
await require('./fixture.cjs')(p)
await p.click('#play')
await p.waitForTimeout(400)
const out=await p.evaluate(()=>testTerrain())
console.dir(out,{depth:10})
for(const [d,r] of Object.entries(out)){
 assert(Math.abs(r.walk.level-(d<=.6?r.dest:r.h))<.01)
 assert(Math.abs(r.jump.end[1]-(d<=1.26?r.dest:r.h))<.01)
}
assert(out[1]&&out[.5]&&out[2])
}finally{await browser.close()}
})()
