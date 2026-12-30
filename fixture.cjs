// Isolate rendering and controls tests from the real two-client integration test.
module.exports=async function startFixture(page){
 await page.route('**/lobby.js',r=>r.fulfill({contentType:'text/javascript',body:`
 let receive,score=[0,0],round=0
 export function leave(){}
 export function lobby(onMessage){
  receive=onMessage
  window.nextRound=()=>{
   if(Math.max(...score)===3)receive({type:'over',score})
   else receive({type:'round',round:++round,seat:0,score})
  }
  window.damage=(seat,amount,fall=false)=>{
   if(amount===20)score[1-seat]++
   receive({type:'damage',seat,amount,hp:20-amount,score,fall})
  }
  const play=document.getElementById('play')
  play.disabled=false
  play.onclick=()=>{
   window.nextRound()
   document.getElementById('focusGame').click()
  }
 }
 export function send(m){
  if(m.type==='heal')receive({type:'heal',seat:0})
  if(m.type==='fall')window.damage(0,20,true)
  if(m.type==='shot'&&m.amount)window.damage(1,m.amount)
 }
 `}))
 await page.goto('http://127.0.0.1:4174')
}
