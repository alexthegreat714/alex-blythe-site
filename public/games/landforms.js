'use strict';
// World-space joint bands, with a protected central strip on surveyed terrain.
function relief(c){
 const {a,n,m,i,data}=c,zone=data.zone||['slab','ravine','step','fin','dome','bowl'][i];
 const dist=new Float32Array(n*n).fill(1000);
 for(let k=0;k<=c.end;k+=2){
  const [x,z]=c.point(k),cx=Math.round(x)+m,cz=Math.round(z)+m;
  for(let j=-24;j<=24;j++)for(let u=-24;u<=24;u++){
   const l=cx+u+(cz+j)*n;
   dist[l]=Math.min(dist[l],(cx+u-m-x)**2+(cz+j-m-z)**2)
  }
 }
 const fade=q=>{q=clamp(q,0,1);return q*q*(3-2*q)};
 const [e,north]=data.center;
 const fin=['fin','frenchie','kenny'].includes(zone);
 const [width,amp,gap]=({
  fin:[5,10,33],frenchie:[4.7,12,31],kenny:[6,8,41],wash:[9,3,53],road:[12,1,74],
  sand:[12,2,61],slab:[8,4,46],rim:[8,2,54],step:[7,5,41],ravine:[6,7,34],
  dome:[21,12,74],bowl:[23,15,94]
 })[zone]||[9,4,46];
 for(let j=0;j<n;j++)for(let u=0;u<n;u++){
  let k=u+j*n,x=u-m+e,z=j-m-north,d=Math.sqrt(dist[k]);
  const edge=fade(Math.min(j,u,n-1-j,n-1-u)/30);
  if(d<2||!edge)continue;
  const along=.82*x-.5724*z,across=.5724*x+.82*z;
  const v=across+2.1*Math.sin(along*.036)+4.5*Math.sin(across*.07);
  const row=Math.round(v/gap),s=v-row*gap;
  const h=.5+.5*Math.cos(along*.049+row*8.13+1.32*Math.sin(.031*along));
  const radius=width*(.83+.25*h+.085*Math.cos(along*.42+row));
  let face=Math.max(0,1-(s/radius)**2);
  if(i>=4)face*=face;
  let height=amp*Math.pow(face,fin?.58:.85)*fade(h*1.31)*(.78+.22*Math.sin(row*1.31));
  if(zone==='step')height=Math.round(height*2)/2;
  if(zone==='bowl')height+=5.4*fade((d-4)/15);
  if(zone==='ravine')height+=3.75*fade((d-3)/10);
  if(zone==='dome')height-=3*fade((d-4)/11);
  if(!data.trip&&fin)height-=4*fade((d-2)/8)*fade((22-d)/9);
  a[k]+=edge*fade((d-2.2)/7)*height
 }
 // Keep relief() usable by the offline bake before the derived maps exist.
 if(typeof basinMaps!=='undefined')weatherBasin(c,dist,fade)
}
function weatherBasin(c,dist,fade){
 const {data,n,a}=c,half=(n+1)>>1;
 const key=[+!!data.trip,...data.center,n,data.branch||0].join(',');
 const tile=atob(basinMaps[key]);
 if(tile.length!==half*half*2)throw Error('Bad basin tile '+key);
 const drainage=new Uint8Array(n*n),talus=new Uint8Array(n*n);
 // Unpack only the current sector. Interpolate after splitting the two
 // nibbles so interpolation cannot carry between unrelated quantities.
 for(let j=0;j<n;j++)for(let u=0;u<n;u++){
  const k=j*n+u,b=2*((u>>1)+(j>>1)*half),r=b+2*(u&1),s=b+2*half*(j&1),t=s+r-b;
  const g=tile.charCodeAt(b+1),h=tile.charCodeAt(r+1),i=tile.charCodeAt(s+1),l=tile.charCodeAt(t+1);
  drainage[k]=((g>>4)+(h>>4)+(i>>4)+(l>>4))*4.25;
  talus[k]=((g&15)+(h&15)+(i&15)+(l&15))*4.25;
  // The distance field samples the line at two-metre intervals. Include
  // room for the wheel contact interpolation and the end of each sector.
  if(dist[k]<=64)continue;
  const mask=fade((Math.sqrt(dist[k])-8)/6)*fade(Math.min(j,u,n-1-j,n-1-u)/26);
  a[k]+=mask*(tile.charCodeAt(b)+tile.charCodeAt(r)+tile.charCodeAt(s)+tile.charCodeAt(t)-512)/384
 }
 c.drainage=drainage;c.talus=talus
}
function sectorLight(c,dst,dir){
 const {a,n}=c;
 for(let z=0,k=0;z<n;z+=2)for(let x=0;x<n;x+=2,k+=4){
  const h=a[x+z*n];let shade=0,horizon=0;
  for(const step of [3,7,14,25,47,81]){
   const i=Math.round(x+dir.x*step),j=Math.round(z+dir.z*step);
   if(i>=0&&j>=0&&i<n&&j<n)shade=Math.max(shade,(a[i+j*n]-h)/step-dir.y);
   if(step<=25&&x>=step&&z>=step&&x+step<n&&z+step<n){
    const q=x+z*n;
    horizon+=clamp((a[q-step]+a[q+step]+a[q+n*step]+a[q-n*step]-4*h)/step,0,2)
   }
  }
  dst[k]=242-horizon*14;dst[k+1]=29+9*horizon;dst[k+2]=255-231*clamp(shade*6,0,1);dst[k+3]=255
 }
}
