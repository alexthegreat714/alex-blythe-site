'use strict';
const $=id=>document.getElementById(id),saveId='redline-mesa-v1';
let save={times:[],clean:[],quality:"scenic",stats:false,badges:[],car:0,index:0,audio:true,music:true,assist:true},persistent=true;
try{Object.assign(save,JSON.parse(localStorage.getItem(saveId)))}catch{persistent=false}
// Preserve speed bonuses earned in saves created before the crawl scoring update.
save.oldBonus??=save.times.map((t,i)=>!!t&&t<=tracks[i][3]);
initShop();
save.climbs??=[];
function persist(){try{localStorage.setItem(saveId,JSON.stringify(save));persistent=true;return true}catch{persistent=false;return false}}
const cleared=()=>save.times.filter(Boolean).length,level=()=>cleared()+1;
function xp(){return save.times.reduce((sum,t,i)=>sum+(t?100+(save.badges[i]?10:0)+(save.clean[i]||save.oldBonus[i]?10:0):0),0)}
const two=i=>String(i).padStart(2,'0'),clock=t=>Math.floor(t/60)+':'+two(Math.floor(t%60))+'.'+Math.floor(t*10%10);
let idx=save.index,car=save.car,state='menu',c,r,options=[],choice=0,usingPad=false,keys={},touch={},axis={},hat='',last=0,drag=null;
const chooseCar=i=>Math.max(0,rigs.findIndex((row,j)=>row[1]<=level()&&fits(rigSpec(j),i)));
const unlocks=['','Scout 22','Lift kit · +1 in clearance, +1° climb','Ridge EX · Long bed pickup','Lockers · +3° climb','Summit V8 · Expedition 4×4','Viper XR · Tube crawler','Moab master'];
function menu(){
 touring=practice=false;
 trailFX.clear();
 wildlife.clear();state='menu';$('shop').hidden=true;resetInput();$('drive').hidden=$('sheet').hidden=true;$('home').hidden=false;
 const newStage=!c||c.data.trip||c.i!==idx;
 $('fullTrail').textContent=usingPad?'Y  /  Full trail':'Full trail';
 if(newStage){c=course(idx,stages[idx],true);terrain(c)}
 let s=rigSpec(car),[name,clear,angle,goal,,hint]=tracks[idx];
 r=new Run(c,s);syncBed(c);makeRig(s);pose(r);if(newStage)sampleDesert(r);camera(r,'menu',performance.now()/1000,0,true);
 $('openShop').innerHTML=(usingPad?'B  /  ':'')+'Upgrades <span>'+save.credits+' CR</span>';
 $('rank').textContent=level()>6?'Master':'Level '+two(level());$('xp').textContent=xp()+' XP';
 $('eyebrow').textContent='Moab, Utah    /    Climb '+two(idx+1);
 $('title').textContent=name;$('trail').textContent=trailName(idx);
 $('mileage').textContent=Math.round(c.end*3.281)+' ft   ·   ↑ '+Math.round(c.rise*3.281)+' ft';
 $('brief').textContent=hint;
 $('record').textContent=save.climbs[idx]!=null?'Best control   '+save.climbs[idx]+' / 100':'Clean finish +10 XP    /    Bonus +10 XP';
 $('stages').innerHTML=tracks.map((t,i)=>'<button aria-label="'+t[0]+'" data-do="stage'+i+'" class="'+(i===idx?'sel ':'')+(i>cleared()?'locked':save.times[i]?'beaten':'')+'">'+two(i+1)+'</button>').join('');
 $('rigtype').textContent=['Trail 4×4','Pickup','Expedition','Crawler'][car];$('rig').textContent=rigs[car][0];
 $('specs').innerHTML=[['Clearance',s.clear+'″',clear+'″',s.clear<clear],['Climb',s.grade+'°',angle+'°',s.grade<angle],['Max speed',s.mph,'',false]].map(([l,v,w,b])=>'<div><div class="micro">'+l+'</div><strong class="'+(b?'short':'')+'">'+v+' <span>'+(w?'/ '+w:'mph')+'</span></strong></div>').join('');
 let lock=idx>cleared()?'Beat stage '+two(idx):s.unlock>level()?'Unlock at Lv '+s.unlock:!fits(s,idx)?'Switch rig':'';
 $('go').className='cta'+(lock?' lock':'');$('go').textContent=lock||(usingPad?'A   Start run':'Start run   ↗');
 $('guide').lastChild.textContent=usingPad?' X  /  Guide':' Trail guide';
 $('riglabel').textContent=lock?'Required   '+clear+'″ clearance   ·   '+angle+'° climb':(save.badges[idx]?'✓  ':'★  ')+trials[idx][0];
 if(!lock){save.index=idx;save.car=car;persist()}
}
function start(){
 acc=0;delay=0;
 if(!touring&&idx>cleared()){idx=cleared();car=chooseCar(idx);menu();return}
 if(!touring&&(!fits(rigSpec(car),idx)||rigs[car][1]>level())){car=chooseCar(idx);menu();return}
 initAudio();resetInput();trailFX.clear();r=new Run(c,rigSpec(car));syncBed(c);state='driving';trailSound.startRun(idx);wildlife.begin(r);
 $('sheet').hidden=$('home').hidden=true;$('drive').hidden=false;
 $('nav').hidden=!c.climb&&!!save.noMap;
 $('runname').textContent=touring?c.data.name:tracks[idx][0];
 r.low=true;
 r.notice=usingPad?'RT drive   •   LT reverse   •   X low range':'Hold GAS   •   Slide down to ease off';
 if(c.climb){
  r.notice=usingPad?'Ease onto RT   •   Follow the worn rock':'Slide down on GAS to crawl';
  $('map').ariaLabel='Toggle overhead spotter camera';
 }
 r.hold=3;camera(r,state,0,0,true);hud()
}
function modal(mode,kicker,subject,desc,actions){
 resetInput();state=mode;options=actions;choice=0;$('sheet').hidden=false;
 $('kicker').textContent=kicker;$('subject').textContent=subject;$('desc').innerHTML=desc;
 drawOptions()
}
function drawOptions(){
 $('choices').innerHTML=options.map(([text,act],i)=>'<button class="'+(choice===i?'chosen':'')+'" data-do="'+act+'">'+text+'</button>').join('')
}
function pause(){
 if(touring)return modal('pause','Fins & Things   /   '+c.data.name,'Drive paused',
 '<p>Follow the tire wear. Slow down before crests. Low range uses axle locks when unlocked at level 4. R3 changes the view.</p><p>'+r.rating()+'/100   ·   '+r.strikes+' body contacts   ·   '+r.skidTime.toFixed(1)+' s wheelspin</p>',
 [['Resume','resume'],['Inspect rig','inspect'],['Restart section','play'],[save.noMap?'Show map':'Hide map','nav'],['Garage','menu']]);
 if(state==='driving'||state==='pause')modal('pause','Climb '+two(idx+1)+'   /   '+trailName(idx),'Run paused',
 '<p>'+tracks[idx][5]+'</p><p>Tap the wheel diagram for a view from above. Amber means wheelspin. A dim tire has little load. Back off and change the approach if the bumper or skid plate catches.</p><p>Get the rig between the finish flags. Keep the tires planted and avoid strikes, wheelspin and recoveries for a high control score. Speed earns no points.</p>',
 [['Resume','resume'],['Inspect rig','inspect'],['Restart','play'],['Controls','help'],['Garage','menu']])
}
let returnTo='menu';
function help(){
 if(state!=='help')returnTo=state;
 modal('help','Moab   /   Field guide','Trail controls',
 (usingPad?'<p>Steer with the left stick. Squeeze RT to accelerate. LT brakes then reverses. X shifts range, Y recovers, B holds the brake. Use the right stick to look around. R3 changes view. L3 toggles the map. Start pauses.</p><p>Y opens Full trail. B opens Upgrades. D-pad selects stages. LB / RB changes rigs. A confirms.</p>':
 '<p>Hold GAS with your right thumb and steer with ‹ or › on the left. Slide down on GAS to ease off. Hold REV / BRK to brake, then reverse.</p><p>Tap 4H for low range on steep climbs. Tap 4L to shift back. Driver and Chase switch views. Drag the scenery to look around. ↶ resets the climb. Tap Ⅱ to pause.</p>')+
 '<p>Clear each course to level up. Rig stats show current / required. Earn 100 XP per first clear and 10 each for a recovery-free finish and the stage bonus.</p><small>Six adapted sections · © OpenStreetMap contributors, ODbL 1.0 · openstreetmap.org/copyright · USGS 3DEP · Grand County trail notes. Game terrain and ratings only. No navigation.</small>',
 [['Back','back'],['Sound '+(save.audio?'on':'off'),'sound'],['Tour assist '+(save.assist?'on':'off'),'assist'],['Display / audio','display']])
}
function displaySettings(selected=0){
 modal('display','Graphics   /   On this device','Display & audio',
 '<p>Scenic adds moving shadows, fine rock detail and up to 1600 × 900 resolution. Fast uses up to 1152 × 648 and keeps the baked lighting.</p><p>Stats shows grip, FPS and frame timing. Feel a tap over rocks and a stronger thump on hard bumps. Faster pulses mean tire slip. Ease off to regain grip. Rumble uses your phone and supported controllers. On Android the second line shows battery level, battery temperature and thermal status where available.</p><small>CC0 music by Umplix · Effects by Kenney</small>',
 [['Back','displayBack'],[scenic?'Scenic':'Fast','quality'],['Stats '+(save.stats?'on':'off'),'stats'],['Music '+(save.music?'on':'off'),'music'],['Rumble '+(save.rumble===false?'off':'on'),'rumble']]);
 choice=selected;drawOptions()
}
const samples=[];
let updateAt=0;
let deviceInfo='';
window.deviceSample=(pct,temp,thermal)=>{
 const status=['none','light','moderate','severe','critical','emergency','shutdown'][thermal];
 deviceInfo=[pct>=0?pct+'% battery':'',temp!==-2147483648?(temp/10).toFixed(1)+'\u00b0C':'',status?'heat '+status:''].filter(Boolean).join('  \u00b7  ')
};
function stats(ms,elapsed){
 const meter=$('meter');meter.hidden=!(save.stats&&state==='driving');
 window.wantDeviceStats=!meter.hidden;
 if(meter.hidden){meter.textContent='';samples.length=0;updateAt=0;return}
 if(elapsed>0&&elapsed<1500)samples.push([ms,elapsed]);
 while(samples.length&&samples[0][0]<ms-4000)samples.shift();
 if(ms<updateAt||samples.length<8)return;
 updateAt=ms+400;
 const a=samples.map(v=>v[1]).sort((a,b)=>a-b);
 meter.textContent=save.quality+'   ·   '+Math.round(1000*a.length/a.reduce((a,b)=>a+b,0))+' fps   ·   p95 '+a[Math.ceil(.95*a.length)-1].toFixed(1)+' ms   ·   '+Math.round(100*r.grip*(1-r.slip))+'% grip'+(deviceInfo?'\n'+deviceInfo:'')
}
function finish(){
 if(state!=='driving'||!r.done)return;
 if(touring){clearLeg();return}
 const first=!save.times[idx],before=xp(),score=r.rating(),best=score>(save.climbs[idx]??-1);
 if(best)save.climbs[idx]=score;
 if(first)save.times[idx]=r.elapsed;
 if(!r.resets)save.clean[idx]=true;
 const badge=trials[idx][1](r);if(badge)save.badges[idx]=true;
 trailSound.play('clear',.36);
 const prize=earnings(first,score>=75,badge);
 save.credits+=prize;
 save.index=Math.min(5,idx+1);save.car=chooseCar(save.index);persist();
 $('drive').hidden=true;
 modal('end',tracks[idx][0]+'    /    '+trailName(idx),idx===5?'Moab mastered':'Climb clear',
 '<p class="accent">Control   '+score+' / 100   ·   '+(best?'Personal best':'Best '+save.climbs[idx])+'</p><p>'+r.strikes+' body strikes   ·   '+r.skidTime.toFixed(1)+' s wheelspin   ·   '+r.resets+' recoveries</p><p>+'+prize+' CR   ·   '+save.credits+' CR balance   ·   +'+(xp()-before)+' XP</p><p>'+(badge?'★ Bonus earned':'Bonus missed')+'  /  '+trials[idx][0]+'</p><p>'+(first?'Unlocked   •   '+unlocks[level()]:'Level '+level()+'   /   '+xp()+' XP')+'</p>'+(!persistent?'Progress could not be saved on this device.':''),
 idx<5?[['Next stage','advance'],['Inspect rig','inspect'],['Retry','play'],['Garage','menu']]:[['Garage','menu'],['Inspect rig','inspect'],['Retry','play']])
}
// Compare finishes on the same frozen frame without re-running finish(),
// mutating the wear state, paying out twice, or resetting the trail.
let inspection;
function refreshInspection(){
 const w=r.wear,clean=inspection.clean;
 applyWear(r,clean);
 $('wearTitle').textContent=clean?'Clean finish':'On the trail';
 $('wearInfo').textContent=rigs[car][0]+'  /  '+Math.round(w.distance*3.281)+' ft driven';
 $('compare').textContent=(usingPad?'X   /   ':'')+(clean?'Show trail wear':'Show clean');
 $('leaveInspect').textContent=usingPad?'B   /   Back':'Back';
 $('inspectHint').textContent=usingPad?'Rotate with the right stick':'Drag to look around';
}
function inspectRig(){
 if(!['pause','end'].includes(state))return;
 const d=r.wear.corners.map(x=>x.clay+x.grit);
 inspection={from:state,angle:d[1]+d[3]>d[0]+d[2]?2.16:-2.16,tilt:0,clean:false};
 resetInput();$('sheet').hidden=$('drive').hidden=true;
 state='inspect';$('inspect').hidden=false;
 pose(r);refreshInspection();inspectionCamera(0)
}
function inspectionCamera(dt){
 const view=inspection;
 view.angle=wrap(view.angle+dt*2.15*((axis.look||0)+(keys.right?1:0)-(keys.left?1:0)));
 view.tilt=clamp(view.tilt+dt*2*(axis.pitch||0),-.78,2.55);
 const a=r.yaw+view.angle,dist=car===1?7.15:6.2;
 const x=r.x+Math.sin(a)*dist,z=r.z+Math.cos(a)*dist;
 let y=r.y+1.89+view.tilt;
 for(let j=1;j<=9;j++){
  const t=j/9;
  y=Math.max(y,r.y+.87+(c.height(lerp(r.x,x,t),lerp(r.z,z,t))+.53-r.y-.87)/t)
 }
 cam.clearViewOffset();cam.fov=36;cam.updateProjectionMatrix();
 cam.position.set(x,y,z);cam.lookAt(r.x,r.y+.86,r.z);
 atmosphere.position.copy(cam.position)
}
function leaveInspection(){
 resetInput();applyWear(r);$('inspect').hidden=true;
 state=inspection.from;inspection=null;$('sheet').hidden=false;$('drive').hidden=state==='end';
 camera(r,'driving',0,0,true)
}
function act(cmd){
 if(cmd==='trip'&&typeof itinerary==='undefined'&&window.loadMesaTrail){window.loadMesaTrail();return}
 if(tripAction(cmd))return;
 if(cmd==='nav'&&c.climb){toggleSpotter();return}
 if(cmd==='nav'){save.noMap=!save.noMap;persist();$('nav').hidden=!c.climb&&!!save.noMap;if(state==='pause')pause();return}
 if(cmd==='view'){r.overhead=false;save.driver=!save.driver;persist();camera(r,state,0,0,true);hud();return}
 if(cmd.startsWith('part')){shop(Number(cmd.slice(4)));return}
 if(cmd.startsWith('stage')){idx=Number(cmd.slice(5));menu();return}
 switch(cmd){
  case 'next':case 'prev':car=(car+(cmd==='next'?1:3))%4;menu();break;
  case 'menu':menu();break;
  case 'shop':shop();break;
  case 'fit':fitPart();break;
  case 'play':if(touring)launchLeg(branchIndex);else start();break;
  case 'pause':pause();break;
  case 'inspect':inspectRig();break;
  case 'leaveInspect':leaveInspection();break;
  case 'compare':inspection.clean=!inspection.clean;refreshInspection();break;
  case 'resume':$('sheet').hidden=true;state='driving';resetInput();audio?.resume();break;
  case 'guide':guide();break;
  case 'display':displaySettings();break;
  case 'displayBack':state=returnTo;help();break;
  case 'quality':save.quality=scenic?'fast':'scenic';applyGraphics();persist();displaySettings(1);break;
  case 'music':save.music=!save.music;persist();displaySettings(3);break;
  case 'stats':save.stats=!save.stats;persist();displaySettings(2);break;
  case 'rumble':
   save.rumble=save.rumble===false;persist();displaySettings(4);
   if(save.rumble)window.MesaPad?.slip?.(55,usingPad);
   else window.MesaPad?.stop?.();
   break;
  case 'help':help();break;
  case 'back':if(returnTo==='pause'){state='pause';pause()}else menu();break;
  case 'sound':case 'assist':save[cmd]=!save[cmd];persist();help();choice=cmd==='sound'?1:2;drawOptions();break;
  case 'advance':idx++;car=chooseCar(idx);menu();break;
  case 'gear':r.low=!r.low;r.hold=1;r.notice=r.low?'Low range  /  crawl':'High range';break;
  case 'recover':resetTractionFeedback();r.recover();camera(r,state,0,0,true);break;
 }
}
window.gameBack=()=>{
 if(state==='menu')return false;
 act(({route:'menu',inspect:'leaveInspect',shop:'menu',driving:'pause',pause:'resume',display:'displayBack',guide:'menu',help:'back',end:'menu'})[state]);return true
};
window.sleepGame=()=>{if(state==='driving')pause();audio?.suspend()};
let pedal=null;
function throttleInput(){
 // Some pads send both R2 key and axis. Keep the analog value in control.
 const gas=pedal?pedal.value:axis.gas||(keys.rt||keys.up?1:0);
 return (keys.feather?.68:1)*(gas-(axis.brake||(keys.lt||keys.down?1:0)))
}
function resetInput(){resetTractionFeedback();pedal=null;keys={};touch={};axis={};drag=null;spinCam=camLift=0;document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}
function input(key,down){
 keys[key]=down;
 if(!down)return;
 if(key==='back'){gameBack();return}
 if(state==='inspect'){
  if(key==='b'||key==='start')leaveInspection();
  else if(key==='x'||key==='a')act('compare');
  return
 }
 if(state==='shop'){
  if(key==='b'||key==='start')menu();
  else if(key==='a')fitPart();
  else if(['up','left','lb'].includes(key))shop(partIndex-1);
  else if(['down','right','rb'].includes(key))shop(partIndex+1);
  return
 }
 if(state==='menu'){
  if(key==='left'||key==='right'){idx=(idx+(key==='right'?1:5))%6;menu()}
  else if(['lb','rb','up','down'].includes(key))act(['lb','up'].includes(key)?'prev':'next');
  else if(key==='a'||key==='start')act('play');else if(key==='b')act('shop');else if(key==='x')act('guide');else if(key==='y')act('trip');else if(key==='select')act('help');
 }else if(state==='driving'){
  if(key==='ls')act('nav');if(key==='rs')act('view');if(key==='x')act('gear');if(key==='y')act('recover');if(key==='start')pause()
 }else{
  if(key==='b'||key==='start')gameBack();
  else if(key==='a')act(options[choice][1]);
  else if(['left','right','up','down'].includes(key)){
   choice=(choice+options.length+(['left','up'].includes(key)?-1:1))%options.length;drawOptions()
  }
 }
}
function usePad(yes){
 if(usingPad===yes)return;
 usingPad=yes;$('pedals').hidden=yes;if(state==='inspect')refreshInspection();
 if(state==='menu')menu()
}
window.padEvent=(type,...v)=>{
 if(type==='reset'||type==='disconnect'){resetInput();hat='';if(type==='disconnect'){usePad(false);if(state==='driving')pause()}return}
 usePad(true);
 if(type==='button')input(v[0],!!v[1]);
 if(type==='axes'){
  let [x,y,look,gas,brake,hx,hy,pitch]=v;
  const dead=n=>Math.abs(n)<.1?0:n;
  axis={x:dead(x),gas:dead(gas),brake:dead(brake),look:dead(look),pitch:dead(pitch)};
  let dir=hx<0?'left':hx>0?'right':hy<0?'up':hy>0?'down':'';
  if(hat!==dir){if(hat)input(hat,false);hat=dir;if(dir)input(dir,true)}
 }
};
const codes={KeyM:'ls',KeyC:'rs',KeyT:'y',ShiftLeft:"feather",ShiftRight:"feather",KeyU:'b',KeyW:'rt',KeyS:'lt',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyQ:'lb',KeyE:'rb',KeyR:'y',KeyX:'x',Space:'b',Enter:'a',Escape:'back',KeyH:'select'};
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
 if(type==='keydown'&&(e.ctrlKey||e.metaKey||e.altKey))return;
 let key=codes[e.code];if(!key)return;e.preventDefault();if(!e.repeat)input(key,e.type==='keydown')
});
document.addEventListener('click',e=>{let b=e.target.closest('[data-do]');if(b)act(b.dataset.do)});
document.addEventListener('pointerdown',e=>{
 audio?.resume();
 let b=e.target.closest('button');
 if(state==='inspect'){
  usePad(false);
  if(!b){$('inspect').setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY,inspection.angle,inspection.tilt]}
  return
 }
 if((state==='menu'||state==='shop')&&!b&&e.clientX>innerWidth*.38&&!e.target.closest('footer,header,article')){
  inspecting=[e.pointerId,e.clientX,orbit];
  $(state==='shop'?'shop':'home').setPointerCapture(e.pointerId);return
 }
 if(state!=='driving')return;
 usePad(false);
 if(b?.dataset.key){if(b.dataset.key==='rt')pedal={id:e.pointerId,y:e.clientY,value:1};b.setPointerCapture(e.pointerId);touch[e.pointerId]=b;b.classList.add('pressed');input(b.dataset.key,true)}
 else if(!b)drag=[e.pointerId,e.clientX,e.clientY]
});
document.addEventListener('pointermove',e=>{
 if(pedal?.id===e.pointerId)pedal.value=clamp(1-(e.clientY-pedal.y)/80,.12,1);
 if(inspecting&&inspecting[0]===e.pointerId&&(state==='menu'||state==='shop')){
 orbit=wrap(inspecting[2]+(inspecting[1]-e.clientX)*7/innerWidth);return
}
if(drag&&drag[0]===e.pointerId){
 if(state==='inspect'){
  inspection.angle=drag[3]+(drag[1]-e.clientX)*7/innerWidth;
  inspection.tilt=clamp(drag[4]+(e.clientY-drag[2])*5/innerHeight,-.78,2.55);return
 }
 spinCam=clamp((drag[1]-e.clientX)/innerWidth*6,-3.14,3.14);camLift=clamp((e.clientY-drag[2])/innerHeight*7,-1.8,3)
}});
for(const event of ['pointercancel','pointerup','lostpointercapture'])document.addEventListener(event,e=>{
 if(inspecting&&inspecting[0]===e.pointerId)inspecting=null;
 if(pedal?.id===e.pointerId)pedal=null;
 let b=touch[e.pointerId];if(b){input(b.dataset.key,false);b.classList.remove('pressed');delete touch[e.pointerId]}
 if(drag&&drag[0]===e.pointerId)drag=null
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sleepGame()});
let audio,engine,volume,rumble,roll,stone,motorPan,tirePan,echoSend,echoDelay,nextSound=0;
function initAudio(){
 if(!window.AudioContext)return;
 if(!audio){
  audio=new AudioContext();
  volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination);
  motorPan=audio.createStereoPanner();tirePan=audio.createStereoPanner();
  motorPan.connect(volume);tirePan.connect(volume);
  engine=audio.createOscillator();engine.type='sawtooth';
  rumble=audio.createBiquadFilter();rumble.frequency.value=146;
  engine.connect(rumble).connect(motorPan);engine.start();
  const loop=audio.createBuffer(1,2*audio.sampleRate,audio.sampleRate),noise=loop.getChannelData(0);
  for(let i=0;i<noise.length;i++)noise[i]=(Math.random()*2-1)*(.3+.7*Math.pow(Math.sin(i*.0013),8));
  const gravel=audio.createBufferSource();gravel.buffer=loop;gravel.loop=true;
  stone=audio.createBiquadFilter();stone.type='bandpass';stone.Q.value=.72;
  roll=audio.createGain();roll.gain.value=0;
  gravel.connect(stone).connect(roll).connect(tirePan);gravel.start();
  echoSend=audio.createGain();echoSend.gain.value=0;
  echoDelay=audio.createDelay(.3);
  const bounce=audio.createBiquadFilter();bounce.frequency.value=580;
  motorPan.connect(echoSend).connect(echoDelay).connect(bounce).connect(volume)
 }
 audio.resume()
}
function soundtrack(){
 const t=audio.currentTime;
 if(state!=='driving'||!save.audio){volume.gain.setTargetAtTime(0,t,.03);return}
 if(t<nextSound)return;
 nextSound=t+.04;
 const speed=Math.abs(r.v),load=Math.abs(throttleInput()),
       pan=.34*Math.sin(spinCam),drag=clamp(r.scrape*9,0,1);
 const firing=r.rpm*[2,3,4,3][car]/60;
 engine.frequency.setTargetAtTime(firing*(car===2?.5:1),t,.045);
 rumble.frequency.setTargetAtTime(104+load*104+r.rpm*.064,t,.08);
 volume.gain.setTargetAtTime(.047+load*.04+Math.min(speed,14)*.003,t,.045);
 motorPan.pan.setTargetAtTime(pan,t,.08);tirePan.pan.setTargetAtTime(-pan,t,.08);
 stone.frequency.setTargetAtTime(330+speed*48+r.slip*890+drag*780+460*r.loose-176*r.mud,t,.08);
 roll.gain.setTargetAtTime(Math.min(1,speed*.084)*(1+drag+r.loose*.76)+r.slip*1.4,t,.07);
 // An early reflection grows stronger beside steep banks.
 const dx=22*Math.cos(r.yaw),dz=-22*Math.sin(r.yaw);
 const bank=clamp((Math.max(c.height(r.x+dx,r.z+dz),c.height(r.x-dx,r.z-dz))-r.y)/9,0,1);
 echoSend.gain.setTargetAtTime(.03+.18*bank,t,.2);
 echoDelay.delayTime.setTargetAtTime(.148-.065*bank,t,.45)
}
function toggleSpotter(){
 if(state!=='driving'||!c.climb)return;
 r.overhead=!r.overhead;
 if(r.overhead)save.driver=false;
 camera(r,state,0,0,true);hud()
}
$('map').addEventListener('click',toggleSpotter);
function drawSpotter(){
 const ctx=$('map').getContext('2d');
 ctx.clearRect(0,0,260,260);
 ctx.lineWidth=9;ctx.strokeStyle='#fff8';
 ctx.beginPath();ctx.moveTo(65,81);ctx.lineTo(195,81);ctx.moveTo(130,81);ctx.lineTo(130,175);ctx.moveTo(65,175);ctx.lineTo(195,175);ctx.stroke();
 r.tires.forEach((t,j)=>{
  ctx.save();ctx.translate(j%2?196:64,j<2?81:175);
  if(j<2)ctx.rotate(.62*r.steer);
  ctx.fillStyle='#161719';ctx.fillRect(-22,-33,44,66);
  ctx.strokeStyle=j===r.blockedTire?'#ff602a':'#fff9';ctx.lineWidth=j===r.blockedTire?7:3;ctx.strokeRect(-22,-33,44,66);
  const h=clamp(t.load/1.35,0,1)*56;
  ctx.fillStyle=j===r.blockedTire?'#ff602a':t.slip>.25?'#ff9b37':'#ffeed0';ctx.fillRect(-17,28-h,34,h);ctx.restore()
 });
 $('time').textContent=r.overhead?'Chase':'Spotter'
}
function hud(){
 let k=c.gates[r.next],gap=k-r.at;
 $('progress').textContent='Gate '+(r.next+1)+' / '+c.gates.length+'   ·   '+Math.max(0,Math.round(gap*3.281))+' ft';
 $('fill').style.width=100*r.at/c.end+'%';
 const incline=Math.round((r.pitch+r.squat)/rad),bank=Math.round((r.roll+r.sway)/rad);
 $('grade').textContent=incline+'°';$('bank').textContent=Math.abs(bank)+'°';
 $('pitchMark').setAttribute('transform','rotate('+incline+' 16 9)');
 $('rollMark').setAttribute('transform','rotate('+(-bank)+' 16 9)');
 $('rpm').textContent=50*Math.round(r.rpm/50);
 $('needle').style.setProperty('--off',(100-r.rpm/60)+'%');
 $('skid').classList.toggle('active',r.spinning);
 $('skid').setAttribute('aria-hidden',String(!r.spinning));
 $('speed').textContent=(r.v<-.08?'R ':'')+two(Math.round(Math.abs(r.v)*2.237));
 if(c.climb){
  $('progress').textContent='Summit   ·   '+Math.max(0,Math.round((c.end-c.climb.station(r.x,r.z))*3.281))+' ft';
  $('objective').textContent=trials[idx][0];
  $('objective').className=trials[idx][1](r)?'':'miss';
 }
 if(touring){
  $('objective').className='';
  $('objective').textContent=r.rating()+' / 100   ·   '+(r.low&&r.s.locker?'Locked':'Open diffs');
  $('progress').textContent=(practice?'Practice':two(legIndex+1)+' / '+itinerary.length)+'   ·   '+miles(c.end-r.at)+' left';
 }
 $('seat').textContent=save.driver?'Chase':'Driver';
 $('gear').textContent=(usingPad?'X  /  ':'')+(r.low?'4L':'4H');
 $('gear').className=r.low?'low':'';
 $('reset').textContent=c.climb?(usingPad?'Y  /  Reset':'↶  Reset'):usingPad?'Y  /  +5s':'↶  +5s';
 $('time').textContent=clock(r.elapsed);
 $('toast').textContent=r.out?'Off trail  /  Turn back':r.edge>.42?'Loose edge  /  Move in':r.slip>.18&&!r.low&&r.grade>r.s.grade*rad*.5?'Steep climb  /  Shift to 4L':r.scrape>.05?r.strike+'  /  Ease off':r.hold>0?r.notice:r.descent?'4L descent':'';
 if(c.climb){
  const issue=r.obstruction;
  $('toast').textContent=r.out?'Outside the climb':r.stalled>.25?
   (issue==='Tires spinning'?'Wheelspin  /  Ease off':issue==='Low torque'?'Losing momentum':issue+'  /  Back up'):
   r.scrape>.045?r.strike+' contact':r.hold>0?r.notice:'';
  drawSpotter();return
 }
 flags.forEach((o,i)=>o.visible=i>=r.next);
 let ctx=$('map').getContext('2d');ctx.clearRect(0,0,260,260);
 ctx.save();ctx.translate(130,154);ctx.rotate(r.yaw);
 ctx.lineWidth=8;ctx.lineCap=ctx.lineJoin='round';
 for(let a of [0,1]){
  ctx.strokeStyle=a?'#ffb35b':'#ffffff60';ctx.beginPath();
  for(let j=a?r.at:0;j<=(a?c.end:r.at);j++)ctx.lineTo((c.p[j][0]-r.x)*1.52,(c.p[j][1]-r.z)*1.52);
  ctx.stroke()
 }
 let pt=c.point(k);ctx.beginPath();ctx.arc((pt[0]-r.x)*1.52,(pt[1]-r.z)*1.52,11,0,7);ctx.fillStyle='#ff5b26';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='white';ctx.stroke();ctx.restore();
 ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(130,132);ctx.lineTo(146,172);ctx.lineTo(130,165);ctx.lineTo(114,172);ctx.fill()
}
let acc=0,delay=0,lastBeat=-Infinity,slipping=false;
let lastHit=-Infinity,hitPeak=0,hitTime=-Infinity;
function resetTractionFeedback(){
 if(slipping||lastHit!==-Infinity)window.MesaPad?.stop?.();
 slipping=false;lastBeat=lastHit=hitTime=-Infinity;hitPeak=0
}
// Combine simultaneous wheel contacts into one impact. Preserve the slip
// rhythm, leaving room for one sharp knock between sustained slip pulses.
function tractionFeedback(ms,hit=0){
 if(r.done||save.rumble===false){resetTractionFeedback();return}
 const slip=r.tractionSlip,wasSlipping=slipping;
 slipping=slip>=(slipping?.13:.20);
 if(!slipping&&wasSlipping){
  if(lastBeat>lastHit)window.MesaPad?.stop?.();
  lastBeat=-Infinity
 }
 // Discard old events after a frame stall. Briefly hold a hit during a slip beat.
 if(ms-hitTime>120)hitPeak=0;
 if(hit>hitPeak&&ms-lastHit>=155){hitPeak=hit;hitTime=ms}
 if(ms-Math.max(lastHit,lastBeat)<110)return;
 const strength=clamp((slip-.15)/.75,0,1);
 const due=slipping&&ms-lastBeat>=lerp(420,135,strength);
 if(hitPeak>0&&(!due||lastHit<=lastBeat)){
  const level=Math.round(12+88*clamp((hitPeak-.155)/.65,0,1));
  window.MesaPad?.impact?.(level,usingPad);
  lastHit=ms;hitPeak=0
 }else if(due){
  lastBeat=ms;
  window.MesaPad?.slip?.(Math.round(10+90*strength),usingPad)
 }
}
function frame(ms){
 stats(ms,ms-last);let dt=clamp((ms-last)/1000,0,.09);last=ms;
 if(state==='driving'){
  const gas=throttleInput(),turn=keys.left?-1:keys.right?1:axis.x||0;
  let hit=0;
  acc+=dt;while(acc>=1/60&&!r.done){
   const placement=r.placement;
   r.tick(1/60,gas,turn,save.assist,keys.b);
   if(placement!==r.placement){hit=0;resetTractionFeedback()}
   hit=Math.max(hit,trailFX.step(r,1/60));wildlife.step(r,1/60);acc-=1/60
  }
  if(!drag){spinCam=lerp(spinCam,(axis.look||0)*2.9,1-Math.exp(-dt*7));camLift=lerp(camLift,(axis.pitch||0)*2,1-Math.exp(-dt*7))}
  tractionFeedback(ms,hit);
  trailFX.draw(c,dt);pose(r);camera(r,state,ms/1000,dt);
  delay-=dt;
  if(r.done)finish();else if(delay<=0){delay=.055;hud()}
 }
 if(state==='inspect')inspectionCamera(dt);
 if(audio){trailSound.update();soundtrack()}
 if(state==='driving'||state==='menu'||state==='shop')windStep(dt);
 dust(r,dt,state==='driving');
 if(state==='menu'||state==='shop')camera(r,'menu',ms/1000,dt);
 selectDetail();updateFlora(r,dt);renderer.render(world,cam);requestAnimationFrame(frame)
}
applyGraphics();menu();requestAnimationFrame(frame);

