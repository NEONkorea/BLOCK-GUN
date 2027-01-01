import {artwork} from './ui.js'
import * as T from 'three'
const V=(...a)=>new T.Vector3(...a)
const random=()=>Math.random()-.5
const dust=[0xbfa88f,0x99795e,0xd0bead,0x876853]
const smoke=[0xe6e0db,0xb8afae,0x918989]
const sparks=[0xffb11c,0xffef83,0xfffce1,0xff8337]
const stone=[0xb6a89d,0x877b79,0x746468,0xd0c8c0]
const brick=[0x993e30,0xcb7553,0x8c5343]
const wood=[0xa15a2e,0x64331d,0xd99858]
const hit=[0xff544b,0xcf252f,0xffdf9b,0xfffaf2]
export async function createEffects(scene,front){
 const maps={},sprites=[]
 const frames=Array.from({length:8},(_,i)=>'generic_'+(7-i))
 const billows=Array.from({length:12},(_,i)=>'big_smoke_'+i)
 await Promise.all([...frames,...billows,'flame','critical_hit','damage','stone','bricks','oak_planks','dirt','redstone_block'].map(async name=>{
  const map=new T.Texture(await artwork(name))
  map.needsUpdate=true
  map.colorSpace=T.SRGBColorSpace
  map.minFilter=map.magFilter=T.NearestFilter
  map.generateMipmaps=false
  maps[name]=map
 }))
 // The supplied stone_button model uses a 6 x 2 x 4 texel cuboid.
 const geometry=new T.BoxGeometry(6/16,2/16,4/16)
 const uv=geometry.attributes.uv
 const faces=[[6,14,10,16],[6,14,10,16],[5,10,11,6],[5,6,11,10],[5,14,11,16],[5,14,11,16]]
 for(let i=0;i<uv.count;i++){
  const [u,v,r,b]=faces[Math.floor(i/4)]
  uv.setXY(i,(u+(r-u)*uv.getX(i))/16,1-(b+(v-b)*uv.getY(i))/16)
 }
 const buttonMaterial=new T.MeshLambertMaterial({map:maps.stone})
 const buttons=[]
 function acquireButton(from,direction){
  let button=buttons.find(o=>!o.visible)
  if(!button){
   button=new T.Mesh(geometry,buttonMaterial)
   button.name='stone_button'
   buttons.push(button);scene.add(button)
  }
  button.visible=true
  button.position.copy(from)
  button.quaternion.setFromUnitVectors(V(0,1,0),direction)
  button.rotateX(.38)
  return button
 }
 // Terrain particles use a random 4 x 4 region of the struck block.
 for(const name of ['stone','bricks','oak_planks','dirt','redstone_block']){
  maps[name]=Array.from({length:16},(_,i)=>{
   const part=maps[name].clone()
   part.repeat.set(.25,.25);part.offset.set(i%4*.25,Math.floor(i/4)*.25)
   part.needsUpdate=true
   return part
  })
 }
 const textures=new Map([[dust,'dirt'],[stone,'stone'],[brick,'bricks'],[wood,'oak_planks'],[hit,'damage'],[sparks,'flame'],[smoke,'smoke']])
 let used=0
 function sprite(b){
  if(used>=420)return
  let o=sprites[used]
  if(!o){
   o=new T.Sprite(new T.SpriteMaterial({alphaTest:.05,depthWrite:false}))
   scene.add(o);sprites.push(o)
  }
  used++
  o.visible=true
  const ratio=b.left/b.life
  const mat=o.material
  const cloud=b.name==='smoke'||b.name==='soot'
  mat.map=cloud?maps[frames[Math.min(7,Math.floor((1-ratio)*8))]]:b.texture
  mat.opacity=Math.min(1,ratio*4)*(b.opacity??1)
  mat.color.setHex(b.name==='soot'?0x171518:b.name==='smoke'?0xa5a2a0:0xffffff)
  o.position.copy(b.p)
  o.scale.setScalar(b.size*(cloud?2.2+(1-ratio)*1.4:b.name==='damage'?2.15:1.65)*Math.min(1,ratio*3))
 }
 const particles=[],flights=[]
 const bloodLayer=document.getElementById('blood')
 const splashes=[]
 function hurt(damage){
  for(let i=0;i<12+damage;i++){
   const o=document.createElement('i')
   const angle=Math.random()*Math.PI*2
   const distance=25+Math.random()*28
   const x=Math.cos(angle)*distance,y=Math.sin(angle)*distance
   const size=(.5+Math.random()*1.55)+'vmin'
   Object.assign(o.style,{left:(50+x)+'%',top:(50+y)+'%',width:size,height:size,
    backgroundPosition:Math.random()*100+'% '+Math.random()*100+'%'})
   bloodLayer.append(o)
   splashes.push({o,x,y,age:0,duration:.42+Math.random()*.36})
  }
 }
 function updateBlood(dt){
  for(let i=splashes.length-1;i>=0;i--){
   const b=splashes[i]
   b.age+=dt
   const t=b.age/b.duration
   if(t>=1){b.o.remove();splashes.splice(i,1);continue}
   b.o.style.opacity=1-t*t
   b.o.style.transform='translate('+b.x*.26*t+'vw,'+(b.y*.23*t+10*t*t)+'vh) scale('+(1-.52*t)+')'
  }
 }
 const haze=[]
 let vent=0
 function recoilSmoke(dt,muzzle){
  vent-=dt
  if(muzzle&&vent<=0){
   vent=.022
   for(let j=0;j<2;j++){
    let o=haze.find(x=>!x.visible)
    if(!o){
     o=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,color:0xc7c6c2}))
     front.add(o);haze.push(o)
    }
    o.visible=true;o.position.copy(muzzle)
    o.userData={age:0,life:.38+Math.random()*.26,v:V(-.08+random()*.53,.16+Math.random()*.4,-.35+random()*.48)}
   }
  }
  for(const o of haze){
   if(!o.visible)continue
   const b=o.userData
   b.age+=dt
   const t=b.age/b.life
   if(t>=1){o.visible=false;continue}
   o.position.addScaledVector(b.v,dt)
   o.scale.setScalar(.055+.21*t)
   o.material.map=maps[frames[Math.floor(t*8)]]
   o.material.opacity=.36*(1-t)
  }
 }
 function pixel(position,velocity,palette,size,life,gravity=0,opacity=1){
  let name=typeof palette==='string'?palette:textures.get(palette)
  if(name==='damage'&&Math.random()<.7)name='critical_hit'
  const texture=Array.isArray(maps[name])?maps[name][Math.floor(Math.random()*16)]:maps[name]
  particles.push({p:position.clone(),v:velocity,name,texture,size,life,left:life,gravity,opacity})
 }
 function puff(p,palette,count,size,speed,life,gravity){
  for(let i=0;i<count;i++)pixel(p,V(random(),Math.random()*.77,random()).multiplyScalar(speed),palette,size*(.5+Math.random()),life*(.55+Math.random()*.7),gravity)
 }
 function step(p,landing=false){
  puff(p.clone().add(V(0,.09,0)),dust,landing?14:4,.078,landing?2.4:1.4,.42,4.5)
 }
 function shoot(from,to,material,damaged,local,scoped){
  const distance=from.distanceTo(to)
  const direction=to.clone().sub(from).normalize()
  const scale=local ? .035 : .13
  if(!local||!scoped){
   puff(from,sparks,25,scale,local?5.5:5,.135,2)
   puff(from,smoke,8,scale*.92,.85,.38,-.6)
  }
  const button=acquireButton(from,direction)
  flights.push({from,to,direction,distance,material,damaged,local,scoped,travel:0,button,next:.4,index:0})
 }
 function trail(f){
  while(f.next<=f.travel-(f.scoped?4:1.4)){
   const at=f.from.clone().addScaledVector(f.direction,f.next)
   const near=f.local?f.next:f.distance-f.next
   const scale=Math.min(1,Math.max(.08,near/(f.scoped?36:5)))
   if(near>1.2){
    const size=(f.scoped ? .045:.091)*scale
    const v=V(random()*.86,.18+Math.random()*.69,random()*.86)
    pixel(at,v,'soot',size,.33+Math.random()*.17,-.12,f.scoped ? .25:.75)
    if(f.index%2===0){
     pixel(at,V(random()*.32,.22,random()*.32),'flame',size*1.22,.15+Math.random()*.095,-.08,f.scoped ? .48 : 1)
    }
   }
   f.index++;f.next+=f.scoped ? 1.1 : .55
  }
 }
 function tick(dt,muzzle){
  used=0
  updateBlood(dt)
  recoilSmoke(dt,muzzle)
  for(let i=flights.length-1;i>=0;i--){
   const f=flights[i]
   f.travel=Math.min(f.distance,f.travel+dt*175)
   f.button.position.copy(f.from).addScaledVector(f.direction,f.travel)
   // Keep a close-up shot from covering the whole spyglass.
   const depth=f.local?f.travel:f.distance-f.travel
   f.button.scale.setScalar(Math.min(1,Math.max(.04,depth/(f.scoped?30:4))))
   trail(f)
   if(f.travel>=f.distance){
    f.button.visible=false
    flights.splice(i,1)
    if(!f.material&&!f.damaged)continue
    const point=f.to.clone().addScaledVector(f.direction,-.09)
    if(f.damaged){
     puff(point,'redstone_block',32,.086,5.6,.59,12)
     puff(point,hit,8,.09,3.8,.43,6)
     for(let n=0;n<10;n++){
      const v=V(random()*3,Math.random()*2,random()*3).addScaledVector(f.direction,-2)
      pixel(point,v,'redstone_block',.07,.45,8)
     }
    }else{
     const palette=/Brick|Clay/.test(f.material)?brick:/Wood|Oak|Spruce/.test(f.material)?wood:stone
     puff(point,palette,20,.086,4.7,.46,9)
     puff(point,smoke,10,.13,1.9,.48,-.5)
    }
   }
  }
  for(let i=particles.length-1;i>=0;i--){
   const b=particles[i]
   b.left-=dt
   if(b.left<=0){particles.splice(i,1);continue}
   b.v.y-=dt*b.gravity
   b.p.addScaledVector(b.v,dt)
   sprite(b)
  }
  for(let i=used;i<sprites.length;i++)sprites[i].visible=false
 }
 // Keep low rolling banks under the rising plumes so the ground never opens up.
 function makeSmoke(){
 const fog=new T.Group()
 fog.visible=false;scene.add(fog)
 const center=V()
 let radius=0,height=0
 const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,
  uniforms:{density:{value:0},time:{value:0}},
  vertexShader:'varying vec2 tc; void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   varying vec2 tc;
   uniform float density,time;
   void main(){
    vec2 p=floor(tc*vec2(74.,42.))*.12;
    float shade=.58+.03*sin(p.x+time)*cos(p.y*2.-time)+.045*tc.y;
    gl_FragColor=vec4(shade*.97,shade,shade*1.02,density);
   }`
 }))
 // Render before the separate held-item pass, keeping the player's hand readable.
 veil.name="smokeInterior";veil.frustumCulled=false;veil.renderOrder=1000;veil.visible=false;scene.add(veil)
 for(let i=0;i<144;i++){
  const low=i<48,core=i>=48&&i<84
  const puff=new T.Sprite(new T.SpriteMaterial({map:maps.big_smoke_0,depthWrite:false,transparent:true}))
  puff.userData={angle:i*2.39996,low,core,delay:(i%12)*.045+(low?0:.1),
   life:low?3.9+i%5*.36:3.1+i%7*.21,offset:(i*.41421356)%1,
   spread:core ? .16+(i%7)*.075:Math.sqrt(((i*23)%59+1)/60),
   size:2.85+(i%7)*.24,shade:.88+(i%9)*.023}
  fog.add(puff)
 }
 function smokescreen(base,age,eye){
  fog.visible=age>=0
  if(!fog.visible){radius=0;veil.visible=false;return}
  fog.position.copy(base)
  const fade=1-T.MathUtils.smoothstep(age,8.3,10)
  const spread=T.MathUtils.smoothstep(age,0,1.45)
  const rise=T.MathUtils.smoothstep(age,.05,1.7)
  radius=4.25*spread*fade
  height=2.55*rise*fade
  center.copy(base);center.y+=height*.74
  const inside=1-T.MathUtils.smoothstep(Math.hypot(
   (eye.x-center.x)/Math.max(radius,.01),(eye.y-center.y)/Math.max(height,.01),
   (eye.z-center.z)/Math.max(radius,.01)),.48,1.02)
  veil.visible=inside>0
  veil.material.uniforms.density.value=.985*inside*rise*fade
  veil.material.uniforms.time.value=age
  for(const o of fog.children){
   const b=o.userData
   const t=age-b.delay
   o.visible=t>0
   if(!o.visible)continue
   const phase=(t/b.life+b.offset)%1
   const grow=T.MathUtils.smoothstep(t,0,1.25)
   const angle=b.angle+.17*Math.sin(t*1.32+b.angle)
   const r=b.spread*(.09+grow*(b.low?3.65:3.18))*(.76+.28*phase)
   const y=b.low ? .12+phase*1.25:.18+phase*(b.core?4.1:5.25)
   o.position.set(Math.cos(angle)*r,.06+y*rise,Math.sin(angle)*r)
   const size=b.size*(.07+.93*grow)*(.85+.35*phase)*(.55+.45*fade)
   o.scale.set(size,b.low?size*.74:size,1)
   o.material.map=maps[billows[2+Math.floor(phase*5)]]
   const shade=(.225+.077*y)*b.shade
   o.material.color.setRGB(shade*.96,shade,shade*1.04)
   o.material.opacity=fade*(b.core ? .96:.81)*Math.min(1,t*5,phase*6,(1-phase)*5)
  }
 }
 return smokescreen
 }
 const smokescreen=makeSmoke(),remoteSmoke=makeSmoke()
 function clear(){
  smokescreen(null,-1);remoteSmoke(null,-1)
  for(const o of [...sprites,...buttons,...haze])o.visible=false
  bloodLayer.replaceChildren();splashes.length=0
  vent=flights.length=particles.length=0
 }
 return {step,shoot,tick,clear,hurt,smokescreen,remoteSmoke,blood:p=>puff(p,'redstone_block',18,.075,4,.45,10)}
}


