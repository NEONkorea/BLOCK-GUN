const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:1152,height:648}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/audio.js',r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('audio.js','utf8')+`
   window.verifySounds=()=>{
    const decoded=[...new Set(Object.values(bank).flat())]
    const levels=decoded.map(b=>b.getChannelData(0).reduce((max,v)=>Math.max(max,Math.abs(v)),0))
    const before=window.sources
    for(const id of Object.keys(events))playSound(id,.001,1,.5)
    return [decoded.length,Math.min(...levels),window.sources-before,Object.keys(events).length]
   }`}))
  await p.addInitScript(()=>{
   window.sources=0
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){window.sources++;return start.apply(this,args)}
  })
  await require('./fixture.cjs')(p)
  await p.click('#play')
  const [n,peak,count,events]=await p.evaluate(()=>window.verifySounds())
  console.log({n,peak,count,events})
  assert.equal(n,33);assert(peak>0);assert.equal(count,events);assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
