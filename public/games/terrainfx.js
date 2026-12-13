'use strict';
// The ribbon records swept contact patches in world space. Lug spacing is in
// meters. A slipping tire smears the print, wet tread carries soil onto rock.
const trailFX=(()=>{
 const segments=760,cols=7,stride=2*cols,paths=new T.BufferGeometry(),faces=[];
 const xyz=new T.BufferAttribute(new Float32Array(segments*stride*3),3);
 const trace=new T.BufferAttribute(new Float32Array(segments*stride*4),4);
 for(let k=0;k<segments*stride;k+=stride)for(let l=k;l<k+cols-1;l++)
  faces.push(l,l+1,l+cols,l+cols,l+1,l+cols+1);
 paths.setIndex(faces);paths.setAttribute('position',xyz);paths.setAttribute('trace',trace);
 const marks=new T.Mesh(paths,new T.ShaderMaterial({
  uniforms:{grain:shared.grain},transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  vertexShader:`attribute vec4 trace;varying vec4 line;
   void main(){line=trace;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 line; uniform sampler2D grain;
   void main(){
    vec2 dust=texture2D(grain,line.xy*vec2(.023,.132)).rg;
    float u=abs(line.x)+.098*(dust.r-.5),edge=1.-smoothstep(.58,1.,u);
    float v=line.y*6.7;
    float row=v+step(0.,line.x)*.49+(u<.39?u*.71:.67-u*.55);
    float blocks=1.-smoothstep(.235,.32,abs(fract(row)-.5));
    float cuts=smoothstep(.013,.053,abs(u-.39))*smoothstep(.01,.08,u);
    float close=1.-smoothstep(.24,.87,fwidth(v));
    float tread=mix(.45,blocks*cuts,close*(1.-line.w));
    float alpha=line.z*edge*(.21+.65*tread+.21*line.w)*(.48+.64*dust.g);
    vec3 col=mix(vec3(.089,.038,.019),vec3(.032,.013,.007),tread);
    gl_FragColor=vec4(col,alpha);
   }`
 }));
 marks.frustumCulled=false;world.add(marks);
 let mark=0,last=-1,rumble=0,centerX=0,centerZ=0;
 const tails=Array.from({length:4},()=>({}));
 function clear(){
  mark=rumble=0;last=-1;
  if(c){c.soil.ruts.reset();c.soil.gravel.reset()}
  paths.setDrawRange(0,0);marks.visible=false;
  dustAge.fill(1);dustDebt.fill(0)
 }
 function step(r,dt){
  const {c,tires,yaw,v}=r,speed=Math.abs(v),bed=c.soil.gravel;
  centerX=r.x;centerZ=r.z;rumble-=dt;
  let loss=0,hit=0;
  const placed=last!==r.placement;
  const follow=1-Math.exp(-dt*17.25);
  for(let i=0;i<4;i++){
   const t=tires[i],tail=tails[i];
   const steer=i<2?Math.atan2(Math.tan(.65*r.steer),1-(i%2?1:-1)*r.s.width*.47*Math.tan(.65*r.steer)/r.s.wb):0;
   const angle=yaw-steer,wet=t[0],grit=t[1]+t[2];
   if(placed)Object.assign(tail,{x:t.x,z:t.z,wet:0,phase:0,angle,height:r.contacts[i],rise:0,armed:true});
   // Track each tire independently so the opposite wheel cannot cancel a bump.
   // Subtract the recent slope velocity to keep a steady climb quiet.
   const rise=(r.contacts[i]-tail.height)/dt,change=rise-tail.rise;
   tail.height=r.contacts[i];tail.rise+=change*follow;
   const shock=(change>0?change:-.55*change)*t.load;
   if(shock<.10)tail.armed=true;
   if(tail.armed&&shock>=.155){hit=Math.max(hit,shock);tail.armed=false}
   loss+=t.fallen;
   c.soil.ruts.press(t,angle,v,dt);
   hit=Math.max(hit,bed.disturb(t,angle,v,t.shear));
   const d=hypot(t.x-tail.x,t.z-tail.z);
   tail.wet=Math.max(tail.wet-dt*(.045+speed*.18),wet);
   if(d<.119)continue;
   const smear=clamp(Math.abs(t.shear)*.27+(r.braking?.26:0),0,1);
   const alpha=clamp((.57*tail.wet+.39*grit+.09*smear)*t.load,0,.65);
   const phase=tail.phase+d*(v<0?-1:1);
   if(alpha>.015&&d<.8){
    const j=mark++%segments;
    for(let k=0;k<stride;k++){
     const sign=(k%cols)*2/(cols-1)-1,w=sign*.198,a=k<cols?angle:tail.angle;
     const x=(k<cols?t.x:tail.x)+Math.cos(a)*w,z=(k<cols?t.z:tail.z)-Math.sin(a)*w;
     xyz.setXYZ(j*stride+k,x,trailFloor(c,x,z)+.005,z);
     trace.setXYZW(j*stride+k,sign,k<cols?phase:tail.phase,alpha,smear)
    }
    paths.setDrawRange(0,6*(cols-1)*Math.min(mark,segments));
    xyz.needsUpdate=trace.needsUpdate=marks.visible=true
   }
   tail.x=t.x;tail.z=t.z;tail.angle=angle;tail.phase=phase
  }
  bed.advance(dt,tires);
  if(loss>.006&&rumble<=0){trailSound.play('grit',.32,.69);rumble=.54}
  last=r.placement;
  return !placed&&speed>.28&&hit>=.155?hit:0
 }
 function draw(c){
  if(c.soil.ruts.flush()||c.soil.dirty.size){
   for(let i=0;i<Math.min(mark,segments);i++){
    const k=i*stride;
    if(Math.abs(xyz.getX(k)-centerX)>5||Math.abs(xyz.getZ(k)-centerZ)>5)continue;
    for(let j=k;j<k+stride;j++)xyz.setY(j,trailFloor(c,xyz.getX(j),xyz.getZ(j))+.005)
   }
   xyz.needsUpdate=true;syncBed(c)
  }
  c.soil.gravel.flush()
 }
 return {step,draw,clear,marks}
})();
