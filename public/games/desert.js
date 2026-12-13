'use strict';
// Static vertex colors, with the free edge of each banner animated on the GPU.
const canvasCloth=new T.ShaderMaterial({
 side:T.DoubleSide,vertexColors:true,uniforms:{windTime:shared.windTime},
 vertexShader:`uniform float windTime;
 varying vec3 tint;
 void main(){
  vec3 p=position;
  float phase=windTime*4.8+modelMatrix[3].x*.42-p.x*6.+p.y*1.4;
  float bend=sin(phase)+.32*sin(phase*2.1);
  p.z+=p.x*(.15*bend+.18);
  p.y+=p.x*(.074*sin(phase-.7)-.095);
  tint=color*(1.02+.24*cos(phase)*p.x);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`varying vec3 tint;
 void main(){
  gl_FragColor=vec4(tint,1.);
  #include <colorspace_fragment>
 }`
});
function windStep(dt){shared.windTime.value+=dt}
function addBanner(group,x,y,z,a,s,finish){
 const b=new Batch(),rows=finish?4:3,cols=16;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const color=new T.Color(finish?((j+Math.floor(i/4))%2?0x16191b:0xffffff):j===1?0xffeabc:0xff4919);
  const n=b.v.length/3;
  for(let [u,v] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
   b.v.push(u/cols*1.4,-v/rows*(1.13-(finish?0:.52*u/cols)),0);
   b.colors.push(color.r,color.g,color.b)
  }
  b.f.push(n,n+1,n+2,n,n+2,n+3)
 }
 const obj=b.build(group,canvasCloth);
 obj.position.set(x,y,z);obj.rotation.y=a+(s>0?Math.PI:0)
}
function desertGarden(c,ground,b){
 // Keep the ornamental rocks and plants outside the trail on switchbacks.
 const clear=(x,z,r)=>!c.p.some(([u,w])=>(x-u)**2+(w-z)**2<r*r);
 // Trail cairns sit on bare shoulders, out of the gate line.
 for(let k=20;k<c.end;k+=54){
  const [x,y,z]=ground(k,(k%4?1:-1)*(c.width+1.36),0,0);
  if(!clear(x,z,c.width))continue;
  let base=y;
  for(let i=0;i<5;i++){
   const w=.46-.08*i;
   b.add(stoneG,[0x9b5840,0x91513d,0xc07d58][i%3],x+.04*Math.sin(i*2),base,z,w,w*.38,w*.82,0,i*.65);
   base+=w*.54
  }
 }
}
