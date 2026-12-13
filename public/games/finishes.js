'use strict';
// Capture the actual desert once at the trailhead. The six faces are shared by
// the full fleet and re-used when previewing paint and upgrades.
const reflectionMap=new T.WebGLCubeRenderTarget(256,{generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter});
function sampleDesert(run){
 const probe=new T.CubeCamera(1,4400,reflectionMap);
 probe.position.set(run.x,run.y+1.86,run.z);
 const prev=renderer.shadowMap.autoUpdate;
 vehicle.visible=false;renderer.shadowMap.autoUpdate=false;
 atmosphere.position.copy(probe.position);
 try{probe.update(renderer,world)}
 finally{vehicle.visible=true;renderer.shadowMap.autoUpdate=prev}
}
function tirePrint(){
 const d=document.createElement('canvas');d.width=d.height=1024;
 const ctx=d.getContext('2d');
 ctx.translate(512,512);ctx.fillStyle='#000';ctx.fillRect(-512,-512,1024,1024);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 49px Arial';
 for(const [group,base,step] of [['REDLINE',0,.115],['MESA  A/T',Math.PI,.112],['ALL TERRAIN',Math.PI/2,.063],['RADIAL  M+S',-Math.PI/2,.063]]){
  ctx.save();ctx.rotate(base);
  const big=group.length<10;
  ctx.font=big?'900 49px Arial':'bold 24px Arial';
  for(let i=0;i<group.length;i++){
   ctx.save();ctx.rotate((i-(group.length-1)/2)*step);
   ctx.fillStyle='#181818';ctx.fillText(group[i],2,-373);
   ctx.fillStyle=big?'#dfdfdf':'#707070';ctx.fillText(group[i],0,-375);
   ctx.restore()
  }
  ctx.restore()
 }
 for(let i=0;i<4;i++){
  ctx.save();ctx.rotate(Math.PI*(i+.5)/2);
  for(let j=-2;j<=2;j++){
   ctx.save();ctx.rotate(j*.064);ctx.transform(1,0,-.36,1,-135,0);
   ctx.fillStyle=j===0?'#c3c3c3':'#525252';ctx.fillRect(-7,-393,15,36);ctx.restore()
  }ctx.restore()
 }
 const tex=new T.CanvasTexture(d);tex.anisotropy=4;return tex
}
const skyProbe={value:reflectionMap.texture}, raisedType={value:tirePrint()};
const glazing=new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{skyProbe,...wearUniforms},
 vertexShader:wearVertex+`varying vec3 P,N,glassP;void main(){
  glassP=position;sampleWear(position,false);
  vec4 p=modelMatrix*vec4(position,1.);
  P=p.xyz;N=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*p;
 }`,
 fragmentShader:wearFragment+`uniform samplerCube skyProbe;varying vec3 P,N,glassP;
 void main(){
  vec3 e=normalize(cameraPosition-P),n=normalize(N),v=reflect(-e,n);
  float f=pow(1.-abs(dot(e,n)),4.);
  vec3 sky=textureCube(skyProbe,v).rgb;
  gl_FragColor=vec4(vec3(.012,.029,.036)+sky*sky*(.17+.72*f),.32+.6*f);
  vec2 uv=vec2(glassP.x+.79*glassP.z,glassP.y);
  float droplets=texture2D(scars,uv*.62).r;
  float rim=smoothstep(.34,.82,abs(glassP.x));
  float haze=airborne*(.061+.16*rim)+.46*residue.r*rim*droplets;
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.41,.219,.097),haze);
  gl_FragColor.a+=haze*.33;
  #include <colorspace_fragment>
 }`
});
const grainTexture=groundTile(coachMap);
const coach=new T.MeshPhysicalMaterial({vertexColors:true,metalness:0,roughness:.41,clearcoat:1,clearcoatRoughness:.115});
coach.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,{solarDir:shared.lightDir,microData:{value:grainTexture},...wearUniforms,brakeLight,reverseLight,skyProbe,raisedType,grit:shared.grain});
 shader.vertexShader=wearVertex+'attribute float surface; varying float finish; varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=surface;sampleWear(position,surface>6.5);localP=position;if(surface>6.5 && dot(cross(modelMatrix[0].xyz,modelMatrix[1].xyz),modelMatrix[2].xyz)<0.)localP.z*=-1.;');
 shader.fragmentShader=wearFragment+'varying float finish; varying vec3 localP; uniform float brakeLight,reverseLight; uniform samplerCube skyProbe; uniform sampler2D raisedType,grit,microData;\n'+shader.fragmentShader
 .replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 vec2 grainUV=(localP.zy+vec2(.82,-.49)*localP.x)*3.125;
 vec3 surfaceData=texture2D(microData,grainUV).rgb-.5;
 bool painted=finish>.5&&finish<1.5;
 bool alloy=finish>2.5&&finish<3.5;
 float patina=clamp(.27*airborne+.4*residue.r,0.,.78);
 float baseRough=finish<.1?.48:finish<.32?.63:finish<.5?.39:painted?.245:finish<2.5?.13:alloy?(abs(finish-3.16)<.03?.28:.34):finish<6.5?.18:finish<7.5?.55:.64;
 roughnessFactor=clamp(baseRough+surfaceData.b*(painted||alloy?.116:.24)+patina*.21-.14*residue.g,.09,.93);
 `)
 .replace('#include <metalnessmap_fragment>',`
 #include <metalnessmap_fragment>
 metalnessFactor=painted?(finish<1.1?.27:.1):alloy?(finish>3.2?.92:.86):0.;
 `)
 .replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 vec3 tangent=dFdx(-vViewPosition),bitangent=dFdy(-vViewPosition);
 vec2 dx=dFdx(grainUV),dy=dFdy(grainUV);
 vec3 a=cross(bitangent,normal),b=cross(normal,tangent);
 vec3 U=a*dx.x+b*dy.x,W=a*dx.y+b*dy.y;
 float amp=painted?.019:alloy?.043:finish<.5||finish>6.5?.142:.005;
 normal=normalize(normal+amp*(U*surfaceData.x+W*surfaceData.y)*inversesqrt(max(1e-14,max(dot(U,U),dot(W,W)))));
 `)
 .replace('#include <lights_physical_fragment>',`
 #include <lights_physical_fragment>
 material.clearcoat=(painted?(finish<1.1?.96:.55):abs(finish-3.16)<.03?.38:0.)*(1.-patina);
 material.clearcoatRoughness=clamp((painted?.115:.18)+surfaceData.b*.082+patina*.4,.08,.65);
 `)
 .replace('#include <opaque_fragment>',`
 vec3 eye=normalize(vViewPosition);
 float grazing=1.-clamp(dot(eye,normal),0.,1.);
 float edge=grazing*grazing*grazing;
 vec2 coord=localP.zy+vec2(.71,.38)*localP.x;
 vec3 fleck=texture2D(grit,coord*.52).rgb-.5;
 if(finish>6.5){
  float d=length(localP.zy);
  float letters=0.;
  if(localP.x<-.149 && d<.339 && d>.281)letters=texture2D(raisedType,.5+localP.zy/.852).r;
  float deposit=smoothstep(.323,.425,d)*(.6+texture2D(grit,coord*.076).g*.55);
  outgoingLight*=.96+.18*fleck.b;
  outgoingLight+=vec3(.027,.026,.025)*edge;
  float onRubber=clamp(deposit*(.63+fleck.r*.56)+.095,0.,1.);
  float film=clamp(airborne*.49+residue.b*.45,0.,1.);
  outgoingLight=mix(outgoingLight,vec3(.229,.095,.044),onRubber*film);
  float treadMud=mix(residue.r*.72,treadSoil,smoothstep(.319,.41,d));
  float mottled=texture2D(scars,localP.zy*1.39).r;
  vec3 redClay=mix(vec3(.229,.084,.034),vec3(.082,.026,.011),residue.g);
  outgoingLight=mix(outgoingLight,redClay*(.54+.23*fleck.b+min(.65,length(outgoingLight)*2.8)),clamp(treadMud*(onRubber*1.22+.74*mottled),0.,.94));

  outgoingLight+=letters*(1.-.75*min(1.,treadMud+film))*(vec3(.046,.044,.041)+outgoingLight*.62);
 }else if(finish>3.5){
  outgoingLight=outgoingLight*.29+diffuseColor.rgb*(finish<4.5?1.36:finish<5.5?.72+brakeLight*2.:.11+reverseLight*1.55);
 }else{
  vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  vec3 env=textureCube(skyProbe,ray,clamp(roughnessFactor*6.+patina*2.,.5,5.)).rgb;
  // The custom sky and terrain shaders write display RGB. Decode once to linear.
  env=pow(max(env,vec3(0.)),vec3(2.2));
  float reflectedSky=smoothstep(-.14,.32,ray.y);
  env*=mix(vec3(.92,.86,.79),vec3(1.09,1.105,1.12),reflectedSky);
  if(finish<.5){
   outgoingLight+=env*(.017+.095*edge);
   outgoingLight*=1.+.13*fleck.g;
  }else if(finish<1.5){
   outgoingLight+=env*(.042+.76*edge*grazing)*(1.-patina)+env*diffuseColor.rgb*.38;
   outgoingLight*=1.+.055*fleck.b;
  }else if(finish<2.5){
   outgoingLight=vec3(.006,.014,.019)+outgoingLight*.055+env*(.27+.51*edge);
  }else{
   outgoingLight+=env*(diffuseColor.rgb*.78+vec3(.09+.31*edge));
  }
  #ifdef ROLLING_RIM
   float crust=texture2D(scars,localP.zy*1.94).r;
   float rimDust=(.28*airborne+.17*residue.b)*(.65+fleck.r*.65);
   outgoingLight=mix(outgoingLight,vec3(.32,.137,.054),rimDust);
   outgoingLight=mix(outgoingLight,mix(vec3(.24,.11,.048),vec3(.079,.031,.012),residue.g),
     residue.r*clamp(.12+.83*crust,0.,.91));
  #else
   ${panelWeather}
  #endif
 }
 #include <opaque_fragment>`);
};

