'use strict';
// The only randomness is the initial encounter roll and the spot on the route.
// No impact on progression, credits, vehicle physics or the scenery seed.
const wildlife=(()=>{
 let event=null;
 function clear(){
  if(event){world.remove(event.root);dispose(event.root);event=null}
 }
 function model(bird){
  const root=new T.Group(),body=new T.Group(),b=new Batch(),parts=[],stars=new Batch();
  const dark=0x24212b,cream=0xffefc4,gold=0xffb223,green=0x68cd46,teal=0x138d83;
  root.add(body);
  // Local nose points down -Z.
  function ball(col,x,y,z,w,h,d,rx=0){b.add(stoneG,col,x,y,z,w,h,d,rx)}
  if(bird){
   ball(0x4f3730,0,.46,0,.315,.38,.46,.42);
   ball(dark,0,.46,.35,.22,.117,.36,-.22);
   ball(cream,0,.73,-.18,.225,.155,.22);
   ball(0xd9482f,0,.915,-.23,.176,.225,.18,.3);
   ball(gold,0,.905,-.417,.11,.091,.164);
   b.add(octG,0xf08310,0,.85,-.53,.067,.105,.06);
   for(const s of [-1,1]){
    ball(cream,.109*s,.975,-.335,.078,.088,.071);
    ball(dark,.118*s,.973,-.395,.038,.044,.032);
    b.tube(gold,[.12*s,.34,0],[.126*s,.062,0],.04);
    for(let i=-1;i<=1;i++)b.tube(gold,[.126*s,.052,0],[.126*s+.096*i,.039,-.16],.027);
    const wing=new Batch();
    wing.add(stoneG,0x433334,.38*s,0,0,.49,.118,.32);
    for(let j=0;j<7;j++){
     const x=(.81-.014*(j-3)**2)*s;
     wing.add(stoneG,j%2?dark:0x3b3440,x,0,j*.092-.22,.35,.064,.085,0,(2-j)*.11*s)
    }
    const m=wing.build(body,dull);m.position.set(.19*s,.59,0);parts.push(m)
   }
  }else{
   ball(teal,0,.172,.025,.168,.142,.384);
   ball(green,0,.225,-.315,.221,.18,.215);
   ball(cream,0,.16,-.41,.167,.086,.142);
   for(let i=0;i<4;i++)ball(i%2?0x3abe60:gold,0,.278,.136*i-.18,.129,.045,.043);
   for(const s of [-1,1]){
    ball(cream,.133*s,.325,-.37,.1,.108,.101);
    ball(dark,.14*s,.34,-.455,.047,.061,.04);
    for(const end of [-1,1]){
     const foot=new Batch();
     foot.tube(teal,[0,0,0],[s*.18,.023,end*.071],.056);
     foot.tube(green,[s*.18,.023,end*.071],[s*.24,-.12,-end*.041],.049);
     for(let j=-1;j<=1;j++)foot.tube(gold,[s*.24,-.12,-end*.041],[s*(.34-.027*Math.abs(j)),-.126,-end*.041+j*.072],.021);
     const m=foot.build(body,dull);m.position.set(.09*s,.154,end*.185);parts.push(m)
    }
   }
   const tail=new Batch();
   for(let i=0;i<9;i++)tail.tube(i%2?green:teal,[.25*(i/9)**2,0,.089*i],[.25*((i+1)/9)**2,0,.089*(i+1)],.099-.01*i);
   const m=tail.build(body,dull);m.position.set(0,.125,.268);parts.push(m)
  }
  b.build(body,dull);
  for(let i=0;i<5;i++){
   const x=.61*Math.cos(i*1.257),z=.61*Math.sin(i*1.257);
   stars.add(octG,gold,x,0,z,.065,.21,.065);
   stars.add(octG,cream,x,0,z,.16,.065,.16)
  }
  const halo=stars.build(root,dull);halo.visible=false;
  const shadow=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x371908,transparent:true,opacity:.46,depthWrite:false}));
  shadow.userData.dispose=true;shadow.rotation.x=-Math.PI/2;shadow.scale.set(.33,.48,1);shadow.position.y=.05;root.add(shadow);
  world.add(root);return {root,body,parts,halo,shadow}
 }
 function begin(run,roll=Math.random(),spot=Math.random()){
  clear();
  if(roll>=.15)return;
  const bird=roll<.075,c=run.c;
  let k=Math.round(c.end*(.32+.41*spot));
  // Give checkpoint messages room on either side.
  if(c.gates.some(g=>Math.abs(g-k)<13))k=c.gates.find(g=>Math.abs(g-k)<13)+14;
  const [x,z]=c.point(k),side=spot<.5?-1:1;
  event={...model(bird),bird,k,x,z,side,a:c.heading(k),offset:3.6,age:0,escape:0,hit:false,waiting:0,entered:false};
  event.root.visible=false
 }
 function step(run,dt){
  const e=event;if(!e||run.done)return;
  const ahead=e.k-run.at;
  if(ahead>52){e.root.visible=false;return}
  if(ahead< -38){clear();return}
  const {bird,root,body,parts,halo,side,a}=e,c=run.c;
  root.visible=true;e.age+=dt;
  let moving=false;
  if(!e.escape){
   if(ahead<=18)e.entered=true;
   if(e.entered){
    moving=e.offset>.84;
    e.offset=Math.max(.84,e.offset-dt*1.84);
    e.waiting+=dt
   }
   const dx=e.x+side*e.offset*Math.cos(a)-run.x,dz=e.z-side*e.offset*Math.sin(a)-run.z;
   const forward=-dx*Math.sin(run.yaw)-dz*Math.cos(run.yaw);
   const lateral=dx*Math.cos(run.yaw)-dz*Math.sin(run.yaw);
   const onTire=Math.abs(Math.abs(lateral)-run.s.width*.47)<(bird?.47:.36)&&Math.abs(Math.abs(forward)-run.s.wb*.5)<.46;
   if(onTire&&Math.abs(run.v)>.16||forward<-.6||e.waiting>10){
    e.hit=onTire&&Math.abs(run.v)>.16;e.escape=dt;
    if(e.hit){
     run.notice=bird?'Buzzard   /   Emergency takeoff!':'Lizard   /   Pancake mode!';
     run.hold=2;trailSound.play('boing',.45,bird?.83:1.32);
     trailSound.play('zip',.22,bird?1:1.4,.21)
    }else trailSound.play(bird?'flap':'grit',.26,1.2)
   }
  }else{
   e.escape+=dt;
   if(e.escape>3.3){clear();return}
  }
  const t=e.escape,fly=Math.max(0,t-(e.hit?.16:0)),squish=e.hit&&t<.16;
  if(fly>0)e.offset+=dt*(bird?4.7:5.3);
  const x=e.x+side*e.offset*Math.cos(a),z=e.z-side*e.offset*Math.sin(a);
  root.position.set(x,c.height(x,z)+.035,z);
  root.rotation.y=a+side*(Math.PI*.5-.24-Math.PI*clamp(t*4,0,1));
  const height=bird?fly*3.2:Math.max(0,fly*(6.7-fly*7))+(fly?.082*Math.abs(Math.sin(fly*21)):0);
  const phase=e.age*(moving||fly?24:4);
  const spin=fly&&e.hit?side*2*Math.PI*clamp(fly/.58,0,1):0;
  // Roll about the torso, so the head clears the ground throughout the flip.
  const pivot=bird?.5:.17;
  body.position.x=Math.sin(spin)*pivot;
  body.position.y=height+pivot*(1-Math.cos(spin))+(moving?.056:.013)*(1+Math.sin(phase));
  body.scale.set(squish?1.48:1,squish?.18:1,1);
  body.rotation.z=spin||.037*Math.sin(phase);
  body.rotation.x=fly?.2*Math.cos(fly*5):.06*Math.sin(phase*.57);
  halo.visible=e.hit&&t<.83;
  halo.position.y=height+(bird?1.42:.81);halo.rotation.y=t*9;
  e.shadow.material.opacity=.46*clamp(1-height*.42,0,1);
  if(bird){
   const open=clamp(fly*5,0,1),flap=lerp(-.42+.054*Math.sin(phase),Math.sin(fly*14)*.94,open);
   for(let i=0;i<2;i++){
    const sign=i?1:-1;
    parts[i].rotation.set(0,-sign*1.32*(1-open),sign*flap,'YXZ');
    parts[i].scale.x=.68+.32*open;
    parts[i].position.set(sign*(.28-.09*open),.59,-.15*(1-open))
   };
   if(fly&&Math.floor(fly*2.23)!==Math.floor((fly-dt)*2.23)&&fly<1.2)trailSound.play('flap',.22,1.34)
  }else{
   for(let j=0;j<4;j++)parts[j].rotation.y=Math.sin(phase)*(moving||fly?.64:.1)*(j%2?-1:1);
   parts[4].rotation.y=Math.sin(phase*.53)*.49
  }
 }
 return {clear,begin,step,get current(){return event}}
})();
