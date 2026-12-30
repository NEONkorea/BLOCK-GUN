let b=require('fs').readFileSync('old_temple_site_in_nepal.glb'),l=b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,20+l))
let h=Array.from({length:100},()=>Array(100).fill(-1))
for(let m of g.meshes){
let p=m.primitives[0],a=g.accessors[p.attributes.POSITION],v=g.bufferViews[a.bufferView],name=g.materials[p.material].name
if(['Grass','Wall_Banner'].includes(name))continue
let pos=i=>Array.from({length:3},(_,k)=>b.readFloatLE(28+l+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||12)+4*k)*30)
for(let i=0;i<a.count;i+=4){
let pts=[0,1,2,3].map(j=>pos(i+j)),[x,z,y]=[0,1,2].map(k=>pts.reduce((s,p)=>s+p[k],0)/4)
if(pts.every(p=>p[2]==y)&&x<100&&z<100&&x>=0&&z>=0)h[z|0][x|0]=Math.max(h[z|0][x|0],Math.round(y))
}}
h.forEach((r,i)=>{if(i%2==0)console.log(i.toString().padStart(2),r.map(y=>' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'[y+1]||'#').join(''))})
