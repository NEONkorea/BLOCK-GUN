const {WebSocketServer,WebSocket}=require('ws')
const {randomInt}=require('node:crypto')

const point=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<300)
const send=(ws,data)=>{
 if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))
}
module.exports=function attachRooms(server){
 const rooms=new Map()
 const sockets=new WebSocketServer({server,path:'/duel',maxPayload:1024,perMessageDeflate:false,
  verifyClient:({origin,req})=>{
   if(!origin)return true
   try{return new URL(origin).host===req.headers.host}catch{return false}
  }
 })
 function broadcast(room,event){for(const ws of room.players)send(ws,event)}
 function destroy(room){
  clearTimeout(room.timer)
  rooms.delete(room.code)
  for(const ws of room.players){
   ws.room=null
   send(ws,{type:'left'})
   ws.close()
  }
 }
 function start(room){
  room.round++
  room.active=true
  room.state=room.players.map(ws=>({hp:20,ammo:ws.capacity,last:0,punch:0,arrows:new Map(),apple:true,eating:0,reload:0}))
  room.players.forEach((ws,seat)=>send(ws,{type:'round',seat,weapon:ws.weapon,opponent:room.players[1-seat].weapon,round:room.round,score:room.score}))
 }
 function damage(room,seat,amount,fall=false){
  const victim=room.state[seat]
  victim.hp=Math.max(0,victim.hp-amount)
  if(!victim.hp){
   room.active=false
   room.score[1-seat]++
   const over=room.score[1-seat]===3
   room.timer=setTimeout(()=>{
    if(!over)return start(room)
    broadcast(room,{type:'over',score:room.score})
    room.timer=setTimeout(()=>destroy(room),60000)
   },2100)
  }
  broadcast(room,{type:'damage',seat,hp:victim.hp,amount,fall,score:room.score})
 }
 function handle(ws,m){
  const now=Date.now()
  if(!ws.room){
   if(m.type==='create'){
    if(rooms.size>=9000)return send(ws,{type:'error',text:'빈 방이 없습니다.'})
    let code
    do{code=String(randomInt(1000,10000))}while(rooms.has(code))
    const room={code,players:[ws],score:[0,0],round:0,active:false}
    rooms.set(code,room);ws.room=room
    send(ws,{type:'created',code})
   }else if(m.type==='join'){
    const room=rooms.get(m.code)
    if(!room||room.players.length!==1)return send(ws,{type:'error',text:room?'이미 두 명이 참가한 맵입니다.':'해당 맵을 찾을 수 없습니다.'})
    room.players.push(ws);ws.room=room
    broadcast(room,{type:'choose'})
   }
   return
  }
  const room=ws.room,seat=room.players.indexOf(ws)
  if(!room.round&&room.players.length===2&&m.type==='pick'&&!ws.weapon&&['rifle','bow'].includes(m.weapon)){
   ws.weapon=m.weapon;ws.capacity=m.weapon==='bow'?8:2
   if(room.players.every(p=>p.weapon))start(room)
   return
  }
  if(!room.active||m.round!==room.round)return
  const other=room.players[1-seat],s=room.state[seat]
  if(s.reload&&now>=s.reload){s.ammo=ws.capacity;s.reload=0}
  switch(m.type){
   case 'pose':{
    if(!point(m.pos)||!Number.isFinite(m.yaw)||!Number.isFinite(m.pitch)||![1,2,3,4].includes(m.slot))return
    if(now-ws.poseAt<20||other.bufferedAmount>65536)return
    ws.poseAt=now
    s.pos=m.pos
    const smoke=point(m.smoke)&&Number.isFinite(m.age)&&m.age>=-1&&m.age<=10
    send(other,{type:'pose',pos:m.pos,yaw:m.yaw,pitch:m.pitch,duck:m.duck===true,
     slot:m.slot,loading:!!s.reload,loaded:s.ammo>0,empty:!!m.empty,smoke:smoke?m.smoke:null,age:smoke?m.age:-1})
    break
   }
   case 'reload':if(!s.reload&&s.ammo<ws.capacity)s.reload=now+(ws.weapon==='bow'?5400:4400);break
   case 'cancelReload':s.reload=0;break
   case 'eat':if(s.apple&&s.hp<20&&!s.eating)s.eating=now;break
   case 'cancelEat':s.eating=0;break
   case 'heal':
    if(s.apple&&s.eating&&now-s.eating>=4800){
     s.apple=false;s.eating=0;s.hp=20
     broadcast(room,{type:'heal',seat})
    }else send(ws,{type:'retryHeal'})
    break
   case 'fall':damage(room,seat,20,true);break
   case 'punch':{
    if(now-s.punch<215)return
    s.punch=now
    send(other,{type:'punch'})
    const target=room.state[1-seat].pos
    if(m.hit&&s.pos&&target&&Math.hypot(s.pos[0]-target[0],s.pos[2]-target[2])<4&&Math.abs(s.pos[1]-target[1])<5)damage(room,1-seat,1)
    break
   }
   case 'arrow':
    if(ws.weapon!=='bow'||!point(m.origin)||!point(m.dir)||!Number.isSafeInteger(m.id)||now-s.last<120||!s.ammo||s.reload)return
    s.last=now;s.ammo--
    for(const [id,time] of s.arrows)if(now-time>5000)s.arrows.delete(id)
    s.arrows.set(m.id,now)
    send(other,{type:'arrow',origin:m.origin,dir:m.dir,id:m.id})
    break
   case 'impact':{
    const time=s.arrows.get(m.id)
    if(!time||now-time>5000||!point(m.pos))return
    s.arrows.delete(m.id)
    send(other,{type:'impact',id:m.id,pos:m.pos,hit:!!m.hit})
    if(m.hit)damage(room,1-seat,Math.min(11,Math.ceil(6.3*Math.pow(.99,(now-time)/50))+randomInt(5)))
    break
   }
   case 'shot':
    if(ws.weapon!=='rifle')return
    if(!point(m.end)||![0,5,10,20].includes(m.amount)||now-s.last<1775||!s.ammo||s.reload)return
    s.last=now;s.ammo--;s.eating=0
    send(other,{type:'shot',end:m.end,hit:!!m.amount})
    if(m.amount)damage(room,1-seat,m.amount)
    break
  }
 }
 sockets.on('connection',ws=>{
  ws.alive=true;ws.poseAt=0
  ws.on('pong',()=>ws.alive=true)
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>{if(ws.room)destroy(ws.room)})
  let since=Date.now(),count=0
  ws.on('message',(data,binary)=>{
   if(binary||ws.readyState!==WebSocket.OPEN)return
   if(Date.now()-since>=1000){since=Date.now();count=0}
   if(++count>100)return ws.close(1008)
   let m
   try{m=JSON.parse(data)}catch{return}
   if(m&&typeof m==='object')handle(ws,m)
  })
 })
 const timer=setInterval(()=>{
  for(const ws of sockets.clients){
   if(!ws.alive){ws.terminate();continue}
   ws.alive=false;ws.ping()
  }
 },15000)
 timer.unref()
 sockets.on('close',()=>clearInterval(timer))
}
