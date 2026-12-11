// Experimental objective layouts only; never imported by the playable campaign.
import {width,height,movementCost} from './terrain.mjs';
import {footprint} from './engine.mjs';
import {exitTiles} from './maps.mjs';
export function relocateObjectives(s,variant){
 const chapter=s.campaignChapter;
 if(variant==='exit-only'||variant==='relocated'||variant==='mid-exit'){
  for(const e of s.events??[])for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind.startsWith('escape'))a.objective.tiles=exitTiles(s);
 }
 if(!['relocated','mid','mid-exit'].includes(variant))return;
 const x=Math.floor(width(s)*(variant==='relocated'?.66:.44)),h=height(s);
 const free=(x,y,ignore=[])=>Number.isFinite(movementCost(s,x,y))&&!s.units.some(u=>u.hp>0&&!ignore.includes(u)&&footprint(u).some(t=>t.x===x&&t.y===y))&&!(s.objects??[]).some(o=>!ignore.includes(o)&&o.x===x&&o.y===y);
 const candidates=y=>Array.from({length:h},(_,i)=>i).sort((a,b)=>Math.abs(a-y)-Math.abs(b-y)||a-b);
 if(chapter===14){
  const relic=s.objects.find(o=>o.id==='relic');
  const y=candidates(3).find(y=>free(x,y,[relic])&&free(x-1,y,[relic]));
  if(y===undefined)throw Error('No legal relic position');
  Object.assign(relic,{x,y});
 }else if(chapter===17||chapter===18){
  const npcs=s.units.filter(u=>u.team==='neutral'&&u.protectedNpc);
  for(const [i,u] of npcs.entries()){
   const cell=s.objects?.find(o=>o.id==='cell-'+i);
   const ignore=[u,cell];
   const y=candidates(npcs.length===1?Math.floor(h/2):i?Math.floor(h*.75):Math.floor(h*.25)).find(y=>free(x,y,ignore)&&free(x-1,y,ignore));
   if(y===undefined)throw Error('No legal rescue position');
   Object.assign(u,{x,y});if(cell)Object.assign(cell,{x:x-1,y});
  }
 }
}
