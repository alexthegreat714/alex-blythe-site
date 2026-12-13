'use strict';
// One near batch per TreeGen recipe. All distant species share a single draw.
const plantAtlas=new T.TextureLoader().load(floraAtlas);
plantAtlas.premultiplyAlpha=true;
const plantLibrary=floraAssets.map(p=>({geometry:botanicalMesh(p),maps:botanicalMaps(p),radius:p.mesh.rad*1.055}));
// The GPU buffers and textures own the data from here on.
for(const p of floraAssets){delete p.mesh.v;delete p.mesh.idx;delete p.maps}
const plantView={value:new V()};
const pushNow=new T.Vector4(),pushPrev=new T.Vector4();
const bladeVertex=`
 attribute vec4 root,form;
 attribute vec3 tint;
 uniform vec3 viewer,lightDir;
 uniform vec4 rigPose,previous;
 uniform vec2 rigSize;
 uniform float time;
 varying vec3 colorOut;
 varying vec2 tex;
 varying float kind,blend;
 #ifdef CARD
 varying vec2 nextTex;
 varying float fraction;
 #else
 attribute vec3 hue;
 attribute float leaf;
 #endif
 vec2 repel(vec2 p,vec4 rig){
  vec2 d=p-rig.xy;
  vec2 v=vec2(dot(d,vec2(rig.z,-rig.w)),dot(d,rig.wz));
  vec2 excess=v-clamp(v,-rigSize-vec2(0.,.38),rigSize+vec2(0.,.38));
  float f=1.-smoothstep(.01,.46,length(excess));
  vec2 dir=normalize(excess+vec2(v.x<0.?-.18:.18,.022));
  return f*vec2(dot(dir,rig.zw),dot(dir,vec2(-rig.w,rig.z)));
 }
 void main(){
  vec3 eye=viewer-root.xyz;
  float d=length(eye);
  float angle=form.x;
  mat2 yaw=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  float species=form.y;
  bool grass=species==4.||species==7.;
  float flex=grass?.089:(species==3.?.003:(species==2.||species==6.?.019:.052));
  float phase=dot(root.xz,vec2(.53,.28))+1.92*time;
  float gust=sin(phase)+.39*cos(time*3.8+root.z*1.9);
  vec3 q;
  blend=smoothstep(form.z*.79,form.z,d);
  #ifdef CARD
   vec2 face=normalize(eye.xz+vec2(.0001,0.));
   float shot=mod((atan(face.x,face.y)-angle)*1.273239545,8.);
   fraction=smoothstep(.14,.86,fract(shot));
   vec2 clipped=clamp(uv,.011,.989);
   tex=(vec2(floor(shot),species)+clipped)*.125;
   nextTex=(vec2(mod(floor(shot)+1.,8.),species)+clipped)*.125;
   q=vec3(face.y,0.,-face.x)*(uv.x-.5)*2.*form.w;
   q.y=uv.y*1.12-.07;
   colorOut=tint*(.8+.27*uv.y);
   kind=0.;
  #else
   q=position;q.xz=yaw*q.xz;
   vec3 nn=normal;nn.xz=yaw*nn.xz;
   float key=dot(nn,lightDir);
   float sun=.81+.38*max(key,0.)+.16*max(-key,0.)*leaf;
   colorOut=tint*sqrt(max(hue,vec3(0.)))*sun*(.72+.42*clamp(position.y,0.,1.))*(.92+.11*nn.y);
   kind=leaf;tex=uv;
  #endif
  float height=clamp(q.y,0.,1.);
  float exposure=sin(12.19*angle+root.x);
  q.xz*=1.+exposure*.175;
  q.y*=1.-.13*exposure;
  q.xz+=vec2(.09,.045)*exposure*height*height;
  colorOut*=vec3(.93,.93,.975)+vec3(.082,.066,.041)*cos(angle*9.78+root.z);
  q.xz+=vec2(1.,.36)*height*height*flex*(gust+.19*sin(phase*3.+q.x*8.));
  if(d<20. && flex>.04){
   vec2 push=repel(root.xz,rigPose),tail=repel(root.xz,previous);
   if(dot(tail,tail)*.48>dot(push,push))push=tail*.69;
   q.xz+=push*height*(grass?.76:.36);
   q.y-=height*height*dot(push,push)*(grass?.56:.16);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(root.xyz+q*root.w,1.);
 }`;
