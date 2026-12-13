'use strict';
const mesaLoader = (() => {
 const files=JSON.parse(document.getElementById('mesa-files').textContent);
 const pane=document.getElementById('mesa-loading'), status=document.getElementById('mesa-status');
 const progress=pane.querySelector('progress'), retry=pane.querySelector('button');
 let failed=false,errors=false;
 function fail(message,again){
   failed=true;pane.hidden=false;status.textContent=message;retry.hidden=false;retry.onclick=again;
 }
 const reload=()=>location.reload();
 window.addEventListener('error',()=>{errors=true},{capture:false});
 window.addEventListener('keydown',e=>{
   if(!pane.hidden && !e.ctrlKey && !e.metaKey){
     e.stopImmediatePropagation();
     if(e.code==='Enter'&&!retry.hidden){e.preventDefault();retry.click()}
   }
 },true);
 function boot(){
   let loaded=0,total=Object.values(files.scripts).reduce((a,b)=>a+b,0);
   // Fetch in parallel and execute classic scripts in engine order.
   for(const [url,size] of Object.entries(files.scripts)){
     const s=document.createElement('script');
     s.async=false;s.src=url;
     s.onerror=()=>fail('Game download interrupted. Check your connection.',reload);
     s.onload=()=>{
       if(failed)return;
       loaded+=size;
       progress.value=Math.floor(100*loaded/total);
       status.textContent='Loading Moab  ·  '+progress.value+'%';
       if(loaded===total){
         if(errors || !window.mesaReady)return fail('Couldn’t start the game. Check that WebGL is enabled.',reload);
         pane.hidden=true;
       }
     };
     document.body.appendChild(s);
   }
 }
 async function loadTrail(){
   pane.hidden=false;failed=false;retry.hidden=true;
   progress.removeAttribute('value');
   status.textContent='Loading Fins & Things…';
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),180000);
   try{
     const response=await fetch(files.trail,{signal:ctrl.signal});
     if(!response.ok)throw Error(response.status);
     if(files.compressed && !window.DecompressionStream){
       return fail('Full trail needs a newer browser. The six stages are still available.',()=>{pane.hidden=true;menu()});
     }
     const decoded=files.compressed?new Response(response.body.pipeThrough(new DecompressionStream('gzip'))):response;
     const data=await decoded.json();
     if(!data.itinerary?.length || !data.basinMaps || !data.bakedLight)throw Error('Incomplete route');
     Object.assign(basinMaps,data.basinMaps);
     Object.assign(bakedLight,data.bakedLight);
     window.itinerary=data.itinerary;
   }catch{
     return fail('Trail download interrupted. Return to the garage to retry.',()=>{pane.hidden=true;menu()});
   }finally{clearTimeout(timer)}
   pane.hidden=true;
   tripMenu();
 }
 boot();
 return {loadTrail, busy:()=>!pane.hidden};
})();
