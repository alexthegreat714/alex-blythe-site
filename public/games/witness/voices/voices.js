const $=s=>document.querySelector(s);
const key='witness.voiceReview.v1';
const roles={Road:'Man by the road',Wounded:'Wounded raider',Captain:'Captain Dositheos'};
const name=r=>roles[r.role]||r.role;
const preset=r=>r.voice.split('_')[1].replace(/^./,x=>x.toUpperCase());
const chosen=new Set();
try{const ids=JSON.parse(localStorage.getItem(key)||'[]');for(const r of cast)if(ids.includes(r.role))chosen.add(r.role)}catch{}
const entries=[];
let filtered=false;
const note=$('#msg').textContent;
function update(){
 const term=$('#search').value.toLowerCase().trim();
 let count=0;
 for(const {r,card,flag,audio} of entries){
  const marked=chosen.has(r.role);
  flag.setAttribute('aria-pressed',String(marked));
  flag.textContent=marked?'Flagged · Undo':'Flag for removal';
  const visible=(!filtered||marked)&&[r.role,name(r),r.voice,preset(r)].join(' ').toLowerCase().includes(term);
  if(!visible)audio.pause();
  card.hidden=!visible;
  if(visible)count++;
 }
 $('#empty').hidden=count!==0;
 $('#filter').textContent='Flagged ('+chosen.size+')';
 $('#filter').setAttribute('aria-pressed',String(filtered));
 $('#copy').disabled=!chosen.size;
 $('textarea').hidden=true;
 $('#msg').textContent=note;
}
for(const r of cast){
 const card=document.createElement('article');
 card.innerHTML='<div class="tag"></div><h2></h2><p class="meta"></p><select></select><blockquote></blockquote><audio controls preload="metadata"></audio><a hidden>Open audio</a><button></button>';
 const find=s=>card.querySelector(s);
 const flag=find('button'),audio=find('audio'),menu=find('select');
 find('.tag').textContent=preset(r)+' · '+(r.voice[0]==='b'?'British':'American');
 find('h2').textContent=name(r);
 find('.meta').textContent=r.voice+' · '+r.speed.toFixed(2)+'× pace'+(r.voice==='am_michael'?' · Shared voice':'');
 menu.setAttribute('aria-label',name(r)+' dialogue');
 audio.setAttribute('aria-label',name(r)+' sample');
 for(const [i,t] of r.items.entries()) menu.add(new Option((i+1)+' / '+r.items.length+' · '+t.mood+' · '+t.seconds.toFixed(1)+' s',i));
 function loadLine(){
  const t=r.items[menu.selectedIndex];
  audio.pause();audio.src=t.url;
  find('blockquote').textContent='“'+t.line+'”';
  find('a').href=t.url;find('a').hidden=true;
 }
 audio.onerror=()=>find('a').hidden=false;
 audio.onplay=()=>{for(const e of entries)if(e.audio!==audio)e.audio.pause()};
 menu.onchange=loadLine;loadLine();
 flag.onclick=()=>{
  if(chosen.has(r.role))chosen.delete(r.role);else chosen.add(r.role);
  update();
  try{localStorage.setItem(key,JSON.stringify([...chosen]))}catch{$('#msg').textContent='Storage unavailable. Copy your choices before leaving.'}
 };
 entries.push({r,card,flag,audio});$('#list').append(card);
}
$('#search').oninput=update;
$('#filter').onclick=()=>{filtered=!filtered;update()};
$('#copy').onclick=async()=>{
 const text=cast.filter(r=>chosen.has(r.role)).map(r=>name(r)+' — '+preset(r)+' ('+r.voice+', '+r.speed.toFixed(2)+'×)').join('\n');
 const box=$('textarea');box.value=text;box.hidden=false;
 try{await navigator.clipboard.writeText(text);$('#msg').textContent='Copied. Paste the list in chat to review the voices.'}
 catch{box.focus();box.select();$('#msg').textContent='Copy the selected text below.'}
};
update();