// Experimental objective layouts only; never imported by the playable campaign.
import {width,height,movementCost} from './terrain.mjs';
import {footprint} from './engine.mjs';
import {exitTiles} from './maps.mjs';
export function relocateObjectives(s,variant){
 const chapter=s.campaignChapter;
 if(chapter===17&&['release-protection','release-protection-hardy','release-protection-hardy-far'].includes(variant)){
  if(variant!=='release-protection')for(const u of s.units.filter(u=>u.team==='neutral'&&u.protectedNpc)){u.maxHP=Math.round(u.maxHP*1.5);u.hp=u.maxHP;u.def+=5;u.for+=5;}
  // Preserve mandatory survival of both captives until both cells have opened.
  for(const e of s.events??[])if(e.trigger.kind==='all-opened')for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind==='escape-one'){
   delete a.objective.protect;
   const x=variant==='release-protection-hardy-far'?14:12;
   a.objective.tiles=[{x,y:3},{x,y:6}];
  }
  return;
 }
 if(variant==='exit-only'||variant==='relocated'||variant==='mid-exit'||variant==='midfar-exit'||variant==='midnear-exit'){
  for(const e of s.events??[])for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind.startsWith('escape'))a.objective.tiles=exitTiles(s);
 }
 if(chapter===17&&['protected','protected-midexit','protected-lateexit','protected-exit12','protected-exit13'].includes(variant)){
  // Test increased prisoner resilience without changing the rescue objective.
  for(const u of s.units.filter(u=>u.team==='neutral'&&u.protectedNpc)){u.maxHP=Math.round(u.maxHP*1.5);u.hp=u.maxHP;u.def+=5;u.for+=5;}
  if(variant!=='protected')for(const e of s.events??[])for(const a of e.actions??[])if(a.kind==='objective'&&a.objective.kind.startsWith('escape'))a.objective.tiles=[{x:(variant==='protected-exit12'?12:variant==='protected-exit13'?13:Math.floor(width(s)*(variant==='protected-lateexit'?.78:.66))),y:3},{x:(variant==='protected-exit12'?12:variant==='protected-exit13'?13:Math.floor(width(s)*(variant==='protected-lateexit'?.78:.66))),y:6}];
  return;
 }
 if(chapter===26&&['rear-boss','rear-boss-waves'].includes(variant)){
  const boss=s.units.find(u=>u.id===s.objective.ids[0]);const x=width(s)-2;
  const y=Array.from({length:height(s)},(_,i)=>i).sort((a,b)=>Math.abs(a-6)-Math.abs(b-6)).find(y=>Number.isFinite(movementCost(s,x,y))&&!s.units.some(u=>u!==boss&&u.hp>0&&footprint(u).some(t=>t.x===x&&t.y===y)));
  if(y===undefined)throw Error('No rear boss tile');Object.assign(boss,{x,y,aiHome:{x,y}});
  if(variant==='rear-boss-waves')for(const w of s.waves??[]){const source=w.units.slice();w.units=Array.from({length:6},(_,i)=>({...structuredClone(source[i%source.length]),x:width(s)-1,y:1+i*2}));w.fallbackTiles=Array.from({length:height(s)},(_,y)=>({x:width(s)-1,y}));}
  return;
 }
 if(!['relocated','mid','mid-exit','midfar-exit','midnear-exit'].includes(variant))return;
 const x=Math.floor(width(s)*(variant==='relocated'?.66:variant==='midfar-exit'?.55:variant==='midnear-exit'?.50:.44)),h=height(s);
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
