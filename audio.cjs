const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 // A silent test buffer exercises decoding and dispatch without redistributing sounds.
 const pcm=Buffer.alloc(44+1600)
 pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8)
 pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22)
 pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34)
 pcm.write('data',36);pcm.writeUInt32LE(1600,40)
 const metadata={'item.crossbow.shoot':{sounds:[{name:'dummy',type:'event'}]},dummy:{sounds:['test']},'item.spyglass.use':{sounds:[{name:'test'}]}}
 await p.route('**/audio/**',r=>{
 const file=r.request().url().split('/').pop()
 if(file==='index')return r.fulfill({json:{'minecraft/sounds.json':'meta','minecraft/sounds/test.ogg':'clip'}})
 if(file==='meta')return r.fulfill({json:metadata})
 return r.fulfill({body:pcm})
 })
 await p.addInitScript(()=>{
  window.starts=0
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...a){window.starts++;return start.apply(this,a)}
 })
 await require('./fixture.cjs')(p)
 await p.waitForFunction(()=>document.querySelector('#sound').textContent.includes('켜짐'))
 await p.click('#play')
 await p.waitForFunction(()=>document.pointerLockElement!==null)
 await p.mouse.down({button:'right'})
 await p.waitForSelector('#scope',{state:'visible'})
 await p.mouse.click(320,210)
 assert.equal(await p.evaluate(()=>window.starts),2)
 assert.deepEqual(errors,[])
 console.log('Scoped and fired with fixture')
 }finally{await browser.close()}
})()
