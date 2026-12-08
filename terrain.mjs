import {footprint} from './engine.mjs';
// Dark Deity-style movement obstacles; no intrinsic combat-stat bonuses.
// Exact movement costs of rough terrain are provisional.
export const terrainRules={grass:1,road:1,bridge:1,forest:2,rough:2,water:Infinity,wall:Infinity};
export const defaultTerrain=(x,y)=>x===5&&y!==3&&y!==6?'water':(x===2&&y<3||x===7&&y>4)?'forest':y===3||y===6?'road':'grass';
export function terrainAt(s,x,y){return s?.terrain?.[y]?.[x]??defaultTerrain(x,y);}
export const width=s=>s?.terrain?.[0]?.length??10;
export const height=s=>s?.terrain?.length??8;
export function movementCost(s,x,y){if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=width(s)||y>=height(s))return Infinity;if(s?.objects?.some(o=>o.kind==='door'&&!o.opened&&o.x===x&&o.y===y))return Infinity;return terrainRules[terrainAt(s,x,y)]??Infinity;}
export function setTerrain(s,rows){if(!Array.isArray(rows)||!rows.length||!Array.isArray(rows[0])||!rows[0].length||rows.some(r=>!Array.isArray(r)||r.length!==rows[0].length||r.some(t=>!Object.hasOwn(terrainRules,t))))return false;
 const map=rows.map(r=>[...r]);const probe={terrain:map};if(s.units.some(u=>u.hp>0&&!u.escaped&&footprint(u).some(t=>!Number.isFinite(movementCost(probe,t.x,t.y)))))return false;s.terrain=map;return true;}

// Flying units cross obstacles and occupied tiles, but must land on legal ground.
export function flightEnabled(s,u){return !!(s.extensions?.flight&&u.flying);}
export function traversalCost(s,u,x,y){if(!flightEnabled(s,u))return movementCost(s,x,y)+(s?.extensions?.tactics&&(s.tacticalZones??[]).some(z=>['grease','caltrops'].includes(z.id)&&z.expires>=s.turn&&z.tiles.some(t=>t.x===x&&t.y===y))?1:0);return Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<width(s)&&y<height(s)?1:Infinity;}

export function landingLegal(s,u,x,y){return footprint(u,x,y).every(t=>Number.isFinite(movementCost(s,t.x,t.y))&&!s.units.some(v=>v.id!==u.id&&v.hp>0&&!v.escaped&&footprint(v).some(p=>p.x===t.x&&p.y===t.y)));}
