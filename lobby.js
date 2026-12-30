const $=id=>document.getElementById(id)
let socket,timeout
export function leave(){
 clearTimeout(timeout)
 const previous=socket
 socket=null
 previous?.close()
 $('lobby').hidden=true
}
export function send(data){
 if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
}
export function lobby(receive,disconnected){
 function show(joining){
  leave()
  $('menuNotice').textContent=''
  $('roomTitle').textContent=joining?'맵 참여':'맵 생성'
  $('roomStatus').textContent=joining?'친구에게 받은 4자리 번호를 입력하세요.':'서버에 연결 중…'
  $('roomCode').hidden=true
  $('lobby').hidden=false
  $('enterRoom').hidden=!joining
  $('connect').disabled=false
  $('code').value=''
  if(joining)$('code').focus()
  else connect({type:'create'})
 }
 function connect(request){
  const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/duel')
  socket=ws
  $('connect').disabled=true
  $('roomStatus').textContent='서버에 연결 중…'
  function fail(text){
   if(ws!==socket)return
   const inLobby=!$('lobby').hidden
   leave()
   if(inLobby&&request.type==='join'){
    show(true)
    $('roomStatus').textContent=text
   }else{
    disconnected()
    $('menuNotice').textContent=text
   }
  }
  timeout=setTimeout(()=>fail('서버 응답이 없습니다. 다시 시도하세요.'),15000)
  ws.onopen=()=>{if(ws===socket)send(request)}
  ws.onclose=()=>fail('서버 연결이 끊어졌습니다.')
  ws.onmessage=e=>{
   if(ws!==socket)return
   clearTimeout(timeout)
   const m=JSON.parse(e.data)
   if(m.type==='error')return fail(m.text)
   if(m.type==='left')return fail('상대가 맵을 떠났습니다.')
   if(m.type==='created'){
    $('roomTitle').textContent='맵 번호'
    $('roomCode').hidden=false
    $('roomCode').textContent=m.code
    $('roomStatus').textContent='상대가 참여하면 대결이 시작됩니다.'
    return
   }
   if(m.type==='round')$('lobby').hidden=true
   receive(m)
   if(m.type==='over')leave()
  }
 }
 $('play').disabled=$('join').disabled=false
 $('play').lastElementChild.textContent='맵 생성'
 $('play').onclick=()=>show(false)
 $('join').onclick=()=>show(true)
 $('cancelRoom').onclick=leave
 $('code').oninput=e=>e.target.value=e.target.value.replace(/\D/g,'')
 $('enterRoom').onsubmit=e=>{
  e.preventDefault()
  if(!socket)connect({type:'join',code:$('code').value})
 }
 window.addEventListener('keydown',e=>{if(e.code==='Escape'&&!$('lobby').hidden)leave()})
 window.addEventListener('pagehide',leave)
}
