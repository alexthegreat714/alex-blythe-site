'use strict';
let touring=false,practice=false,legIndex=0,branchIndex=0;
const miles=m=>(m/1609.344).toFixed(2)+' mi';
function tripMenu(){
 const progress=save.trail;
 const resume=progress&&progress.next>0&&progress.next<itinerary.length;
 const buttons=resume?[['Resume','continueTrail'],['New drive','newTrail']]:[['Start trail','newTrail']];
 buttons.push(['Practice','practice'],['Garage','menu']);
 modal('route','Sand Flats   /   9.33 mi main line','Fins & Things',
 '<p>Camp E to Sand Flats Road through the north fins. Short sections load as you drive. Choose a line at forks. Progress saves between sections.</p>'+
 '<p>Stay on the worn strip. Slow before ledges and avoid wheelspin and body strikes. Time carries no points. Driver or R3 changes seats. Hide the map in Pause or with L3.</p>'+
 (progress?'<p class="accent">'+miles(progress.distance)+' driven   ·   '+(resume?'Next   /   '+itinerary[progress.next][0].name:'Finished   /   '+Math.round(progress.score/progress.distance)+' points')+'</p>':'')+
 '<small>Adapted from OpenStreetMap and USGS elevation. Named obstacle locations are approximate. Game use only.</small>',buttons)
}
function practiceMenu(){
 modal('route','Practice   /   no route progress','Pick a feature',
 '<p>Try a line with your selected rig. Your through drive stays saved.</p>',
 [['Fox hill','try6'],['Kenny’s Climb','try25'],['Frenchie’s Fin','try26'],['Back','trip']])
}
function approach(i,silent=false){
 legIndex=i;
 const paths=itinerary[i],main=paths[0];
 if(paths.length===1&&silent)return launchLeg(0,true);
 modal('route','Fins & Things   /   '+two(i+1)+' of '+itinerary.length,main.name,
 '<p>'+paths.map((t,k)=>(k?t.name:'Main trail')+'   ·   '+miles(t.meters)+'   ·   '+Math.round(t.peak)+'° climb'+(t.next>i+1?'   /   skips '+(t.next-i-1)+' sections':'')).join('<br>')+'</p>'+
 '<p>Choose your line. Each rejoins the marked route.</p>',
 [...paths.map((t,k)=>[k?t.name:'Main trail','fork'+k]),['Garage','menu']])
}
function launchLeg(k,carry=false){
 const last=carry&&state==='driving'&&touring?r:null,held={keys,axis,touch,pedal};
 branchIndex=k;touring=true;
 if(rigs[car][1]>level())car=0;
 c=course(itinerary[legIndex][k].index,itinerary[legIndex][k]);
 terrain(c);makeRig(rigSpec(car));start();
 r.low=last?last.low:true;
 if(last){
  r.wear=last.wear;r.dirt=last.dirt;r.v=Math.max(last.v,0);
  keys=held.keys;axis=held.axis;touch=held.touch;pedal=held.pedal;
  for(const b of Object.values(touch))b.classList.add('pressed')
 }
 else if(!practice&&save.trail?.wear&&save.trail.car===car)Object.assign(r.wear,save.trail.wear);
 pose(r);camera(r,'driving',0,0,true);hud()
}
function clearLeg(){
 const t=c.data,score=r.rating(),credits=Math.round(score*t.meters/400);
 if(practice){
  modal('end','Practice   /   '+t.name,score+' / 100',
   '<p>'+r.strikes+' body contacts   ·   '+r.skidTime.toFixed(1)+' s wheelspin   ·   '+r.resets+' recoveries</p>',
   [['Again','play'],['Practice','practice'],['Garage','menu']]);return
 }
 const route=save.trail;
 route.score+=score*t.meters;route.distance+=t.meters;route.next=t.next;
 route.sections.push([legIndex,branchIndex,score]);route.credits+=credits;
 route.wear=JSON.parse(JSON.stringify(r.wear));route.car=car;
 save.credits+=credits;persist();
 if(t.next<itinerary.length){
  approach(t.next,true);
  if(state==='driving'){r.notice=t.name+'   ·   '+score+'/100    +'+credits+' CR';r.hold=2.8}
  return
 }
 const avg=Math.round(route.score/route.distance);
 modal('end','Fins & Things   /   '+miles(route.distance),'Trail complete',
 '<p class="accent">'+avg+'/100   ·   +'+route.credits+' CR</p><p>'+route.sections.length+' sections driven   ·   '+route.sections.filter(q=>q[1]).length+' alternate lines</p>',
 [['Garage','menu'],['Trail','trip']])
}
function tripAction(cmd){
 if(cmd==='trip')tripMenu();
 else if(cmd==='practice')practiceMenu();
 else if(cmd.startsWith('try')){practice=true;approach(Number(cmd.slice(3)),true)}
 else if(cmd.startsWith('fork'))launchLeg(Number(cmd.slice(4)));
 else if(cmd==='newTrail'||cmd==='continueTrail'){
  practice=false;
  if(cmd==='newTrail')save.trail={next:0,distance:0,score:0,credits:0,sections:[]};
  approach(save.trail.next,true)
 }
 else return false;
 return true
}
