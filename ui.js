const $=id=>document.getElementById(id)
const art=JSON.parse($('art')?.textContent||'{}')
export async function artwork(name){
 const file=name+'.png',url='./mc1194/'+file
 for(const src of [art[file],url,url+'?retry=1'].filter(Boolean)){
  const image=new Image()
  image.src=src
  try{await image.decode();return image}catch{}
 }
 console.warn('Missing image',file)
 const blank=document.createElement('canvas')
 blank.width=blank.height=256
 return blank
}
const [icons,widgets,logo,edition,flintIcon,appleIcon]=await Promise.all(
 ['icons','widgets','minecraft','edition','flint','apple'].map(artwork))
for(const [file,key] of [['spyglass_scope.png','scope'],['redstone_block.png','blood']]){
 if(art[file])document.documentElement.style.setProperty('--'+key+'Image','url('+art[file]+')')
}
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
function region(w,h,...layers){
 canvas.width=w;canvas.height=h
 for(const [atlas,x,y,width,height,dx=0,dy=0] of layers)
  ctx.drawImage(atlas,x,y,width,height,dx,dy,width,height)
 return canvas.toDataURL()
}
function texture(name,...args){
 document.documentElement.style.setProperty('--'+name,'url('+region(...args)+')')
}
$('title').src=region(274,51,[logo,0,0,155,44],[logo,0,45,119,44,155],[edition,0,0,98,14,88,37])
for(const [name,y] of [['disabled',46],['button',66],['hover',86]]){
 texture(name,200,20,[widgets,0,y,200,20])
 texture(name+'Short',98,20,[widgets,0,y,49,20],[widgets,151,y,49,20,49])
}
texture('hotbar',182,22,[widgets,0,0,182,22])
texture('selected',24,23,[widgets,0,22,24,23])
texture('reticle',15,15,[icons,0,0,15,15])
texture('xp',182,5,[icons,0,64,182,5])
texture('xpFull',182,5,[icons,0,69,182,5])
for(const [i,x] of [0,61,52].entries()){
 const layers=x?[[icons,x,0,9,9]]:[]
 texture('heart'+i,9,9,[icons,16,0,9,9],...layers)
 texture('food'+i,9,9,[icons,16,27,9,9],...(x?[[icons,x,27,9,9]]:[]))
}
const [arrow,bowIcon]=await Promise.all(['arrow','crossbow'].map(artwork))
$('bowPreview').src=bowIcon.src||bowIcon.toDataURL()
$('ammo').innerHTML='<img alt="잔탄"><b></b> / <img alt="최대"><b></b>'
for(const icon of $('ammo').querySelectorAll('img'))icon.src=arrow.src||arrow.toDataURL()
export function drawStats(hp,ammo,capacity){
 const counts=$('ammo').querySelectorAll('b')
 counts[0].textContent=ammo
 counts[0].style.color=ammo?'white':'#ff7070'
 counts[1].textContent=capacity
 $('hearts').innerHTML=Array.from({length:10},(_,i)=>'<i style="background-image:var(--heart'+Math.min(2,Math.max(0,hp-2*i))+')"></i>').join('')
}
$('slots').innerHTML='<span><i id="fistIcon"></i></span><span><img id="rifleIcon" alt="주 무기"></span>'+
 '<span><img id="flintIcon" alt="연막탄"></span>'+
 '<span><img id="appleIcon" alt="사과"></span>'+'<span></span>'.repeat(5)
$('flintIcon').src=flintIcon.src||flintIcon.toDataURL()
$('appleIcon').src=appleIcon.src||appleIcon.toDataURL()
export function showSlot(slot,flint,apple){
 for(const [i,cell] of [...$('slots').children].entries())cell.classList.toggle('selected',slot===i+1)
 $('flintIcon').hidden=!flint
 $('appleIcon').hidden=!apple
}
