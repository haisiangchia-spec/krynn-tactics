// Original terrain designs inspired by chapter tactical roles; not copied maps.
// Preserve authored script anchors and connected lanes while expanding the battlefield.
import {footprint} from './engine.mjs';
import {movementCost} from './terrain.mjs';
export const battlefieldSpecs=[
  {
    "chapter": 1,
    "name": "Palanthas road",
    "width": 12,
    "height": 8,
    "style": "road"
  },
  {
    "chapter": 2,
    "name": "Refugee ford",
    "width": 14,
    "height": 9,
    "style": "river"
  },
  {
    "chapter": 3,
    "name": "Vingaard woodland",
    "width": 14,
    "height": 9,
    "style": "forest"
  },
  {
    "chapter": 4,
    "name": "Tower prison",
    "width": 14,
    "height": 10,
    "style": "keep"
  },
  {
    "chapter": 5,
    "name": "Nevermind chambers",
    "width": 14,
    "height": 10,
    "style": "halls"
  },
  {
    "chapter": 6,
    "name": "Ergoth garrison",
    "width": 16,
    "height": 10,
    "style": "keep"
  },
  {
    "chapter": 7,
    "name": "Aqueduct crossing",
    "width": 16,
    "height": 10,
    "style": "river"
  },
  {
    "chapter": 8,
    "name": "Qualinesti frontier",
    "width": 16,
    "height": 11,
    "style": "forest"
  },
  {
    "chapter": 9,
    "name": "Kharolis redoubt",
    "width": 16,
    "height": 12,
    "style": "mountain"
  },
  {
    "chapter": 10,
    "name": "Thorbardin gate",
    "width": 16,
    "height": 11,
    "style": "halls"
  },
  {
    "chapter": 11,
    "name": "Dwarven deep roads",
    "width": 18,
    "height": 12,
    "style": "halls"
  },
  {
    "chapter": 12,
    "name": "Minotaur vessel",
    "width": 16,
    "height": 10,
    "style": "ship"
  },
  {
    "chapter": 13,
    "name": "Goodlund coast",
    "width": 16,
    "height": 11,
    "style": "coast"
  },
  {
    "chapter": 14,
    "name": "Istarian ruins",
    "width": 18,
    "height": 12,
    "style": "ruins"
  },
  {
    "chapter": 15,
    "name": "Wayreth trial",
    "width": 16,
    "height": 12,
    "style": "arena"
  },
  {
    "chapter": 16,
    "name": "Forbidden sanctuary",
    "width": 14,
    "height": 10,
    "style": "arena"
  },
  {
    "chapter": 17,
    "name": "Silvanesti prison",
    "width": 18,
    "height": 12,
    "style": "keep"
  },
  {
    "chapter": 18,
    "name": "Silvanesti woodland",
    "width": 18,
    "height": 12,
    "style": "forest"
  },
  {
    "chapter": 19,
    "name": "Khalkist crossing",
    "width": 18,
    "height": 12,
    "style": "river"
  },
  {
    "chapter": 20,
    "name": "Covenant sanctuary",
    "width": 18,
    "height": 12,
    "style": "halls"
  },
  {
    "chapter": 21,
    "name": "Dragonarmy eyrie",
    "width": 18,
    "height": 12,
    "style": "mountain"
  },
  {
    "chapter": 22,
    "name": "Sanction crossings",
    "width": 18,
    "height": 12,
    "style": "river"
  },
  {
    "chapter": 23,
    "name": "Sanction temples",
    "width": 18,
    "height": 12,
    "style": "ruins"
  },
  {
    "chapter": 24,
    "name": "Solamnic gatehouse",
    "width": 18,
    "height": 12,
    "style": "keep"
  },
  {
    "chapter": 25,
    "name": "Frontier fortress",
    "width": 18,
    "height": 12,
    "style": "keep"
  },
  {
    "chapter": 26,
    "name": "Siege lines",
    "width": 20,
    "height": 13,
    "style": "ruins"
  },
  {
    "chapter": 27,
    "name": "Skyward approach",
    "width": 20,
    "height": 12,
    "style": "mountain"
  },
  {
    "chapter": 28,
    "name": "Command citadel",
    "width": 20,
    "height": 14,
    "style": "halls"
  }
];
export function campaignTerrain(s,n){
 const spec=battlefieldSpecs[n-1];if(!spec)return false;
 const {width:w,height:h,style}=spec;
 const old=s.terrain??[],rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
  if(x<3||x===w-1||y===3||y===6||y===h-2)return 'road';
  const hash=(x*19+y*31+n*13+x*y*7)%17;
  if(style==='river'&&(x===5||n>=19&&x===w-5))return 'water';
  if(style==='ship'&&(y===0||y===h-1)&&x>3&&x<w-2)return 'water';
  if(style==='coast'&&y>h-4&&x>5&&x<w-2)return 'water';
  if(['keep','halls','ruins'].includes(style)&&x>3&&x<w-2&&hash<3)return 'wall';
  if(style==='mountain'&&hash<3)return 'wall';
  if(style==='forest'&&hash<7)return 'forest';
  if(['mountain','coast','ruins'].includes(style)&&hash<8)return 'rough';
  if(style==='road'&&hash<4)return 'forest';
  return 'grass';
 }));
 // Protect scripted anchors, objects, wave arrivals and exit destinations.
 const anchors=[...s.units.flatMap(u=>footprint(u)),...(s.objects??[]),...(s.waygates??[]).flatMap(g=>g.ends),...(s.objective?.tiles??[]),...(s.protectedAssets??[]).flatMap(a=>a.tiles??[]),...(s.waves??[]).flatMap(v=>[...v.units.flatMap(u=>footprint(u)),...(v.fallbackTiles??[])]),...(s.reinforcements??[]).flatMap(v=>[...footprint(v.unit),...(v.fallbackTiles??[])]),...(s.events??[]).flatMap(e=>e.actions.flatMap(a=>a.objective?.tiles??[]))];
 for(const t of anchors){if(rows[t.y]?.[t.x]===undefined)throw Error('Chapter '+n+' invalid scripted anchor '+t.x+','+t.y);rows[t.y][t.x]='grass';}
 // Make all authored anchors reachable from one of the east-west lanes.
 for(const t of anchors){const lane=Math.abs(t.y-3)<=Math.abs(t.y-6)?3:6;for(let y=Math.min(t.y,lane);y<=Math.max(t.y,lane);y++)if(rows[y][t.x]==='wall'||rows[y][t.x]==='water')rows[y][t.x]='road';}
 s.terrain=rows;s.battlefieldName=spec.name;
 return true;
}
