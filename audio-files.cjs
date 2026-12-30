const fs=require('fs'),path=require('path')
const root=path.resolve('assets')
const files=new Map()
function manifest(){
 const indexes=path.join(root,'indexes')
 if(!fs.existsSync(indexes))return {}
 const out={}
 for(const name of fs.readdirSync(indexes).filter(n=>n.endsWith('.json')).sort((a,b)=>(b==='3.json')-(a==='3.json'))){
  try{
   const index=JSON.parse(fs.readFileSync(path.join(indexes,name),'utf8'))
   for(const [id,entry] of Object.entries(index.objects)){
    if(out[id]||!/^minecraft\/sounds(?:\.json|\/[a-z0-9_./-]+\.ogg)$/.test(id)||!/^[a-f0-9]{40}$/.test(entry.hash))continue
    const file=path.join(root,'objects',entry.hash.slice(0,2),entry.hash)
    if(!fs.existsSync(file))continue
    files.set(entry.hash,file)
    out[id]=entry.hash
   }
   if(out['minecraft/sounds.json']&&Object.keys(out).length>500)break
  }catch{}
 }
 return out
}
module.exports=function audio(url,res){
 res.setHeader('Cache-Control','no-cache')
 if(url==='/audio/index')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(manifest()))
 const file=files.get(url.slice(7))
 if(!file)return res.writeHead(404).end()
 fs.createReadStream(file).on('error',()=>res.end()).pipe(res)
}
