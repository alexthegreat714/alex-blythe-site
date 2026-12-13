'use strict';
// Subdivide only loose cells. Keep the same diagonal and pin the edge to the
// original surface. Compaction is cosmetic and never changes gate scoring.
function deformableBed(c){
 const N=10,row=32768,ids=new Map(),v=[],f=[],mask=[],tmp={},changed=new Set(),touched=new Set();
 const id=(x,z)=>x+row*z;
 function vertex(x,z){
  const k=id(x,z);
  if(ids.has(k))return ids.get(k);
  const i=mask.length;ids.set(k,i);
  const u=x/N,w=z/N;
  v.push(u,trailFloor(c,u,w),w);
  c.soil.sample(tmp,u,w);mask.push(tmp[0]+.56*tmp[1]);
  return i
 }
 // Called from gridMesh while building the one-meter tiles.
 function keep(x,z){
  const k=4*(x+c.m+c.n*(z+c.m)),a=c.soil.map;
  if(!c.climb?.fine(x+.5,z+.5)&&!(a[k]||a[k+1]||a[k+4]||a[k+5]||a[k+4*c.n]||a[k+4*c.n+1]||a[k+4*c.n+4]||a[k+4*c.n+5]))return true;
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
   const u=x*N+i,w=z*N+j;
   const a=vertex(u,w),b=vertex(u,w+1),d=vertex(u+1,w+1),e=vertex(u+1,w);
   f.push(a,b,d,a,d,e)
  }
  return false
 }
 function build(){
  const geo=mesh(v,f,rockShader).geometry,pos=geo.attributes.position,norm=geo.attributes.normal;
  terrainNormals(geo,c,c.climb?.1:1);
  pos.setUsage(T.DynamicDrawUsage);norm.setUsage(T.DynamicDrawUsage);
  const base=pos.array.slice(),originalNormals=norm.array.slice(),offsets=new Float32Array(mask.length);
  v.length=f.length=0;
  const pending=new Set();
  function depth(x,z){
   x*=N;z*=N;
   const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j,k=id(i,j);
   return (offsets[ids.get(k)]||0)*(1-Math.max(a,b))+(offsets[ids.get(k+row+1)]||0)*Math.min(a,b)
    +(offsets[ids.get(k+(a>b?1:row))]||0)*Math.abs(a-b)
  }
  function press(t,angle,v,dt){
   const work=(Math.abs(v)+1.38*Math.abs(t.shear))*dt*t.load;
   if(work<.0001||t[0]+t[1]<.011)return;
   const cs=Math.cos(angle),sn=Math.sin(angle);
   const u=Math.round(t.x*N),w=Math.round(t.z*N);
   for(let i=u-3;i<=u+3;i++)for(let j=w-3;j<=w+3;j++){
    const k=id(i,j),l=ids.get(k);
    if(l===undefined||!mask[l])continue;
    const x=i/N-t.x,z=j/N-t.z,side=Math.abs(x*cs-z*sn),along=x*sn+z*cs;
    const force=work*Math.max(0,1-(along/.173)**2);
    if(!force||side>.29)continue;
    const tread=clamp((.18-side)*16,0,1);
    const lip=Math.max(0,1-Math.abs(side-.206)/.081);
    const d=offsets[l],limit=mask[l]*(.041+.033*t.slip);
    const compaction=clamp(1-(tread? -d/limit:d/(.019*mask[l])),0,1);
    const next=clamp(d+force*mask[l]*(.067*lip-.24*tread)*compaction,Math.min(-limit,d),.019*mask[l]);
    if(Math.abs(next-d)<.00005)continue;
    offsets[l]=next;pos.setY(l,base[l*3+1]+next);
    changed.add(k);touched.add(k)
   }
  }
  function flush(){
   if(!changed.size)return false;
   for(const k of changed){
    for(const d of [0,1,-1,row,-row])pending.add(k+d)
   }
   let lo=mask.length,hi=0;
   for(const k of pending){
    const i=ids.get(k);
    if(i===undefined)continue;
    lo=Math.min(lo,i);hi=Math.max(hi,i);
    const dx=(offsets[ids.get(k+1)]-offsets[ids.get(k-1)])*N*.5-originalNormals[i*3]/originalNormals[i*3+1];
    const dz=(offsets[ids.get(k+row)]-offsets[ids.get(k-row)])*N*.5-originalNormals[i*3+2]/originalNormals[i*3+1];
    if(!Number.isFinite(dx+dz))continue;
    const scale=1/Math.sqrt(1+dx*dx+dz*dz);
    norm.setXYZ(i,-dx*scale,scale,-dz*scale)
   }
   for(const b of [pos,norm]){
    b.addUpdateRange(3*lo,3*(hi-lo+1));b.needsUpdate=true
   }
   changed.clear();pending.clear();return true
  }
  function reset(){
   for(const k of touched){
    const i=ids.get(k);pos.setY(i,base[3*i+1]);offsets[i]=0;changed.add(k)
   }
   touched.clear();flush();norm.array.set(originalNormals);norm.clearUpdateRanges();norm.needsUpdate=true
  }
  return {press,depth,flush,reset}
 }
 return {keep,build}
}
