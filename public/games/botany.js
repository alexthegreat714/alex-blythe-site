'use strict';
// TreeGen Studio meshes and their baked side views use a common metre-high root frame.
function botanicalBytes(s){
 const raw=atob(s),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return bytes
}
function botanicalMesh(p){
 const g=new THREE.BufferGeometry(),data=new THREE.InterleavedBuffer(new Float32Array(botanicalBytes(p.mesh.v).buffer),12);
 for(const [name,n,j] of [['position',3,0],['normal',3,3],['hue',3,6],['uv',2,9],['leaf',1,11]]){
  g.setAttribute(name,new THREE.InterleavedBufferAttribute(data,n,j))
 }
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(botanicalBytes(p.mesh.idx).buffer),1));return g
}
function botanicalMaps(p){
 const [wood,blade]=p.maps.map(({width,pixels},i)=>{
  const tex=new THREE.DataTexture(botanicalBytes(pixels),width,width);
  if(!i)tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return {value:tex}
 });
 return {wood,blade}
}
