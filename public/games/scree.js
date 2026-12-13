'use strict';
// Exact triangle intersection for the diagonal in gridMesh, including a collapsing shelf.
function trailFloor(c,x,z){
 if(c.climb?.fine(x,z))return c.height(x,z);
 const u=Math.floor(x),v=Math.floor(z),a=x-u,b=z-v;
 return (c.soil.ruts?.depth(x,z)||0)+(1-Math.max(a,b))*c.height(u,v)+Math.min(a,b)*c.height(u+1,v+1)+Math.abs(a-b)*c.height(u+(a>b?1:0),v+(b>a?1:0))
}

// Broken sandstone flakes. The chipped rim catches light, the base darkens
// where the stone is sunk into the fines. Local Y follows the bed normal.
function flake(){
 const g=new T.BufferGeometry(),p=[],colors=[],idx=[];
 const rim=[1,.76,1.02,.85,1.09,.96,.79];
 for(let j=0;j<3;j++)for(let i=0;i<7;i++){
  const a=i*.8976+.097*Math.sin(i*6.8),s=rim[i]*[.78,1,.71+.14*Math.sin(i*4)][j];
  const y=[-.95,.19+.27*Math.sin(i*3.5),.84+.16*Math.cos(a)][j];
  p.push(s*Math.sin(a)+.15*j,y,s*Math.cos(a)-.09*j);
  const l=[.16,.56,1][j]*(.95+.11*Math.sin(i*2));
  colors.push(l,l,l);
  if(j){const m=j*7+i,n=j*7+(i+1)%7;idx.push(m-7,n-7,n,m-7,n,m)}
 }
 for(let i=1;i<6;i++)idx.push(14,14+i,15+i,0,i+1,i);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(idx);g.computeVertexNormals();return g
}
const flakeMat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
const chipShadow=new T.ShaderMaterial({
 transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
 vertexShader:`varying vec2 q;void main(){
 q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec2 q;void main(){
 gl_FragColor=vec4(.054,.021,.012,.61*(1.-smoothstep(.13,1.,dot(q,q))));
 }`
});
function gravelBed(c,ground){
 const stones=[],cells=new Map(),active=new Set(),changed=new Set(),displaced=new Set();
 let seed=1576+c.i;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const key=(x,z)=>Math.floor(x)+4096*Math.floor(z);
 function locate(b){
  const id=key(b.x,b.z);
  if(id===b.cell)return;
  cells.get(b.cell)?.delete(b);
  if(!cells.has(id))cells.set(id,new Set());
  cells.get(id).add(b);b.cell=id
 }
 function add(x,z,r,a){
  // Exclude overlapping siblings so they can be dislodged individually.
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const cell=cells.get(key(x+i,z+j));if(!cell)continue;
   for(const other of cell)if((x-other.x)**2+(z-other.z)**2<(r+other.r)**2*.88)return
  }
  const b={id:stones.length,x,z,r,a,x0:x,z0:z,a0:a,width:r*(.44+.46*rng()),h:r*(.26+.37*rng()),
   dx:0,dz:0,vy:0,lift:0,roll:0,locked:false};
  stones.push(b);locate(b)
 }
 // Concentrate coarse fragments below rock seams, with smaller flakes at the edges.
 function deposit(x,z,a,size,count,spread){
  const cs=Math.cos(a),sn=Math.sin(a);
  for(let i=0;i<count;i++){
   const reach=i?Math.sqrt(rng()):0,angle=rng()*6.28;
   const u=reach*spread*Math.cos(angle),v=reach*spread*.42*Math.sin(angle);
   const r=size*(i?(.16+.68*rng()**2)*(1-.47*reach):1);
   add(x+cs*u-sn*v,z+sn*u+cs*v,r,a+rng()*2.4)
  }
 }
 const sample={};
 for(const {k,kind,offset} of c.soil.zones)if(kind){
  for(let j=0;j<52;j++){
   const [x,,z]=ground(k,offset+(rng()-.5)*(kind===1?4.6:2.54),(rng()-.5)*17,0);
   c.soil.sample(sample,x,z);
   if(sample[kind]<.24)continue;
   deposit(x,z,rng()*3.14,.035+.065*rng()**2,6+(rng()*11|0),.29+rng()*.78)
  }
 }
 for(let k=1;k<c.end;k+=2+Math.floor(rng()*6)){
  const [x,,z]=ground(k,(rng()<.5?1:-1)*(1.98+rng()**.74*5),rng(),0);
  deposit(x,z,rng()*3.14,.038+.12*rng()**2,8+(rng()*12|0),.48+rng()*.92)
 }
 const mesh=new T.InstancedMesh(flake(),flakeMat,stones.length);
 const shade=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),chipShadow,stones.length);
 mesh.receiveShadow=true;
 for(const o of [mesh,shade]){
  o.instanceMatrix.setUsage(T.DynamicDrawUsage);
  o.frustumCulled=false;scene.add(o)
 }
 const pose=new T.Object3D(),up=new V(0,1,0),norm=new V(),ink=new T.Color();
 function update(b){
  const {x,z,r,h,width}=b,y=trailFloor(c,x,z),d=Math.max(.035,r*.75);
  const gx=(trailFloor(c,x+d,z)-trailFloor(c,x-d,z))/(2*d);
  const gz=(trailFloor(c,x,z+d)-trailFloor(c,x,z-d))/(2*d);
  norm.set(-gx,1,-gz).normalize();
  pose.quaternion.setFromUnitVectors(up,norm);pose.rotateY(b.a);
  pose.position.set(x,y+.002,z);
  const w=1/(1+b.lift*8);
  pose.scale.set(width*1.85*w,1,r*1.64*w);pose.updateMatrix();shade.setMatrixAt(b.id,pose.matrix);
  pose.position.y=y+h*.04+b.lift;pose.rotateX(b.roll);
  pose.scale.set(width,h,r);pose.updateMatrix();mesh.setMatrixAt(b.id,pose.matrix)
 }
 function flush(){
  if(!changed.size)return;
  for(const b of changed)update(b);
  changed.clear();mesh.instanceMatrix.needsUpdate=shade.instanceMatrix.needsUpdate=true
 }
 for(const b of stones){
  ink.setHex([0x96573a,0x884a32,0x824532,0x69392a,0x995637,0x78432f][rng()*6|0]);
  mesh.setColorAt(b.id,ink.multiplyScalar(.73+.36*rng()));changed.add(b)
 }
 flush();
 function disturb(t,angle,speed,shear){
  if(Math.abs(speed)+Math.abs(shear)<.06&&t.fallen<.0001)return 0;
  let hit=0;
  const sn=Math.sin(angle),cs=Math.cos(angle);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const nearby=cells.get(key(t.x+i,t.z+j));if(!nearby)continue;
   for(const b of nearby){
    if(Math.abs(b.x-t.x)<.4&&Math.abs(b.z-t.z)<.4)changed.add(b);
    if(b.lift>.012||(b.locked&&Math.abs(shear)<b.shear+1.55))continue;
    const x=b.x-t.x,z=b.z-t.z,side=x*cs-z*sn,along=x*sn+z*cs;
    if(Math.abs(side)>.149+b.width||Math.abs(along)>.125+b.r)continue;
    // Rolling compresses the center and squeezes the shoulders. Only excess
    // tread speed shears material backwards. Heavy plates barely shift.
    const mobility=clamp((.146-b.r)*8.6,.06,1)*t.load;
    const edge=clamp(Math.abs(side)/.15,0,1);
    // One strike per new contact. A glancing blow transfers less energy.
    if(!b.locked&&b.h>.007){
     const coverage=1-.67*clamp(Math.abs(side)/(.149+b.width),0,1)**2;
     hit=Math.max(hit,Math.abs(speed)*Math.sqrt(b.h)*coverage*t.load*.69)
    }
    const roll=Math.min(1,Math.abs(speed)*.72);
    const lateral=Math.sign(side)*edge*(.68*roll+.21*Math.abs(shear))*mobility;
    const back=(shear*.44-speed*.036)*mobility;
    const energy=(Math.abs(shear)+t.fallen*14)*mobility;
    b.dx=cs*lateral+sn*back;b.dz=-sn*lateral+cs*back;
    b.vy=Math.min(1.12,Math.max(0,energy-.82)*.19)*(.56+.42*Math.sin(b.id*7));
    b.shear=Math.abs(shear);b.locked=true;active.add(b);displaced.add(b)
   }
  }
  return hit
 }
 function advance(dt,tires){
  for(const b of active){
   if(b.locked&&tires.every(t=>(b.x-t.x)**2+(b.z-t.z)**2>.107))b.locked=false;
   if(b.vy>0||b.lift>0){
    b.vy-=9.81*dt;b.lift+=b.vy*dt;
    if(b.lift<=0){b.lift=0;b.vy=0}
   }
   if(!b.lift&&(b.dx||b.dz)){
    const d=.07,gradeX=(trailFloor(c,b.x+d,b.z)-trailFloor(c,b.x-d,b.z))/(2*d);
    const gradeZ=(trailFloor(c,b.x,b.z+d)-trailFloor(c,b.x,b.z-d))/(2*d);
    b.dx-=dt*6*gradeX;b.dz-=dt*6*gradeZ;
    const friction=Math.max(0,1-(5.1+Math.max(0,6*hypot(gradeX,gradeZ)-4.6))*dt/Math.max(.001,hypot(b.dx,b.dz)));
    b.dx*=friction;b.dz*=friction
   }
   const travel=dt*hypot(b.dx,b.dz);
   if(travel||b.roll||b.lift){
    b.a+=travel*.34/b.r;b.roll=b.lift?Math.min(1.12,b.lift/b.r):0;
    b.x+=b.dx*dt;b.z+=b.dz*dt;locate(b);changed.add(b)
   }
   if(!travel&&!b.lift&&!b.locked)active.delete(b)
  }
 }
 function reset(){
  for(const b of stones){
   b.x=b.x0;b.z=b.z0;b.a=b.a0;b.dx=b.dz=b.lift=b.vy=b.roll=0;b.locked=false;
   locate(b);changed.add(b)
  }
  displaced.clear();active.clear();flush()
 }
 function settle(){
  for(const k of c.soil.dirty){
   const x=k%c.n-c.m,z=Math.floor(k/c.n)-c.m;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const cell=cells.get(key(x+i,z+j));if(cell)for(const b of cell)changed.add(b)
   }
  }
  flush()
 }
 return {stones,disturb,advance,reset,settle,flush,displaced}
}
