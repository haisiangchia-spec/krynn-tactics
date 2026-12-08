import {active,objectiveOutcome} from './objectives.mjs';
import {distance} from './engine.mjs';
export function recruits(s,u){if(!u||!s.units.includes(u)||u.team!=='ally'||!active(u)||u.done||s.phase!=='player'||objectiveOutcome(s))return [];return s.units.filter(v=>v.team==='neutral'&&v.recruitable&&active(v)&&distance(u,v)===1&&(!v.recruiters||v.recruiters.includes(u.id)));}
export function recruit(p,u,id){if(!p.started)return false;const v=recruits(p.state,u).find(v=>v.id===id);if(!v||p.army.some(a=>a.id===id))return false;v.team='ally';v.recruitable=false;v.deployed=true;v.done=true;v.inventory??=[null,null,null,null];p.army.push(v);u.done=true;p.state.log.push(v.name+' joined the army.');return true;}
