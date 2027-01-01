const button=document.getElementById('sound')
const events={
 bowShot:'item.crossbow.shoot',swing:'entity.player.attack.sweep',
 eat:'entity.generic.eat',button:'ui.button.click',in:'item.spyglass.use',out:'item.spyglass.stop_using',
 shot:'item.crossbow.shoot',boom:'entity.generic.explode',bolt:'block.iron_trapdoor.open',
 close:'block.iron_trapdoor.close',empty:'block.dispenser.fail',start:'item.crossbow.loading_start',
 load:'item.crossbow.loading_middle',ready:'item.crossbow.loading_end',hit:'entity.arrow.hit_player',
 hurt:'entity.player.hurt',win:'entity.player.levelup',lose:'entity.player.death',
 land:'entity.player.small_fall',stone:'block.stone.step',wood:'block.wood.step',
 grass:'block.grass.step',gravel:'block.gravel.step',sand:'block.sand.step'
}
// CC0 effects, bundled for offline use. See sfx/CREDITS.md.
const steps=material=>[0,1,2].map(i=>'footstep_'+material+'_00'+i)
const bundled={
 bowShot:['metalLatch'],swing:['clothBelt2'],
 button:['click_001'],in:['switch_001'],out:['switch_002'],
 shot:['sfx_weapon_shotgun2.wav','sfx_weapon_shotgun1.wav'],boom:['sfx_exp_medium3.wav'],
 bolt:['metalLatch'],close:['metalClick'],empty:['impactMetal_light_001'],
 start:['clothBelt2'],load:['handleSmallLeather','drawKnife1'],ready:['sfx_wpn_reload.wav'],
 hit:['impactBell_heavy_000'],hurt:['impactPunch_heavy_000'],win:['sfx_sounds_powerup1.wav'],
 lose:['error_001'],land:['impactSoft_heavy_000'],stone:steps('concrete'),wood:steps('wood'),
 grass:steps('grass'),sand:steps('snow'),gravel:['footstep00','footstep01','footstep02']
}
const mix={button:.44,in:.42,out:.42,shot:.86,boom:.54,hit:.48,lose:.6,win:.62,load:.72}
async function loadBundled(){
 const decoder=new OfflineAudioContext(2,1,44100)
 const pack=await fetch('./sounds.json',{signal:AbortSignal.timeout(12000)})
  .then(r=>r.ok?r.json():{}).catch(()=>({}))
 const result={}
 await Promise.all(Object.entries(bundled).map(async ([id,names])=>{
  result[id]=(await Promise.all(names.map(async name=>{
   const file=name.includes('.')?name:name+'.ogg'
   for(const url of [pack[file],'./sfx/'+file].filter(Boolean)){
    try{
     const response=await fetch(url,{signal:AbortSignal.timeout(8000)})
     if(response.ok)return await decoder.decodeAudioData(await response.arrayBuffer())
    }catch{}
   }
   console.warn('Missing sound',file)
  }))).filter(Boolean)
 }))
 result.eat=result.grass
 return result
}
let original=false
let context,master,muted=false,bank={}
const available=()=>!!bank.shot?.length
function label(){button.textContent=available()?(muted?'소리 꺼짐':'소리 켜짐'):'음원 폴더 선택'}
export function wake(){
 if(!context){
  context=new AudioContext()
  master=context.createGain()
  const limiter=context.createDynamicsCompressor()
  limiter.threshold.value=-7;limiter.ratio.value=6;limiter.attack.value=.003
  master.connect(limiter);limiter.connect(context.destination)
 }
 if(context.state==='suspended')context.resume().catch(()=>{})
}
export function playSound(id,volume=.5,rate=1,pan=0){
 const variants=bank[id]
 if(!context||muted||!variants?.length)return
 const source=context.createBufferSource(),gain=context.createGain()
 source.buffer=variants[Math.floor(Math.random()*variants.length)]
 source.playbackRate.value=rate
 gain.gain.value=volume*(original?1:mix[id]??1)
 source.connect(gain)
 if(pan&&context.createStereoPanner){
  const stereo=context.createStereoPanner()
  stereo.pan.value=Math.max(-1,Math.min(1,pan))
  gain.connect(stereo);stereo.connect(master)
 }else gain.connect(master)
 source.start()
}
export function stepSound(name,volume,pan=0){
 const id=/Wood|Plank|Oak|Spruce|Birch/.test(name)?'wood':/Grass|Leaves/.test(name)?'grass':/Gravel|Dirt/.test(name)?'gravel':/Sand$/.test(name)?'sand':'stone'
 playSound(id,volume,.94+.12*Math.random(),pan)
}
async function load(index,read){
 const manifest=index['minecraft/sounds.json']
 if(!manifest)return false
 const defs=JSON.parse(new TextDecoder().decode(await read(manifest)))
 const cache=new Map(),next={}
 function entries(name,depth=0){
  if(depth>6)return []
  return (defs[name.replace(/^minecraft:/,'')]?.sounds||[]).flatMap(s=>{
   if(s.type==='event')return entries(s.name,depth+1)
   const id=(s.name||s).replace(/^minecraft:/,'')
   return index['minecraft/sounds/'+id+'.ogg']||[]
  })
 }
 const decoder=new OfflineAudioContext(2,1,44100)
 for(const [key,event] of Object.entries(events)){
  const files=entries(event).slice(0,4)
  next[key]=(await Promise.all(files.map(hash=>{
   if(!cache.has(hash))cache.set(hash,read(hash).then(data=>decoder.decodeAudioData(data)).catch(()=>null))
   return cache.get(hash)
  }))).filter(Boolean)
 }
 if(!next.shot.length)return false
 bank=next;original=true;label();return true
}
async function loadLocal(){
 const index=await fetch('/audio/index').then(r=>r.json())
 return load(index,h=>fetch('/audio/'+h).then(r=>r.arrayBuffer()))
}
// Directory selection is local to the browser. Only referenced sound files are read.
async function loadFolder(){
 const folder=await window.showDirectoryPicker({mode:'read'})
 const indexes=await folder.getDirectoryHandle('indexes'),objects=await folder.getDirectoryHandle('objects')
 const names=[]
 for await(const n of indexes.keys())if(n.endsWith('.json'))names.push(n)
 names.sort((a,b)=>(b==='3.json')-(a==='3.json'))
 for(const name of names){
  try{
   const file=await (await indexes.getFileHandle(name)).getFile()
   const {objects:list}=JSON.parse(await file.text())
   const index={}
   for(const [path,item] of Object.entries(list))if(path.startsWith('minecraft/sounds'))index[path]=item.hash
   if(await load(index,async hash=>{
    const dir=await objects.getDirectoryHandle(hash.slice(0,2))
    return (await (await dir.getFileHandle(hash)).getFile()).arrayBuffer()
   }))return true
  }catch{}
 }
 return false
}
const folderButton=document.getElementById('soundFolder')
folderButton.onclick=async()=>{
 wake()
 if(original){
  bank=await loadBundled();original=false
  folderButton.textContent='원본 음원 선택';label();return
 }
 try{
  if(!window.showDirectoryPicker||!await loadFolder())throw Error()
  folderButton.textContent='기본 효과음으로';playSound('button')
 }catch(e){
  if(e.name!=='AbortError')alert('마인크래프트 assets 폴더를 선택해 주세요.')
 }
}
button.onclick=async()=>{
 wake()
 if(!available())return folderButton.onclick()
 muted=!muted;master.gain.value=muted?0:1;label();playSound('button')
}
document.addEventListener('click',event=>{
 if(event.target.closest('button')&&event.target.closest('button')!==button){wake();playSound('button',.35)}
},true)
async function initializeAudio(){
 button.disabled=true
 button.textContent='소리 준비 중'
 try{
  if(await loadLocal().catch(()=>false))folderButton.textContent='기본 효과음으로'
  else bank=await loadBundled()
 }catch(e){console.warn('Audio initialization:',e)}
 button.disabled=false
 label()
}
initializeAudio()
