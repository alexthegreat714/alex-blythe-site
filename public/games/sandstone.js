'use strict';
// A seamless detail layer in world space. Joint edges and sand grains share
// a tile, with the larger-scale variation driven by the existing height grid.
function mineralChips(){
 // Millimetre scale fragments between larger movable plates, baked once.
 const tile=document.createElement('canvas');tile.width=tile.height=512;
 const ctx=tile.getContext('2d');
 ctx.fillStyle='#808080';ctx.fillRect(0,0,512,512);
 let seed=283;
 const unit=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<6300;i++){
  const x=unit()*512,y=unit()*512,r=.48+unit()**5*4.1,a=unit()*6.28;
  const value=65+unit()*123;
  const corners=Array.from({length:6},(_,j)=>{
   const u=Math.sin(j*1.0472)*r*(.61+unit()*.49),w=Math.cos(j*1.0472)*r*(.36+unit()*.37);
   return [Math.cos(a)*u+Math.sin(a)*w,Math.cos(a)*w-Math.sin(a)*u]
  });
  for(const dx of x<6?[0,512]:x>506?[0,-512]:[0])for(const dy of y<6?[0,512]:y>506?[0,-512]:[0]){
   for(const [off,col] of [[.37,35],[0,value],[-.21,value+37]]){
    ctx.fillStyle='rgb('+col+','+col+','+col+')';ctx.beginPath();
    for(const [u,w] of corners)ctx.lineTo(x+dx+u+r*off,y+dy+w+r*off);
    ctx.fill()
   }
  }
 }
 const tex=new T.CanvasTexture(tile);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex
}
function weathering(){
 const size=1024,sheet=document.createElement('canvas');
 sheet.width=sheet.height=size;
 const g=sheet.getContext('2d');
 let state=620;
 const sample=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 g.fillStyle='#000';g.fillRect(0,0,size,size);
 g.globalCompositeOperation='lighter';
 // Build a jagged parting with fine spurs, a recessed core and a worn lip.
 function split(x,y,a,l,weight,child=false){
  const steps=Math.ceil(l/2.4),path=[];
  for(let j=0;j<=steps;j++){
   path.push([x,y]);
   if(j%8===0)a+=(sample()-.5)*.46;
   if(!child&&j>9&&sample()<.025)split(x,y,a+(sample()>.5?1:-1)*(1.15+sample()*.61),34+sample()*141,weight*.48,true);
   const angle=a+(sample()-.5)*.54;
   x+=Math.cos(angle)*2.4;y+=Math.sin(angle)*2.4
  }
  for(let du=-size;du<=size;du+=size)for(let dv=-size;dv<=size;dv+=size){
   if(Math.min(x,path[0][0])+du>size+90||Math.max(x,path[0][0])+du< -90||
      Math.min(y,path[0][1])+dv>size+90||Math.max(y,path[0][1])+dv< -90)continue;
   for(const [line,col,offset] of [[7,'#210000',0],[1.6,'#009200',-1.5],[1.8,'#d90000',0]]){
    for(let j=0;j<steps;j+=9){
     g.beginPath();g.lineWidth=line*weight*(.24+.76*Math.sin(Math.PI*(j+3)/steps));
     g.strokeStyle=col;
     for(let i=j;i<=Math.min(j+9,steps);i++)g.lineTo(path[i][0]+du+offset*weight,path[i][1]+dv);
     g.stroke()
    }
   }
  }
 }
 for(let i=0;i<33;i++)split(sample()*size,sample()*size,(i%3===0?1.25:.06)+sample()*.43,130+sample()**2*710,.33+sample()*.9);
 for(let i=0;i<28500;i++){
  const x=sample()*size,y=sample()*size,s=.4+sample()**6*2.2;
  g.fillStyle='#000044';g.fillRect(x,y,s,s*.8)
 }
 const tex=new T.CanvasTexture(sheet);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex
}
// Soft contact shadows are baked once per course, including in Fast mode.
// Centered on the route rather than the far terrain to resolve small clumps.
function shadeField(c){
 const {min,max}=new T.Box3().setFromPoints(c.p.map(([x,z])=>new V(x,0,z)));
 const size=1536,w=Math.max(max.x-min.x,max.z-min.z)+88,ratio=size/w;
 const x0=(min.x+max.x-w)/2,z0=(min.z+max.z-w)/2;
 const field=document.createElement('canvas');field.width=field.height=size;
 const ctx=field.getContext('2d');
 ctx.fillStyle='black';ctx.fillRect(0,0,size,size);
 const brush=document.createElement('canvas');brush.width=brush.height=64;
 const ink=brush.getContext('2d'),blur=ink.createRadialGradient(32,32,0,32,32,32);
 blur.addColorStop(0,'white');blur.addColorStop(.37,'#ffffff98');blur.addColorStop(1,'#ffffff00');
 ink.fillStyle=blur;ink.fillRect(0,0,64,64);
 c.shade=(x,z,r,alpha)=>{
  const d=Math.max(1.7,r*ratio);
  ctx.globalAlpha=alpha;ctx.drawImage(brush,(x-x0)*ratio-d,(z-z0)*ratio-d,d*2,d*2)
 };
 shared.contactMap.value?.dispose();
 const t=new T.CanvasTexture(field);
 t.flipY=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
 shared.contactMap.value=t;shared.shadeArea.value.set(x0,z0,w);
}

