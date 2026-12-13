'use strict';
// One music buffer resident at a time. All files decode locally.
const trailSound=(()=>{
 const buffers={},pending={};
 let music,track='',mix,fx,lastGate=0,lastReset=0,lastGear=false,cooldown=0;
 function decode(id){
  if(buffers[id])return Promise.resolve(buffers[id]);
  if(!pending[id]){
   const s=atob(trailClips[id]),bytes=new Uint8Array(s.length);
   for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
   pending[id]=audio.decodeAudioData(bytes.buffer).then(b=>{
    if(id===track||!['cowboy','desert'].includes(id))buffers[id]=b;
    return b
   }).catch(err=>console.warn('Audio unavailable',id,err)).finally(()=>delete pending[id])
  }
  return pending[id]
 }
 function play(id,level=.3,rate=1,wait=0){
  if(!audio||!fx||!save.audio||state!=='driving'||!buffers[id])return;
  const node=audio.createBufferSource(),g=audio.createGain();
  node.buffer=buffers[id];node.playbackRate.value=rate;g.gain.value=level;
  node.connect(g).connect(fx);node.start(audio.currentTime+wait)
 }
 function startRun(i){
  if(!audio)return;
  if(!mix){
   mix=audio.createGain();mix.gain.value=0;mix.connect(audio.destination);
   fx=audio.createGain();fx.connect(audio.destination);
   for(const id in trailClips)if(id!=='cowboy'&&id!=='desert')decode(id)
  }
  lastGate=lastReset=cooldown=0;lastGear=false;
  const id=i%2?'desert':'cowboy';
  if(track===id&&(music||pending[id]))return;
  if(music){music.stop();music.disconnect();music=null}
  delete buffers[track];track=id;
  decode(id).then(b=>{
   if(!b||track!==id||music)return;
   music=audio.createBufferSource();music.buffer=b;music.loop=true;
   music.connect(mix);music.start()
  })
 }
 function update(){
  if(!mix)return;
  const active=state==='driving'&&save.audio,t=audio.currentTime;
  mix.gain.setTargetAtTime(active&&save.music?.31:0,t,.15);
  fx.gain.setTargetAtTime(save.audio&&(state==='driving'||state==='end')?1:0,t,.035);
  if(state!=='driving')return;
  if(lastGear!==r.low)play('shift',.36,r.low?.84:1.08);
  if(lastReset!==r.resets)play('grit',.4,.72);
  if(lastGate!==r.next&&!r.done){
   play('gate',.23,1+r.next*.024);
   if(r.centered)play('gate',.18,1.5,.115)
  }
  if(t>cooldown&&(r.impact>.54||r.scrape>.02)&&Math.abs(r.v)>.65){
   play(r.scrape>.02?'grit':'bump',.29,.8+.18*Math.random());cooldown=t+.46
  }
  lastGate=r.next;lastGear=r.low;lastReset=r.resets
 }
 return {startRun,play,update,get track(){return track},get ready(){return Object.keys(buffers)},get gain(){return mix?.gain.value}}
})();
