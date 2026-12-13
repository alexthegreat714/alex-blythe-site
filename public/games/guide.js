'use strict';
function guide(){
 const t=stages[idx],p=c.p,h=p.map(([x,z])=>c.height(x,z)),lo=Math.min(...h),hi=Math.max(...h);
 const ft=x=>Math.round(x*3.28084).toLocaleString('en-US')+' ft';
 const section=[
  'Early south section. The mapped line climbs a sequence of low sandstone shelves.',
  'South ravine. The county describes a steep drop here. Set low range before the slope reaches 10°.',
  'Near the Fox campground climb. This stage follows one line through the ledges. A low climb counts above 3°.',
  'Late northern section. Use the tire marks to stay centered through rolling fins and sharp bends.',
  'Opening dome sequence. Shift down before the crest to keep wheelspin below two seconds.',
  'Abyss area. Descend into the low point, then take the uphill in 4L. Only new uphill distance above 3° counts.'
 ][idx];
 modal('guide',trailName(idx)+'    /    Way '+t.way,tracks[idx][0],'<p>'+section+'</p>'+
  '<div class="plots"><div><canvas id="trace" width="410" height="210"></canvas><small>Trail plan   ·   North up</small></div><div><canvas id="profile" width="680" height="210"></canvas><small>'+ft(lo)+' – '+ft(hi)+'   ·   '+c.gates.length+' gates</small></div></div>'+
  '<small>OSM line '+t.start+'–'+t.end+' m from way start  ·  USGS 1 m terrain<br>Smoothed grade, custom ledges and scenery. Game use only.</small>',
  [['Garage','menu'],['Controls','help']]);
 const x=p.map(pt=>pt[0]),z=p.map(pt=>pt[1]),xmin=Math.min(...x),zmin=Math.min(...z),w=Math.max(...x)-xmin,d=Math.max(...z)-zmin,k=Math.min(363/w,168/d);
 for(let map of [true,false]){
  const ctx=$(map?'trace':'profile').getContext('2d'),width=ctx.canvas.width;
  const pt=i=>map?[205+k*(x[i]-xmin-w/2),105+k*(z[i]-zmin-d/2)]:[14+652*i/c.end,184-154*(h[i]-lo)/(hi-lo)];
  ctx.strokeStyle='#363b41';ctx.lineWidth=2;
  for(let i=0;i<width;i+=45){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,210);ctx.stroke()}
  for(let y=0;y<210;y+=44){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke()}
  ctx.beginPath();p.forEach((_,i)=>ctx.lineTo(...pt(i)));ctx.lineJoin='round';ctx.strokeStyle='#ff804e';ctx.lineWidth=6;ctx.stroke();
  if(!map){ctx.lineTo(666,210);ctx.lineTo(14,210);ctx.fillStyle='#ff652d40';ctx.fill()}
  for(let i of [0,...c.gates]){ctx.beginPath();ctx.arc(...pt(i),i===0?10:6,0,Math.PI*2);ctx.fillStyle=i===0?'#8bdbbc':'#fff0c3';ctx.fill()}
 }
}
