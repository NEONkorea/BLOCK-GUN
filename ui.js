const $=id=>document.getElementById(id)
const [icons,widgets,logo,edition]=await Promise.all(['icons','widgets','minecraft','edition'].map(async name=>{
 const image=new Image()
 image.src='./mc1194/'+name+'.png'
 await image.decode()
 return image
}))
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
export function drawStats(hp,ammo){
 $('count').textContent=ammo
 for(const [id,type,value] of [['ammo','food',ammo*4],['hearts','heart',hp]]){
  $(id).innerHTML=Array.from({length:10},(_,i)=>'<i style="background-image:var(--'+type+Math.min(2,Math.max(0,value-2*i))+')"></i>').join('')
 }
}
$('slots').innerHTML='<span><img id="rifleIcon" alt="저격총"><b id="count"></b></span>'+
 '<span><img id="flintIcon" src="./mc1194/flint.png" alt="연막탄"></span>'+
 '<span><img id="appleIcon" src="./mc1194/apple.png" alt="사과"></span>'+'<span></span>'.repeat(6)
export function showSlot(slot,flint,apple){
 for(const [i,cell] of [...$('slots').children].entries())cell.classList.toggle('selected',slot===i+1)
 $('flintIcon').hidden=!flint
 $('appleIcon').hidden=!apple
}
