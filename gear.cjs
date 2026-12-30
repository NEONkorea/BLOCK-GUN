const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1024,height:576}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/game.js',async r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('game.js','utf8')+`
 window.gearTest=(frames,action)=>{
  renderer.setAnimationLoop(null)
  if(action==='init'){round();player.set(-32.5,5,16);peer.set(-32.5,5,-26.5);yaw=0;hp=5;status()}
  if(action==='inside')player.z=dropped.position.z
  if(action==='back')player.z=23
  if(action==='wall'){round();player.set(-28.5,5,-4.5);yaw=-Math.PI/2;pitch=-.12;equip(2);dropSmoke()}
  if(action==='up'){round();player.set(-32.5,5,16);peer.set(-32.5,5,-26.5);yaw=0;pitch=.32;equip(2);dropSmoke()}
  if(action==='reset')round()
  for(let i=0;i<frames;i++)tick(.05)
  draw()
  return {inside:scene.getObjectByName('smokeInterior').visible,dx:dropped.position.x-player.x,hp,slot,hasApple,eating,hasSmoke,ammo,smokeAge,distance:player.z-dropped.position.z,level:dropped.position.y,recoil:camera.rotation.x-pitch}
 }
 `}))
 await require('./fixture.cjs')(p)
 await p.click('#play')
 await p.waitForFunction(()=>!!document.pointerLockElement)
 const tick=(n,a)=>p.evaluate(([n,a])=>gearTest(n,a),[n,a])
 const snap=name=>p.screenshot({path:'tests/gear-'+name+'.jpg',quality:92})
 const press=k=>p.keyboard.press(k)
 await tick(1,'init')
 await press('2')
 assert.equal((await tick(1)).slot,2)
 await snap('flint')
 await p.mouse.click(512,288)
 assert.equal((await tick(1)).ammo,5)
 await press('q')
 let s=await tick(5)
 assert(s.smokeAge<0&&s.level>6.8&&s.distance>2)
 await snap('flight')
 s=await tick(12)
 assert(s.distance>7&&s.distance<9&&s.smokeAge>=0)
 s=await tick(31)
 console.log(s)
 assert(!s.hasSmoke&&s.smokeAge>1.45&&s.level>4.95&&s.level<5.1)
 await snap('near')
 s=await tick(2)

 assert(!s.inside)
 assert((await tick(1,'inside')).inside)
 await snap('inside')
 assert(!(await tick(11,'back')).inside)
 await snap('cloud')
 await press('3')
 await tick(1)
 await snap('held-apple')
 await p.mouse.down({button:'right'})
 await tick(4)
 await snap('lift')
 await tick(24)
 await snap('bite')
 s=await tick(2)
 console.log(s)
 assert.equal(s.hp,5);assert(s.eating>3)
 await snap('apple')
 await p.mouse.up({button:'right'})
 s=await tick(5)
 assert.equal(s.hp,5);assert.equal(s.eating,0);assert(s.hasApple)
 await p.mouse.down({button:'right'})
 s=await tick(99);assert.equal(s.hp,5);assert(s.hasApple)
 s=await tick(1);assert.equal(s.hp,20);assert(!s.hasApple)
 await p.mouse.up({button:'right'})
 s=await tick(40)
 assert.equal(s.smokeAge,-1)
 await press('1')
 await p.mouse.click(512,288)
 s=await tick(1)
 console.log(s)
 assert(s.recoil>.14&&s.ammo===4)
 await snap('recoil')
 s=await tick(1,'reset')
 assert(s.hasApple&&s.hasSmoke&&s.slot===1)
 s=await tick(30,'up');console.log('up',s.distance);assert(s.distance>8.5&&s.smokeAge>=0)
 s=await tick(28,'wall');console.log('wall',s.dx,s.level);assert(s.smokeAge>=0&&s.dx<.5)
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()






