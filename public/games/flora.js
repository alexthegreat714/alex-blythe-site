'use strict';
const pads=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
pads.onBeforeCompile=s=>{
 s.vertexShader='varying vec2 dots;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndots=uv;');
 s.fragmentShader='varying vec2 dots;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 if(dots.x<-.5){
  float edge=smoothstep(.77,.98,abs(dots.x+2.));
  float fibers=sin(dots.x*26.+dots.y*3.);
  diffuseColor.rgb*=1.+.075*fibers*(1.-smoothstep(.008,.14,fwidth(dots.x)));
  diffuseColor.rgb+=edge*vec3(.081,.068,.032);
 }
 if(dots.x>0.){
  vec2 q=vec2(dots.x*6.,dots.y*9.);
  q.x+=.5*mod(floor(q.y),2.);
  float d=length(fract(q)-.5);
  float fade=1.-smoothstep(.14,.63,length(fwidth(q)));
  diffuseColor.rgb*=1.-.39*fade*(1.-smoothstep(.07,.17,d));
  diffuseColor.rgb+=vec3(.39,.29,.13)*fade*(1.-smoothstep(.02,.085,d));
 }
 `)
};
function desertPlants(c,ground){
 const {height,heading}=c;
 // Dedicated stream keeps plant placement independent of particles and wildlife.
 let state=1276+c.i*51+Math.floor(c.data.center[0]);
 const rnd=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const wind=shared.lightDir.value;
 const sky=shared.lightGrid.value.image;
 function lightAt(x,z){
  const u=clamp(Math.round((x+c.m)*.5),0,sky.width-1);
  const v=clamp(Math.round((z+c.m)*.5),0,sky.height-1);
  const idx=(u+sky.width*v)*4;
  return .19+.28*sky.data[idx]/255+.53*sky.data[idx+2]/255
 }
 let hard;
 function fresh(){return {v:[],col:[],uv:[],idx:[]}}
 function put(b,x,y,z,color,u=0,v=0){
  b.v.push(x,y,z);b.col.push(color.r,color.g,color.b);b.uv.push(u,v)
 }
 function bake(b,mat){
  if(!b.idx.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
  g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
  g.setIndex(b.idx);if(b===hard)g.computeVertexNormals();
  const o=new T.Mesh(g,mat);o.userData.plants=true;
  o.castShadow=true;o.receiveShadow=b===hard;scene.add(o)
 }
 function stem(x,y,z,dx,dy,dz,r,end,shade){
  const start=hard.v.length/3;
  const axis=new V(dx,dy,dz).normalize(),side=new V(1,0,0).cross(axis).normalize(),up=new V().crossVectors(axis,side);
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3,pt=side.clone().multiplyScalar(Math.sin(angle)).addScaledVector(up,Math.cos(angle));
   const base=new T.Color(shade).multiplyScalar(.68+.43*rnd());
   for(let t of [0,1]){
    const size=t?end:r;
    put(hard,x+t*dx+size*pt.x,y+t*dy+size*pt.y,z+t*dz+size*pt.z,base)
   }
   const j=start+i*2,k=start+(i+1)%6*2;
   hard.idx.push(j,j+1,k,k,j+1,k+1)
  }
 }
 function yucca(x,y,z,h){
  c.shade(x,z,h*.83,.83);
  // Independent leaf variation keeps the other plants in their original places.
  const saved=state;
  const phase=rnd()*6.28;
  const blades=52;
  for(let j=0;j<blades;j++){
   const a=phase+j*2.39996+.34*rnd(),r=j/blades,cs=Math.cos(a),sn=Math.sin(a);
   const len=h*(.51+.58*rnd()),w=h*(.008+.015*rnd());
   const curl=.25+.82*rnd(),twist=2.45*(rnd()-.5),bend=.32*(rnd()-.5);
   const old=r>.64+.23*rnd(),dry=old?.38+.48*rnd():.83+.21*rnd();
   const shade=new T.Color(old?0x928065:[0x66725c,0x718361,0x7f8a69,0x64735a][j%4]);
   const straw=new T.Color(0xc4a172);
   let k=hard.v.length/3;
   for(let i=0;i<=6;i++){
    const t=i/6,arc=.11+1.22*r+.27*bend;
    const spread=len*(.046+t*Math.sin(arc)+.12*t*t*curl);
    const tip=y-.035+len*(t*Math.cos(arc)+.42*r*t*(1-t)-curl*r*r*t*t*.48);
    const root=height(x+spread*cs-len*bend*t*t*sn,z+spread*sn+len*bend*t*t*cs);
    const raised=Math.max(tip,root-.032+.086*Math.min(1,t*3));
    const side=len*bend*t*t;
    const roll=.27+twist*t;
    const half=w*(.64+.62*Math.sin(t*Math.PI))*(1-t**3);
    const tint=shade.clone().lerp(straw,clamp((t-dry)*11,0,1)).multiplyScalar(.21+.91*Math.sqrt(t));
    for(const sign of [-1,0,1]){
     const u=side+sign*half*Math.cos(roll);
     const v=spread+half*(sign?.18:-.25);
     put(hard,x+v*cs-u*sn,raised+half*sign*Math.sin(roll),z+v*sn+u*cs,tint.clone().multiplyScalar(sign===0?.76:sign<0?1.17:1.02),-2-sign,t)
    }
    if(i)for(let l=k;l<k+2;l++)hard.idx.push(l-3,l-2,l,l,l-2,l+1);
    k+=3
   }
  }
  // The dry, branched flower stalk persists on a minority of rosettes.
  if(Math.sin(x*31+z*11)>.44){
   const dx=.15*h*Math.cos(phase),dz=.15*h*Math.sin(phase);
   stem(x,y,z,dx,1.68*h,dz,.016*h,.006*h,0xa08258);
   for(let i=0;i<13;i++){
    const t=.68+i*.024,a=phase+2.4*i,l=h*(1.05-t)*.43;
    const u=x+t*dx,v=z+t*dz,w=y+t*1.68*h;
    const ox=l*Math.cos(a),oz=l*Math.sin(a);
    stem(u,w,v,ox,l*.57,oz,.005*h,.003*h,0x97764e);
    stem(u+ox,w+l*.57,v+oz,ox*.09,h*.046,oz*.09,h*.014,h*.007,0x805c3c)
   }
  }
  state=saved;
  for(let j=0;j<82;j++)rnd()
 }
 // Root checks use the same signed slope and accumulated soil as the material.
 // Check a broad footprint too, so a narrow ledge cannot support a tree.
 const clear=(x,z,w)=>!c.p.some(([u,v])=>(u-x)**2+(v-z)**2<w*w);
 function rooted(x,z,r,w){
  if(!clear(x,z,w))return false;
  const y=height(x,z);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   if(Math.abs(height(x+r*Math.cos(a),z+r*Math.sin(a))-y)>r*.55)return false
  }
  const soil=c.pocket(x,z);
  // Root at the margins of channels. Bare crowns, active scour and
  // fresh scree are poor habitat, even where the ground is nearly level.
  const water=c.runoff(x,z),bank=Math.max(0,1-Math.abs(water-.71)*2.34);
  const cover=clamp(soil*1.06+bank*.54-.24-.31*c.debris(x,z),0,.94);
  return rnd()<cover*(water>.93?.42:1)
 }
 const plants=[];
 // Root the vegetation on the actual mesh triangle. Shade, dryness and
 // drainage are sampled once, independently of camera movement.
 function plant(id,x,z,h){
  const tree=id===2||id===6,grass=id===4||id===7;
  const y=trailFloor(c,x,z)-Math.min(.072,.055*h);
  const sun=lightAt(x,z),water=c.runoff(x,z);
  const value=(.73+.31*rnd())*(.19+.88*sun);
  const dry=clamp(.64-water*.66+rnd()*.39,0,1);
  const [r,g,b]=tree?[1.17,.99,.67]:grass?[1.04+.22*dry,.96,.78]:id===3?[1.17,.87,.91]:
   id===1||id===5?[.86,.78,.66]:[1.11,1.,.81];
  plants.push({id,x,y,z,h,angle:rnd()*6.283,red:value*r,green:value*g,blue:value*b});
  c.shade(x,z,h*(tree?.63:grass?.55:.91),grass?.41:.81);
  if(tree||!grass&&h>.56)c.shade(x-wind.x*h*.61,z-wind.z*h*.61,h*.68,.49)
 }
 const trees=[];
 for(let block=0;block<c.end;block+=55){
  hard=fresh();
  for(let k=block;k<Math.min(block+55,c.end);k++){
   const side=rnd()<.5?1:-1;
   if(rnd()<.24){
    const [x,,z]=ground(k,side*(7+25*rnd()),0,0);
    if(rooted(x,z,1.72,6.8)&&c.pocket(x,z)>.26&&!trees.some(([u,v])=>(u-x)**2+(v-z)**2<12)){
     trees.push([x,z]);plant(rnd()>.52?2:6,x,z,1.54+2.03*rnd())
    }
   }
   if(rnd()<.31){
    const [x,,z]=ground(k,side*(4.8+8*rnd()),rnd(),0);
    if(rooted(x,z,.72,4.65)){
     if(rnd()<.43)plant(3,x,z,.39+rnd()*.44);
     else yucca(x,trailFloor(c,x,z)-.039,z,.32+rnd()*.38)
    }
   }
   for(let i=0;i<4;i++){
    const off=(rnd()<.5?1:-1)*(3.6+Math.pow(rnd(),1.57)*31);
    const [x,,z]=ground(k,off,rnd()*2,0);
    if(!rooted(x,z,.78,3.62))continue;
    const h=(.32+rnd()**1.55*.79)*(.82+.46*c.runoff(x,z));
    const type=rnd();
    plant(type<.085?1:type<.23?5:0,x,z,h);
    const sprays=2+Math.floor(rnd()*6);
    for(let j=0;j<sprays;j++){
     const u=x+(rnd()-.5)*3.8,v=z+(rnd()-.5)*3.2,size=(.17+.36*rnd())*(.7+.52*h);
     if(rooted(u,v,.42,2.57))plant(rnd()<.29?7:4,u,v,size)
    }
   }
   // Occasional pioneer grasses at the worn edge, reachable when straying
   // from the preferred line. Keep the wheel tracks free.
   if(rnd()<.45){
    const [x,,z]=ground(k,side*(1.68+1.36*rnd()),0,0);
    if(rooted(x,z,.31,1.58))plant(4,x,z,.16+.23*rnd())
   }
  }
  bake(hard,pads)
 }
 growSector(plants)
}
