'use strict';
(() => {
 const page=document.body;
 window.loadMesaTrail=mesaLoader.loadTrail;
 page.dataset.input=matchMedia('(pointer:coarse)').matches?'touch':'keyboard';
 $('drive').insertAdjacentHTML('beforeend',
  '<div id="mesa-keys"><kbd>Space</kbd> Brake &nbsp; <kbd>X</kbd> Range &nbsp; <kbd>R</kbd> Recover<br>'+
  '<kbd>C</kbd> View &nbsp; <kbd>M</kbd> Map &nbsp; <kbd>Esc</kbd> Pause</div>');
 const full=document.createElement('button');
 full.id='mesa-fs';full.className='circle';full.title='Toggle fullscreen (F)';
 full.setAttribute('aria-label','Toggle fullscreen');
 full.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/></svg>';
 async function toggle(){
   try{
     if(document.fullscreenElement)await document.exitFullscreen();
     else await document.documentElement.requestFullscreen();
   }catch{full.hidden=true}
 }
 if(document.fullscreenEnabled){
   document.querySelector('#home header').append(full);
   full.addEventListener('click',toggle);
 }
 codes.KeyP='start';
 const cmdKeys=new Set(['KeyP','KeyF',...Object.keys(codes)]);
 let active=null,previous=[],lastAxes=[],asleep=false;
 function switchTo(source){
   if(source===page.dataset.input)return;
   if(usingPad){resetInput();hat='';usePad(false)}
   page.dataset.input=source;
 }
 window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||!cmdKeys.has(e.code))return;
   switchTo('keyboard');
   if(!e.repeat&&e.code==='KeyF')toggle();
   if(audio?.state==='suspended')audio.resume();
 },true);
 window.addEventListener('pointerdown',e=>switchTo(e.pointerType==='mouse'?'keyboard':'touch'),true);
 function suspend(){
   asleep=true;previous=[];lastAxes=[];
   resetInput();hat='';sleepGame();
 }
 window.addEventListener('blur',suspend);
 window.addEventListener('focus',()=>{asleep=false});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else asleep=false});
 const names=['a','b','x','y','lb','rb',null,null,'select','start','ls','rs','up','down','left','right'];
 const pads=()=>{try{return Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard')}catch{return []}};
 let controller=null;
 function poll(){
   requestAnimationFrame(poll);
   if(asleep||document.hidden||mesaLoader.busy())return;
   const all=pads();
   if(active!==null&&!all.some(p=>p.index===active)){
     if(usingPad){padEvent('disconnect');page.dataset.input=matchMedia('(pointer:coarse)').matches?'touch':'keyboard'}
     active=controller=null;previous=[];lastAxes=[];
   }
   const pad=all.find(p=>p.index===active)||all.find(p=>p.buttons.some(b=>b.pressed)||p.axes.some(a=>Math.abs(a)>.2));
   if(!pad)return;
   active=pad.index;controller=pad;
   const dead=a=>Math.abs(a)>.14?a:0;
   const axes=[dead(pad.axes[0]),dead(pad.axes[1]),dead(pad.axes[2]),pad.buttons[7]?.value||0,pad.buttons[6]?.value||0,0,0,dead(pad.axes[3])];
   const held=names.map((n,i)=>!!(n&&pad.buttons[i]?.pressed));
   if(held.some((h,i)=>h&&!previous[i])||axes.some((v,i)=>v&&Math.abs(v-(lastAxes[i]||0))>.02))page.dataset.input='pad';
   if(page.dataset.input==='pad'){
     padEvent('axes',...axes);
     held.forEach((h,i)=>{if(h!==!!previous[i])padEvent('button',names[i],h)});
   }
   previous=held;lastAxes=axes;
 }
 function vibrate(level,onPad,duration){
   const strength=Math.min(1,level/100);
   const motor=controller?.vibrationActuator;
   try{
     if(onPad&&motor?.playEffect)motor.playEffect('dual-rumble',{duration,strongMagnitude:strength,weakMagnitude:.6*strength}).catch(()=>{});
     else if(page.dataset.input!=='keyboard')navigator.vibrate?.(duration);
   }catch{}
 }
 window.MesaPad={
   slip:(n,p)=>vibrate(n,p,22+Math.round(n*.32)),
   impact:(n,p)=>vibrate(n,p,25+Math.round(n*.72)),
   stop:()=>{try{controller?.vibrationActuator?.reset?.().catch(()=>{});if(page.dataset.input!=='keyboard')navigator.vibrate?.(0)}catch{}}
 };
 window.mesaReady=true;
 requestAnimationFrame(poll);
})();
