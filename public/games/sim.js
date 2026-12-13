'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(x,y,a)=>x+(y-x)*a,
 rad=Math.PI/180, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), hypot=Math.hypot;
const rigs=[
 // name, unlock level, clearance (in), climbing angle, top mph, width, wheelbase, tire radius, paint
 ['Scout 22',1,8,19,14,1.74,2.35,.426,0xfa591e],
 ['Ridge EX',3,10,25,15,1.92,3.13,.427,0x80bcc1],
 ['Summit V8',5,13,31,14,2.01,2.95,.472,0xf6bc35],
 ['Viper XR',6,16,39,12,2.12,2.66,.537,0xc8f347]
];
const tracks=[
 // obstacle clearance, grade rating, clean run goal in seconds, gate half-width
 ['First Light',8,18,90,5.8,'Find the sloping break on the right. Get both front tires on it before the rear axle climbs.'],
 ['Ravine Run',9,20,125,5.2,'Climb the left shoulder. Straddle the washout so the rear tire stays loaded.'],
 ['Fox Ledges',11,25,121,4.8,'Square up to the diagonal steps. Leave room for the long wheelbase at the top.'],
 ['Fin Country',11,28,138,4.5,'Climb left, then cross the narrow spine. Keep the downhill tires off the lip.'],
 ['Dome Patrol',14,32,117,4.1,'Place the tires on either side of the seam. Turn left between the shelves.'],
 ['The Abyss',17,39,117,3.9,'Thread three offset ledges. Wait for the rear axle before changing your line.']
];
const trials=[
 ['No recoveries',r=>!r.resets],
 ['Under 2 s of wheelspin',r=>r.skidTime<2],
 ['No body strikes',r=>!r.strikes],
 ['Keep four tires loaded',r=>!r.unloaded&&!r.resets],
 ['Under 1 s of wheelspin',r=>r.skidTime<1],
 ['Clean climb',r=>!r.resets&&!r.strikes&&r.skidTime<2]
];
const trailName=i=>i<4?'Fins & Things':"Hell’s Revenge";
function spec(id,level){
 const [,unlock,base,angle,mph,width,wb,r,color]=rigs[id];
 return {id,unlock,locker:level>=4||id===3,travel:[.185,.17,.21,.265][id],
  overhang:[[.69,.70],[.83,1.06],[.81,.92],[.54,.57]][id],clear:base+(level>=2?1:0),grade:angle+(level>=4?4:level>=2?1:0),mph,width,wb,r,color};
}
const fits=(s,i)=>s.clear>=tracks[i][1]&&s.grade>=tracks[i][2];
function decode(str){
 let raw=atob(str),arr=new Float32Array(raw.length/2);
 for(let i=0;i<arr.length;i++)arr[i]=(raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1))*.025+1000;
 return arr
}
function course(i,t=stages[i],technical=false){
 let a=decode(t.height),n=t.n,m=n>>1,p=t.line,end=p.length-1;
 const point=k=>p[clamp(Math.round(k),0,end)];
 const heading=(k,h=3)=>{let [x,z]=point(k-h),[X,Z]=point(k+h);return Math.atan2(x-X,z-Z)};
 function height(x,z){
  x=clamp(x+m,0,n-1.01);z=clamp(z+m,0,n-1.01);
  let j=(x|0)+n*(z|0);x%=1;z%=1;
  return lerp(lerp(a[j],a[j+1],x),lerp(a[j+n],a[j+n+1],x),z)
 }
 let gates=[],count=t.trip?Math.max(2,Math.round(end/58)):6+i,span=Math.round(end/count);
 for(let j=1;j<count;j++)gates.push(span*j);
 gates.push(end);
 // Raised rock lips are authored game obstacles, separate from the elevation source.
 if(!t.trip&&!technical)for(let f of (i===0?[.58]:[.21,.52,.81])){
  let k=Math.floor(end*f),[x,z]=p[k],yaw=heading(k)+.15;
  for(let u=Math.floor(x)-9;u<x+9;u++)for(let v=Math.floor(z)-9;v<z+9;v++){
   let d=-(u-x)*Math.sin(yaw)-(v-z)*Math.cos(yaw),s=(u-x)*Math.cos(yaw)-(v-z)*Math.sin(yaw);
   a[u+m+(v+m)*n]+=tracks[i][1]*.0254*clamp(6-Math.abs(s),0,1)*clamp(Math.min(d+1,1-d/4),0,1);
  }
 }
 const c={i,a,m,n,p,end,height,heading,point,gates,data:t,width:t.trip?4.7:tracks[i][4]};
 if(typeof relief==='function')relief(c);
 if(technical)carveClimb(c);
 c.soil=new TrailBed(c);
 return c;
}
// One compact, authored obstacle per challenge. Long-distance runs keep
// their surveyed routes. Each lip is [station, notch center, half-width,
// rock rise, ramp length, diagonal skew], in local metres.
const climbs=[
 [[10,1.68,1.35,1.08,6.3,.16]],
 [[11,-1.58,1.24,1.18,6.6,-.32]],
 [[10,1.52,1.38,.82,5,.32],[15,1.25,1.32,.85,4.9,-.25]],
 [[10,-1.55,1.37,1.13,5.6,-.21],[22,1.12,1.35,1.24,5.8,.3]],
 [[10,1.63,1.23,1.34,5.8,.42],[20,-1.58,1.21,1.37,5.7,-.51]],
 [[10,-1.66,1.31,1.44,5.6,-.46],[22,1.54,1.32,1.56,5.9,.56],[34,-1.31,1.31,1.48,5.8,-.38]]
];
function carveClimb(c){
 const {i,n,m,a}=c,steps=climbs[i],end=steps.at(-1)[0]+10;
 const start=24,[ox,oz]=c.point(start),angle=c.heading(start+8,8);
 const sn=Math.sin(angle),cs=Math.cos(angle),base=c.height(ox,oz),background=c.height;
 const world=(s,u=0)=>[ox-s*sn+u*cs,oz-s*cs-u*sn];
 const station=(x,z)=>-(x-ox)*sn-(z-oz)*cs,side=(x,z)=>(x-ox)*cs-(z-oz)*sn;
 function ease(x){x=clamp(x,0,1);return x*x*(3-2*x)}
 function worn(s){
  let u=0,k=0;
  for(const [at,center] of steps){
   u=lerp(u,center,ease((s-k)/(at-k)));k=at
  }
  return u*(1-ease((s-k)/(end-k)))
 }
 function rock(s,u){
  let h=base+.025*s+(.043+i*.009)*clamp(s-4,0,end-9);
  // The eroded saddle is long enough to climb. Beyond it the same layer
  // breaks in a short, steep face, split into irregular sandstone beds.
  for(const [at,center,width,rise,len,skew] of steps){
   const x=u-center,d=s-at-x*skew-.12*Math.sin(3*u+at);
   const lip=ease((Math.abs(x)-width+.045*Math.sin(s*2+u))/.55);
   const step=.74*ease(d/.68+.56)+.26*ease((d-.35)/1.25+.5);
   const ramp=ease(d/len+.5);
   h+=rise*lerp(ramp,step,lip);
   const band=1-ease((Math.abs(d)-1.75)/1.7);
   if(i===1)h-=.39*band*ease(1-Math.abs(x+.15*Math.sin(s))/.68);
   if(i===3)h+=band*(.13*x-.32*ease((Math.abs(x)-1.06)/.45));
   if(i>=4)h-=band*(.32+.03*i)*ease(1-Math.abs(x-.18*Math.sin(s))/.6);
   h+=band*(.035+.009*i)*Math.sin(u*3.7+s*1.4)*Math.cos(s*1.8-u);
  }
  // Raised shoulders and a rough trough at the foot of each wall.
  h+=ease((Math.abs(u)-3.05)/1.55)*(1.1+.32*Math.sin(.86*s+u));
  return h+.021*Math.sin(s*2.6+u)*Math.cos(u*4.2-s*.83)
 }
 const reach=(s,u)=>Math.min(6.2-Math.abs(u),s+4,end+4-s);
 for(let z=Math.floor(oz)-end-21;z<=oz+end+21;z++)
 for(let x=Math.floor(ox)-end-21;x<=ox+end+21;x++){
  const s=station(x,z),u=side(x,z),weight=ease(1+reach(s,u)/12);
  if(!weight||Math.abs(x)>=m||Math.abs(z)>=m)continue;
  const j=x+m+n*(z+m);a[j]=lerp(a[j],rock(s,u),weight)
 }
 const fine=(x,z)=>reach(station(x,z),side(x,z))>-1.5;
 c.height=(x,z)=>{
  const s=station(x,z),u=side(x,z),r=reach(s,u);
  return r<0?background(x,z):r>1?rock(s,u):lerp(background(x,z),rock(s,u),ease(r))
 };
 c.climb={world,station,side,fine,worn};
 c.end=end;c.width=2.45;c.gates=[end];
 c.p=Array.from({length:end+1},(_,s)=>world(s));
 c.point=k=>c.p[clamp(Math.round(k),0,end)];c.heading=()=>angle;
 c.line=c.p.map((_,s)=>world(s,worn(s)));
 c.rise=c.height(...c.point(end))-base
}
// One metre grid shared with the rock material. RGB = wash, scree, weak shelf.
class TrailBed{
 constructor(c){
  const {n,m,end}=c;
  this.c=c;this.map=new Uint8Array(n*n*4);this.original=new Map();this.dirty=new Set();this.zones=[];
  const zones=c.climb?0:!c.data?.trip?9:({road:0,sand:11,wash:10,rim:3,kenny:1,frenchie:2,fin:3}[c.data.zone]??5);
  for(let j=0;j<zones;j++){
   const k=Math.round(end*(zones===9?.095+.1*j:(j+.7)/(zones+.4))), [x,z]=c.point(k),yaw=c.heading(k);
   const side=(j+c.i)%2?1:-1,kind=c.data?.zone==='sand'?1:c.data?.zone==='wash'?j%2:c.data?.zone==='frenchie'?2:j%3,offset=[2.24,2.48,3.48][kind]*side;
   const w=[2.18,2.65,1.56][kind],len=[9,12,10][kind];
   this.zones.push({k,kind,offset});
   for(let u=Math.floor(x)-16;u<=x+16;u++)for(let v=Math.floor(z)-16;v<=z+16;v++){
    const d=-(u-x)*Math.sin(yaw)-(v-z)*Math.cos(yaw);
    const across=(u-x)*Math.cos(yaw)-(v-z)*Math.sin(yaw)-offset-.34*Math.sin(.75*d);
    const rough=Math.sin(u*42.3+v*4.1)*Math.cos(v*7.8);
    const coverage=clamp((1-(d/len)**2-(across/w)**2+rough*.19)*1.7,0,1);
    if(!coverage||Math.max(Math.abs(u),Math.abs(v))>=m-1)continue;
    const q=u+m+(v+m)*n;
    this.map[q*4+kind]=Math.max(this.map[q*4+kind],Math.round(255*coverage));
    c.a[q]+=coverage*[-.052,rough*.085,.075+rough*.07][kind]
   }
  }
 }
 sample(t,x,z){
  const {m,n}=this.c,p=clamp(x+m,0,n-1.01),q=clamp(z+m,0,n-1.01);
  const j=(p|0)+n*(q|0),u=p%1,v=q%1,a=this.map;
  t.x=x;t.z=z;t.near=Math.round(p)+Math.round(q)*n;
  for(let k=0;k<3;k++){
   const l=j*4+k,h=l+n*4;
   t[k]=lerp(lerp(a[l],a[l+4],u),lerp(a[h],a[h+4],u),v)/255
  }
 }
 giveWay(t,pressure){
  const {n,a}=this.c,j=t.near;
  let lost=0;
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   const k=j+u+v*n,strength=this.map[k*4+2]/255;
   if(!strength)continue;
   if(!this.original.has(k))this.original.set(k,a[k]);
   const before=a[k],bed=this.original.get(k)-strength*(.53+.12*Math.sin(k));
   a[k]=Math.max(bed,before-pressure*strength/(1+2*(u*u+v*v)));
   if(before!==a[k]){this.dirty.add(k);lost+=before-a[k]}
  }
  return lost
 }
 restore(){
  for(const [k,y] of this.original){this.c.a[k]=y;this.dirty.add(k)}
  this.original.clear()
 }
}
// Material left on each corner persists through recovery, independent of world FX.
class TrailWear{
 constructor(){
  this.distance=0;this.dust=0;this.scuff=0;
  this.corners=Array.from({length:4},()=>({clay:0,wet:0,tread:0,grit:0,chips:0}))
 }
 step(run,dt,drive){
  const speed=Math.abs(run.v),meters=speed*dt;
  this.distance+=meters;
  // Normal airborne dust accumulates with travel. Parking dries mud without
  // spraying additional dirt. A stopped spinning tire can still dig.
  this.dust=1-Math.exp(-this.distance/214);
  this.scuff=1-(1-this.scuff)*Math.exp(-meters*clamp(run.scrape*17,0,1)*.82);
  for(let i=0;i<4;i++){
   const t=run.tires[i],w=this.corners[i];
   const spin=t.slip*drive*(run.low?3.1:6.4)*dt;
   const wet=t[0],loose=t[1]+t[2],brake=run.braking?1:0;
   const splash=wet*(meters*(.023+.006*speed)+.21*spin);
   const spray=1-Math.exp(-splash);
   w.clay+=(1-w.clay)*spray;
   w.wet=lerp(w.wet*Math.exp(-dt/35-meters*.003),1,1-Math.exp(-splash*2));
   w.tread=lerp(w.tread*Math.exp(-(1-wet)*(meters+spin)*.051),1,1-Math.exp(-wet*(meters+spin)*.35));
   const throwOff=(1-wet)*(loose*(.044*meters+.11*spin)+spin*.031+meters*brake*.008);
   w.grit=1-(1-w.grit)*Math.exp(-throwOff);
   const strike=loose*(Math.max(speed-3,0)*meters*.013+spin*.064)+t.fallen*.014;
   w.chips=1-(1-w.chips)*Math.exp(-strike)
  }
 }
}
class Run{
 constructor(c,s){
  this.c=c;this.s=s;c.soil.restore();
  this.tires=Array.from({length:4},()=>({spin:0,slip:0,fallen:0}));
  this.wear=new TrailWear();this.dirt=0;this.placement=0;this.low=false;this.elapsed=this.resets=this.next=this.spin=0;
  this.maxOffset=this.crawl=this.skidTime=this.furthest=0;
  this.damage=this.rush=this.offLine=this.strikes=this.dragTime=this.unloaded=0;this.locked=false;
  this.fastDescent=false;this.centers=0;this.centered=false;
  this.place(0);this.done=false;this.notice='';this.hold=0;
 }
 place(k){
  this.obstruction='';this.stalled=0;this.blockedTire=-1;
  this.distance=0;this.placement++;this.grip=1;this.pull=1;this.edge=this.mud=this.loose=0;
  for(const t of this.tires){t.shear=t.slip=t.fallen=0;t.load=1}
  this.wasDragging=false;this.rpm=810;this.spinning=false;this.slipHold=0;this.tractionSlip=0;
  this.whipX=this.whipZ=this.whipDX=this.whipDZ=0;
  this.at=k;[this.x,this.z]=this.c.point(k);this.yaw=this.c.heading(k);
  this.steer=this.v=this.tip=this.out=this.slip=0;this.contact(1);
  this.squat=this.sway=this.bounce=this.springSpeed=this.vertical=this.impact=0;
  this.braking=false;this.descent=false;
 }
 rating(){
  if(this.c.climb)return Math.round(clamp(100-15*this.resets-4*this.strikes-this.damage-3*this.skidTime-this.rush*2-this.unloaded*4,0,100));
  const control=clamp(35-this.rush*.85-this.skidTime*2.4,0,35);
  const line=clamp(30-90*this.offLine/this.c.end,0,30);
  const care=clamp(35-this.damage-15*this.resets,0,35);
  return Math.round(control+line+care)
 }
 recover(msg='Recovered'){
  this.resets++;this.place(this.c.gates[this.next-1]||0);
  this.notice=msg+(this.c.climb?'  /  Reset': '  /  +5 s');this.elapsed+=this.c.climb?0:5;this.hold=2;
 }
 contact(blend){
  let {s,x,z,yaw,c}=this,sn=Math.sin(yaw),cs=Math.cos(yaw);
  let id=0;
  const wheel=(side,front)=>{
   const t=this.tires[id++];
   c.soil.sample(t,x+side*cs*s.width*.47-front*sn*s.wb*.5,z-side*sn*s.width*.47-front*cs*s.wb*.5);
   return c.height(t.x,t.z)
  };
  const [fl,fr,bl,br]=this.contacts=[wheel(-1,1),wheel(1,1),wheel(-1,-1),wheel(1,-1)];
  this.y=lerp(this.y||fl,(fl+fr+bl+br)/4,blend);
  this.grade=Math.atan((fl+fr-bl-br)/(2*s.wb));
  const plane=(fl+fr+bl+br)*.25,dx=(fr+br-fl-bl)/(1.88*s.width),dz=Math.tan(this.grade);
  this.bank=Math.atan(dx);
  // Least-squares body plane. Opposite corners compress on a crossed axle.
  const warp=(fl+br-fr-bl)*.25;
  for(let j=0;j<4;j++){
   const t=this.tires[j],offset=(j===0||j===3?warp:-warp);
   t.stroke=clamp(offset,-s.travel,s.travel);
   t.air=Math.max(0,-s.travel-offset)
  }
  // Sweep two frame rails, central skid and both bumper corners in terrain space.
  const clearance=s.clear*.0254,half=s.wb*.5;
  let worst=0,zone='';
  const test=(u,v,room,part)=>{
   const excess=c.height(x+u*cs-v*sn,z-u*sn-v*cs)-(plane+dx*u+dz*v+room);
   if(excess>worst){worst=excess;zone=part}
  };
  for(let side=-1;side<=1;side++){
   test(side*s.width*.4,half+s.overhang[0],clearance+.22,'Front bumper');
   test(side*s.width*.4,-half-s.overhang[1],clearance+.18,'Rear bumper');
   for(let j=-2;j<=2;j++)test(side*s.width*.28,j*half*.37,clearance,'Skid plate')
  }
  this.scrape=worst;this.strike=zone;
  this.pitch=lerp(this.pitch||0,this.grade,blend);
  this.roll=lerp(this.roll||0,this.bank,blend);
 }
 tick(dt,throttle,turn,assist=true,hand=false){
  if(this.done)return;
  const {c,s}=this;
  if(this.elapsed||throttle)this.elapsed+=dt;
  this.hold-=dt;
  let [tx,tz]=c.point(this.at+clamp(4+this.v*.7,4,10));
  let error=wrap(Math.atan2(this.x-tx,this.z-tz)-this.yaw);
  // A modest correction toward the worn line. Manual input always wins.
  let correction=!c.climb&&assist&&this.v>=0?clamp(error*.65,-.13,.13)*(1-Math.abs(turn)):0;
  this.steer=lerp(this.steer,clamp(turn-correction,-1,1),1-Math.exp(-9*dt));
  let dir=Math.sign(throttle),braking=dir*this.v<-.2;
  let slope=this.grade*(dir||1)/rad,max=s.grade*(this.low?1:.54);
  if(c.data?.trip&&this.low)max=33+.39*(s.grade-19);
  if(c.climb)max*=this.low?1.16:1.12;
  let limit=(this.low?2.85:s.mph*.447)*(dir<0?.6:1),grip=clamp(1.2-slope/max,.07,1);
  // Tire load moves rearward climbing and sideways on a bank. Excess
  // demand spins the individual contact patch and reduces useful pull.
  const demand=hand||braking?0:Math.abs(throttle),gradeCost=clamp(slope/max,0,1.6);
  this.locked=this.low&&s.locker;
  const transfer=Math.sin(this.grade)*1.18/s.wb+this.squat*2;
  this.slip=this.mud=this.loose=this.edge=this.grip=0;
  let loss=0;
  for(let i=0;i<4;i++){
   const t=this.tires[i],side=i%2?1:-1,front=i<2?1:-1;
   const load=t.air>0?0:clamp(1-front*transfer-side*(this.bank*.59+this.sway)+.88*t.stroke/s.travel,0,1.95);
   t.load=lerp(t.load,load,1-Math.exp(-dt*14));
   const traction=clamp(1-.50*t[0]-.41*t[1]-.52*t[2]-.17*Math.abs(this.steer)+.42*(load-1),.24,1);
   t.capacity=traction*Math.min(1.4,t.load);
   const bite=1.205-1.04*(1-traction)-(c.climb ? .76 : .26)*gradeCost+(this.low?.105:0);
   const spin=demand?clamp(Math.max((demand-Math.min(bite,t.capacity*1.55+.04))*2.85,(gradeCost-1)*6+.10*(gradeCost>=1))*demand,0,1):0;
   t.slip=lerp(t.slip,spin,1-Math.exp(-dt*(spin>t.slip?13:7)));
   this.slip+=t.slip*.25;this.grip+=traction*.25;
   this.mud+=t[0]*.25;this.loose+=t[1]*.25;this.edge=Math.max(this.edge,t[2]);
   t.fallen=t[2]>.12&&this.elapsed?c.soil.giveWay(t,dt*load*(.64+t.slip*1.4)):0;
   loss+=t.fallen
  }

  // Two driven axles. An open diff transmits equal torque up to the weaker
  // tire's limit. Locking couples speeds and lets the loaded tire pull.
  this.driveCapacity=0;
  for(let j=0;j<4;j+=2){
   const a=this.tires[j],b=this.tires[j+1],weak=Math.min(a.capacity,b.capacity);
   const cap=this.locked?(a.capacity+b.capacity)*.5:weak;
   this.driveCapacity+=cap*.5;
   if(this.locked){
    const slip=clamp((demand-cap*1.35)*2,0,1);
    a.slip=b.slip=Math.max(slip,Math.min(a.slip,b.slip))
    if(c.climb)a.slip=b.slip=Math.max(a.slip,clamp((demand-.76)*4,0,1)*clamp((gradeCost-.36)*2.15,0,1));
   }
  }
  this.slip=this.tires.reduce((m,t)=>m+t.slip,0)*.25;
  const hooked=clamp((this.grip-.74)*4,0,1)*(1-this.slip)*(1-Math.abs(this.steer));
  this.pull=(.51+.49*this.grip)*(1-.78*this.slip)*(1+.14*hooked*gradeCost);
  this.pull*=clamp(this.driveCapacity/(.31+.26*demand+.17*gradeCost),0,1);
  if(slope>max)limit*=this.low?.6:.05;
  if(this.scrape>0){
   const v=Math.abs(this.v);
   if(!this.wasDragging){this.strikes++;this.damage+=this.scrape*v*v*1.8}
   this.damage+=dt*v*this.scrape*(1+v);this.dragTime+=dt;
   limit*=clamp(1-this.scrape*(this.low?4:7),.08,1)
  }
  this.wasDragging=this.scrape>0;
  if(Math.abs(this.grade)>10*rad)this.rush+=dt*Math.max(0,Math.abs(this.v)-2.25);
  this.offLine+=dt*Math.abs(this.v)*clamp((this.distance||0)-1.65,0,3);
  if(this.slip>.40)this.skidTime+=dt;
  let target=hand?0:throttle*limit*(.56+.44*grip)*this.pull;
  if(c.climb){
   if(this.tires.some(t=>t.load<.08))this.unloaded+=dt;
   // Probe the leading arc of each tire, not the route or a prescribed line.
   // A vertical face taller than the usable tire radius cannot be driven
   // through. Probe in reverse separately so backing away remains possible.
   const reach=s.r*1.32,dx=-Math.sin(this.yaw)*reach*dir,dz=-Math.cos(this.yaw)*reach*dir;
   let step=0,corner=0;
   for(let i=0;i<4;i++){
    const t=this.tires[i],rise=c.height(t.x+dx,t.z+dz)-this.contacts[i];
    if(rise>step){step=rise;corner=i}
   }
   const grade=Math.max(0,Math.tan(this.grade)*dir);
   const ledge=Math.max(0,step/reach-grade);
   const resistance=.034+grade+.51*ledge;
   const torque=Math.tan(max*rad)*(this.low?1.98:1.45)*demand;
   const thrust=Math.min(torque,.94*this.driveCapacity)*(1-.71*this.slip);
   const wall=step>s.r*.94,grounded=this.scrape>.098&&dir>0;
   this.obstruction='';this.blockedTire=-1;
   if(demand>0&&!hand){
    if(wall||grounded){
     if(wall)this.blockedTire=corner;
     this.obstruction=grounded?this.strike+' caught':['Front left','Front right','Rear left','Rear right'][corner]+' against ledge';
     target=0;
     if(this.v*dir>0)this.v=0
    }else if(thrust<resistance){
     target=0;
     this.obstruction=this.driveCapacity<.42?'Wheel unloaded':this.slip>.25?'Tires spinning':'Low torque'
    }else {
     target*=clamp(.48+3*(thrust-resistance),.48,1)
    }
   }
   this.stalled=this.obstruction?this.stalled+dt:0
  }
  let acc=hand?13:braking?9:!throttle?5:Math.abs(target)<Math.abs(this.v)?4.9:(3.2+grip*1.7)*this.pull;
  // Low range meters the downhill approach. Releasing the pedal still stops the truck.
  this.descent=this.low&&slope<-8&&dir!==0&&!hand;
  if(this.descent)target*=clamp(1+(slope+8)*.022,.52,1);
  const oldV=this.v,oldY=this.y;
  this.braking=hand||braking||this.descent&&Math.abs(this.v)>Math.abs(target)+.1;
  this.v+=clamp(target-this.v,-acc*dt,acc*dt);
  const bend=Math.tan(this.steer*.65)*(1-.43*this.slip)/s.wb;
  const slide=-this.bank*Math.abs(this.v)*(.51*(1-this.grip)+.38*this.slip);
  this.yaw-=this.v*bend*dt;
  this.x+=(-Math.sin(this.yaw)*this.v+Math.cos(this.yaw)*slide)*dt;
  this.z+=(-Math.cos(this.yaw)*this.v-Math.sin(this.yaw)*slide)*dt;
  let fastest=0,peakSlip=0;
  for(let i=0;i<4;i++){
   const t=this.tires[i],path=1-(i%2?1:-1)*s.width*.47*bend;
   t.shear=t.slip*dir*(this.low?3.1:6.4)*demand;
   const surfaceV=this.v*(this.locked?1:hypot(path,i<2?s.wb*bend:0))+t.shear;
   t.spin-=dt*surfaceV/s.r;
   fastest=Math.max(fastest,Math.abs(surfaceV));
   peakSlip=Math.max(peakSlip,t.slip*demand)
  }
  // A short crawler gear with a slipping coupling at low speed. Let a
  // spinning wheel pull the revs up, then coast back to idle on lift-off.
  const rolling=Math.abs(this.v),wheelRate=lerp(rolling,fastest,.68);
  const ratio=this.low?43:19,shaft=wheelRate*ratio*30/(Math.PI*s.r);
  const revs=clamp(Math.max(810,shaft)+demand*(460+700*this.slip+255*gradeCost),810,5850);
  this.rpm=lerp(this.rpm,revs,1-Math.exp(-dt*(revs>this.rpm?9:4.7)));
  this.tractionSlip=peakSlip;
  if(peakSlip>.39)this.slipHold=.23;
  else this.slipHold=Math.max(0,this.slipHold-dt);
  this.spinning=this.slipHold>0;
  this.spin=this.tires[0].spin;
  this.wear.step(this,dt,demand);
  this.dirt=this.wear.corners.reduce((total,w)=>total+w.clay,0)*.25;
  this.contact(1-Math.exp(-16*dt));
  // Damped body motion is independent of the wheel contact points.
  const vertical=(this.y-oldY)/dt,dv=vertical-this.vertical;
  this.vertical=vertical;
  this.impact=Math.max(Math.abs(dv),loss*5,this.impact*Math.exp(-dt*13));
  this.springSpeed+=clamp(-dv,-1,1)+dt*this.slip*21*Math.sin(this.elapsed*41)-(152*this.bounce+15*this.springSpeed)*dt;
  this.bounce=clamp(this.bounce+dt*this.springSpeed,-.086,.086);
  this.squat=lerp(this.squat,clamp((this.v-oldV)/dt*.004,-.047,.03),1-Math.exp(-dt*10));
  this.sway=lerp(this.sway,clamp(this.v*this.v*Math.tan(.65*this.steer)/s.wb*.012,-.084,.084),1-Math.exp(-dt*8));
  // Rear spring aerial swings out of a turn, trails at speed, then settles.
  const ax=clamp(-this.v*this.v*bend,-7,7);
  const az=clamp((this.v-oldV)/dt,-9,8);
  this.whipDX+=dt*(ax*1.65-84*this.whipX-5.6*this.whipDX);
  this.whipDZ+=dt*(az*1.35+this.v*rolling*.16-84*this.whipZ-5.6*this.whipDZ)+.24*clamp(dv,-.7,.7);
  this.whipX=clamp(this.whipX+dt*this.whipDX,-.28,.28);
  this.whipZ=clamp(this.whipZ+dt*this.whipDZ,-.27,.34);
  let best=Infinity,gate=c.gates[this.next];
  for(let k=Math.max(0,this.at-8),last=Math.min(gate+4,c.end,this.at+8);k<=last;k++){
   let d=hypot(this.x-c.p[k][0],this.z-c.p[k][1]);if(d<best){this.at=k;best=d}
  }
  this.distance=best;
  if(this.low&&this.grade>3*rad)this.crawl+=Math.max(0,this.at-this.furthest);
  this.furthest=Math.max(this.furthest,this.at);
  this.maxOffset=Math.max(this.maxOffset,best);
  if(this.grade<-10*rad&&Math.abs(this.v)*2.237>8)this.fastDescent=true;
  this.out=best>(c.climb?3.45:c.width+2)?this.out+dt:0;
  this.tip=Math.abs(this.bank)>.68||Math.abs(this.grade)>.94?this.tip+dt:0;
  if(this.tip>.5||this.out>1.75){this.recover(this.tip?'Tipped over':'Off trail');return}
  if(c.climb){
   const d=c.climb.station(this.x,this.z),side=c.climb.side(this.x,this.z);
   if(Math.abs(side)>4.1||d< -3||d>c.end+3){this.recover('Outside the climb');return}
   if(d>=c.end && Math.abs(side)<c.width-.47*s.width){
    this.done=true;this.next=1
   }
  }else if(this.at>=gate-1&&best<c.width&&hypot(this.x-c.p[gate][0],this.z-c.p[gate][1])<c.width){
   const a=c.heading(gate);
   const lateral=(this.x-c.p[gate][0])*Math.cos(a)-(this.z-c.p[gate][1])*Math.sin(a);
   this.centered=Math.abs(lateral)<=1.05;
   if(this.centered)this.centers++;
   this.next++;this.done=this.next===c.gates.length;this.hold=1.25;
   this.notice=this.centered?'Dead center   /   +10 CR':'Gate '+this.next+' cleared';
  }
 }
}


