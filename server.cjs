const http=require('http'),fs=require('fs'),path=require('path')
const server=http.createServer((req,res)=>{
 const url=req.url.split('?')[0], file=url==='/'?'index.html':url.slice(1)
 if(url.startsWith('/audio/'))return require('./audio-files.cjs')(url,res)
 // GitHub uploads may place textures and sounds alongside server.cjs.
 const asset=/^(?:sfx\/[A-Za-z0-9_]+\.(?:ogg|wav)|mc1194\/[a-z0-9_]+\.png)$/.test(file)
 const resource=/^(index\.html|game\.js|lobby\.js|audio\.js|effects\.js|ui\.js|node_modules\/galmuri\/dist\/Galmuri11-Bold\.woff2|[\w]+\.glb|node_modules\/(three|three-mesh-bvh)\/[\w./-]+\.js)$/.test(file)
 if((!asset&&!resource)||file.includes('..'))return res.writeHead(404).end()
 const source=asset&&!fs.existsSync(file)?path.basename(file):file
 if(!fs.existsSync(source))return res.writeHead(404).end()
 res.setHeader('Content-Type',({'.ogg':'audio/ogg','.wav':'audio/wav','.png':'image/png','.woff2':'font/woff2','.html':'text/html; charset=utf-8','.js':'text/javascript','.glb':'model/gltf-binary'})[path.extname(file)])
 fs.createReadStream(source).on('error',()=>res.destroy()).pipe(res)
})
require('./rooms.cjs')(server)
const port=Number(process.env.PORT||4174)
server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('http://127.0.0.1:'+server.address().port))




