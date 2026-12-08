import {dismount} from './dragons.mjs';
import {defaultTerrain,setTerrain,movementCost,width,height} from './terrain.mjs';
// Original sandbox layouts, not copies of Dark Deity chapter maps.
const legend={g:'grass',r:'road',b:'bridge',f:'forest',w:'water',x:'wall',h:'rough'};
const parse=rows=>rows.map(row=>[...row].map(t=>legend[t]));
export const maps={
 training:{name:'Training grounds',rows:Array.from({length:8},(_,y)=>Array.from({length:10},(_,x)=>defaultTerrain(x,y)))},
 river:{name:'River crossing',rows:parse(['gggggwgggggg','ggffgwgggggg','gggggwggffgg','rrrrrbrrrrrr','gggggwgggggg','gggggwgggggg','rrrrrbrrrrrr','gggggwgggggg'])},
 fortress:{name:'Fortress assault',rows:parse(['gggggggggggggg','gggggxxxxxxxxg','gggggxggggggxg','rrrrrrgrrrrgrr','gggggxggggggxg','gggggxggggggxg','rrrrrrgrrrrgrr','gggggxxxxxxxxg','gggggggggggggg'])},
 forest:{name:'Forest ambush',rows:parse(['ggffggffgg','ggffggffgg','ggggffgggg','rrrrrrrrrr','ggffggffgg','ggggffgggg','rrrrrrrrrr','ggffggffgg','ggggffgggg'])},
 pass:{name:'Mountain pass',rows:parse(['gggxxxxgggg','gggxxgggggg','ggghhgggggg','rrrrrrrrrrr','ggghhxxgggg','gggggxxgggg','rrrrrrrrrrr','gggxxxxgggg'])}
};
export function exitTiles(s){const x=width(s)-1;return Array.from({length:height(s)},(_,y)=>({x,y})).filter(t=>Number.isFinite(movementCost(s,t.x,t.y))).filter((t,i,a)=>i===Math.floor(a.length/3)||i===Math.floor(2*a.length/3));}
export function selectMap(p,id){
 if(p.started||!Object.hasOwn(maps,id))return false;
 const s=p.state; s.units=s.units.filter(u=>u.team!=='neutral'&&!u.aspectExtra);for(const u of s.units){if(u.aspectBase||u.structureBase){const base=u.aspectBase??u.structureBase;for(const k of Object.keys(u))delete u[k];Object.assign(u,base);}}if(s.deployment){delete s.deployment;for(const u of s.units.filter(v=>v.team==='ally'))u.deployed=true;}delete s.waygates;delete s.environmentalHazards;delete s.environmentalTick;delete s.mirrorArmy;delete s.protectedAssets;delete s.assetTick;delete s.speedBonus;const rows=maps[id].rows,probe={terrain:rows},w=width(probe),h=height(probe);
 const slots=(side)=>Array.from({length:h},(_,y)=>Array.from({length:3},(_,i)=>({x:side==='ally'?i:w-1-i,y}))).flat().filter(t=>Number.isFinite(movementCost(probe,t.x,t.y))).sort((a,b)=>Math.abs(a.y-(h-1)/2)-Math.abs(b.y-(h-1)/2)||a.x-b.x||a.y-b.y);
 const allies=slots('ally'),enemies=slots('enemy'),a=s.units.filter(u=>u.team==='ally'),e=s.units.filter(u=>u.team==='enemy');
 if(allies.length<a.length||enemies.length<e.length)return false;
 for(const u of a)dismount(u);
 for(const u of e){if(u.tacticalBase){for(const [k,v] of Object.entries(u.tacticalBase))if(v===undefined)delete u[k];else u[k]=v;delete u.tacticalBase;}delete u.size;delete u.dragon;delete u.pendingBreath;delete u.breathReady;}
 const positions=s.units.map(u=>({u,x:u.x,y:u.y}));
 a.forEach((u,i)=>Object.assign(u,allies[i]));e.forEach((u,i)=>Object.assign(u,enemies[i]));
 if(!setTerrain(s,rows)){for(const {u,x,y} of positions)Object.assign(u,{x,y});return false;}
 for(const u of e){u.aiHome={x:u.x,y:u.y};u.alerted=false;}
 for(const u of e){if(u.draconianBase){Object.assign(u,u.draconianBase);delete u.draconianBase;}delete u.draconian;delete u.deathThroeTriggered;delete u.flying;}delete s.tacticalZones;delete s.tacticalTick;delete s.extensions;delete s.hazards;delete s.hazardTick;delete s.encounterId;delete s.events;delete s.reinforcements;delete s.waves;for(const u of e){delete u.bonds;delete u.bondedIds;delete u.supportHeal;delete u.crystalLink;delete u.passiveSegment;delete u.bossActions;delete u.noCritical;delete u.bossBreathPatterns;delete u.bossBreathFraction;delete u.sharedHealth;delete u.sharedHealthInitialized;delete u.escapeTiles;delete u.interceptRunner;delete u.aiGroup;u.aiMode='advance';}if(s.objective?.kind==='activate-any'||s.objective?.kind==='intercept-waves'||s.objective?.kind==='intercept'||s.objective?.kind==='boss'||s.objective?.kind==='destroy'||s.objective?.kind==='protect-assets'||s.objective?.kind==='liberate'||s.objective?.kind==='reach-npc')s.objective={kind:'rout'};s.objects=id==='fortress'?[{id:'gate',kind:'door',x:5,y:3},{id:'chest',kind:'chest',x:8,y:4,reward:{kind:'item',id:'boost-1'}}]:id==='forest'?[{id:'chest',kind:'chest',x:6,y:1,reward:{kind:'token',tier:0,amount:1}}]:[];for(const u of e){delete u.drop;delete u.dropClaimed;}if(id!=='training'&&e.length)e[0].drop={kind:'token',tier:0,amount:1};s.mapId=id;if(s.objective?.kind?.startsWith('escape'))s.objective.tiles=exitTiles(s);return true;
}
