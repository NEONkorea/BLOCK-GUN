import {lobby,leave,send} from './lobby.js'
import {wake,playSound,stepSound} from './audio.js'
import {createEffects} from './effects.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {acceleratedRaycast,computeBoundsTree} from './node_modules/three-mesh-bvh/build/index.module.js'
const $=id=>document.getElementById(id),V=(...args)=>new T.Vector3(...args),pi=Math.PI
import {drawStats,showSlot,artwork} from './ui.js'
const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
renderer.autoClear=false
const scene=new T.Scene(),front=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.035,240),view=new T.PerspectiveCamera(42,1,.01,40)
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(innerWidth,innerHeight)
 for(let c of [camera,view]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix()}
}
onresize=resize;resize()
// The temple is static, so a single sun shadow pass covers every round.
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
renderer.domElement.addEventListener('webglcontextrestored',()=>{renderer.shadowMap.needsUpdate=true;dirty=true})
scene.background=new T.Color(0xd9eaff)
scene.fog=new T.FogExp2(0xdbe5f2,.009)
const daylight=new T.DirectionalLight(0xffe2b5,2.45)
daylight.position.set(76,83,-32)
daylight.castShadow=true
const shadow=daylight.shadow
shadow.mapSize.set(2048,2048)
Object.assign(shadow.camera,{left:-72,right:72,top:72,bottom:-72,near:5,far:205})
shadow.camera.updateProjectionMatrix()
shadow.bias=-.00023;shadow.normalBias=.039;shadow.radius=1.55
scene.add(daylight,new T.HemisphereLight(0xdcecff,0xdec7bd,1.58))
const sky=new T.Mesh(new T.SphereGeometry(182,40,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{sunDir:{value:daylight.position.clone().normalize()}},
 vertexShader:`
 varying vec3 dir;
 void main(){
  dir=position;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 }`,
 fragmentShader:`
 varying vec3 dir;
 uniform vec3 sunDir;
 void main(){
  vec3 d=normalize(dir);
  float h=clamp(d.y,0.,1.);
  vec3 skyColor=mix(vec3(.76,.862,.98),vec3(.14,.46,.92),smoothstep(0.,.49,h));
  skyColor=mix(skyColor,vec3(.052,.22,.58),smoothstep(.45,1.,h));
  float toward=max(dot(d,sunDir),0.);
  skyColor+=vec3(1.,.79,.44)*(.13*pow(toward,5.)+.62*pow(toward,64.));
  vec3 axis=normalize(cross(vec3(0.,1.,0.),sunDir));
  vec2 p=abs(vec2(dot(d,axis),dot(d,cross(axis,sunDir))));
  if(toward>.96)skyColor=mix(skyColor,vec3(1.,.98,.86),1.-smoothstep(.041,.043,max(p.x,p.y)));
  gl_FragColor=vec4(skyColor,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}))
sky.frustumCulled=false;sky.renderOrder=-100
scene.add(sky)
const weaponSun=new T.DirectionalLight(0xffe5c6,2)
weaponSun.position.set(-5,9,6)
front.add(weaponSun,new T.HemisphereLight(0xecf6ff,0xb7b1cd,1.8))
const rim=new T.DirectionalLight(0xc6a1ff,4)
rim.position.set(4,3,-6);front.add(rim)
const loader=new GLTFLoader()
const [map,skin,rifle,bowModel]=await Promise.all(['old_temple_site_in_nepal','steve_rig','amethyst_rifle','minecraft_crossbow'].map(async f=>{
 const root=(await loader.loadAsync(f+'.glb')).scene
 root.traverse(o=>{if(o.isMesh){
 let m=o.material
 m.map.magFilter=T.NearestFilter;m.map.minFilter=T.NearestMipmapLinearFilter
 m.map.anisotropy=4;m.metalness=0;m.roughness=1
 }})
 return root
}))
const surfaces=[]
map.scale.setScalar(30);scene.add(map);map.updateMatrixWorld(true)
map.traverse(o=>{if(o.isMesh){
 o.receiveShadow=true
 o.castShadow=!/Glass|Stationary_Water|Grass$|Wall_Banner/.test(o.material.name)
 if(o.material.emissiveMap)o.material.emissiveIntensity=.54
 if(['Grass','Wall_Banner','Flower_Pot'].includes(o.material.name))return
 o.geometry.computeBoundsTree=computeBoundsTree;o.geometry.computeBoundsTree();o.raycast=acceleratedRaycast
 surfaces.push(o)
}})
// Pave the two recessed grass lots flush with the original streets.
const paving=['Stone','Stone_Bricks','Double_Stone_Slab','Cobblestone']
 .map(name=>surfaces.find(mesh=>mesh.material.name===name))
function paveCorner(left,right,near,far){
 const positions=[],uv=[]
 function tile(x,y,z,dx,dz,vertical=false){
  const atlas=paving[Math.abs(x*73+z*31+x*z+y)%paving.length].geometry.attributes.uv
  for(const i of [0,1,2,0,2,3]){
   const u=+(i===1||i===2),v=+(i>=2)
   positions.push(x+dx*u,y+(vertical?v:0),z+dz*u-(vertical?0:v))
   uv.push(atlas.getX(i),atlas.getY(i))
  }
 }
 for(let x=left;x<right;x++){
  for(let z=near+1;z<=far;z++)tile(x,5,z,1,0)
  for(let y=2;y<5;y++)tile(x,y,far,1,0,true)
 }
 for(let z=near;z<far;z++)for(let y=2;y<5;y++){
  if(left===-50)tile(left,y,z,0,1,true)
  else tile(right,y,z+1,0,-1,true)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.computeVertexNormals()
 const patch=new T.Mesh(geo,paving[0].material)
 patch.receiveShadow=true
 scene.add(patch);surfaces.push(patch)
}
paveCorner(-50,-39,38,50)
paveCorner(32,50,36,50)
const ray=new T.Raycaster()
ray.firstHitOnly=true
function cast(p,d,far=160){
 ray.set(p,d);ray.far=far
 return ray.intersectObjects(surfaces,false)[0]
}
const down=V(0,-1,0)
function floor(x,z,y=36){return cast(V(x,y,z),down,50)?.point.y??-100}

function box(parent,size,pos,color){
 let o=new T.Mesh(new T.BoxGeometry(...size),new T.MeshStandardMaterial({color}))
 parent.add(o);o.position.set(...pos);return o
}
function weapon(){
 let w=new T.Group(),model=rifle.clone()
 model.position.set(0,-.56,-.5)
 for(let n of [31,33])model.getObjectByName('Object_'+n).visible=false
 w.add(model)
 w.userData.mag=box(w,[.17,.27,.105],[.465,-.18,0],0x39304f)
 box(w.userData.mag,[.18,.05,.12],[0,-.095,0],0xb06bfa)
 w.userData.bolt=box(w,[.07,.055,.13],[.16,.01,.095],0x8352ca)
 return w
}
const actor=new T.Group(),parts=[],targets=[]
skin.traverse(o=>{
 if(!o.isMesh)return
 let i=(Number(o.name.split('_')[1])-32)/2
 let joint=new T.Group(),mesh=new T.Mesh(o.geometry,o.material.clone())
 let pivot=[V(0,-4,.5),V(0,-4,-.5),V(0,-1.5,-1.5),V(),V(0,-1.5,1.5),V(0,-2.5,0)][i]
 mesh.position.copy(pivot).negate()
 joint.position.copy(pivot).add(V(0,7,0)).multiplyScalar(.225)
 joint.scale.setScalar(.225);joint.add(mesh);actor.add(joint);parts[i]=joint
 mesh.receiveShadow=true;mesh.userData.damage=[5,5,10,20,10,10][i];targets.push(mesh)
})
parts[2].rotation.z=1.53;parts[4].rotation.z=1.43
parts[2].rotation.y=-.76;parts[4].rotation.y=.2
const contact=new T.Mesh(new T.PlaneGeometry(1.28,.95),new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 vertexShader:'varying vec2 tc; void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 tc; void main(){float a=1.-smoothstep(.08,.49,length(tc-.5));gl_FragColor=vec4(.05,.037,.09,.38*a);}'
}))
contact.rotation.x=-pi/2;contact.position.y=.014;actor.add(contact)
const held=weapon();held.position.set(.39,1.32,.19);held.scale.setScalar(.88);actor.add(held)
// Render the equipped GLB once, with transparent padding, for the loadout and hotbar.
function rifleIcon(){
 const preview=new T.Scene(),cam=new T.OrthographicCamera(-.98,.98,.98,-.98,.01,10)
 const gun=weapon()
 gun.rotation.set(.16,-.16,.67)
 gun.position.copy(new T.Box3().setFromObject(gun).getCenter(V())).negate()
 cam.position.z=4
 preview.add(gun,new T.HemisphereLight(0xffffff,0xffebce,2.3),weaponSun.clone())
 const size=96,target=new T.WebGLRenderTarget(size,size,{samples:4})
 target.texture.colorSpace=T.SRGBColorSpace
 const pixels=new Uint8Array(size*size*4),canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 renderer.setRenderTarget(target);renderer.setClearAlpha(0);renderer.clear();renderer.render(preview,cam)
 renderer.readRenderTargetPixels(target,0,0,size,size,pixels)
 renderer.setRenderTarget(null);renderer.setClearAlpha(1);target.dispose()
 renderer.shadowMap.needsUpdate=true
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size)
 for(let y=0;y<size;y++)img.data.set(pixels.subarray(y*size*4,(y+1)*size*4),(size-1-y)*size*4)
 ctx.putImageData(img,0,0);$('gunPreview').src=canvas.toDataURL()
}
rifleIcon()
async function pixelItem(id){
 const image=$(id)
 await image.decode()
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 ctx.drawImage(image,0,0)
 const data=ctx.getImageData(0,0,16,16).data
 const mesh=new T.InstancedMesh(new T.BoxGeometry(1/16,1/16,1/16),new T.MeshLambertMaterial(),256)
 const matrix=new T.Matrix4(),color=new T.Color()
 mesh.count=0
 for(let i=0;i<256;i++){
  const j=i*4
  if(!data[j+3])continue
  mesh.setMatrixAt(mesh.count,matrix.makeTranslation((i%16-7.5)/16,(7.5-(i>>4))/16,0))
  mesh.setColorAt(mesh.count++,color.setRGB(data[j]/255,data[j+1]/255,data[j+2]/255,T.SRGBColorSpace))
 }
 return mesh
}
const [flint,apple]=await Promise.all([pixelItem('flintIcon'),pixelItem('appleIcon')])
const eatDuration=5
const crumbs=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),48)
crumbs.frustumCulled=false;crumbs.count=0;front.add(crumbs)
const pieces=[],crumbPose=new T.Object3D(),crumbTint=new T.Color()
function biteApple(final=false){
 playSound('eat',final ? .5 : .32,.91+.18*Math.random())
 for(let n=0;n<(final?16:5);n++){
  apple.getColorAt(Math.floor(Math.random()*apple.count),crumbTint)
  pieces.push({p:V((Math.random()-.5)*.12,-.19,-.45),
   v:V((Math.random()-.5)*1.4,.45+Math.random()*.65,-.15-Math.random()*.38),
   size:.011+.014*Math.random(),age:0,tint:crumbTint.clone()})
 }
}
function updateCrumbs(dt){
 crumbs.count=0
 for(let i=pieces.length-1;i>=0;i--){
  const b=pieces[i]
  b.age+=dt
  if(b.age>.42){pieces.splice(i,1);continue}
  b.v.y-=5.7*dt
  b.p.addScaledVector(b.v,dt)
  crumbPose.position.copy(b.p)
  crumbPose.rotation.set(b.age*7,i,b.age*11)
  crumbPose.scale.setScalar(b.size*(1-step(.25,.42,b.age)))
  crumbPose.updateMatrix()
  crumbs.setMatrixAt(crumbs.count,crumbPose.matrix)
  crumbs.setColorAt(crumbs.count++,b.tint)
 }
 crumbs.instanceMatrix.needsUpdate=true
 if(crumbs.instanceColor)crumbs.instanceColor.needsUpdate=true
}
const grasp=new T.Group(),dropped=flint.clone()
grasp.add(flint,apple);front.add(grasp);scene.add(dropped)
// item/generated.firstperson_righthand in the supplied Java 1.19.4 models.
for(const item of [flint,apple]){
 item.position.set(1.13/16,3.2/16,1.13/16)
 item.rotation.set(0,-pi/2,25*pi/180,'YXZ')
 item.scale.setScalar(.68)
}
// Only show the player's bare arm when the selected item has been used.
const bareArm=parts[2].clone()
bareArm.children[0].material=bareArm.children[0].material.clone()
bareArm.children[0].material.emissive.set(0)
bareArm.rotation.set(0,0,0)
front.add(bareArm)
bareArm.visible=false
grasp.visible=dropped.visible=false
// The supplied mesh lies on the XY plane with its stock along the diagonal.
const boltTexture=new T.Texture(await artwork('bolt'))
boltTexture.colorSpace=T.SRGBColorSpace
boltTexture.magFilter=boltTexture.minFilter=T.NearestFilter
boltTexture.repeat.set(.5,5/32);boltTexture.offset.y=27/32;boltTexture.needsUpdate=true
const shaft=new T.PlaneGeometry(.86,.27)
const feathers=new T.MeshBasicMaterial({map:boltTexture,alphaTest:.45,side:T.DoubleSide})
function arrowMesh(){
 const arrow=new T.Group()
 for(const turn of [0,pi/2]){
  const side=new T.Mesh(shaft,feathers)
  side.rotation.x=turn
  arrow.add(side)
 }
 return arrow
}
function makeBow(){
 const group=new T.Group(),model=bowModel.clone(),base=new T.Group()
 model.position.set(-.69,-1.4,.1875)
 // Replace the static string cubes on this model with moving limbs of the string.
 for(const n of [57,59,61,63,65,67])model.getObjectByName('Object_'+n).visible=false
 base.rotation.set(-pi/2,0,-3*pi/4)
 base.add(model);group.add(base)
 const string=[-1,1].map(()=>box(group,[.025,.025,1],[0,0,0],0xd9d6c7))
 const bolt=arrowMesh()
 bolt.rotation.y=pi/2;bolt.scale.setScalar(1.65)
 group.add(bolt)
 group.drawString=(t,loaded)=>{
  bolt.visible=loaded||t>.48
  bolt.position.set(0,.09,-.73+t*.61)
  string.forEach((piece,i)=>{
   const edge=(i?1:-1)*1.06,z=-.22+t*.83
   piece.position.set(edge/2,.067,(z-.28)/2)
   piece.scale.z=Math.hypot(edge,z+.28)
   piece.rotation.y=Math.atan2(edge,-.28-z)
  })
 }
 return group
}
const bowView=makeBow(),remoteBow=makeBow()
front.add(bowView);actor.add(remoteBow)
bowView.visible=remoteBow.visible=false
remoteBow.scale.setScalar(.42)
const fists=new T.Group(),hands=[bareArm.clone(),bareArm.clone()]
fists.add(...hands);front.add(fists);fists.visible=false
for(const arm of hands){arm.visible=true;arm.scale.setScalar(.155)}
let remoteLoaded=true,arrowSerial=0
const arrows=[]
function clearArrows(){
 for(const a of arrows)a.mesh.removeFromParent()
 arrows.length=0
}
function jab(){
 if(punch>0)return
 punch=.25;playSound('swing',.6,1.55)
 const dir=camera.getWorldDirection(V())
 actor.updateMatrixWorld(true)
 const wall=cast(camera.position,dir,3)
 ray.far=wall?.distance??3
 const hit=ray.intersectObjects(targets,false)[0]
 if(hit)fx.blood(hit.point)
 transmit('punch',{hit:!!hit})
}
function bowSound(volume){
 playSound('bowShot',volume,1.22);playSound('swing',volume*.8,1.8)
}
function fireArrow(){
 ammo--;cool=.18;status();bowSound(.8)
 const dir=camera.getWorldDirection(V()),origin=camera.position.clone()
 const id=++arrowSerial
 launch(id,origin,dir,true)
 transmit('arrow',{origin:origin.toArray(),dir:dir.toArray(),id})
}
function launch(id,pos,dir,local){
 const mesh=arrowMesh()
 mesh.position.copy(pos);mesh.visible=false;scene.add(mesh)
 arrows.push({local,id,mesh,pos,speed:dir.normalize().multiplyScalar(63),age:0,stuck:false})
}
function stopArrow(id,pos,hit){
 const a=arrows.find(a=>!a.local&&a.id===id)
 if(a){
  a.stuck=true;a.mesh.position.copy(pos);a.mesh.visible=!hit
 }
}
const shaftAxis=V(1,0,0)
function advanceArrows(dt){
 if(!arrows.length)return
 actor.updateMatrixWorld(true)
 for(let i=arrows.length-1;i>=0;i--){
  const a=arrows[i]
  a.age+=dt
  if(a.age>4){a.mesh.removeFromParent();arrows.splice(i,1);continue}
  if(a.stuck)continue
  // 3.15 blocks per tick with 1% drag and 0.05 blocks/tick² gravity.
  for(let left=dt;left>0&&!a.stuck;left-=.05){
   const h=Math.min(left,.05),dir=a.speed.clone().normalize(),distance=a.speed.length()*h
   const wall=cast(a.pos,dir,distance)
   ray.far=wall?.distance??distance
   const hit=a.local&&ray.intersectObjects(targets,false)[0]
   a.mesh.quaternion.setFromUnitVectors(shaftAxis,dir)
   if(wall||hit){
    a.pos.copy((hit||wall).point);a.stuck=true
    if(a.local){
     transmit('impact',{id:a.id,pos:a.pos.toArray(),hit:!!hit})
     if(hit)fx.blood(a.pos)
    }
   }else a.pos.addScaledVector(dir,distance)
   a.mesh.position.copy(a.pos)
   a.mesh.visible=!hit&&a.age>.025
   a.speed.multiplyScalar(Math.pow(.99,20*h));a.speed.y-=20*h
  }
 }
}
function animateHands(reach,sway,bounce,idle){
 fists.visible=slot===1
 bowView.visible=slot===2&&bow
 if(fists.visible){
  for(const [i,arm] of hands.entries()){
   const side=i?1:-1,extend=i?Math.sin(pi*Math.pow(1-punch/.25,.72)):0
   arm.position.set(side*(.33*reach-.16*extend)+.016*sway,-.325+.025*bounce+idle+.12*extend,-.07-.33*extend)
   arm.rotation.set(1.96+.2*extend,side*(.21+.18*extend),side*.08,'YXZ')
  }
 }
 if(bowView.visible){
  const f=reload?1-reload/loadTime:0
  const lift=step(0,.13,f)-step(.86,1,f)
  const draw=reload?step(.1,.9,f):ammo?1:0
  const snap=cool/.18,empty=!ammo&&!reload?1-snap:0
  const shake=Math.sin(f*102)*draw*lift*.004
  bowView.drawString(draw*(1-snap),!!ammo&&snap<.52)
  bowView.scale.setScalar(.31)
  bowView.position.set(.025+.22*empty+.1*lift+.016*sway+shake,-.211-.05*empty+.014*bounce+idle+.02*lift+.045*snap,-.78+.12*snap-.09*draw*lift)
  bowView.rotation.set(.07+.09*snap-.2*lift-.12*empty+lagY,.035+.25*empty+.19*lift+lagX,-.05-.21*lift+.02*sway,'YXZ')
 }
}
let holdingDraw=false
let bow=false,peerBow=false,capacity=2,loadTime=4.5,punch=0,peerPunch=0,peerSlot=2,peerLoading=0
let slot=2,hasSmoke=true,hasApple=true,eating=0,smokeAge=-1,fallTime=0
const dropVelocity=V()
function resetGear(){
 pieces.length=crumbs.count=0
 slot=2;hasSmoke=hasApple=true;eating=fallTime=0;smokeAge=-1
 grasp.visible=dropped.visible=bareArm.visible=false
 $('itemHint').textContent=''
}
function equip(n){
 if(finish||n===slot)return
 holdingDraw=false
 if(reload)transmit('cancelReload')
 if(eating)transmit('cancelEat')
 slot=n;aim=false;zoom=eating=reload=0
 playSound('button',.28)
 status()
}
function dropSmoke(){
 if(slot!==3||!hasSmoke||finish)return
 hasSmoke=false;dropped.visible=true;fallTime=0
 dropped.scale.setScalar(.43);dropped.rotation.set(0,yaw,0,'YXZ')
 const angle=clamp(pitch+.42,-1.32,1.37)
 const speed=10.8
 dropped.position.copy(player).add(V(0,1.38-duck*.35,0))
 dropVelocity.set(-Math.sin(yaw)*Math.cos(angle),Math.sin(angle),-Math.cos(yaw)*Math.cos(angle)).multiplyScalar(speed)
 dropVelocity.addScaledVector(velocity,.32)
 playSound('out',.45);status()
}
function advanceThrow(dt){
 // Integrate in small steps so fast throws stop at thin walls and ledges.
 const gravity=16,stepCount=Math.ceil(dt*120),h=dt/stepCount
 for(let i=0;i<stepCount&&smokeAge<0;i++){
  fallTime+=h
  const delta=dropVelocity.clone().multiplyScalar(h)
  delta.y-=gravity*h*h/2
  dropVelocity.y-=gravity*h
  const distance=delta.length()
  if(distance<1e-7)continue
  const dir=delta.divideScalar(distance)
  const impact=cast(dropped.position,dir,distance+.045)
  if(!impact){
   dropped.position.addScaledVector(dir,distance)
   dropped.rotation.x+=h*8.5;dropped.rotation.z+=h*3.5
   continue
  }
  const normal=impact.face.normal.clone().transformDirection(impact.object.matrixWorld)
  if(normal.dot(dir)>0)normal.negate()
  if(normal.y>.65&&dir.y<0){
   dropped.position.copy(impact.point).addScaledVector(normal,.022)
   dropped.rotation.set(-pi/2,dropped.rotation.y,0,'YXZ')
   smokeAge=0;playSound('load',.5)
  }else{
   dropped.position.copy(impact.point).addScaledVector(normal,.05)
   dropVelocity.reflect(normal).multiplyScalar(.36)
   playSound('empty',.22)
  }
 }
 if(fallTime>4&&smokeAge<0)dropped.visible=false
}
function updateGear(dt){
 if(eating>0){
  const left=eating-dt
  const beat=t=>Math.floor((eatDuration-t)*5+1e-6)
  if(left>1e-6&&left<eatDuration*.8&&beat(left)!==beat(eating))biteApple()
  eating=left<1e-6?0:left
  if(!eating){
   transmit('heal')
  }
 }
 if(!dropped.visible)return
 if(smokeAge<0){
  advanceThrow(dt)
 }else{
  smokeAge+=dt
  if(smokeAge>=10){dropped.visible=false;smokeAge=-1}
 }
 fx.smokescreen(dropped.position,smokeAge,player.clone().add(V(0,1.62-duck*.35,0)))
}
const fp=weapon();front.add(fp)
const flashLight=new T.PointLight(0xffad5d,0,2.4)
fp.add(flashLight);flashLight.position.set(1.52,.08,.04)
const flare=new T.Group()
fp.add(flare);flare.position.set(1.46,0,0);flare.visible=false
for(const [x,width,radius,c] of [[.04,.15,.088,0xfffbd3],[.16,.14,.064,0xffce33],[.28,.1,.037,0xff7921]]){
 const core=new T.Mesh(new T.BoxGeometry(width,radius,radius),new T.MeshBasicMaterial({color:c}))
 core.position.x=x;flare.add(core)
}
for(let i=0;i<4;i++){
 const shard=new T.Mesh(new T.BoxGeometry(.086,.032,.032),new T.MeshBasicMaterial({color:0xffbc30}))
 const a=i*pi/2
 shard.position.set(.085,.072*Math.cos(a),.072*Math.sin(a))
 shard.rotation.set(a,0,.71);flare.add(shard)
}
const hand=box(fp,[.19,.18,.19],[.55,-.14,-.04],0xbd8061)
box(hand,[.18,.42,.18],[0,-.29,0],0xaa7157)
box(hand,[.2,.24,.2],[0,-.59,0],0x12afbc)
box(fp,[.18,.48,.19],[.05,-.31,.03],0xb37a59)
let dirty=true
window.addEventListener('resize',()=>dirty=true)
const fx=await createEffects(scene,front)
let gait=0,run=0,land=0,peerWalk=0,peerStride=0,air=0
let mode='menu'
function menu(){
 remoteDrop.visible=false;clearArrows();bowView.visible=false;fists.visible=false
 leave();unlockControls();clearInput();$('menuNotice').textContent=''
 resetDeath()
 resetGear()
 mode='menu';if(document.pointerLockElement)document.exitPointerLock();$('menu').hidden=false;$('hud').hidden=$('modal').hidden=true
 dirty=true;fx.clear();actor.removeFromParent();fp.visible=false
 camera.position.set(-23,18,-14);camera.lookAt(1,12,23)
 camera.fov=61;camera.updateProjectionMatrix()
 scene.fog.density=.010
 parts[3].rotation.y=-.08
}
function draw(){
 renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(front,view)
}

const clamp=T.MathUtils.clamp,step=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const clouds=new T.Group()
for(let i=0;i<38;i++){
 let a=i*2.4
 let cloud=box(clouds,[8+i%5*4,1,6+i%4],[Math.cos(a)*84,25+i%5*3,Math.sin(a)*84],0xffffff)
 cloud.material.color.setHex(0xfff9f7);cloud.material.emissive.setHex(0xabbdd5);cloud.material.emissiveIntensity=.74
}
scene.add(clouds)
const keys=new Set(),player=V(),velocity=V(),peer=actor.position
let yaw,pitch,ground,sprint,lastW=-Infinity,aim,zoom,hp,enemy,ammo,cool,reload,roundTime,finish,wins,losses,damageTime,flash,notice,walk,charge,kick,duck
function blast(volume,pan=0){
 playSound('shot',volume*.85,.82,pan)
 playSound('boom',volume*.65,.76,pan*.75)
}
const cycle=1.9
let lagX=0,lagY=0,kickSide=0
function spreadAngle(){
 if(zoom>.75)return 0
 const moving=Math.min(1,Math.hypot(velocity.x,velocity.z)/4.3)
 return T.MathUtils.degToRad(!ground?15:sprint?13:7.5+moving*3)
}
function shotDirection(){
 const direction=camera.getWorldDirection(V())
 const spread=spreadAngle()
 if(!spread)return direction
 // Uniform disk in camera space. The same ray drives impact, damage and tracer.
 const r=Math.tan(spread)*Math.sqrt(Math.random()),a=Math.random()*pi*2
 return direction.add(V(r*Math.cos(a),r*Math.sin(a),0).applyQuaternion(camera.quaternion)).normalize()
}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function status(){
 showSlot(slot,hasSmoke,hasApple)
 $('itemHint').textContent=['','주먹',bow?'쇠뇌':'',hasSmoke?'연막탄  ·  Q로 던지기':'연막탄 소진',hasApple?'사과  ·  우클릭 5초':'사과 소진'][slot]
 $('score').textContent='나   '+wins+'    :    '+losses+'   상대'
 drawStats(hp,ammo,capacity)
}
// Browser shortcuts can be intercepted only while a fullscreen keyboard lock is active.
const gameKeys=['KeyW','KeyA','KeyS','KeyD','KeyR','KeyQ','Digit1','Digit2','Digit3','Digit4','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight']
const isCtrl=code=>code==='ControlLeft'||code==='ControlRight'
let captured=false,lockGeneration=0,sprintReady=false,jumpQueued=0,stepOffset=0
function clearInput(){
 releaseDraw()
 if(eating)transmit('cancelEat')
 eating=0
 keys.clear();aim=sprint=sprintReady=false;lastW=-Infinity;jumpQueued=0
}
function unlockControls(){
 lockGeneration++
 captured=false
 navigator.keyboard?.unlock?.()
 $('keyHint').hidden=true
}
async function captureControls(){
 const generation=++lockGeneration
 $('keyHint').hidden=false
 const canvas=document.querySelector('canvas')
 // Request pointer lock before fullscreen consumes transient user activation.
 try{
  const pointer=canvas.requestPointerLock()
  const fullscreen=(!document.fullscreenElement&&navigator.keyboard?.lock&&document.fullscreenEnabled)
   ?document.documentElement.requestFullscreen().catch(()=>{}):Promise.resolve()
  await Promise.all([pointer,fullscreen])
 }catch{if(generation===lockGeneration)pause();return}
 if(generation!==lockGeneration||mode!=='game')return
 if(document.fullscreenElement&&navigator.keyboard?.lock){
  try{
   await navigator.keyboard.lock(gameKeys)
   if(generation!==lockGeneration||mode!=='game')return
   captured=!!document.fullscreenElement
  }catch{captured=false}
 }
 $('keyHint').hidden=captured
}
document.addEventListener('fullscreenchange',()=>{
 $('full').textContent=document.fullscreenElement?'전체 화면 해제':'전체 화면'
 if(!document.fullscreenElement&&mode==='game')pause()
})

function round(){
 resetDeath()
 resetGear()
 clearInput()
 const side=(seat+wins+losses)%2?-1:1
 const starts=[V(-46.5,5,46.5),V(43.5,5,-46.5)]
 player.copy(starts[side===1?0:1])
 peer.copy(starts[side===1?1:0])
 remotePos.copy(peer);remotePitch=0;remoteDuck=0;syncTime=0;fallen=false
 remoteDrop.visible=remoteApple.visible=remoteFlint.visible=false;held.visible=true
 velocity.set(0,0,0);ground=true
 yaw=side===1?0:pi;pitch=-.009;hp=enemy=20;ammo=capacity
 punch=peerPunch=peerLoading=0;peerSlot=2
 held.visible=!peerBow;remoteBow.visible=peerBow
 $('rifleIcon').src=$(bow?'bowPreview':'gunPreview').src
 clearArrows()
 fx.clear()
 coyote=0;footing='Stone';stepOffset=lagX=lagY=gait=run=land=peerWalk=peerStride=air=0
 zoom=reload=cool=finish=flash=damageTime=notice=walk=charge=kick=duck=0
 roundTime=0
 parts[3].rotation.y=0
 contact.visible=true
 actor.rotation.set(0,side===1?-pi/2:pi/2,0,'YXZ')
 $('note').textContent='';$('hurt').style.opacity=0
 status()
}
function startMatch(){
 $('modal').hidden=$('menu').hidden=true;$('hud').hidden=false
 scene.add(actor);scene.fog.density=.0065
 view.fov=65;view.updateProjectionMatrix();fp.scale.setScalar(.74)
 mode='game'
 $('focusGame').hidden=false
}
function resume(){
 wake();mode='game';$('modal').hidden=$('focusGame').hidden=true
 if(!hp)$('death').hidden=false
 captureControls()
}
$('focusGame').onclick=resume
function panel(title,label,help=false){
 $('modal').hidden=false;$('guide').hidden=!help;$('home').hidden=help
 $('modal').querySelector('h2').textContent=title;$('resume').textContent=label
}
function pause(){
 if(mode!=='game')return
 $('death').hidden=true
 mode='pause';$('focusGame').hidden=true;unlockControls();clearInput();panel('대결 진행 중','계속하기')
 if(document.pointerLockElement)document.exitPointerLock()
}
$('help').onclick=()=>panel('조작법','닫기',true)
$('resume').onclick=()=>{if(mode==='menu')$('modal').hidden=true;else if(mode==='over')menu();else resume()}
$('home').onclick=menu
document.onpointerlockchange=()=>{if(!document.pointerLockElement)pause()}
onblur=pause
oncontextmenu=e=>e.preventDefault()
onkeydown=e=>{
 if(mode!=='game'||!$('focusGame').hidden){if(e.code==='Escape'&&mode==='menu')$('modal').hidden=true;return}
 e.preventDefault()
 if(e.repeat||keys.has(e.code))return
 keys.add(e.code)
 if(isCtrl(e.code)){
  sprintReady=!keys.has('KeyW')
  if(!sprintReady)sprint=true
 }
 if(e.code==='Space')jumpQueued=.105
 if(e.code==='KeyW'){
  if(sprintReady||performance.now()-lastW<340||keys.has('ControlLeft')||keys.has('ControlRight'))sprint=true
  sprintReady=false
  lastW=sprint?-Infinity:performance.now()
 }
 if(/^Digit[1234]$/.test(e.code))equip(Number(e.code.at(-1)))
 if(e.code==='KeyQ')dropSmoke()
 if(e.code==='KeyR')beginReload()
 if(e.code==='Escape')pause()
}
onkeyup=e=>{
 keys.delete(e.code)
 if(e.code==='KeyW'){if(sprint)lastW=-Infinity;sprint=false}
}
onmousemove=e=>{
 if(mode!=='game'||!document.pointerLockElement||finish)return
 let sens=pi/1200*(1-.9*zoom)
 lagX=clamp(lagX+e.movementX*sens*.28,-.085,.085)
 lagY=clamp(lagY+e.movementY*sens*.2,-.06,.06)
 yaw-=e.movementX*sens;pitch=clamp(pitch-e.movementY*sens,-pi/2,pi/2)
}
function beginReload(hold=false){
 if(slot!==2||ammo>=capacity||reload||finish)return
 holdingDraw=hold;reload=loadTime;aim=false;transmit('reload');playSound('start')
}
onmousedown=e=>{
 if(mode!=='game'||!document.pointerLockElement||finish)return
 if(e.button===2&&slot===2){
  if(!bow)aim=true
  else if(ammo)fire()
  else beginReload(true)
 }
 if(e.button===2&&slot===4&&hasApple&&!eating){
  if(hp===20)message('체력이 가득 찼습니다')
  else {eating=eatDuration;transmit('eat')}
 }
 if(e.button===0)fire()
}
function releaseDraw(){
 if(holdingDraw&&reload){reload=0;transmit('cancelReload')}
 holdingDraw=false
}
onmouseup=e=>{
 if(e.button!==2)return
 releaseDraw()
 if(eating)transmit('cancelEat')
 aim=false;eating=0
}
function message(s,t=.9){$('note').textContent=s;notice=t}
function resetDeath(){
 $('death').hidden=true
 $('hud').classList.remove('dead')
 $('modal').classList.remove('results')
 front.visible=true
}
function endRound(won,reason='상대의 저격에 당했습니다.')
{
 if(finish)return
 eating=0
 finish=2.1;status()
 if(won)message('라운드 승리',3)
 else{
  clearInput()
  zoom=reload=kick=0
  front.visible=false
  $('hud').classList.add('dead')
  $('deathReason').textContent=reason
  $('myWins').textContent=wins
  $('theirWins').textContent=losses
  $('respawn').textContent=losses===3?'대결 패배':'2초 후 리스폰'
  $('death').hidden=false
 }
 playSound(won?'win':'lose')
}
function fire(){
 if(finish)return
 if(slot===1)return jab()
 if(slot!==2||reload||cool>0)return
 if(!ammo){playSound('empty');message('R 키로 장전');return}
 if(bow)return fireArrow()
 ammo--;cool=cycle;kick=1;kickSide=(Math.random()-.5)*.052;blast(1);status()
 actor.updateMatrixWorld(true);const sight=shotDirection()
 const wall=cast(camera.position,sight)
 ray.far=wall?.distance??160
 const hit=ray.intersectObjects(targets,false)[0]
 // Convert the separate weapon camera's muzzle into world space.
 const muzzle=fp.localToWorld(V(1.45,0,0)).project(view)
 const start=V(muzzle.x,muzzle.y,.5).unproject(camera).sub(camera.position).normalize()
 const end=hit?.point??wall?.point??camera.position.clone().addScaledVector(sight,145)
 const length=Math.min(1.35,camera.position.distanceTo(end)*.5)
 const source=camera.position.clone().addScaledVector(zoom>.75?sight:start,length)
 if(zoom>.75)source.add(V(.025,-.085,0).applyQuaternion(camera.quaternion))
 fx.shoot(source,end,wall?.object.material.name,!!hit,true,zoom>.75)
 transmit('shot',{end:end.toArray(),amount:hit?.object.userData.damage??0})
}
// Spatial index of the map's axis-aligned block faces. Coordinates are
// rounded to remove the small seams introduced during the OBJ/GLB export.
const terrain=new Map(), radius=.3, eps=.0002
const keyOf=(x,z)=>x*1024+z
function buildTerrain(){
 const a=V(),b=V(),c=V()
 for(const mesh of surfaces){
  const {attributes,index}=mesh.geometry
  const vertex=(out,i)=>out.fromBufferAttribute(attributes.position,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld)
  const count=index?.count??attributes.position.count
  for(let i=0;i<count;i+=3){
   vertex(a,i);vertex(b,i+1);vertex(c,i+2)
   const lo={},hi={}
   for(const axis of ['x','y','z']){
    lo[axis]=Math.round(Math.min(a[axis],b[axis],c[axis])*1000)/1000
    hi[axis]=Math.round(Math.max(a[axis],b[axis],c[axis])*1000)/1000
   }
   const axis=lo.y===hi.y?'y':lo.x===hi.x?'x':lo.z===hi.z?'z':null
   if(!axis)continue
   const face={lo,hi,axis,material:mesh.material.name}
   for(let x=Math.floor(lo.x-.001);x<=Math.floor(hi.x+.001);x++){
    for(let z=Math.floor(lo.z-.001);z<=Math.floor(hi.z+.001);z++){
     const id=keyOf(x,z)
     let cell=terrain.get(id)
     if(!cell){cell={x:[],y:[],z:[]};terrain.set(id,cell)}
     const list=cell[axis],last=list.at(-1)
     if(last&&last.lo.x===lo.x&&last.lo.y===lo.y&&last.lo.z===lo.z&&last.hi.x===hi.x&&last.hi.y===hi.y&&last.hi.z===hi.z)continue
     list.push(face)
    }
   }
  }
 }
}
buildTerrain()
function nearby(x,z,axis,visit){
 for(let i=Math.floor(x-radius);i<=Math.floor(x+radius);i++)
  for(let j=Math.floor(z-radius);j<=Math.floor(z+radius);j++){
   const list=terrain.get(keyOf(i,j))?.[axis]
   if(list)for(const face of list)visit(face)
  }
}
// Query the whole footprint, including partial contact on narrow ledges.
function surfaceAt(p,min,max,lowest=false){
 let found=null
 nearby(p.x,p.z,'y',face=>{
  const {lo,hi}=face
  if(lo.y<min-eps||lo.y>max+eps)return
  if(p.x+radius<=lo.x+eps||p.x-radius>=hi.x-eps||p.z+radius<=lo.z+eps||p.z-radius>=hi.z-eps)return
  if(!found||(lowest?lo.y<found.lo.y:lo.y>found.lo.y))found=face
 })
 return found
}
function sweep(p,axis,delta,height,lift=0){
 const cross=axis==='x'?'z':'x',sign=Math.sign(delta),edge=p[axis]+sign*radius
 let allowed=Math.abs(delta)
 nearby(p.x+(axis==='x'?delta:0),p.z+(axis==='z'?delta:0),axis,({lo,hi})=>{
  const distance=(lo[axis]-edge)*sign
  if(distance< -eps||distance>allowed)return
  if(p[cross]+radius<=lo[cross]+eps||p[cross]-radius>=hi[cross]-eps)return
  if(p.y+lift>=hi.y-eps||p.y+lift+height<=lo.y+eps)return
  allowed=Math.max(0,distance)
 })
 return allowed*sign
}
function move(p,axis,delta,crouching=false,canStep=true,height=1.8){
 if(Math.abs(delta)<.000001)return false
 delta=clamp(p[axis]+delta,-48.6,48.6)-p[axis]
 const base=p[axis],q=p.clone()
 let actual=sweep(p,axis,delta,height)
 q[axis]=base+delta
 if(canStep&&Math.abs(actual-delta)>eps){
  const ledge=surfaceAt(q,p.y+.001,p.y+.6)
  if(ledge){
   const lift=ledge.lo.y-p.y
   const roof=surfaceAt(p,p.y+height-eps,p.y+height+lift-eps*2,true)
   if(!roof&&!surfaceAt(q,p.y+height-eps,p.y+height+lift-eps*2,true)&&Math.abs(sweep(p,axis,delta,height,lift)-delta)<eps){
    actual=delta;p.y=ledge.lo.y
   }
  }
 }
 q[axis]=base+actual
 if(crouching&&!surfaceAt(q,p.y-.6,p.y))return false
 p[axis]=q[axis]
 return Math.abs(actual-delta)<eps
}
let footing='Stone',coyote=0
function movement(dt){
 const k=c=>+keys.has(c),z=k('KeyW')-k('KeyS'),x=k('KeyD')-k('KeyA')
 const crouch=k('ShiftLeft')||k('ShiftRight')||Number(!!surfaceAt(player,player.y+1.501,player.y+1.799))
 const height=crouch?1.5:1.8
 duck=T.MathUtils.damp(duck,crouch,22,dt)
 if(z<=0||crouch||aim||eating||(bow&&reload))sprint=false
 else if(k('ControlLeft')||k('ControlRight'))sprint=true

 // Scale ground friction and air drag from a 20 Hz reference to the current substep.
 const speed=(crouch?1.295:aim||eating||(bow&&reload)?1.65:sprint?5.612:4.317)/Math.max(1,Math.hypot(x,z))
 const response=1-Math.pow(ground ? .546 : .91,dt*20)
 const sin=Math.sin(yaw),cos=Math.cos(yaw)
 velocity.x+=((x*cos-z*sin)*speed-velocity.x)*response
 velocity.z+=((-x*sin-z*cos)*speed-velocity.z)*response
 coyote=ground ? .065:Math.max(0,coyote-dt)
 if((ground&&k('Space'))||(coyote>0&&jumpQueued>0)){
  velocity.y=8.4;ground=false;jumpQueued=coyote=0;land=0
  if(sprint){velocity.x-=sin*3.6;velocity.z-=cos*3.6}
 }
 jumpQueued=Math.max(0,jumpQueued-dt)
 const oldY=player.y
 // Interpolate the discrete 20 Hz jump trajectory: +0.42, then (v-0.08)*0.98.
 const drag=Math.pow(.98,dt*20)
 const rise=ground ? -.001 : (velocity.y+78.4)*(1-drag)/.4-78.4*dt
 velocity.y=(velocity.y+78.4)*drag-78.4
 if(rise>0){
  const ceiling=surfaceAt(player,oldY+height,oldY+height+rise,true)
  player.y=ceiling?ceiling.lo.y-height:oldY+rise
  if(ceiling)velocity.y=0
 }
 const beforeMove=player.y
 for(const axis of ['x','z']){
  if(!move(player,axis,velocity[axis]*dt,crouch&&ground,ground,height))velocity[axis]=0
 }
 if(ground)stepOffset=Math.min(.6,stepOffset+Math.max(0,player.y-beforeMove))
 stepOffset*=Math.exp(-dt*22)
 const support=rise<=0?surfaceAt(player,player.y+rise,player.y):null
 if(support){
  player.y=support.lo.y
  footing=support.material
  if(!ground&&velocity.y< -3){
   land=Math.min(1,-velocity.y/8)
   fx.step(player,true)
   stepSound(footing,.55);if(velocity.y< -11)playSound('land',.28)
  }
  ground=true;velocity.y=0
 }else{
  if(rise<0)player.y+=rise
  ground=false
 }
 if(player.y<-4&&!fallen){fallen=true;transmit('fall')}
 if(ground){
  const before=walk
  walk+=Math.hypot(velocity.x,velocity.z)*dt*2.45
  if(Math.floor(before/pi)!==Math.floor(walk/pi)&&!crouch){
   if(sprint)fx.step(player)
   stepSound(footing,sprint ? .31 : .2)
  }
 }
}
let seat=0,roundId=0,syncTime=0,remotePitch=0,remoteDuck=0,fallen=false
const remotePos=V(),remoteDrop=dropped.clone(),remoteFlint=flint.clone(),remoteApple=apple.clone()
scene.add(remoteDrop);actor.add(remoteFlint,remoteApple)
remoteDrop.visible=remoteFlint.visible=remoteApple.visible=false
function transmit(type,data={}){
 send({type,round:roundId,...data})
}
function receive(m){
 if(m.score){
  if(m.type==='round')seat=m.seat
  wins=m.score[seat];losses=m.score[1-seat]
 }
 switch(m.type){
  case 'round':
   bow=m.weapon==='bow';peerBow=m.opponent==='bow'
   capacity=bow?8:2;loadTime=bow?5.5:4.5
   if(m.round===1)startMatch()
   roundId=m.round;round();animateView(0)
   break
  case 'pose':
   remotePos.fromArray(m.pos);remotePitch=m.pitch;remoteDuck=m.duck ? .35 : 0
   actor.rotation.y=m.yaw+pi/2
   peerSlot=m.slot
   held.visible=m.slot===2&&!peerBow
   remoteBow.visible=m.slot===2&&peerBow
   if(!m.loading)peerLoading=0
   else if(!peerLoading)peerLoading=.001
   remoteLoaded=m.loaded
   remoteApple.visible=m.slot===4&&!m.empty
   remoteFlint.visible=m.slot===3&&!m.empty
   remoteDrop.visible=!!m.smoke
   if(m.smoke){
    remoteDrop.position.fromArray(m.smoke);remoteDrop.scale.setScalar(.43)
    remoteDrop.rotation.x=m.age<0?roundTime*8.5:-pi/2
   }
   fx.remoteSmoke(remoteDrop.position,m.age,camera.position)
   break
  case 'punch':peerPunch=.25;break
  case 'arrow':
   charge=.19;launch(m.id,V(...m.origin),V(...m.dir),false)
   bowSound(.7/(1+peer.distanceTo(player)/25))
   break
  case 'impact':stopArrow(m.id,V(...m.pos),m.hit);break
  case 'shot':
   charge=.19
   fx.shoot(held.localToWorld(V(1.45,0,0)),V(...m.end),null,m.hit,false,false)
   blast(.76/(1+peer.distanceTo(player)/55))
   break
  case 'damage':
   if(m.seat===seat){
    hp=m.hp;fx.hurt(m.amount);damageTime=.48;playSound('hurt')
    velocity.addScaledVector(player.clone().sub(peer).setY(0).normalize(),7)
    velocity.y=4.6;ground=false;message('피격  −'+m.amount)
    if(!hp)endRound(false,m.fall?'세상 밖으로 떨어졌습니다.':m.amount===1?'상대의 주먹에 쓰러졌습니다.':peerBow?'상대의 화살에 맞았습니다.':m.amount===20?'상대에게 헤드샷을 당했습니다.':undefined)
   }else{
    enemy=m.hp;flash=.36;playSound('hit')
    message((m.amount===1?'주먹':bow?'쇠뇌':({20:'헤드샷',10:'몸',5:'다리'})[m.amount])+'  −'+m.amount+'   /   상대  '+enemy+' HP')
    if(!enemy)endRound(true)
   }
   status()
   break
  case 'heal':
   if(m.seat===seat){
    message('체력 +'+(20-hp));hp=20;hasApple=false;status();biteApple(true)
   }else enemy=20
   break
  case 'retryHeal':message('사과를 다시 먹어 주세요.');break
  case 'over':
   mode='over';unlockControls();clearInput();document.exitPointerLock()
   $('focusGame').hidden=true
   panel((wins===3?'승리':'패배')+'　'+wins+' : '+losses,'메인으로')
   if(losses===3)$('modal').classList.add('results')
   $('home').hidden=true
   dirty=true
   break
 }
}
function updatePeer(dt){
 syncTime-=dt
 if(syncTime<=0){
  syncTime=1/30
  transmit('pose',{pos:player.toArray(),yaw,pitch,duck:duck>.5,slot,
   empty:slot===3?!hasSmoke:slot===4&&!hasApple,
   smoke:dropped.visible?dropped.position.toArray():null,age:smokeAge})
 }
 const prev=peer.clone()
 peer.lerp(remotePos,1-Math.exp(-22*dt))
 const dist=peer.distanceTo(player)
 const pan=clamp(((peer.x-player.x)*Math.cos(yaw)-(peer.z-player.z)*Math.sin(yaw))/Math.max(1,dist),-1,1)
 const distance=prev.distanceTo(peer)
 peerStride=T.MathUtils.damp(peerStride,Math.min(1,distance/Math.max(.001,dt*2)),12,dt)
 const phase=peerWalk
 peerWalk+=distance*3.3
 if(Math.floor(phase/pi)!==Math.floor(peerWalk/pi)){fx.step(peer);if(dist<18)stepSound(surfaceAt(peer,peer.y-.08,peer.y+.08)?.material??'Stone',.25*(1-dist/18),pan)}
 const swing=Math.sin(peerWalk)*peerStride
 const lift=Math.abs(Math.cos(peerWalk))*peerStride*.046
 const breath=Math.sin(roundTime*2.6)*.009
 parts[0].rotation.z=swing*.66
 parts[1].rotation.z=-swing*.66
 for(const i of [2,3,4,5])parts[i].position.y=[0,0,1.2375,1.575,1.2375,1.0125][i]+lift+breath-remoteDuck
 parts[2].rotation.z=1.53+swing*.08+charge*.62
 parts[4].rotation.z=1.43-swing*.08+charge*.62
 parts[3].rotation.z=clamp(remotePitch,-.85,.85)+charge*.34
 held.rotation.z=parts[3].rotation.z+charge*.49
 held.position.set(.39-charge*.55,1.32+lift+breath+.03*swing-remoteDuck,.19)
 if(peerSlot===1){
  parts[2].rotation.z=.9+.98*Math.sin(pi*peerPunch/.25)+swing*.15
  parts[4].rotation.z=1.02-swing*.15
 }
 if(remoteBow.visible){
  if(peerLoading)peerLoading+=dt
  remoteBow.drawString(peerLoading?step(.5,5,peerLoading):remoteLoaded?1:0,remoteLoaded)
  remoteBow.position.set(.6-charge*.48,1.27+lift-remoteDuck,0)
  remoteBow.rotation.set(0,-pi/2,parts[3].rotation.z+.15*charge,'ZXY')
 }
 for(const item of [remoteApple,remoteFlint])item.position.set(.57,1.14+lift-remoteDuck,.29)
}
function animateView(dt){
 const goal=aim&&!reload&&(!finish||finish>1.35)?1:0
 zoom=clamp(zoom+Math.sign(goal-zoom)*dt*(goal?3.25:5),0,1)
 const scoped=zoom>.75
 if(scoped===$('scope').hidden)playSound(scoped?'in':'out',.48)
 $('scope').hidden=!scoped;$('cross').hidden=scoped||!!reload
 fp.visible=slot===2&&!bow&&!scoped
 gait=T.MathUtils.damp(gait,ground?Math.min(1,Math.hypot(velocity.x,velocity.z)/4):0,14,dt)
 run=T.MathUtils.damp(run,sprint&&!reload&&!eating?1:0,10,dt)
 air=T.MathUtils.damp(air,ground?0:clamp(velocity.y/8,-1,1),12,dt)
 land=Math.max(0,land-dt*5)
 const bob=gait*(1+run*.2)*(1-duck*.7),sway=bob*Math.sin(walk),bounce=bob*Math.cos(2*walk)
 const elapsed=bow?cycle:cycle-cool
 flare.visible=elapsed<.089
 flashLight.intensity=.72*(1-step(0,.105,elapsed))
 flare.scale.setScalar(1-step(.038,.089,elapsed))
 const recoil=kick*kick*(1.45-.45*kick)*step(0,.052,elapsed)
 const settle=Math.sin(elapsed*14)*kick*kick
 lagX*=Math.exp(-dt*8);lagY*=Math.exp(-dt*8)
 const idle=Math.sin(roundTime*2.6)*.004

 camera.position.copy(player).add(V(0,1.62-duck*.35-stepOffset-land*.022-.028*Math.abs(Math.cos(walk))*bob*(1-zoom),0))
 camera.rotation.set(pitch+recoil*(.182-.114*zoom)+settle*.021,yaw+recoil*kickSide,damageTime*.17+.006*sway*(1-zoom)+recoil*.065,'YXZ')
 if(hp===0){
  const fall=step(0,.65,2.1-finish)
  camera.position.y-=fall*.94
  camera.rotation.z+=fall*.28
 }
 camera.fov=T.MathUtils.lerp(70+run*7+recoil*5,7+recoil*.9,step(.48,1,zoom))
 camera.updateProjectionMatrix()
 const gap=Math.min(innerHeight*.22,innerHeight*.5*Math.tan(spreadAngle())/Math.tan(T.MathUtils.degToRad(camera.fov/2)))
 $('cross').style.setProperty('--gap',Math.round(gap)+'px')
 for(const line of $('cross').children)line.hidden=slot!==2||bow
 $('itemHint').hidden=!!eating||!!finish||slot===2
 grasp.visible=slot>=3
 flint.visible=slot===3&&hasSmoke
 apple.visible=slot===4&&hasApple
 // Java 1.19.4 applies the eating transform before the hand and item offsets.
 const fraction=eating/eatDuration
 const lift=eating?1-Math.pow(fraction,27):0
 const chew=eating&&fraction<.8 ? .1*Math.abs(Math.cos(eating*20*pi/4)) : 0
 const reach=Math.min(1,view.aspect/1.6)
 animateHands(reach,sway,bounce,idle)
 const fovScale=Math.tan(view.fov*pi/360)/Math.tan(35*pi/180)
 grasp.rotation.set(lift*pi/18,lift*pi/2,lift*pi/6,'YXZ')
 grasp.position.set(T.MathUtils.lerp(.53*reach*fovScale,.56,lift),
  -.52*T.MathUtils.lerp(fovScale,1,lift),-.775+.055*lift)
 grasp.position.applyQuaternion(grasp.quaternion)
 grasp.position.x+=.6*lift+.014*sway
 grasp.position.y+=chew-.5*lift+.012*bounce-.03*land
 grasp.rotation.x+=.035*sway
 grasp.rotation.y+=lagX*.45
 grasp.rotation.z+=.018*bounce
 updateCrumbs(dt)
 bareArm.visible=grasp.visible&&!flint.visible&&!apple.visible
 if(bareArm.visible){
  const toss=slot===3&&dropped.visible?Math.sin(pi*clamp(fallTime/.36,0,1)):0
  bareArm.position.set(.62*reach+.015*sway-.16*toss,-.57+.018*bounce+.08*toss,-.36)
  bareArm.rotation.set(2.26-.38*toss,.52,-.22,'YXZ')
 }

 const t=reload?loadTime-reload:0
 const tilt=step(0,.65,t)-step(3.75,4.5,t)
 const drop=step(.75,1.6,t)-step(2,2.85,t)
 const cyclePose=reload?0:step(.32,.68,elapsed)-step(1.23,1.71,elapsed)
 const bolt=step(3.05,3.42,t)-step(3.52,3.89,t)+(reload?0:step(.66,.91,elapsed)-step(1.06,1.27,elapsed))
 fp.rotation.set(.05*tilt+.036*sway+.12*recoil+.16*cyclePose,
  1.73+.66*tilt+.025*sway+.26*run-.06*recoil+.26*cyclePose+lagX,
  .34*recoil+.065*settle+lagY+.09*cyclePose+.22*tilt-.105*run+.024*bounce-.08*air-.065*land,'YXZ')
 fp.position.set(.24+.03*sway+.04*tilt+.045*run+.032*recoil-.025*cyclePose,
  -.32+.018*bounce+.12*tilt+idle-.055*run-.038*land-.025*air+.037*recoil+.045*cyclePose,
  -.28+recoil*.139+.024*settle-.065*cyclePose-.22*tilt-.025*run)
 fp.userData.mag.position.y=-.18-drop*.69
 fp.userData.bolt.position.x=.16-bolt*.17
 const grip=cyclePose+step(2.82,3.14,t)-step(3.85,4.25,t)
 hand.position.set(.55-.09*tilt-grip*(.30+.17*bolt),-.14-.15*tilt-drop*.69+grip*.24,-.04+.26*grip)
 fx.tick(dt,fp.visible&&elapsed<.25?fp.localToWorld(V(1.48,0,0)):null)
 $('hurt').style.opacity=damageTime*1.65
 $('hearts').style.transform='translateY('+Math.sin(damageTime*64)*damageTime*8+'px)'
 $('hit').hidden=flash<=0
 targets.forEach(m=>m.material.emissive.setRGB(flash*2,0,0))
 const progress=eating?1-fraction:reload?t/loadTime:slot===1?1-punch/.25:1-cool/(bow ? .18 : cycle)
 $('meter').firstChild.style.clipPath='inset(0 '+100*(1-progress)+'% 0 0)'
 $('bar').hidden=!reload
 $('bar').firstChild.style.width=progress*100+'%'
 if(!finish&&(notice<=0||reload)){
  $('note').textContent=reload?'장전 중　'+reload.toFixed(1)+'초':slot===2&&!ammo?'R 키로 장전':''
 }

}
function tick(dt){
 if(finish){
  cool=Math.max(0,cool-dt)
  finish=Math.max(.001,finish-dt)
  if(hp===0&&losses<3)$('respawn').textContent=Math.min(2,Math.ceil(finish))+'초 후 리스폰'
  flash=Math.max(0,flash-dt);damageTime=Math.max(0,damageTime-dt)
  kick=Math.max(0,kick-dt*1.26)
  if(!enemy)contact.visible=false
  if(!enemy)actor.rotation.z=-step(.26,.81,2.1-finish)*1.52
  animateView(dt)
  return
 }
 roundTime+=dt
 for(let t of [3.7,1.7,1.12,.68])if(reload>t&&reload-dt<=t)playSound(t>1.5?'load':'bolt',.35)
 if(reload>0&&(reload=Math.max(0,reload-dt))===0){holdingDraw=false;ammo=capacity;status();playSound('ready')}
 if(slot===2&&!bow&&!reload&&cool>0){
  for(const [time,hz] of [[.66,660],[.91,280],[1.27,440],[1.44,235]]){
   if(cycle-cool<time&&cycle-cool+dt>=time){
    playSound(time<1?'bolt':'close',.26,hz/520+.4)
   }
  }
 }
 cool=cool-dt<1e-6?0:cool-dt;flash=Math.max(0,flash-dt);damageTime=Math.max(0,damageTime-dt)
 punch=Math.max(0,punch-dt);peerPunch=Math.max(0,peerPunch-dt)
 notice-=dt;charge=Math.max(0,charge-dt);kick=Math.max(0,kick-dt*1.26)
 const steps=Math.ceil(dt*100)
 for(let i=0;i<steps&&!finish;i++)movement(dt/steps)
 if(!finish){updateGear(dt);updatePeer(dt);advanceArrows(dt)}
 animateView(dt)
}
menu()
lobby(receive,menu)
let last=performance.now()
renderer.setAnimationLoop(now=>{
 const dt=clamp((now-last)/1000,0,.1);last=now
 if(mode==='game'||mode==='pause'){tick(dt);draw()}else if(dirty){draw();dirty=false}
})