// Express the rig up vector in each rotating wheel's frame. The contact
// patch stays on the ground as the tire spins and the rim remains rigid.
const tireLoads={value:new T.Vector4(1,1,1,1)},chassisUp={value:new V(0,1,0)},rolling=coach.clone();
rolling.defines={...rolling.defines,ROLLING_RIM:1};
// The stamped sidewall and each tread lug share one radial displacement.
// Support the shoulder under load without flattening the grooves between lugs.
const patchGLSL=`
 if(surface>6.5){
  vec3 up=normalize(vec3(0.,dot(chassisUp,modelMatrix[1].xyz),dot(chassisUp,modelMatrix[2].xyz)));
  float down=-dot(up,position);
  vec2 hub=modelMatrix[3].xz-rigPose.xy;
  vec2 axle=vec2(dot(hub,rigPose.zw*vec2(1.,-1.)),dot(hub,rigPose.wz));
  vec2 loads=mix(tireLoads.xy,tireLoads.zw,step(0.,axle.y));
  float load=clamp(mix(loads.x,loads.y,step(0.,axle.x)),0.,2.);
  float rho=max(length(position.yz),.001);
  float bend=max(.019*load-.426*(1.-down/rho),0.);
  transformed+=up*bend*smoothstep(.225,.381,rho);
  float shoulder=(rho-.323)*19.;
  transformed.x*=1.+.066*load*exp(-shoulder*shoulder)*smoothstep(.81,.995,down/rho);
 }`;
