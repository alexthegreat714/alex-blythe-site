'use strict';
// One packed, locally generated material. R = droplets, G = stone nicks,
// B = directional scratches. Coordinates stay on the vehicle as it moves.
function splatterMap(){
 const tile=document.createElement('canvas');tile.width=tile.height=1024;
 const g=tile.getContext('2d');
 let seed=77147;
 function next(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 g.fillStyle='#000';g.fillRect(0,0,1024,1024);g.globalCompositeOperation='lighter';
 function spot(x,y,r,h,turn){
  g.beginPath();g.ellipse(x,y,r,h,turn,0,Math.PI*2);g.fill()
 }
 g.fillStyle='#ff0000';
 for(let j=0;j<460;j++){
  const x=next()*1024,y=next()*1024,scale=.28+next()**3*1.48;
  for(let k=0;k<23;k++){
   const d=next()**1.7*57*scale,r=(.43+next()**4*3.7)*scale;
   g.globalAlpha=.32+.66*next();
   spot(x+d,y-d*.63+(next()-.5)*(.69*d+13),r*(1+next()),r,-.56)
  }
 }
 g.fillStyle='#00ff00';
 for(let j=0;j<1800;j++){
  g.globalAlpha=.32+.64*next();
  spot(next()*1024,next()*1024,.77+next()**5*3.2,.45+next()*1.3,next()*3)
 }
 g.strokeStyle='#0000ff';
 for(let j=0;j<54;j++){
  let x=next()*1024,y=next()*1024;
  const rise=(next()-.5)*.17,dx=2+next()*12;
  for(let k=0;k<12;k++){
   g.lineWidth=.46+next()*1.3;g.globalAlpha=.22+next()*.77;
   g.beginPath();g.moveTo(x,y);x+=dx;y+=rise*dx+next()-.5;g.lineTo(x,y);g.stroke()
  }
 }
 const texture=new T.CanvasTexture(tile);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=2;return texture
}
const wearUniforms={
 scars:{value:splatterMap()}, wearZones:{value:new T.Matrix4()}, wearTires:{value:new T.Vector4()},
 airborne:{value:0},underbody:{value:0},rigPose:shared.rigPose,rigSize:shared.rigSize
};
function applyWear(r,clean=false){
 const w=r.wear,u=wearUniforms;
 u.airborne.value=clean?0:w.dust;u.underbody.value=clean?0:w.scuff;
 w.corners.forEach((part,i)=>{
  const m=u.wearZones.value.elements;
  m[4*i]=clean?0:part.clay;m[4*i+1]=clean?0:part.wet;
  m[4*i+2]=clean?0:part.grit;m[4*i+3]=clean?0:part.chips;
  u.wearTires.value.setComponent(i,clean?0:part.tread)
 })
}
// The four wheels share one mesh and one material. Identify their constant
// hub positions before the spinning wheel transform distorts local coordinates.
const wearVertex=`
 uniform mat4 wearZones;
 uniform vec4 wearTires,rigPose;
 uniform vec2 rigSize;
 varying vec4 residue;
 varying float treadSoil;
 void sampleWear(vec3 p,bool tire){
  vec2 hub=modelMatrix[3].xz-rigPose.xy;
  vec2 axle=vec2(dot(hub,rigPose.zw*vec2(1.,-1.)),dot(hub,rigPose.wz));
  float side=smoothstep(-.42,.42,tire?axle.x:p.x);
  float back=smoothstep(-.33,.65,tire?axle.y:p.z/rigSize.y);
  vec4 influence=vec4(1.-side,side,1.-side,side)*vec4(1.-back,1.-back,back,back);
  residue=wearZones*influence;
  treadSoil=dot(wearTires,influence);
  if(tire&&abs(axle.x)<.2){
   residue=.5*(wearZones[2]+wearZones[3])*.37;treadSoil=0.;
  }
 }`;
const wearFragment=`
 varying vec4 residue;
 varying float treadSoil;
 uniform sampler2D scars;
 uniform float airborne,underbody;uniform vec3 solarDir;
 uniform vec2 rigSize;
`;
const panelWeather=`
  float rear=smoothstep(.8,1.65,localP.z);
  float wall=smoothstep(.22,.74,abs(localP.x));
  float height=localP.y;
  vec2 sheet=vec2(mix(localP.x,localP.z,wall),height);
  sheet.x+=step(0.,localP.x)*wall*.71;
  vec3 damage=texture2D(scars,sheet*.56).rgb;
  vec3 gritPatch=texture2D(grit,sheet*.042).rgb;
  float wheelArch=1.-smoothstep(.07,.89,abs(abs(localP.z)-rigSize.y));
  float low=1.-smoothstep(.28,1.32,height+gritPatch.r*.14-.18*wheelArch);
  float caught=max(wall,.84*rear);
  // Grime concentrates around panel edges and in the wake at the rear.
  float seams=smoothstep(.38,.68,gritPatch.r)*smoothstep(.31,.66,gritPatch.g);
  float powder=(.39+.44*low+.18*rear)*airborne+.33*residue.b*low;
  powder*=.54+.28*gritPatch.b+.32*fleck.r+.24*seams;
  vec3 redEarth=vec3(.38,.171,.072)*(.52+min(1.,length(outgoingLight)));
  outgoingLight=mix(outgoingLight,redEarth,clamp(powder*(.48+.16*edge),0.,.62));
  float thickness=residue.r;
  float spray=clamp(.21+low*.96+.21*wheelArch+.13*rear,0.,1.)*caught;
  float splash=thickness*spray;
  float spots=smoothstep(.035,.44,damage.r*sqrt(splash));
  float drips=texture2D(scars,sheet*vec2(.79,.19)).r;
  spots+=residue.g*drips*low*.39;
  float mud=splash*(.15+.68*low+.51*(gritPatch.g-.5))+.92*spots*spray;
  vec3 clay=mix(vec3(.256,.101,.041),vec3(.084,.027,.009),residue.g);
  clay*=.51+.37*gritPatch.r+.28*fleck.b+.51*min(1.,length(outgoingLight));
  float glint=pow(max(0.,dot(normalize(ray),solarDir)),24.);
  clay+=residue.g*(.009+edge*.061+.21*glint)*vec3(1.,.82,.65);
  outgoingLight=mix(outgoingLight,clay,clamp(mud,0.,.97));
  float chip=damage.g*residue.a*low*caught;
  float rub=damage.b*underbody*(1.-smoothstep(.41,.75,height));
  outgoingLight=mix(outgoingLight,vec3(.42,.32,.24),min(.85,1.61*chip+2.*rub));
`;

