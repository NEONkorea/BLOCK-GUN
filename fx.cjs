const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1024,height:576}})
 p.on('pageerror',console.error)
 await p.route('**/game.js',async r=>r.fulfill({contentType:'text/javascript',body:require('fs').readFileSync('game.js','utf8')+`
 window.testPose=action=>{
 renderer.setAnimationLoop(null)
 if(action==='fire'){round();tick(.016);draw();fire();tick(.025)}
 if(action==='scope'){round();peer.set(player.x,5,-19.5);remotePos.copy(peer);aim=true;for(let i=0;i<12;i++)tick(.02);pitch=Math.atan2(peer.y+1.57-camera.position.y,player.distanceTo(peer));yaw=Math.atan2(player.x-peer.x,player.z-peer.z);tick(.016);draw();fire();for(let i=0;i<17;i++)tick(.017)}
 if(action==='smoke'){for(let i=0;i<10;i++)tick(.017)}
 if(action==='blood'){for(let i=0;i<7;i++)tick(.017)}
 if(action==='hurt'){round();tick(.016);fx.hurt(10);tick(.05)}
 if(action==='run'){round();keys.add('KeyW');sprint=true;for(let i=0;i<30;i++)tick(.016)}
 draw()
 const button=scene.getObjectByName('stone_button')
 if(action==='fire'&&!button?.visible)throw Error('No projectile')
 if(action==='blood'&&button.visible)throw Error('Projectile survived impact')
 if(action==='hurt'&&document.querySelectorAll('#blood i').length!==22)throw Error('Missing blood')
 if(action==='run'&&document.querySelector('#blood i'))throw Error('Particles survived reset')
 return [fp.position.z,kick,enemy,run]
 }
`}))
 await require('./fixture.cjs')(p)
 await p.click('#play')
 await p.waitForTimeout(350)
 for(const name of ['fire','smoke','scope','blood','hurt','run']){
 console.log(name,await p.evaluate(n=>testPose(n),name))
 await p.screenshot({path:'tests/fx-'+name+'.jpg',quality:90})
 }
 }finally{await browser.close()}
})()