const bladeFragment=`
 varying vec3 colorOut;
 varying vec2 tex;
 varying float kind,blend;
 #ifdef CARD
 uniform sampler2D views;
 varying vec2 nextTex;
 varying float fraction;
 #else
 uniform sampler2D blade,wood;
 #endif
 #include <packing>
 void main(){
  float pattern=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  #ifdef CARD
   if(pattern>=blend)discard;
   vec4 a=mix(texture2D(views,tex,-.87),texture2D(views,nextTex,-.87),fraction);
   if(a.a<.025)discard;
   a.rgb/=max(.035,a.a);
  #else
   if(pattern<blend)discard;
   vec4 a=kind>.5?texture2D(blade,tex):texture2D(wood,tex);
   if(a.a<.285)discard;
  #endif
  #ifdef DEPTH_ONLY
   gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
  #else
   #ifdef CARD
    gl_FragColor=vec4(a.rgb*colorOut,clamp(a.a*1.33,0.,1.));
   #else
    gl_FragColor=vec4(a.rgb*colorOut,1.);
   #endif
  #endif
 }`;
function leafMaterial(id,depth=false){
 return new T.ShaderMaterial({side:T.DoubleSide,defines:id<0?{CARD:1}:depth?{DEPTH_ONLY:1}:{},
  uniforms:{viewer:plantView,lightDir:shared.lightDir,rigPose:{value:pushNow},previous:{value:pushPrev},rigSize:shared.rigSize,
   time:shared.windTime,...(id<0?{views:{value:plantAtlas}}:plantLibrary[id].maps)},
  vertexShader:bladeVertex,fragmentShader:bladeFragment})
}
const nearMats=plantLibrary.map((_,id)=>[leafMaterial(id),leafMaterial(id,true)]);
const cardMat=leafMaterial(-1);
cardMat.transparent=true;cardMat.depthWrite=false;cardMat.forceSinglePass=true;
let field=null;
function plantBatch(id,limit){
 const g=new T.InstancedBufferGeometry(),base=id<0?new T.PlaneGeometry():plantLibrary[id].geometry;
 // Copy into sector-owned buffers. The scene disposer releases these on transitions.
 g.setIndex(base.index.clone());
 const sharedBuffers={};
 for(const name of Object.keys(base.attributes))g.setAttribute(name,base.attributes[name].clone(sharedBuffers));
 const attr=n=>new T.InstancedBufferAttribute(new Float32Array(limit*n),n).setUsage(T.DynamicDrawUsage);
 const root=attr(4),form=attr(4),tint=attr(3);
 g.setAttribute('root',root);g.setAttribute('form',form);g.setAttribute('tint',tint);
 const o=new T.Mesh(g,id<0?cardMat:nearMats[id][0]);
 o.frustumCulled=false;o.userData.botany=id;
 if(id>=0){o.castShadow=true;o.customDepthMaterial=nearMats[id][1]}
 scene.add(o);
 return {g,o,add(p,range){
  const i=g.instanceCount++;
  root.setXYZW(i,p.x,p.y,p.z,p.h);form.setXYZW(i,p.angle,p.id,range,plantLibrary[p.id].radius);
  tint.setXYZ(i,p.red,p.green,p.blue)
 },commit(){
  o.visible=g.instanceCount>0;
  if(o.visible)root.needsUpdate=form.needsUpdate=tint.needsUpdate=true
 }}
}
function growSector(plants){
 const count=plantLibrary.map(()=>0);
 for(const p of plants)count[p.id]++;
 const batches=count.map((n,i)=>plantBatch(i,Math.max(1,n)));
 batches.push(plantBatch(-1,Math.max(1,plants.length)));
 field={plants,batches,x:Infinity,z:Infinity};
 pushPrev.copy(shared.rigPose.value);pushNow.copy(pushPrev);
 updateFlora(null,0,true)
}
function updateFlora(run,dt,force=false){
 if(!field)return;
 plantView.value.copy(cam.position);
 const {x,z}=cam.position;
 const {plants,batches}=field;
 pushNow.copy(shared.rigPose.value);
 if(force||Math.hypot(pushNow.x-pushPrev.x,pushNow.y-pushPrev.y)>4)pushPrev.copy(pushNow);
 else pushPrev.lerp(pushNow,1-Math.exp(-dt*7));
 if(!force&&field.scenic===scenic&&(field.x-x)**2+(field.z-z)**2+(field.y-cam.position.y)**2<.16)return;
 field.x=x;field.z=z;field.y=cam.position.y;field.scenic=scenic;
 for(const b of batches)b.g.instanceCount=0;
 // Far foliage is alpha blended. Draw the backmost clumps first.
 const far=[];
 for(const p of plants){
  const d2=(x-p.x)**2+(z-p.z)**2;
  const grass=p.id===4||p.id===7;
  if(d2>(grass?42*42:p.h>1.3?200*200:105*105))continue;
  
  const range=(scenic?1:.67)*(grass?9:clamp(p.h*11,5.8,24));
  if(d2<(range+1)**2)batches[p.id].add(p,range);
  // Camera height can exceed the handoff range on a fin. Use 3D distance.
  if(d2+(cam.position.y-p.y)**2>(range*.79-.85)**2){p.sort=d2;p.range=range;far.push(p)}
 }
 far.sort((a,b)=>b.sort-a.sort);
 for(const p of far)batches[8].add(p,p.range);
 for(const b of batches)b.commit()
}