function contact(shader){
 Object.assign(shader.uniforms,{chassisUp,tireLoads,rigPose:shared.rigPose});
 shader.vertexShader='uniform vec4 tireLoads;uniform vec3 chassisUp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+patchGLSL);
}
rolling.onBeforeCompile=shader=>{
 coach.onBeforeCompile(shader);
 shader.vertexShader=shader.vertexShader.replace('sampleWear(position,surface>6.5);','sampleWear(position,true);');
 contact(shader)
};
const patchDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
patchDepth.onBeforeCompile=shader=>{
 shader.vertexShader='attribute float surface;uniform vec4 rigPose;\n'+shader.vertexShader;
 contact(shader)
};
const travel={value:new T.Vector4()},linkage=coach.clone();
function articulate(shader){
 shader.uniforms.travel=travel;
 shader.vertexShader='uniform vec4 travel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 vec2 corners=mix(travel.xy,travel.zw,step(0.,position.z));
 float dy=mix(corners.x,corners.y,clamp(.5+position.x/1.636,0.,1.));
 transformed.y+=dy*(1.-smoothstep(.465,.78,position.y));`)
}
linkage.onBeforeCompile=shader=>{coach.onBeforeCompile(shader);articulate(shader)};
const axleDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
axleDepth.onBeforeCompile=articulate;
