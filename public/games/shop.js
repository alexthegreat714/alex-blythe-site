'use strict';
// Costs and earnings are integers. Owned parts stay in the save when removed.
const parts=[
 {key:'blue',slot:'paint',title:'Canyon blue',hex:0x1e86b8,cost:200,desc:'Deep blue clearcoat'},
 {key:'green',slot:'paint',title:'Juniper',hex:0x448067,cost:200,desc:'Forest green clearcoat'},
 {key:'white',slot:'paint',title:'Salt flats',hex:0xfff5d7,cost:200,desc:'Warm ivory clearcoat'},
 {key:'ash',slot:'rims',title:'Graphite rims',hex:0x373f4d,cost:150,desc:'Dark alloy wheels and spare'},
 {key:'lift',slot:'lift',title:'Trail lift',cost:350,icon:'↑',desc:'Raise the body for 2″ more clearance'},
 {key:'diff',slot:'diff',title:'Crawler gears',cost:450,icon:'↗',desc:'Raise the climb rating by 3°'},
 {key:'tune',slot:'tune',title:'Engine tune',cost:400,icon:'»',desc:'Add 3 mph in high range'}
];
const earnings=(first,pace,bonus)=>150+(first?300:0)+(pace?50:0)+(bonus?50:0);
function initShop(){
 if(!Number.isSafeInteger(save.credits)){
  save.credits=save.times.reduce((sum,t,i)=>sum+(t?earnings(true,t<=tracks[i][3],save.badges[i]):0),0)
 }
 if(!Array.isArray(save.garage))save.garage=[];
 for(let i=0;i<4;i++)save.garage[i]??={owned:[],active:{}};
}
let partIndex=0;
function rigSpec(id,active=save.garage[id].active){
 const s=spec(id,level());
 for(const p of parts){
  if(active[p.slot]!==p.key)continue;
  if(p.slot==='paint')s.color=p.hex;
  if(p.slot==='rims')s.rims=p.hex;
  if(p.slot==='diff')s.grade+=3;
  if(p.slot==='lift')s.clear+=2;
  if(p.slot==='tune')s.mph+=3
 }
 return s
}
function shop(i=0){
 if(!['menu','shop'].includes(state))return;
 if(state==='menu'){resetInput();$('home').hidden=true;$('shop').hidden=false;state='shop'}
 partIndex=(i+parts.length)%parts.length;
 const kit=save.garage[car],item=parts[partIndex],active=kit.active[item.slot]===item.key,
 owned=kit.owned.includes(item.key),locked=rigs[car][1]>level(),shortage=item.cost-save.credits;
 const equip={...kit.active,[item.slot]:item.key};
 const prev=rigSpec(car),s=rigSpec(car,equip);
 r=new Run(c,s);makeRig(s);pose(r);camera(r,'menu',performance.now()/1000,0,true);
 $('shopRig').textContent=rigs[car][0];
 $('funds').textContent=save.credits+' CR';
 $('partList').innerHTML=parts.map((p,j)=>{
  const label=kit.active[p.slot]===p.key?'Fitted':kit.owned.includes(p.key)?'Owned':p.cost+' CR';
  return '<button data-do="part'+j+'" aria-pressed="'+(j===partIndex)+'"><i style="background:'+(p.hex?'#'+p.hex.toString(16).padStart(6,'0'):'#394149')+'">'+(p.icon||'')+'</i>'+p.title+'<span>'+label+'</span></button>'
 }).join('');
 $('previewTitle').textContent=active?'Fitted  /  '+item.title:'Preview  /  '+item.title;
 let delta=item.slot==='lift'?[prev.clear,s.clear,'″ clearance']:item.slot==='diff'?[prev.grade,s.grade,'° climb']:item.slot==='tune'?[prev.mph,s.mph,' mph']:null;
 $('partInfo').textContent=active?item.desc:delta?delta[0]+' → '+delta[1]+delta[2]:item.desc;
 const label=locked?'Unlock at Lv '+rigs[car][1]:active?'Remove':owned?'Equip':shortage>0?'Need '+shortage+' more CR':'Buy + equip  ·  '+item.cost+' CR';
 const disabled=locked||(!owned&&shortage>0);
 $('fit').disabled=disabled;$('fit').textContent=(usingPad&&!disabled?'A   ':'')+label;
 $('shopBack').textContent=usingPad?'B   Back':'‹   Back';
 $('shopHint').textContent=usingPad?'D-pad to browse   ·   Right stick to rotate':'Finish trails for credits   ·   Drag to rotate'
}
function fitPart(){
 if(state!=='shop'||rigs[car][1]>level())return;
 const kit=save.garage[car],item=parts[partIndex];
 const old=JSON.stringify(kit),balance=save.credits;
 if(!kit.owned.includes(item.key)){
  if(balance<item.cost)return;
  save.credits-=item.cost;kit.owned.push(item.key)
 }
 kit.active[item.slot]=kit.active[item.slot]===item.key?null:item.key;
 if(!persist()){
  save.credits=balance;save.garage[car]=JSON.parse(old);
  $('partInfo').textContent='Could not save changes. No credits spent.';return
 }

 shop(partIndex);if(!kit.active[item.slot])showFitted()
}
function showFitted(){
 const s=rigSpec(car);
 r=new Run(c,s);makeRig(s);pose(r);
 $('previewTitle').textContent='Removed  /  '+parts[partIndex].title;
 $('partInfo').textContent=s.clear+'″ clearance   ·   '+s.grade+'° climb   ·   '+s.mph+' mph';
}
