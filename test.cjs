const {chromium}=require('playwright')
;(async()=>{
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader','--no-sandbox']})
try{
const p=await browser.newPage({viewport:{width:1152,height:648}})
p.on('console',m=>console.log(m.text().slice(0,300)))
p.on('pageerror',console.error)
await require('./fixture.cjs')(p)
await p.waitForSelector('#play:enabled',{timeout:15000})
const snap=async name=>{await p.waitForTimeout(600);await p.screenshot({path:'tests/'+name+'.jpg',quality:86})}
await snap('menu')
await p.click('#play')
await snap('match')
await p.mouse.down({button:'right'})
await snap('scope')
}finally{await browser.close()}
})()

