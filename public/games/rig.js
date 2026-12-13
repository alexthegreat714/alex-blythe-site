'use strict';
const vehicle=new T.Group();world.add(vehicle);
let wheels=[],shell,spinCam=0,camLift=0,orbit=0,inspecting=null;
const tire=0x17191d,trim=0x282d34,iron=0x575c63,black=0x10141a,silver=0xbcc2c4,brass=0xc78c52;
const brakeLight={value:0},reverseLight={value:0};
const PI=Math.PI,half=PI/2;
const matColor=new T.Color(),tmp=new V();
// Surface codes 0 satin, 1 clearcoat, 2 glass, 3 alloy, 4 LED, 5 stop, 6 reverse.
class Coachwork extends Batch{
 constructor(){super();this.fin=[]}
 shade(k){while(this.fin.length<this.v.length/3)this.fin.push(k)}
 add(...a){super.add(...a);this.shade(0)}
 put(col,k,x,y,z){
  matColor.setHex(col);this.v.push(x,y,z);this.colors.push(matColor.r,matColor.g,matColor.b);this.fin.push(k)
 }
 // Connect two rings. Each corner gets its own circular fillet.
 join(a,b,n,flip=false,closed=true){
  for(let i=0;i<n-(closed?0:1);i++){
   const j=(i+1)%n;
   if(flip)this.f.push(a+i,a+j,b+i,b+i,a+j,b+j);
   else this.f.push(a+i,b+i,a+j,b+i,b+j,a+j)
  }
 }
 // [height, half width, front, rear, corner radius, optional lateral center]
 loft(col,k,rows,steps=4){
  let n=4*(steps+1),first=this.v.length/3;
  for(let [y,w,f,b,r,x=0] of rows){
   r=Math.min(r,w,(b-f)/2);
   const start=this.v.length/3;
   for(let q=0;q<4;q++)for(let i=0;i<=steps;i++){
    let a=(q+i/steps)*half;
    this.put(col,k,x+(q===0||q===3?w-r:r-w)+r*Math.cos(a),y,(q<2?b-r:f+r)+r*Math.sin(a))
   }
   if(start>first)this.join(start-n,start,n)
  }
  let end=this.v.length/3-n;
  for(let i=1;i<n-1;i++)this.f.push(first,first+i,first+i+1,end,end+i+1,end+i)
 }
 pod(col,k,x,y,z,w,h,d,rad=.035){
  let l=y-h/2,u=y+h/2,a=w/2,b=z-d/2,c=z+d/2,
      t=Math.min(rad,h*.46,w*.42,d*.42),r=Math.min(rad*1.5,w*.48,d*.48);
  this.loft(col,k,[[l,a-t,b+t,c-t,r*.45,x],[l+t*.32,a-t*.25,b+t*.25,c-t*.25,r*.83,x],
   [l+t,a,b,c,r,x],[u-t,a,b,c,r,x],[u-t*.32,a-t*.25,b+t*.25,c-t*.25,r*.83,x],[u,a-t,b+t,c-t,r*.45,x]],2)
 }
 part(geo,col,k,x,y,z,rx=0,ry=0,rz=0){
  const p=geo.attributes.position,base=this.v.length/3,m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  for(let i=0;i<p.count;i++){tmp.fromBufferAttribute(p,i).applyMatrix4(m);this.put(col,k,x+tmp.x,y+tmp.y,z+tmp.z)}
  for(let j of geo.index.array)this.f.push(base+j)
 }
 hoop(col,k,x,y,z,r,t,ry=0,rx=0,arc=2*PI,n=32){
  this.part(new T.TorusGeometry(r,t,6,n,arc),col,k,x,y,z,rx,ry)
 }
 disc(col,k,x,y,z,r,d,side=false,n=28){
  this.part(new T.CylinderGeometry(r,r,d,n),col,k,x,y,z,side?0:half,0,side?half:0)
 }
 build(group=scene){
  let o=super.build(group,coach);
  o.geometry.setAttribute('surface',new T.Float32BufferAttribute(this.fin,1));
  o.castShadow=o.receiveShadow=true;
  return o
 }
}
// Sculpt the flare as a continuous curved lip over a recessed wheel well.
function flare(g,side,z,r,W,y,paint,id){
 const finish=id===2?1:0,col=finish?paint:trim;
 const lip=(color,k,profile)=>{
  let prev;
  for(let [x,radius] of profile){
   let base=g.v.length/3;
   for(let i=0;i<=24;i++){
    const a=(i/24-.5)*3.33,cs=Math.cos(a),sn=Math.sin(a);
    g.put(color,k,side*(W+x-.048*sn*sn),y+radius*cs,z+radius*sn*1.08)
   }
   if(prev!==undefined)g.join(prev,base,25,side>0,false);prev=base
  }
 };
 let outer=r+.135;
 // Inner arch liner covers the painted structure behind the tire.
 const first=g.v.length/3;
 g.put(black,0,side*(W-.196),y-.04,z);
 for(let j=0;j<=24;j++){
  let a=(j/24-.5)*3.33;
  g.put(black,0,side*(W-.196),y+(r+.082)*Math.cos(a),z+(r+.082)*Math.sin(a)*1.08);
  if(j)side>0?g.f.push(first,first+j,first+j+1):g.f.push(first,first+j+1,first+j)
 }
 lip(black,0,[[-.29,r+.06],[.175,r+.06],[.184,r+.077]]);
 lip(col,finish,[[-.105,outer-.008],[.07,outer+.018],[.166,outer+.012],[.194,outer],[.205,outer-.018],[.204,r+.085],[.195,r+.073],[.175,r+.06]]);
 lip(id===3?paint:iron,1,[[.205,outer-.026],[.206,outer-.039]])
}
// Offline Blender mesh. Each vertex contains xyz in mm, signed normals and a palette slot.
// Use the projected tire diameter, with hysteresis to avoid shimmer on crests.
let wheelLOD=[],distant=false;
function selectDetail(){
 if(!wheelLOD.length)return;
 const diameter=renderer.domElement.height*.426/(Math.max(.1,cam.position.distanceTo(vehicle.position))*Math.tan(cam.fov*Math.PI/360));
 const next=diameter<(distant?171:149);
 if(next===distant)return;
 distant=next;
 for(const part of wheelLOD)part.mesh.geometry=next?part.far:part.near
}
function mountRunningGear(s,sparePos){
 const asset=s.id===0?scoutPro:scoutData;
 const palette=asset.materials.map(([hex,finish])=>{
  if(hex===0xfa591e)hex=s.color;
  if(hex===0xbc874a)hex=s.rims||[0xbc874a,0xb7bdc2,0x73797f,0xb49061][s.id];
  return [new T.Color(hex),finish]
 });
 function decodePart([verts,indices,baked]){
  const shade=atob(baked);
  const data=new DataView(Uint8Array.from(atob(verts),v=>v.charCodeAt(0)).buffer);
  const idx=new (data.byteLength>655350?Uint32Array:Uint16Array)(Uint8Array.from(atob(indices),v=>v.charCodeAt(0)).buffer);
  const n=data.byteLength/10,positions=new Float32Array(n*3),normals=new Float32Array(n*3),colors=new Float32Array(n*3),surface=new Float32Array(n);
  for(let j=0;j<n;j++){
   const offset=10*j,[col,finish]=palette[data.getUint8(offset+9)];
   for(let k=0;k<3;k++){
    positions[3*j+k]=data.getInt16(offset+k*2,true)*.001;
    normals[3*j+k]=data.getInt8(offset+k+6)/127
   }
   const ao=finish>=4&&finish<7?1:shade.charCodeAt(j)/255;
   col.toArray(colors,j*3);
   for(let k=0;k<3;k++)colors[j*3+k]*=ao;
   surface[j]=finish
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(new T.BufferAttribute(idx,1));
  for(const [key,arr] of [['position',positions],['normal',normals],['color',colors],['surface',surface]])
   geo.setAttribute(key,new T.BufferAttribute(arr,key==='surface'?1:3));
  const part=new T.Mesh(geo,coach);part.castShadow=part.receiveShadow=true;
  if(surface.includes(9)){
   const panes=[],solid=[];
   for(let i=0;i<idx.length;i+=3)(surface[idx[i]]===9?panes:solid).push(idx[i],idx[i+1],idx[i+2]);
   geo.setIndex(solid);
   const glass=new T.BufferGeometry();
   for(const name of Object.keys(geo.attributes))glass.setAttribute(name,geo.attributes[name]);
   glass.setIndex(panes);shell.add(new T.Mesh(glass,glazing))
  }
  return part
 }
 const reduced={};
 function track(mesh,k){
  if(s.id===0)wheelLOD.push({mesh,near:mesh.geometry,far:reduced[k]??=decodePart(scoutFar[k]).geometry})
 }
 let rotor,pad;
 if(s.id===0){
  shell.add(decodePart(asset.body));
  const links=decodePart(asset.gear);links.material=linkage;links.customDepthMaterial=axleDepth;vehicle.add(links);track(links,"gear");
  rotor=decodePart(asset.rotor);pad=decodePart(asset.caliper)
 }
 const master=decodePart(asset.wheel);
 const size=s.r/.426,wide=size*(s.id===3?1.18:1);
 master.scale.set(wide,size,size);
 if(sparePos){
  const spare=master.clone();spare.rotation.y=half;spare.position.set(...sparePos);shell.add(spare);track(spare,"wheel")
 }
 for(const front of [1,-1])for(const side of [-1,1]){
  const pivot=new T.Group(),wheel=master.clone();
  pivot.position.set(side*s.width*.47,s.r,-front*s.wb*.5);
  wheel.material=rolling;wheel.scale.x*=-side;vehicle.add(pivot);pivot.add(wheel);
  wheel.customDepthMaterial=patchDepth;
  if(rotor){
   const fixed=pad.clone();fixed.scale.copy(wheel.scale);pivot.add(fixed);
   const disc=rotor.clone();wheel.add(disc);
   track(wheel,"wheel");track(fixed,"caliper");track(disc,"rotor")
  }else{
  const brake=new Coachwork();
  brake.pod(0xb52e16,1,side*.119*wide,0,.128*size,.049,.126*size,.061*size,.014);
  brake.build(pivot);
  }
  wheels.push({pivot,wheel,front})
 }
}

// Flexible radio whip with a spring foot and a reflective tip. The bending
// profile keeps the foot fixed and shortens the vertical reach as it flexes.
let aerial;
function fitAerial(x,y,z,h){
 const g=new Coachwork(),base=y+.086;
 g.pod(trim,0,x,y,z,.086,.079,.079,.018);
 g.tube(iron,[x,y,z],[x,base,z],.021);
 for(let i=0;i<5;i++)g.tube(silver,[x,y+.025+i*.012,z],[x,y+.031+i*.012,z],.024);
 const from=g.v.length/3;
 for(let j=0;j<12;j++){
  const bottom=base+h*j/12,top=base+h*(j+1)/12;
  g.tube(j===10?0xffaa39:black,[x,bottom,z],[x,top,z],.011-.0003*j)
 }
 g.add(stoneG,trim,x,base+h,z,.015,.022,.015);
 const attr=g.build(shell).geometry.attributes.position;
 aerial={attr,from,base,h,rest:attr.array.slice()}
}
function flexAerial(r){
 const {attr,from,base,h,rest}=aerial;
 const sx=r.whipX-.038,sz=r.whipZ+.039;
 for(let j=from;j<attr.count;j++){
  const k=j*3,u=(rest[k+1]-base)/h,a=u*u*(1.5-.5*u);
  attr.setXYZ(j,rest[k]+a*sx,rest[k+1]-.56*u*u*u*(sx*sx+sz*sz)/h,rest[k+2]+a*sz)
 }
 attr.needsUpdate=true
}
function makeRig(s){
 for(const entry of wheelLOD)(distant?entry.near:entry.far).dispose();
 wheelLOD=[];distant=false;
 dispose(vehicle);wheels=[];shell=new T.Group();vehicle.add(shell);
 if(s.id===0){mountRunningGear(s,[0,1.034,1.963]);fitAerial(-.754,1.106,1.581,1.12);return}
 const {width,wb,r,id,color}=s,scout=id===0,pickup=id===1,suv=id===2,crawler=id===3;
 const W=width*.463,B=wb*.5,F=-B-(crawler?.39:.575),R=B+(pickup?.79:crawler?.39:.59),
  H=r+(crawler?.55:.67),top=H+(crawler?.61:suv?.82:.757),aft=pickup?.61:crawler?.5:scout?.81:R-.13,
  nose=-.72,roofFront=crawler?-.28:-.397,g=new Coachwork(),
  pod=(...a)=>g.pod(...a),bar=(a,b,rad=.033,col=trim)=>g.tube(col,a,b,rad),
  tube=(points,rad,col)=>points.slice(1).forEach((p,i)=>bar(points[i],p,rad,col)),
  accent=[0xffb32f,0xe86b36,0xf0deba,0xf4f5e4][id],sides=[-1,1];
 // Frame, axles and skid plates
 pod(black,0,0,r+.057,0,width*.51,.212,wb+.54,.052);
 for(let z of [-B,B]){
  bar([-W,r,z],[W,r,z],.065,black);g.disc(iron,0,0,r,z,.142,.18);
  for(let side of sides){
   let x=side*W*.69;
   bar([x,r-.025,z],[x,r+.32,z+.11],.033,accent);
   bar([x,r-.012,z],[x*.64,r+.074,z*.28],.037,iron)
  }
 }
 // Sills pull inward around each axle so the tires sit in actual cutouts.
 const between=B-1.2*r-.061;
 g.loft(color,1,[[r+.045,W-.144,-between,between,.12],[r+.074,W-.052,-between,between,.085],
 [r+.146,W-.007,-between,between,.061],[H-.149,W,-between-.07,between+.07,.058],[H-.057,W-.017,-between-.1,between+.1,.07]]);
 const deck=r*2+.076;
 g.loft(color,1,[[r+.155,W-.31,F+.082,R-.064,.15],[deck-.045,W-.283,F+.024,R-.017,.081],
  [deck+.014,W-.02,F+.006,R-.011,.074],[H-.047,W,F,R,.083],[H,W-.021,F+.043,R-.019,.095],[H+.021,W-.06,F+.078,R-.051,.107]]);
 // Tapered hood with a raised, vented center section.
 g.loft(color,1,[[H-.045,W-.098,F+.028,nose+.04,.09],[H+.016,W-.086,F+.048,nose+.02,.106],
  [H+.066,W-.147,F+.11,nose+.008,.148],[H+.104,W-.245,F+.21,nose,.163]]);
 g.loft(crawler?trim:color,1,[[H+.096,W*.57,F+.236,nose-.015,.11],[H+.147,W*.43,F+.369,nose-.079,.105],[H+.156,W*.37,F+.456,nose-.092,.089]]);
 for(let i=0;i<4;i++)pod(black,0,0,H+.157,nose-.16-i*.051,.46-i*.037,.012,.028,.006);
 for(let side of sides){
  const x=W*side;
  for(let z of [-B,B])flare(g,side,z,r,W,r,color,id);
  for(let z of [-B,B]){
   for(let i=-3;i<=3;i++){
    const a=i*.41;
    g.disc(iron,3,side*(W+.21),r+(r+.103)*Math.cos(a),z+(r+.103)*Math.sin(a),.011,.014,true,8)
   }
  }
  bar([x,r+.036,-between],[x,r+.036,between],.047,black);
  tube([[x,r+.052,-between+.07],[side*(W+.105),r+.063,-between+.144],[side*(W+.105),r+.063,between-.144],[x,r+.052,between-.07]],.024,iron);
  // Recessed door handles, shut lines, livery and wing mirrors.
  for(let z of [-between+.109,between-.109,...(suv?[.049]:[])]){
   bar([x*.956,r+.084,z],[x*1.003,H-.12,z],.006,black);
   bar([x*1.003,H-.12,z],[x*.983,H-.016,z],.006,black)
  }
  for(let z of [between-.229,...(suv?[-.081]:[])]){
   pod(black,0,x,H-.136,z,.042,.062,.182,.02);pod(iron,3,x*1.027,H-.123,z,.018,.019,.134,.008)
  }
  for(let i=0;i<3;i++)g.box([black,accent,0xfef4d8][i],x*1.001,r+.186+[0,.048,.071][i],0,.018,[.067,.024,.013][i],2*between-.076);
  for(let i=0;i<3;i++)g.box(i===2?accent:trim,x*1.004,H-.219,-between+.173+i*.061,.016,.115,.034,.36);
  bar([x*.95,H,-.55],[side*(W+.134),H+.117,-.52],.027);
  pod(black,0,side*(W+.144),H+.178,-.541,.227,.14,.127,.048);
  pod(iron,3,side*(W+.144),H+.178,-.48,.174,.096,.017,.008);
  pod(0xff9b31,4,side*(W+.2),H+.166,-.603,.081,.015,.01,.004);
  if(!crawler){
   bar([side*.074,H+.085,nose-.012],[side*.535,H+.164,nose+.034],.013,black);
   bar([side*.533,H+.07,nose-.016],[side*.313,H+.126,nose+.009],.016,black)
  }
 }
 // Glazing narrows at the roof and rakes back from the hood.
 const panes=new Coachwork();
 const cabin=(k,col,y0,y1,base,end,x0,x1,back0,back1)=>panes.loft(col,k,[
  [y0,x0,base,back0,.086],[y0+.047,x0-.004,base+.019,back0-.005,.085],
  [y1-.036,x1+.006,end-.019,back1+.008,.093],[y1,x1,end,back1,.1]]);
 if(!crawler){
  cabin(9,0x2b404e,H+.017,top,nose,roofFront,W-.053,W-.127,aft,aft-.1);
  const pane=panes.build(shell);
  pane.material=glazing;pane.castShadow=pane.receiveShadow=false;
  for(const z of (suv?[.025,.85]:[.19]))for(const side of sides){
   const x=.371*side;
   pod(black,0,x,H+.176,z,.49,.419,.18,.078);
   pod(trim,0,x,H+.174,z-.065,.346,.351,.121,.057);
   for(const d of sides)bar([x+.086*d,H+.33,z],[x+.086*d,H+.464,z],.013,iron);
   pod(black,0,x,H+.474,z,.29,.18,.141,.066);
   pod(0x614339,0,x,H+.477,z-.057,.184,.09,.046,.017)
  }
  pod(black,0,0,H+.094,nose+.182,1.46,.166,.252,.051);
  pod(trim,0,.358,H+.174,nose+.21,.4,.116,.198,.041);
  pod(black,0,0,top-.166,roofFront+.025,.272,.078,.044,.014);
  bar([0,top-.034,roofFront+.035],[0,top-.153,roofFront+.024],.012);
  pod(black,0,0,top-.044,(roofFront+aft)/2,W*1.72,.036,aft-roofFront-.17,.014);
  for(const side of sides){
   const x=side*(W-.05);
   bar([x,H+.055,nose+.08],[x,H+.055,aft-.065],.034,black)
  }
  pod(black,0,0,H+.03,(aft+nose)/2,2*W-.049,.074,aft-nose+.04,.028);
  const roofRear=suv?aft+.052:aft-.018;
  g.loft(suv?trim:black,0,[[top-.092,W-.104,roofFront-.069,roofRear-.016,.09],[top-.053,W-.072,roofFront-.103,roofRear,.126],
    [top+.004,W-.076,roofFront-.081,roofRear-.021,.134],[top+.055,W-.136,roofFront-.014,roofRear-.068,.163],[top+.073,W-.25,roofFront+.105,roofRear-.185,.216]]);
  for(let side of sides){
   const x=(W-.057)*side,u=(W-.119)*side;
   for(let [z,b,rad] of [[nose+.052,roofFront+.039,.053],[aft-.068,aft-.159,.075],...(suv?[[.073,.073,.054],[.94,.94,.046]]:[])]){
    bar([x,H+.019,z],[u,top-.016,b],rad,scout&&z>0?color:trim)
   }
   bar([u,top-.069,roofFront+.045],[u,top-.069,aft-.155],.032,trim);
   if(pickup||scout){
    tube([[x,H+.045,aft-.074],[side*(W-.16),top-.117,aft+.048],[side*(W-.16),top-.148,aft+.138],[side*(W-.109),H+.066,R-.185]],.047,trim);
    bar([x,H+.064,aft],[x,H+.064,R-.116],.062,color)
   }
  }
 }else{
  // Open competition cockpit with paired sport seats, cross braces and harnesses.
  for(let side of sides){
   const x=side*(W-.125),u=side*(W-.253),mid=.381*side;
   pod(black,0,mid,H+.18,.234,.529,.669,.178,.083);
   pod(trim,0,mid,H+.466,.224,.287,.21,.196,.073);
   for(let j of sides)bar([mid+.111*j,H-.019,.069],[mid+.091*j,H+.396,.124],.032,accent);
   tube([[x,H,nose],[u,top,roofFront],[u,top,.48],[x,H,R-.104]],.052,color);
   bar([x,H,.465],[u,top,.48],.051,color);
   bar([x,H,nose],[x,H+.325,.433],.038,trim);
   bar([x,H,.532],[-u,top,.48],.034,iron);
   bar([x,H,R-.099],[-u,top,.48],.032,trim)
  }
  pod(trim,0,0,top+.012,.081,2*W-.43,.076,.893,.031);
  pod(black,0,0,H+.048,nose+.103,1.59,.12,.218,.045)
 }
 if(!crawler){
  // Tinted header strip follows the windshield rake.
  g.box(black,0,top-.118,roofFront-.061,W*2-.32,.068,.024,.418);
 }
 if(scout||pickup||crawler){
  const start=aft+.039,end=R-.091;
  pod(black,0,0,H+.036,(start+end)/2,W*1.76,.038,end-start,.015);
  for(let i=-5;i<=5;i++)g.box(trim,.115*i,H+.061,(start+end)/2,.034,.018,end-start);
  for(let side of sides)pod(trim,0,side*(W-.085),H+.074,(start+end)*.5,.137,.087,end-start,.028);
  if(pickup){
   pod(iron,0,0,H+.167,start+.198,1.49,.27,.339,.056);
   for(let side of sides)pod(black,0,side*.481,H+.172,start+.198,.061,.285,.354,.026)
  }
 }
 // Angled column and three-spoke wheel.
 const driverX=.358,steerZ=nose+.407;
 bar([driverX,H+.071,nose+.191],[driverX,H+.134,steerZ],.037,black);
 g.hoop(black,0,driverX,H+.134,steerZ,.153,.016,0,-.32);
 for(const a of [0,PI,-half]){
  bar([driverX,H+.134,steerZ],[driverX+.146*Math.cos(a),H+.134+.139*Math.sin(a),steerZ-.046*Math.sin(a)],.014,trim)
 }
 g.disc(iron,3,driverX,H+.134,steerZ,.043,.032);
 // Radiator, inset reflectors and signature running lights.
 const face=r+.414;
 pod(crawler?trim:color,1,0,face,F,2*W-.17,.502,.185,.082);
 pod(black,0,0,face,F-.09,2*W-.24,.39,.095,.043);
 for(let j=0;j<6;j++)pod(iron,0,0,face-.121+j*.047,F-.142,W*.91,.019,.023,.007);
 for(let j=-2;j<=2;j++)pod(trim,0,.116*j,face,F-.151,.038,.303,.036,.015);
 for(let side of sides){
  const x=side*W*.665;
  if(scout||suv){
   g.disc(trim,0,x,face,F-.137,.173,.072);
   g.hoop(silver,3,x,face,F-.18,.145,.011);
   g.disc(black,0,x,face,F-.172,.129,.027);
   g.hoop(0xffedc6,4,x,face,F-.191,.114,.014);
   g.disc(iron,3,x,face,F-.19,.073,.019);
   g.disc(0xbadfff,4,x,face,F-.206,.049,.017);
   pod(0xffb34b,4,x,face-.022,F-.214,.211,.016,.014,.006)
  }else{
   pod(iron,0,x,face,F-.149,.372,.174,.044,.02);
   for(let j=-1;j<=1;j++){
    const u=x+j*.093;
    g.disc(black,0,u,face,F-.184,.046,.024,false,18);
    g.hoop(silver,3,u,face,F-.199,.039,.005,0,0,2*PI,18);
    g.disc(0x26384a,2,u,face,F-.201,.031,.009,false,18);
    g.disc(lightColor(j),4,u,face,F-.209,.019,.01,false,18)
   }
   pod(0xffaf34,4,x,face+.104,F-.172,.367,.022,.034,.01)
  }
  pod(0xff911a,4,side*(W+.091),r*2+.098,-B-.208,.125,.028,.046,.014)
 }
 function lightColor(j){return j?0xffecbd:0xbadaff}
 // High-clearance tubular bumpers, fairlead, shackles and armored corners.
 for(let end of sides){
  let z=end>0?R:F-.089;
  pod(trim,0,0,r+.105,z,1.17,.205,.31,.049);
  pod(iron,3,0,r+.051,z+.111*end,.744,.162,.124,.035);
  for(let side of sides){
   tube([[side*.518,r+.151,z+.08*end],[side*.821,r+.225,z+.054*end],[side*(W+.063),r+.229,z-.235*end]],.061,trim);
   g.hoop(0xef461b,1,side*.457,r+.082,z+.156*end,.05,.015,0,0,2*PI,14)
  }
 }
 pod(black,0,0,r+.219,F-.226,.46,.135,.122,.038);
 pod(silver,3,0,r+.212,F-.292,.309,.07,.045,.022);
 pod(black,0,0,r+.212,F-.316,.235,.024,.016,.007);
 tube([[-.422,r+.19,F-.236],[-.32,r+.39,F-.261],[.32,r+.39,F-.261],[.422,r+.19,F-.236]],.028,trim);
 // Rear-facing hardware is visible from the chase camera.
 pod(color,1,0,r+.41,R-.014,2*W-.074,.498,.18,.084);
 pod(black,0,0,H-.062,R+.084,1.26,.049,.038,.012);
 for(let side of sides){
  const x=side*(W-.158);
  pod(black,0,x,r+.429,R+.079,.217,.293,.086,.043);
  pod(0x761510,1,x,r+.429,R+.12,.178,.244,.032,.014);
  for(let y of [.369,.49])pod(0xff2713,5,x,r+y,R+.143,.156,.043,.022,.01);
  pod(0xeae6d8,6,x,r+.43,R+.143,.131,.026,.023,.01);
  pod(0x4c5159,3,x*.992,r+.229,R+.117,.172,.021,.038,.01);
  bar([side*.438,r+.198,R+.08],[side*.438,H-.051,R+.079],.008,trim)
 }
 if(!pickup){

  pod(trim,0,0,H-.032,R+.094,.34,.434,.18,.035);
  pod(black,0,0,H+r-.04,R+.169,.36,.069,.079,.03);
  pod(0xff1f0e,5,0,H+r-.028,R+.211,.298,.025,.013,.005)
 }else{
  pod(trim,0,0,r+.429,R+.087,1.22,.217,.056,.027);
  for(let i=-2;i<=2;i++)g.box(i?accent:silver,i*.111,r+.429,R+.121,.069,.131,.022,.0,0,-.43)
 }
 pod(0xefe2bd,0,0,r+.096,R+.191,.328,.108,.025,.012);
 for(let i=-3;i<=3;i++)g.box(black,i*.035,r+.096,R+.206,.021,.058,.011);
 if(suv){
  for(let side of sides){
   const x=side*.697;
   tube([[x,top,-.241],[x,top+.144,-.123],[x,top+.144,aft-.179],[x,top,aft-.091]],.029,iron)
  }
  for(let i=0;i<5;i++)bar([-.69,top+.12,-.111+i*.392],[.69,top+.12,-.111+i*.392],.024);
  pod(0x513e32,0,0,top+.243,.695,1.331,.209,1.47,.092);
  for(let j of sides)pod(trim,0,j*.41,top+.247,.695,.073,.222,1.489,.027);
  for(let j of [.515,.713])bar([j,H-.134,R+.175],[j,top+.129,R+.041],.019);
  for(let i=0;i<6;i++)bar([.515,H-.126+i*.198,R+.163-i*.024],[.713,H-.126+i*.198,R+.163-i*.024],.015)
 }
 if(crawler||suv||scout){
  const z=roofFront-.087;
  pod(black,0,0,top+.042,z,1.285,.101,.124,.032);
  for(let i=-9;i<=9;i++)pod(i%3?0xffe8ba:0xff9624,4,i*.064,top+.044,z-.064,.051,.045,.012,.005)
 }
 for(let sign of sides){
  g.disc(silver,3,sign*.137,r+.097,R+.207,.008,.015,false,10);
  for(const y of [.369,.49]){
   for(let j=-2;j<=2;j++)g.box(0x711b19,sign*(W-.158)+.029*j,r+y,R+.156,.004,.044,.005)
  }
 }
 const mast=-(W-.102);
 fitAerial(mast,H,R-.11,top-H+.32);
 g.build(shell);
 mountRunningGear(s,pickup?null:[0,H-.042,R+r*.47+.085]);
}

function pose(r){
 lightRig(r);applyWear(r);flexAerial(r);
 const inputGas=typeof keys==='undefined'?0:throttleInput();
 brakeLight.value=r.braking||(typeof keys!=='undefined'&&keys.b)||r.v*inputGas<-.1?1:0;
 reverseLight.value=r.v<-.12?1:0;
 const {s,yaw,x,y,z,pitch,roll}=r;
 vehicle.position.set(x,y,z);vehicle.rotation.set(pitch,yaw,roll,'YXZ');
 chassisUp.value.set(0,1,0).applyQuaternion(vehicle.quaternion);
 shell.position.y=(s.clear-rigs[s.id][2])*.0254+r.bounce;
 shell.rotation.x=r.squat;
 shell.rotation.z=r.sway;
 const curvature=Math.tan(.65*r.steer)/s.wb;
 wheels.forEach(({pivot,wheel,front},i)=>{
  let vec=pivot.position;
  const load=r.tires[i].load;
  tireLoads.value.setComponent(i,load);
  const bed=trailFloor(r.c,r.tires[i].x,r.tires[i].z);
  vec.y=s.r*(1-.019/.426*clamp(load,0,2))+clamp(bed-y+vec.z*Math.sin(pitch)-vec.x*Math.sin(roll),-s.travel,s.travel);
  travel.value.setComponent(i,vec.y-.426);
  pivot.rotation.y=front===1?-Math.atan(s.wb*curvature/(1-vec.x*curvature)):0;wheel.rotation.x=r.tires[i].spin
 });
 shared.rigPose.value.set(x,z,Math.cos(yaw),Math.sin(yaw));
 shared.rigSize.value.set(s.width*.47,s.wb*.5);
}
const lookAt=new V(),goal=new V();
function camera(r,mode,t,dt,instant=false){
 const menu=mode==='menu';
 if(!menu&&r.overhead){
  const a=r.yaw+spinCam;
  cam.clearViewOffset();cam.fov=43;cam.updateProjectionMatrix();
  cam.position.set(r.x+Math.sin(a)*2.7,r.y+10.4+camLift,r.z+Math.cos(a)*2.7);
  cam.lookAt(r.x-Math.sin(a)*.35,r.y+.4,r.z-Math.cos(a)*.35);
  selectDetail();atmosphere.position.copy(cam.position);return
 }
 if(!menu&&save.driver){
  // Seat fixed to the sprung body. No terrain look-ahead across a crest.
  cam.clearViewOffset();cam.fov=66;cam.updateProjectionMatrix();
  const h=r.s.id===3?1.43:r.s.id===0?1.53:1.55;
  cam.position.set(r.s.id===0?-.35:.358,h,.095).applyQuaternion(shell.quaternion)
    .add(shell.position).applyQuaternion(vehicle.quaternion).add(vehicle.position);
  cam.quaternion.copy(vehicle.quaternion).multiply(shell.quaternion)
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(-.15-camLift*.26,spinCam,0,'YXZ')));
  selectDetail();atmosphere.position.copy(cam.position);return
 }
 if(menu&&typeof axis!=='undefined'&&axis.look)orbit=wrap(orbit+axis.look*dt*2.1);
 const a=r.yaw+(menu?2.39+orbit+(inspecting||orbit?0:.115*Math.sin(t*.24)):spinCam),
 dist=menu?(r.s.id===1?7.86:r.s.id===0?7.34:7.08):6.65;
 let tilt=menu?0:clamp(-r.pitch,-.3,.35);
 goal.set(r.x+dist*Math.sin(a),r.y+(menu?2.06:(r.c.climb?4.38+tilt:3.53+tilt*4)+camLift),r.z+dist*Math.cos(a));
 // Lift the chase camera over abrupt changes in the grade.
 for(let j=1;j<=6;j++){
  let f=j/6,h=r.c.height(lerp(r.x,goal.x,f),lerp(r.z,goal.z,f));
  goal.y=Math.max(goal.y,r.y+1+(h+.73-r.y-1)/f)
 }
 cam.position.lerp(goal,instant?1:1-Math.exp(-dt*9));
 let u=menu?-.19:r.c.climb?-1.62:-2.35-Math.max(0,r.v)*.21;
 lookAt.set(r.x+Math.sin(a)*u,r.y+(menu?.87:.93-tilt*1.5),r.z+Math.cos(a)*u);
 cam.lookAt(lookAt);
 cam.fov=menu?40:53+.48*Math.abs(r.v);
 cam.setViewOffset(innerWidth,innerHeight,menu?-innerWidth*.161:0,menu?innerHeight*(r.s.id===3?.085:.04):0,innerWidth,innerHeight);
 selectDetail();atmosphere.position.copy(cam.position)
}
const dustGeometry=new T.BufferGeometry(),dustPositions=new Float32Array(72*3),dustAge=new Float32Array(72).fill(1);
dustGeometry.setAttribute('position',new T.BufferAttribute(dustPositions,3));
dustGeometry.setAttribute('age',new T.BufferAttribute(dustAge,1));
dustGeometry.setAttribute('phase',new T.BufferAttribute(Float32Array.from(dustAge,(_,i)=>i*.618034%1),1));
const plume=new T.Points(dustGeometry,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{grain:shared.grain},
 vertexShader:`attribute float age,phase;varying float life;varying float seed;
 void main(){
   life=age;seed=phase;
   vec4 pos=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*pos;
   gl_PointSize=min(268.,(232.+530.*age)*(.84+.42*seed)/max(.3,-pos.z));
 }`,
 fragmentShader:`varying float life;varying float seed;uniform sampler2D grain;
 void main(){
   vec2 q=gl_PointCoord-.5;
   vec2 uv=q*vec2(.022,.034)+vec2(seed,.008*life);
   float wisp=texture2D(grain,uv).r*.69+texture2D(grain,uv*2.72).b*.31;
   float w=1.-smoothstep(.015,.50,length(q*vec2(1.,1.5-.42*life)));
   float density=w*wisp*smoothstep(0.,.07,life)*(1.-life);
   gl_FragColor=vec4(.84,.582,.375,.187*density);
 }`
}));
plume.frustumCulled=false;world.add(plume);
let dustIndex=0;
const dustDebt=new Float32Array(4),drift=new Float32Array(72*3);
function dust(r,dt,visible){
 plume.visible=visible;
 if(!visible){dustAge.fill(1);dustDebt.fill(0);return}
 const sn=Math.sin(r.yaw),cs=Math.cos(r.yaw);
 for(let j=0;j<4;j++){
  const t=r.tires[j],dry=(1-t[0])**3,loose=t[1]+t[2];
  const rate=(Math.abs(r.v)*(.19+1.43*loose)+Math.abs(t.shear)*(.74+4.6*loose))*dry*t.load;
  dustDebt[j]+=dt*rate;
  while(dustDebt[j]>=1){
   dustDebt[j]--;
   const i=dustIndex++%72,side=(j%2?1:-1)*(.08+.083*rand());
   const back=(.025+rand()*.096)*Math.sign(r.v||t.shear),x=t.x+side*cs+sn*back,z=t.z-side*sn+cs*back;
   dustPositions.set([x,trailFloor(r.c,x,z)+.045,z],i*3);
   const kick=t.shear*(.085+rand()*.071),away=side*(.52+rand());
   drift.set([.27+away*cs+sn*kick,.125+rand()*.21+.065*Math.abs(t.shear),kick*cs-sn*away],i*3);
   dustAge[i]=0
  }
 }
 for(let i=0;i<72;i++)if(dustAge[i]<1){
  dustAge[i]=Math.min(1,dustAge[i]+dt*.91);
  for(let j=0;j<3;j++)dustPositions[3*i+j]+=drift[i*3+j]*dt
 }
 dustGeometry.attributes.position.needsUpdate=dustGeometry.attributes.age.needsUpdate=true
}
