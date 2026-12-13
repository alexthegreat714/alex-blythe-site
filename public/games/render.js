'use strict';
const T=THREE,V=T.Vector3,world=new T.Scene(),cam=new T.PerspectiveCamera(51,2,.12,4550);
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#view'),antialias:true,alpha:false,powerPreference:'high-performance'});
const scene=new T.Group();world.add(scene);
let scenic=true;
function resize(){
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 renderer.setPixelRatio(Math.min(devicePixelRatio,(scenic?1600:1152)/innerWidth,(scenic?900:648)/innerHeight));renderer.setSize(innerWidth,innerHeight,false)
}
resize();window.addEventListener('resize',resize);
const fog=world.fog=new T.FogExp2(0xffcfac,.0021);
const sun=new T.DirectionalLight(0xffddad,3.7);
sun.position.set(-.7,.83,.5);const skyFill=new T.HemisphereLight(0xe1edff,0xeaa282,1.54);world.add(sun,sun.target,skyFill);
const key=new T.DirectionalLight(0xd1e4ff,.61);key.position.set(.7,.3,-.8);world.add(key);
let seed=1031;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function makeNoise(){
 let n=256,bytes=new Uint8Array(n*n*4);
 for(let i=0;i<bytes.length;i++)bytes[i]=rand()*255;
 let t=new T.DataTexture(bytes,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
const noise=makeNoise();
const shared={windTime:{value:0},grain:{value:noise},lightDir:{value:sun.position.clone().normalize()},base:{value:1400},rigPose:{value:new T.Vector4()},rigSize:{value:new T.Vector2()}};
Object.assign(shared,{
  lightGrid:{value:null},gridExtent:{value:0},shadowTex:{value:null},sunVP:{value:sun.shadow.matrix},
  softShadows:{value:false},detail:{value:true}
});
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{near:.2,far:58,left:-14,right:14,top:14,bottom:-14});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.00024;
sun.shadow.normalBias=.012;
function applyGraphics(){
 scenic=save.quality!=='fast';
 renderer.shadowMap.enabled=scenic;
 renderer.shadowMap.type=T.PCFShadowMap;
 shared.detail.value=scenic;
 shared.softShadows.value=false;
 resize();
 for(let m of [bodyMat,dull])m.needsUpdate=true
}
function loadLighting(c){
 const az=c.data.trip?-.68:-c.heading(0)-.035;
 shared.lightDir.value.set(Math.cos(az),.344,Math.sin(az)).normalize();
 const size=(c.n+1)/2,dst=new Uint8Array(size*size*4);
 const t=c.data,key=[+!!t.trip,...t.center,t.n,t.branch||0].join(',');
 const encoded=typeof bakedLight!=='undefined'&&bakedLight[key];
 if(encoded){
  const raw=atob(encoded);
  if(raw.length!==size*size*2)throw Error('Bad light tile '+key);
  for(let j=0,k=0;j<raw.length;j+=2,k+=4){
   const bits=raw.charCodeAt(j)|(raw.charCodeAt(j+1)<<8);
   dst[k]=(bits>>>11)*255/31;dst[k+1]=((bits>>>6)&31)*255/31;
   dst[k+2]=(bits&63)*255/63;dst[k+3]=255
  }
 }else sectorLight(c,dst,shared.lightDir.value);
 const tex=new T.DataTexture(dst,size,size);
 tex.magFilter=tex.minFilter=T.LinearFilter;
 tex.needsUpdate=true;
 shared.lightGrid.value?.dispose();shared.lightGrid.value=tex;shared.gridExtent.value=c.n+1
}
function lightRig(run){
 if(!shared.lightGrid.value)return;
 let {x,y,z,c}=run;
 const data=shared.lightGrid.value.image,side=data.width;
 const i=clamp((x+c.m)*.5,0,side-1.01),j=clamp((z+c.m)*.5,0,side-1.01);
 const sample=k=>{
  let o=((i|0)+(j|0)*side)*4+k,d=data.data;
  return lerp(lerp(d[o],d[o+4],i%1),lerp(d[o+side*4],d[o+side*4+4],i%1),j%1)/255
 };
 sun.intensity=3.7*sample(2);
 skyFill.intensity=1.12+.81*sample(0)+1.12*sample(1);
 sun.target.position.set(x,y,z);sun.position.copy(sun.target.position).addScaledVector(shared.lightDir.value,29);
}
const atmosphere=new T.Mesh(new T.SphereGeometry(3650,40,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:shared,
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;uniform float windTime; uniform sampler2D grain;uniform vec3 lightDir;
 void main(){vec3 d=normalize(v);float h=max(d.y,0.);
 vec3 c=mix(vec3(1.,.836,.65),vec3(.106,.374,.624),smoothstep(-.012,.39,h));
 vec2 uv=d.xz/(h+.012)*.008+windTime*vec2(.00058,.00014);
 float q=texture2D(grain,uv).r*.55+texture2D(grain,uv*2.).b*.26+texture2D(grain,uv*5.).r*.14+texture2D(grain,uv*14.).g*.05;
 c=mix(c,vec3(1.,.94,.86),smoothstep(.50,.78,q)*.77*smoothstep(.006,.16,h));
 float s=max(0.,dot(d,lightDir));
 gl_FragColor=vec4(c+vec3(1.,.77,.42)*(.25*pow(s,14.)+.44*pow(s,145.)+smoothstep(.99964,.99981,s)),1.);}`
}));world.add(atmosphere);
function groundTile(src){
 const t=new T.TextureLoader().load(src);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
Object.assign(shared,{trailMap:{value:null},trailArea:{value:new T.Vector4()},contactMap:{value:null},shadeArea:{value:new V()},fracture:{value:weathering()},bed:{value:null},spanM:{value:1},
 deposits:{value:null}});
for(const [key,url] of Object.entries(cliffMaps))shared[key]={value:groundTile(url)};
// One sampler for soil, concentrated runoff, fallen chips and local occlusion.
function sedimentField(c){
 const {n,a,m}=c;
 const s=new Uint8Array(n*n*4);
 const zone=c.data.zone||['slab','ravine','step','fin','dome','bowl'][c.i];
 const base=({sand:.78,wash:.69,road:.79,rim:.32,dome:.19,bowl:.27,step:.42,ravine:.52,slab:.39}[zone]??.23);
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
 for(let z=7;z<n-7;z++)for(let x=7;x<n-7;x++){
  const i=x+z*n;
  const dx=(a[i+1]-a[i-1])*.5,dz=(a[i+n]-a[i-n])*.5;
  const slope=Math.sqrt(dx*dx+dz*dz);
  const notch=(a[i+2]+a[i-2]+a[i+n*2]+a[i-n*2])*.25-a[i];
  const apron=(a[i+7]+a[i-7]+a[i+7*n]+a[i-7*n])*.25-a[i];
  const pocket=clamp(.24*apron+.55*notch,-.4,.58);
  const east=x-m+c.data.center[0],south=z-m-c.data.center[1];
  const field=.075*Math.sin(east*.29+south*.19+Math.cos(south*.33))+.061*Math.cos(south*.32-east*.069);
  const flow=c.drainage[i]/255,fallen=c.talus[i]/255;
  const basin=smooth((flow-.39)/.53)*(1-smooth((slope-.13)/.41));
  s[4*i]=255*clamp(base+field+pocket-.32*slope-.094+.43*basin+.42*fallen,0,1)*(1-smooth((slope-.28)/.58));
  s[4*i+1]=c.drainage[i];s[4*i+2]=c.talus[i];
  s[4*i+3]=255*clamp(.69*notch+.17*apron,0,1)
 }
 const tex=new T.DataTexture(s,n,n,T.RGBAFormat);
 tex.unpackAlignment=1;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 shared.deposits.value?.dispose();shared.deposits.value=tex;
 const cell=(x,z)=>4*(Math.round(x+m)+n*Math.round(z+m));
 c.pocket=(x,z)=>s[cell(x,z)]/255||0;
 c.runoff=(x,z)=>s[cell(x,z)+1]/255||0;
 c.debris=(x,z)=>s[cell(x,z)+2]/255||0
}
// A vertex on a tile boundary can have two or four owners.
// Use the same slope at fine, coarse and dynamic mesh borders. A vertex
// shared across tiles must not change lighting at the seam.
function terrainNormals(g,c,h=1){
 const {normal,position}=g.attributes,H=c.height;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i);
  const nx=(H(x-h,z)-H(x+h,z))/(2*h),nz=(H(x,z-h)-H(x,z+h))/(2*h);
  const inv=1/Math.sqrt(1+nx*nx+nz*nz);
  normal.setXYZ(i,nx*inv,inv,nz*inv)
 }
 normal.needsUpdate=true
}
function syncBed(c){
 const {soil,a,n,m}=c;if(!soil.dirty.size)return;
 const changed=new Set();
 c.soil.gravel.settle();
 for(const k of soil.dirty){
  const x=k%n-m,z=Math.floor(k/n)-m;
  for(let u=Math.ceil(x/40)-1;u<=Math.floor(x/40);u++)
   for(let v=Math.ceil(z/40)-1;v<=Math.floor(z/40);v++){
    const g=soil.tiles.get(u+100*v);if(!g)continue;
    g.attributes.position.setY(x-40*u+41*(z-40*v),a[k]);changed.add(g)
   }
 }
 for(const g of changed){g.attributes.position.needsUpdate=true;terrainNormals(g,c)}
 soil.dirty.clear()
}
const rockShader=new T.ShaderMaterial({uniforms:shared,
 vertexShader:`varying vec3 p;varying vec3 norm;
 void main(){p=position;norm=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 p;varying vec3 norm;uniform sampler2D grain;uniform vec3 lightDir;uniform float base;uniform vec4 rigPose;uniform vec2 rigSize;
 uniform sampler2D lightGrid,shadowTex,bed,rockAlbedo,rockNormal,rockRough,cliffAlbedo,cliffNormal,sandAlbedo,sandNormal,deposits,pebblesAlbedo;
 uniform float spanM;
 uniform sampler2D fracture,contactMap;
 uniform vec3 shadeArea;
 uniform sampler2D trailMap;
 uniform vec4 trailArea;
 uniform float gridExtent;
 uniform mat4 sunVP;
 uniform bool softShadows,detail;
 #include <packing>
 float caster(vec3 point){
  if(!softShadows)return 1.;
  vec3 q=(sunVP*vec4(point,1.)).xyz;
  float fade=smoothstep(.38,.5,max(abs(q.x-.5),abs(q.y-.5)));
  if(fade>=1.)return 1.;
  float lit=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   float z=unpackRGBAToDepth(texture2D(shadowTex,q.xy+vec2(float(i),float(j))*.00105));
   lit+=step(q.z-.00024,z);
  }
  return mix(.12+.88*lit/9.,1.,fade);
 }
 void main(){
 vec3 n=normalize(norm);vec2 uv=p.xz+vec2(.46,.13)*p.y;
 float dist=distance(cameraPosition,p);
 vec4 a=texture2D(grain,uv*.00053),b=texture2D(grain,uv*.0054),c=texture2D(grain,uv*.037),d=texture2D(grain,uv*.24);
 float v=a.r*.44+b.b*.29+c.r*.19+d.g*.08;
 float y=p.y+a.g*1.7+.17*b.g+.05*c.g;
 // A common dip across the basin, broken by joints and water erosion.
 float bedding=y-.041*p.x+.028*p.z+.63*(b.r-.5);
 vec3 beds=texture2D(grain,vec2(bedding*.00062,bedding*.0038)+.00011*p.xz).rgb;
 float strata=.5+.29*(beds.g-.5)+.13*(beds.b-.5)+.22*(a.b-.5)+.17*(b.g-.5);
 float face=1.-smoothstep(.46,.967,n.y);
 vec4 basin=texture2D(deposits,p.xz/spanM+.5);
 float wash=smoothstep(.46,.95,basin.g+.13*(c.r-.5)+.1*(b.g-.5));
 float fragments=smoothstep(.12,.86,basin.b+.19*(b.b-.5));
 vec3 stone=mix(vec3(.361,.192,.144),vec3(.924,.573,.394),strata);
 vec3 flow=texture2D(grain,p.xz*.0027+p.y*.00011).rgb;
 float varnish=smoothstep(.33,.81,.68*flow.b+.32*b.r);
 float groove=smoothstep(.60,.84,beds.b*.65+c.r*.35);
 stone*=1.-.14*varnish-.13*groove+.12*(c.g-.5);
 if(face>.01){
   // Project the packed scan onto both vertical planes to avoid stretched summits.
   vec2 warp=(a.gb-.5)*.031+.006*(b.br-.5);
   float fault=p.y-.041*p.x+.028*p.z+.32*a.g+.036*b.r;
   vec2 st1=vec2(p.x,fault)*vec2(.093,.104)+warp,st2=vec2(p.z,fault)*vec2(.093,.104)-warp;
   float blend=n.x*n.x/(.001+n.x*n.x+n.z*n.z);
   vec3 rock=mix(texture2D(cliffAlbedo,st1).rgb,texture2D(cliffAlbedo,st2).rgb,blend);
   float ledges=texture2D(grain,vec2((p.x+p.z)*.00079,bedding*.011)).g;
   float fissure=smoothstep(.65,.87,.63*texture2D(grain,p.xz*.0017+p.y*.000047).r+.37*c.b);
   float bedtone=smoothstep(.24,.78,beds.r+.22*(ledges-.5));
   stone+=face*vec3(.085,.024,.003)*bedtone;
   stone*=1.+face*(.16*(ledges-.5)-.32*fissure);


   float gullies=smoothstep(.38,.84,flow.r*.49+rock.g*.21+b.r*.15+wash*.34);
   stone*=1.+face*(.19-.22*gullies-.16*varnish)+face*1.05*(rock.g-.39);
   stone=mix(stone,rock*vec3(1.22,1.01,.87),face*.29);
   // Iron-rich streaks on draining slopes cut across softer, inclined beds.
   float shelf=texture2D(grain,vec2(fault*.0031,(p.x-p.z)*.00031)).b;
   float lip=smoothstep(.51,.82,shelf+.23*(rock.r-.5));
   stone*=1.+face*(.21*(shelf-.46)-.14*lip-.18*wash);
   stone=mix(stone,stone*vec3(.68,.74,.82),face*wash*varnish);
   if(detail){
    vec3 slope=mix(texture2D(cliffNormal,st1).xyz,texture2D(cliffNormal,st2).xyz,blend)-.5;
    n=normalize(n+face*1.04*vec3(slope.x*(1.-blend),slope.y,slope.x*blend));
   }
 }
 vec3 sand=mix(vec3(.524,.252,.168),vec3(.992,.746,.534),smoothstep(.13,.94,v));
 float drift=smoothstep(.44,.71,b.r*.36+c.b*.35+a.g*.21+d.r*.08);
 sand=mix(sand,vec3(.892,.577,.366),.51*drift);
 float top=smoothstep(.60,1.09,n.y+.21*(a.r-.5));
 float farSlope=smoothstep(32.,95.,dist)*(1.-smoothstep(470.,890.,dist));
 // Flecks of rubble on the aprons and wind-eroded channels between shelves.
 vec4 rubble=texture2D(grain,p.xz*.0043+.0009*p.y);
 float pockets=smoothstep(.52,.75,.45*a.r+.34*rubble.b+.21*b.g);
 sand*=1.+farSlope*(.31*(rubble.r-.5)-.31*pockets+.19*(b.r-.5));
 vec3 col=mix(stone,sand,top);
 n=normalize(n+vec3(rubble.r-.5,0.,rubble.b-.5)*farSlope*.43*top);
 float micro=0.,wet=0.,contact=0.,silt=0.;
 if(dist<110.){
   contact=texture2D(contactMap,(p.xz-shadeArea.xy)/shadeArea.z).r*(1.-smoothstep(75.,110.,dist));
 }
 if(dist<85.){
   vec4 soil=texture2D(bed,p.xz/spanM+.5);
   float fade=1.-smoothstep(48.,85.,dist);
   float grit=soil.g,breaks=soil.b;
   float patches=smoothstep(.14,.91,soil.r+.29*(c.r-.5)+.32*(d.b-.5))*top;
   silt=patches*fade;
   float exposed=smoothstep(.15,.8,breaks+.4*(d.g-.5));
   // Dry grit gathers in hollows and is swept from the tops of the ribs.
   vec2 st=mat2(.956,.295,-.295,.956)*p.xz*.244+(a.gb-.5)*.043;
   vec2 crossbed=mat2(.82,.572,-.572,.82)*st*.353+vec2(.14,.71);
   vec3 joint=texture2D(fracture,crossbed+.016*(b.bg-.5)+.002*(c.gb-.5)).rgb;
   vec2 sandUV=p.xz*.46+.013*b.rg;
   vec3 fleck=texture2D(sandAlbedo,sandUV).rgb;
   vec3 rock=texture2D(rockAlbedo,st).rgb;
   float soilDepth=basin.r;
   float sediment=smoothstep(.33,.66,soilDepth+.46*grit+.17*patches+
     .17*(b.g-.5)+.13*(c.r-.5)+.097*(d.g-.5)+.56*(fleck.g-.45));
   sediment*=smoothstep(.61,.89,n.y);
   float slab=(1.-sediment)*(1.-face);
   float strataLine=p.y*.41+.08*p.x-.037*p.z+.09*flow.b;
   float layer=texture2D(grain,vec2(.001*p.x,strataLine*.037)).g;
   float split=texture2D(grain,vec2(.00093*p.z,strataLine*.179)).b;
   float seams=smoothstep(.52,.83,layer*.62+split*.38);
   vec3 bedColor=mix(vec3(.54,.276,.178),vec3(.846,.525,.355),
     clamp(.21+.58*beds.b+.32*(flow.r-.5)+.15*(layer-.5)-.28*varnish,0.,1.));
   bedColor*=1.+1.13*(rock.g-.56)+.105*(beds.g-.5)+.062*(b.r-.5)-.14*seams;
   // High-frequency inclusions sit inside sandy pockets, clustered by runoff.
   vec3 driftColor=vec3(.805,.507,.325)*(1.+1.74*(fleck.g-.46)+.08*(c.b-.5)+.12*(a.g-.5));
   float debris=smoothstep(.37,.78,.31*flow.g+.21*a.b+.23*b.r+.12*c.g+.43*grit+.48*fragments+.18*wash);
   vec3 gritColor=texture2D(pebblesAlbedo,p.xz*.39+(a.gr-.5)*.17).rgb;
   driftColor*=1.+(gritColor.g-.266)*(.37+debris*.87);
   driftColor=mix(driftColor,gritColor*vec3(1.36,1.06,.93),debris*.34);
   col=mix(col,mix(bedColor,driftColor,sediment),fade*(1.-face));
   col*=1.+fade*((joint.g*.18-joint.r*.34)*slab+(joint.b-.03)*.19);
   if(detail){
    float rough=texture2D(rockRough,st).r;
    vec2 tn=texture2D(rockNormal,st).xy*2.-1.;
    vec2 gn=texture2D(sandNormal,sandUV).xy*2.-1.;
    vec2 tilt=mix(mat2(.956,-.295,.295,.956)*tn*.44,gn*.59,sediment);
    float fineGrit=texture2D(sandAlbedo,sandUV*2.51).g-.46;
    col*=1.+fade*(.13*(rough-.55)+fineGrit*(.26+.53*sediment));
    n=normalize(n+fade*(1.-.86*face)*(1.-.65*patches)*vec3(tilt.x,0.,-tilt.y));
    wet=patches*fade*(1.22-.7*rough);
   }
   float coarse=clamp(grit+.84*breaks+.39*sediment+.6*fragments,0.,1.);
   if(dist<24. && coarse>.02){
    float aggregate=texture2D(pebblesAlbedo,p.xz*.51+.004*c.rg).g-.26;
    float fines=texture2D(sandAlbedo,p.zx*1.39).r-.55;
    float clumps=smoothstep(.21,.77,.45*b.b+.31*c.r+.24*d.b);
    col*=1.+(1.-smoothstep(10.,24.,dist))*coarse*(aggregate*(.16+1.08*clumps)+.44*fines);
   }
   col*=1.-fade*(.075*grit+.17*exposed+.12*soil.a);
   col=mix(col,vec3(.365,.181,.112)*(.69+.43*c.g+.23*d.r),patches*fade*.90);
   col=mix(col,vec3(.84,.56,.31),exposed*fade*smoothstep(.75,.92,d.r)*.55);
 }
 if(detail && dist<92.){
   vec4 e=texture2D(grain,uv*.086);
   float mask=1.-smoothstep(28.,92.,dist);
   float vein=1.-smoothstep(.008,.045,abs(b.r+.14*c.r+.016*d.r-.56));
   micro=mask*(.052*(d.r-.5)+.041*(e.g-.5)-.11*vein*smoothstep(.21,.78,a.g));
   n=normalize(n+mask*vec3(c.g+d.b-1.,0.,c.b+d.g-1.)*.038);
 }
 // Exfoliation follows the dip. Narrow undercuts and sunlit lips break up
 // the broad sandstone surfaces. Fade subpixel beds at grazing angles.
 float dip=p.y-.041*p.x+.028*p.z+.29*(a.g-.5)+.067*(b.r-.5)+.015*c.b;
 float alongBed=(p.x+.43*p.z)*.00048;
 vec2 band=texture2D(grain,vec2(alongBed,dip*.019)).rg;
 float shelfLine=smoothstep(.65,.87,band.r+.18*(c.b-.5));
 float exposedFace=smoothstep(.045,.39,1.-norm.y)*(1.-.72*basin.r);
 col*=1.+exposedFace*(.19*(band.g-.5)-.17*shelfLine+.16*(b.r-.5));
 // Cross-bedding and dark varnish remain readable beyond the scan range.
 float verge=smoothstep(42.,128.,dist)*(1.-smoothstep(465.,1070.,dist));
 float spur=smoothstep(.11,.55,1.-n.y+.14*(a.r-.5));
 col*=1.+verge*(.38*(a.g-.52)+.25*(b.r-.48)-.22*spur+.15*(band.g-.5));
 col*=1.-.25*basin.a-.11*wash*(1.-basin.r);
 col+=vec3(.087,.064,.039)*wash*basin.r;
 col*=.881+.223*v+micro+.036*(c.b-.5)+.046*(beds.r-.5)*b.r;
 // Years of overlapping lines leave a warm scrubbed apron and two
 // dissimilar bands of rubber. Work in route coordinates so streaks turn
 // with the trail and stay attached as the mud or ledges deform.
 vec4 route=texture2D(trailMap,(p.xz-trailArea.xy)*trailArea.zw);
 if(route.g>.43 && dist<240.){
   float across=(route.r*255.-128.)*.04;
   float along=dot(route.ba,vec2(256.,1.))*(255./64.);
   vec4 sweep=texture2D(grain,vec2(along*.00059,.213));
   float traffic=clamp((route.g-.57)*2.33,0.,1.);
   float side=across+.43*(sweep.x-.5)+.12*(b.g-.5);
   vec4 passes=texture2D(grain,vec2(side*.0049+.516,along*.00131));
   vec4 scuff=texture2D(grain,vec2(side*.0153,along*.0032));
   vec4 streak=texture2D(grain,vec2(side*.081,along*.004));
   float spread=.90+.16*(sweep.y-.5)+.13*(passes.r-.5);
   float width=.48+.16*traffic+.26*(sweep.z-.5)+.32*(passes.b-.5);
   float grainEdge=(c.r-.5)*.41+(d.r-.5)*.14;
   float track=abs(side)-spread+.091*(c.b-.5);
   float lane=1.-smoothstep(.054,width+.092,abs(track)+grainEdge*.45);
   float corridor=abs(side)+grainEdge+(.5-passes.g)*.68+(.5-scuff.a)*.29;
   float apron=1.-smoothstep(.74,2.48+.49*traffic+.58*(sweep.a-.5),corridor);
   float abrasion=clamp(.63+.85*(passes.a-.5)+.52*(streak.g-.5)+.45*(c.g-.5)+.11*traffic+.52*(scuff.b-.5),.18,1.);
   // Off-centre passes overlap on straights and fan out at turns.
   float driftLine=abs(side+(sweep.y-.5)*1.34+.39*(sweep.a-.5))-.96;
   float old=(1.-smoothstep(.024,.39,abs(driftLine)+grainEdge*.3))*smoothstep(.14,.82,passes.r+.38*(scuff.r-.5));
   float wear=apron*(1.-smoothstep(146.,240.,dist));
   float polish=wear*min(1.,lane*abrasion+.41*old);
   vec3 fines=vec3(.97,.676,.46)*(.81+.25*b.r+.21*c.b+.12*streak.b);
   float dry=1.-.94*silt;
   float bleached=.184+.19*passes.b+.22*(c.g-.5)+.16*(scuff.a-.5);
   col=mix(col,fines,wear*dry*bleached);
   col*=1.-polish*vec3(.38,.41,.38);
   col*=1.-.15*wear*dry*(1.-smoothstep(.055,.41,abs(track)))*streak.r;
   // Dust collects on the outer lip, in interrupted pale ridges.
   float rim=(1.-smoothstep(.02,.24,abs(track-width*.68+grainEdge*.41)))*scuff.r;
   col*=1.+.36*rim*wear*dry;
   n=normalize(mix(n,normalize(norm),polish*.38));
 }
 vec2 tex=p.xz/gridExtent+.5;
 vec3 energy=texture2D(lightGrid,tex).rgb;
 energy=mix(energy,vec3(.91,0.,1.),smoothstep(.46,.50,max(abs(tex.x-.5),abs(tex.y-.5))));
 float shadow=caster(p+.018*n);
 float direct=energy.b*max(0.,dot(n,lightDir))*shadow;
 vec3 irradiance=vec3(.255,.332,.47)*energy.r*(.83+.17*n.y)+vec3(1.,.43,.21)*energy.g*.57;
 irradiance+=vec3(1.,.85,.62)*direct*1.62;
 col*=sqrt(irradiance);
 col*=mix(vec3(.69,.74,.81),vec3(1.),shadow)*(1.-contact*.41);
 col+=vec3(.047,.023,.009)*pow(max(0.,dot(n,lightDir)),3.)*(1.-top);
 vec3 eye=normalize(cameraPosition-p);
 col+=wet*(vec3(.23,.27,.34)*pow(1.-clamp(dot(n,eye),0.,1.),3.)+
   vec3(.92,.76,.52)*direct*pow(max(0.,dot(n,normalize(lightDir+eye))),34.));
 vec2 off=p.xz-rigPose.xy;
 off=vec2(dot(off,rigPose.zw*vec2(1.,-1.)),dot(off,rigPose.wz));
 vec2 footprint=abs(off)-rigSize;
 vec2 wheel=footprint/vec2(.315,.385);
 vec2 patchDist=max(vec2(0.),abs(footprint)-vec2(.121,.088))/vec2(.081,.117);
 float occlusion=.61*exp(-dot(wheel,wheel)*1.45)+.39*exp(-dot(patchDist,patchDist));
 vec2 bdy=max(vec2(0.),abs(off)-rigSize*vec2(.7,.9));
 vec2 castArea=max(vec2(0.),abs(off+vec2(.5,-.26))-rigSize*vec2(.98,1.14));
 col*=1.-max(.97*occlusion,max(.54*exp(-dot(bdy,bdy)*2.85),.24*exp(-dot(castArea,castArea)*8.)));
 float towards=max(dot(normalize(p-cameraPosition),lightDir),0.);
 float scatter=pow(towards,7.);
 float haze=1.-exp(-dist*(.00122+.0015*scatter+.00057*clamp((base+34.-p.y)/72.,0.,1.)));
 col=mix(col,vec3(dot(col,vec3(.31,.56,.13))),.08+.14*smoothstep(85.,660.,dist));
 col+=scatter*vec3(1.,.63,.26)*.07;
 col=mix(col,mix(vec3(.668,.614,.686),vec3(.984,.832,.695),smoothstep(315.,1910.,dist)),haze);
 col+=vec3(.072,.046,.016)*haze*scatter;
 gl_FragColor=vec4(col,1.);}`
});
function mesh(pos,idx,mat,group=scene){
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 let obj=new T.Mesh(g,mat);
 if(mat===rockShader)obj.onBeforeRender=()=>{
   shared.softShadows.value=scenic&&!!sun.shadow.map;
   shared.shadowTex.value=sun.shadow.map?.texture||null
 };
 if(mat===bodyMat||mat===dull){obj.castShadow=true;obj.receiveShadow=true}
 group.add(obj);return obj
}
function gridMesh(n,fn,mat=rockShader,keep=null){
 let v=[],f=[];for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let k=j*n+i;v.push(...fn(i,j,k));
  if(i&&j&&(!keep||keep(i,j)))f.push(k-n-1,k-1,k,k-n-1,k,k-n)
 }
 return mesh(v,f,mat)
}
const boxG=new T.BoxGeometry(1,1,1),cylG=new T.CylinderGeometry(1,1,1,16),stoneG=new T.DodecahedronGeometry(1,0),octG=new T.OctahedronGeometry(1),poleG=new T.CylinderGeometry(.76,1,1,6);
const bodyMat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.47,metalness:.13});
const dull=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
class Batch{
 constructor(){this.v=[];this.f=[];this.colors=[]}
 add(g,col,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  let mat=new T.Matrix4().compose(new V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new V(w,h,d));
  let color=new T.Color(col),pt=new V(),idx=g.index?.array,a=g.attributes.position,base=this.v.length/3;
  for(let k=0;k<a.count;k++){pt.fromBufferAttribute(a,k).applyMatrix4(mat);this.v.push(pt.x,pt.y,pt.z);this.colors.push(color.r,color.g,color.b)}
  for(let k=0;k<(idx?idx.length:a.count);k++)this.f.push(base+(idx?idx[k]:k))
 }
 box(...args){this.add(boxG,...args)}
 tube(col,start,end,r){
  let a=new V(...start),b=new V(...end),mid=a.clone().lerp(b,.5),len=a.distanceTo(b);
  let e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),b.sub(a).normalize()),'YXZ');
  this.add(poleG,col,mid.x,mid.y,mid.z,r,len,r,e.x,e.y,e.z)
 }
 build(group=scene,mat=bodyMat){
  let m=mesh(this.v,this.f,mat,group);m.geometry.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));return m
 }
}
function dispose(group){
 group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.userData.dispose)o.material.dispose()});group.clear()
}
let flags=[];
function terrain(c){
 loadLighting(c);sedimentField(c);shadeField(c);trailWearMap(c);dispose(scene);seed=616+c.i+(c.data.trip?c.data.center[0]:0);flags=[];
 shared.base.value=c.a[0];
 c.soil.tiles=new Map();
 shared.bed.value?.dispose();
 const bed=new T.DataTexture(c.soil.map,c.n,c.n,T.RGBAFormat);
 bed.minFilter=bed.magFilter=T.LinearFilter;bed.needsUpdate=true;
 shared.spanM.value=c.n;shared.bed.value=bed;
 const {m,height,p,n,heading}=c,far=decode(c.data.far);
 gridMesh(257,(i,j,k)=>{
  let x=(i-128)*20,z=(j-128)*20,h=far[k],r=Math.max(Math.abs(x),Math.abs(z));
  return [x,lerp(height(x,z)-3,h,clamp((r-m+15)/36,0,1)),z]
 },rockShader,(i,j)=>Math.max(Math.abs(i-128.5),Math.abs(j-128.5))*20>m-64);
 // Keep full detail near the route, coarse tiles at the perimeter.
 const soft=deformableBed(c);
 let edges=new Set();
 for(let [x,z] of p)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)edges.add(Math.floor(x/40)+a+100*(Math.floor(z/40)+b));
 for(let i=-Math.floor(m/40);i<Math.floor(m/40);i++)for(let j=-Math.floor(m/40);j<Math.floor(m/40);j++){
  let step=edges.has(i+100*j)?1:4;
  const tile=gridMesh(40/step+1,(u,v)=>{
   let x=i*40+u*step,z=j*40+v*step;
   let h=height(x,z);
   if(step===1){
    if((u===0&&!edges.has(i-1+100*j))||(u===40&&!edges.has(i+1+100*j)))h=lerp(height(x,z-v%4),height(x,z-v%4+4),v%4/4);
    if((v===0&&!edges.has(i+100*(j-1)))||(v===40&&!edges.has(i+100*(j+1))))h=lerp(height(x-u%4,z),height(x-u%4+4,z),u%4/4);
   }
   return [x,h,z]
  },rockShader,step===1?(u,v)=>soft.keep(i*40+u-1,j*40+v-1):null);terrainNormals(tile.geometry,c);if(step===1)c.soil.tiles.set(i+100*j,tile.geometry)
 }
 c.soil.ruts=soft.build();
 // Preserve the original seed progression for roadside props and gravel.
 for(let i=0;i<27*3;i++)rand();
 const ground=(k,side,along=0,lift=.075)=>{
  let [x,z]=p[k],y=heading(k);x+=side*Math.cos(y)-along*Math.sin(y);z-=side*Math.sin(y)+along*Math.cos(y);return [x,height(x,z)+lift,z]
 };
 const markers=new Batch();
 for(let k of c.data.trip?[]:c.gates){
  let g=new Batch(),finish=k===c.end,gateGroup=new T.Group();scene.add(gateGroup);
  for(let s of [-1,1]){
   let [x,y,z]=ground(k,s*c.width),a=heading(k);
   g.box(0x26252a,x,y+1.38,z,.085,3.35,.085,0,a);
   for(let j=0;j<4;j++)g.box(j%2?0xff5522:0xfff2cc,x,y+.25+j*.29,z,.105,.25,.105,0,a);
   addBanner(gateGroup,x,y+3,z,a,s,finish);
  }
  g.build(gateGroup);flags.push(gateGroup)
 }
 // Flatten opposing faces along bedding planes, then chip the perimeter.
 const outcrop=new Batch(),slabs=Array.from({length:5},(_,j)=>{
  const g=new T.IcosahedronGeometry(1,2),v=g.attributes.position;
  for(let l=0;l<v.count;l++){
   const x=v.getX(l),y=v.getY(l),z=v.getZ(l),r=1+.16*Math.sin(6*x+j)*Math.cos(4*z-3*y);
   const split=.18*Math.pow(.5+.5*Math.sin(11*z+2*x+j),7);
   v.setXYZ(l,x*r+.17*y,.61*Math.tanh(y*r*1.76)+.09*x+.064*Math.sin(j+z*5)-split,z*r)
  }
  // Share normals across the original icosphere triangle boundaries.
  const pos=[],idx=[],weld=new Map();
  for(let l=0;l<v.count;l++){
   const point=[v.getX(l),v.getY(l),v.getZ(l)],key=point.map(t=>Math.round(t*1e5)).join();
   if(!weld.has(key)){weld.set(key,pos.length/3);pos.push(...point)}
   idx.push(weld.get(key))
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  return g
 });
 // Joint-bounded spalls. Keep chips much cheaper than the large slabs,
 // and batch them together. A separate stream leaves wildlife seeds alone.
 const chips=Array.from({length:5},(_,type)=>{
  const g=new T.BufferGeometry(),pos=[],faces=[];
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
   const a=i*Math.PI/3+.13*Math.cos(7*i+type),r=(1+.29*Math.sin(i*4+type*2.4))*[.77,1,.72][j];
   pos.push(r*Math.cos(a)+.13*j,[-1,.21,.85][j]+.18*Math.cos(type+i*2),r*Math.sin(a));
   const q=j*6+i,b=j*6+(i+1)%6;
   if(j)faces.push(q-6,q,b,b,b-6,q-6)
  }
  for(let i=1;i<5;i++)faces.push(12,13+i,12+i);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(faces);
  return g.toNonIndexed()
 });
 let rngState=seed;
 const pick=()=>((rngState=(Math.imul(1664525,rngState)+1013904223)>>>0)/4294967296);
 function apron(x,z,size,az){
  const count=3+Math.floor(10*pick()),across=Math.cos(az),along=Math.sin(az);
  for(let j=0;j<count;j++){
   const a=pick()*6.28,d=size*(.88+2.3*pick()**2);
   const u=x+Math.sin(a)*d+.43*d*across,v=z+Math.cos(a)*d+.43*d*along;
   const rad=size*(.057+.37*pick()**3)/(1+.43*d);
   if(rad<.047||p.some(([a,b])=>(a-u)**2+(b-v)**2<(3.9+rad*2)**2))continue;
   const y=trailFloor(c,u,v),gx=height(u+.5,v)-height(u-.5,v),gz=height(u,v+.5)-height(u,v-.5);
   if(gx*gx+gz*gz>.86)continue;
   // Embed the base and align flat facets with the underlying slope.
   const tilt=Math.atan(gx*across+gz*along),roll=Math.atan(gx*along-gz*across);
   const h=rad*(.39+pick()*.42);
   outcrop.add(chips[j%5],0xffffff,u,y-h*.12,v,rad*1.26,h,rad*(.65+.41*pick()),roll,-az,tilt);
   c.shade(u,v,rad*1.64,.69)
  }
 }
 for(let k=0;k<p.length;k+=1)for(let side of [-1,1]){
  let [x,y,z]=ground(k,side*(5.3+rand()**2*38),0,0),s=.09+rand()**3*1.2;
  if(rand()>.41&&!p.some(([u,v])=>(u-x)**2+(v-z)**2<(3.35+1.86*s)**2)){
   const az=rand()*6;
   const deposit=c.debris(x,z),wet=c.runoff(x,z);
   if(s<.45&&wet<.42&&deposit<.15)continue;
   const slope=hypot(height(x+.5,z)-height(x-.5,z),height(x,z+.5)-height(x,z-.5));
   if(slope>1.05)continue;
   c.shade(x,z,s*1.93,.88);
   const base=trailFloor(c,x,z)-s*(.12+.27*slope);
   if(s<.41)outcrop.add(chips[k%5],0xffffff,x,base,z,s*1.14,s*.57,s,.11,az,.14);
   else outcrop.add(slabs[k%5],0xffffff,x,base,z,s*1.17,s*.89,s*1.45,.14,az,.23);
   if(s>.58||deposit>.12)apron(x,z,s,az);
   for(let u=Math.floor(x-2*s);u<=x+2*s;u++)for(let w=Math.floor(z-2*s);w<=z+2*s;w++){
    const a=4*(u+m+(w+m)*n)+3;
    c.soil.map[a]=Math.max(c.soil.map[a],Math.floor(255*clamp(1.25-hypot(x-u,z-w)/(1.68*s),0,1)))
   }
  }
 }
 // Small fans collect specifically at the feet of eroding faces.
 for(let k=1;k<p.length;k+=2){
  const [x,,z]=ground(k,(pick()<.5?-1:1)*(5+pick()*18));
  if(c.debris(x,z)>.13||c.runoff(x,z)>.79)apron(x,z,.35+.55*pick(),pick()*6.28)
 }
 desertPlants(c,ground);
 c.soil.gravel=gravelBed(c,ground);
 outcrop.build(scene,rockShader).castShadow=true;
 if(!c.data.trip&&c.i>=4)sandstonePark(c,ground);
 desertGarden(c,ground,markers);markers.build(scene,dull);delete c.shade
}

// Decorative fins and one eroded span outside the driving line. The route stays on DEM rock.
function sandstonePark(c,ground){
 const {height,p}=c, yaw=c.heading(0),cs=Math.cos(yaw),sn=Math.sin(yaw);
 function local(r,f){
  return [p[0][0]+cs*r-sn*f,p[0][1]-sn*r-cs*f]
 }
 function clear(x,z,w){return !p.some(([a,b])=>(a-x)**2+(b-z)**2<(w+11)**2)}
 let vertices=[],faces=[];
 function ring(t,sides,profile){
  const k=vertices.length/3;
  for(let i=0;i<sides;i++){
   const a=i*2*Math.PI/sides;
   vertices.push(...profile(a));
   if(t){let a=k+i,b=k+(i+1)%sides;faces.push(a-sides,b-sides,b,a-sides,b,a)}
  }
 }
 // Long tilted fins. Each column follows one vertical joint through the
 // resistant beds. Gullies lower the cap and widen the apron at the foot.
 const far=decode(c.data.far);
 function datum(x,z){
  const u=x/20+128,v=z/20+128,i=Math.floor(u),j=Math.floor(v),k=i+257*j;
  const h=lerp(lerp(far[k],far[k+1],u-i),lerp(far[k+257],far[k+258],u-i),v-j);
  return lerp(height(x,z),h,clamp((Math.max(Math.abs(x),Math.abs(z))-c.m+15)/36,0,1))
 }
 function noise1(t){
  const hash=i=>{const q=Math.sin(13.751*i+66.3)*7612.91;return q-Math.floor(q)};
  const i=Math.floor(t),v=t-i;
  return lerp(hash(i),hash(i+1),v*v*(3-2*v))
 }
 function fin(x,z,r,base,h,phase,turn=.35,depth=.48){
  const {sin,cos}=Math,ct=cos(turn),st=sin(turn);
  const small=r<18,N=small?20:r<55?62:104;
  const ledge=.32+.17*noise1(phase),cap=.72+.17*noise1(phase+3);
  const profile=[[0,1.54],[.24,1.29],[ledge-.05,1.09],[ledge,.97],[ledge+.035,.89],
   [ledge+.08,.78],[ledge+.095,.755],[cap-.11,.62],[cap-.043,.61],
   [cap-.02,.54],[cap,.53],[cap+.018,.55],[.95,.51],[.984,.475],[1,.41],[1.01,.18],[1.012,0]];
  const cols=[];
  for(let i=0;i<N;i++){
   const a=i*6.2831853/N,along=sin(a),across=cos(a),q=phase+along*3.65+.56*across;
   const ravine=Math.pow(noise1(2.25*q),3),joint=Math.pow(noise1(6.9*q),4);
   const width=.67+.51*noise1(1.7*q)+.15*noise1(4*q)-.15*joint;
   const relief=.072*along+.16*(noise1(q)-.5)-.19*ravine-.121*joint+.043*(noise1(9*q)-.5);
   cols.push({along,across,q,ravine,joint,width,relief})
  }
  for(let j=0;j<profile.length;j++){
   const [t,w]=profile[j],start=vertices.length/3;
   for(let i=0;i<N;i++){
    const {along,across,q,ravine,joint,width,relief}=cols[i];
    const rough=(noise1(q*18+j*1.45)-.5)*.038;
    const shell=w*(1+rough-.16*joint+.20*ravine*(1-t));
    const u=r*(along*(t<.985?.54+.47*shell:1.65*shell)+.07*t);
    const v=r*depth*(across*width*shell+.21*sin(3*along)*w+.09*t);
    const dx=ct*u-st*v,dz=ct*v+st*u;
    let top=base+h*(t+Math.min(1,w*4)*(relief*t*t+rough*.32-.035*joint))+.048*dx-.052*dz;
    if(!small&&j<5){
     const floor=datum(x+dx,z+dz);
     top=lerp(floor+h*[-.13,.021,.071,.101,.13][j]+h*rough,top,[0,.06,.18,.44,.76][j])
    }
    vertices.push(x+dx,top,z+dz);
    if(j){const a=start+i,b=start+(i+1)%N;faces.push(a-N,b-N,b,a-N,b,a)}
   }
  }
 }
 // Stitch overlapping scarps along a common strike, with lower, detached
 // fins and talus on the valley side. All rows sit outside the course.
 const strike=.47+c.i*.37;
 for(let j=0;j<18;j++){
  const a=2.4*j+.27,d=410+rand()*370;
  const [x,z]=local(d*Math.sin(a),d*Math.cos(a));
  const r=118+rand()*84,h=28+rand()*49,turn=strike+.75*Math.sin(j*4);
  const floor=datum(x,z);
  if(clear(x,z,r*1.98))fin(x,z,r,floor-.32*h,h*1.32,j*15.83,turn,.43+.32*rand());
 }
 for(let k=20;k<c.end;k+=83){
  const sign=(k-20)%166?-1:1;
  const [x,,z]=ground(k,sign*(114+27*rand()),0,0),turn=strike+.41*Math.sin(k);
  const floor=height(x,z),size=31+rand()*22;
  for(let j=-2;j<=2;j++){
   const r=size*(1-.22*Math.abs(j)),u=x+size*(.49*j*Math.cos(turn)-.13*Math.sin(turn)*j*j);
   const v=z+size*(.49*j*Math.sin(turn)+.13*Math.cos(turn)*j*j);
   if(clear(u,v,r*1.98))fin(u,v,r,floor-17,17+size*(.48-.14*Math.abs(j)+.19*rand()),k+j*6.9,turn,.67)
  }
 }
 if(!c.i){
  const [x,z]=local(-54,-142),y=height(...p[0]),across=local(-.76,.65);
  const ux=across[0]-p[0][0],uz=across[1]-p[0][1];
  if(clear(x,z,43)){
   for(let j=0;j<=52;j++){
    const t=j/52,a=Math.PI*t,span=20*Math.cos(a)+1.35*Math.sin(7*a);
    const h=24*Math.sin(a)+.7*Math.cos(a*5)+.5*Math.sin(11*a);
    ring(j,18,b=>{
     let r=(4.3+3.6*Math.cos(a)**4+.85*Math.sin(a*6)+.42*Math.sin(a*20))*(1+.09*Math.cos(b*5));
     let u=span+r*Math.cos(b)*Math.cos(a),v=r*1.3*Math.sin(b);
     return [x+ux*u-uz*v,y+h+r*Math.cos(b)*Math.sin(a),z+uz*u+ux*v]
    })
   }
   for(let k of [-1,1])for(let j=0;j<5;j++){
    let u=k*(20+j*4);
    fin(x+ux*u,z+uz*u,9+j,y-38,46-j*1.88,k+j*.2)
   }
  }
 }
 const rim=mesh(vertices,faces,rockShader);
 rim.userData.park=true;
}
