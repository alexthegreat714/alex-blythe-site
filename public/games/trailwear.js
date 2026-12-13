'use strict';
// One projection per stage, shared by rigid sandstone, eroding ledges and soft
// ground. Distances are measured in the horizontal plane of the route, in metres.
function trailWearMap(c){
 const samples=c.climb?8:3,radius=5,p=c.line||c.p;
 const x0=Math.floor(Math.min(...p.map(q=>q[0])))-14,z0=Math.floor(Math.min(...p.map(q=>q[1])))-14;
 const width=(Math.ceil(Math.max(...p.map(q=>q[0])))+14-x0)*samples;
 const height=(Math.ceil(Math.max(...p.map(q=>q[1])))+14-z0)*samples;
 const pixels=new Uint8Array(width*height*4);
 // R is signed distance, G is coverage plus traffic intensity. B and A
 // store a fixed-point station so filtering across metre boundaries is continuous.
 const point=k=>{
  const [x,z]=p[k];
  const a=c.heading(k);
  const grade=Math.abs(c.height(...c.point(k+2))-c.height(...c.point(k-2)))*.25;
  const bend=wrap(c.heading(k+4)-c.heading(k-4));
  const amount=clamp(grade*1.6+Math.abs(bend)*1.4,0,1);
  return {x,z,amount,a}
 };
 function project(start,end,station){
  const {x,z}=start,dx=end.x-x,dz=end.z-z,len=Math.hypot(dx,dz);
  if(len<.0001)return;
  const left=Math.floor((Math.min(x,end.x)-radius-x0)*samples);
  const top=Math.floor((Math.min(z,end.z)-radius-z0)*samples);
  const right=Math.ceil((Math.max(x,end.x)+radius-x0)*samples);
  const bottom=Math.ceil((Math.max(z,end.z)+radius-z0)*samples);
  for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
   const u=x0+(i+.5)/samples-x,w=z0+(j+.5)/samples-z;
   const t=clamp((u*dx+w*dz)/(len*len),0,1);
   const d2=(u-t*dx)**2+(w-t*dz)**2;
   if(d2>=radius*radius)continue;
   const key=4*(j*width+i),magnitude=Math.round(Math.sqrt(d2)*25);
   if(pixels[key+1]&&Math.abs(pixels[key]-128)<=magnitude)continue;
   const k=Math.round((station+t*len+10)*64);
   pixels[key]=128+(w*dx-u*dz<0?-magnitude:magnitude);
   // A guard band prevents the signed offset from filtering through
   // zero where the outermost texels meet the empty texture background.
   pixels[key+1]=magnitude>104?1:Math.round(146+109*lerp(start.amount,end.amount,t));
   pixels[key+2]=k>>8;pixels[key+3]=k&255
  }
 }
 // Extend the wheel paths under the starting camera and through the finish gate.
 let last=point(0),s=0;
 project({...last,x:last.x+8*Math.sin(last.a),z:last.z+8*Math.cos(last.a)},last,-8);
 for(let k=1;k<p.length;k++){
  const next=point(k);
  project(last,next,s);s+=Math.hypot(next.x-last.x,next.z-last.z);last=next
 }
 project(last,{...last,x:last.x-7*Math.sin(last.a),z:last.z-7*Math.cos(last.a)},s);
 const tex=new T.DataTexture(pixels,width,height,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 shared.trailMap.value?.dispose();shared.trailMap.value=tex;
 shared.trailArea.value.set(x0,z0,samples/width,samples/height)
}
