const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1024,height:576}})
 p.on('pageerror',console.error)
 await p.route('**/game.js',async r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('game.js','utf8')+`
 window.deathTest=(action)=>{
  renderer.setAnimationLoop(null)
  if(action==='shot'||action==='final'){
   window.damage(0,20)
   for(let i=0;i<9;i++)tick(.1)
  }
  if(action==='fall'){player.y=-5;tick(.01)}
  if(action==='next')window.nextRound()
  draw()
  return {mode,hp,visible:!$('death').hidden,front:front.visible,losses}
 }
 `}))
 await require('./fixture.cjs')(p)
 await p.click('#play')
 await p.waitForFunction(()=>!!document.pointerLockElement)
 const sim=a=>p.evaluate(a=>deathTest(a),a)
 const shot=await sim('shot')
 assert(shot.visible&&!shot.front&&shot.hp===0)
 await p.waitForTimeout(250)
 await p.screenshot({path:'tests/death.jpg',quality:90})
 const next=await sim('next')
 assert(next.hp===20&&!next.visible&&next.front&&next.losses===1)
 assert((await sim('fall')).visible)
 assert.match(await p.innerText('#deathReason'),/세상/)
 await sim('next')
 await sim('final')
 const final=await sim('next')
 assert(final.visible&&final.mode==='over')
 await p.waitForTimeout(250)
 await p.screenshot({path:'tests/defeat.jpg',quality:90})
 await p.click('#resume')
 const retry=await sim('check')
 assert(retry.front&&!retry.visible&&retry.mode==='menu')
 console.log({shot,next,final,retry})
 }finally{await browser.close()}
})()
