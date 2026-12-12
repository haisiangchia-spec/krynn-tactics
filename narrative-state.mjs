import {choiceDefinitions} from './campaign-choices.mjs';
import {setBond} from './bonds.mjs';
export const trustKeys=['solamnic','divine','arcane','freePeoples','metallic','dragonarmy'];
export const worldKeys=['dragonarmyStrength','dragonarmyCohesion','coalitionStrength','intelligence'];
export const coreIds=['f','r','w','c','b','q'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createNarrativeState(){
 return {trust:Object.fromEntries(trustKeys.map(k=>[k,0])),world:Object.fromEntries(worldKeys.map(k=>[k,50])),convictions:Object.fromEntries(coreIds.map(k=>[k,0])),bonds:{},choices:{},pending:[],applied:[],facts:{}};
}
export function narrativeState(p){return p.narrative??=createNarrativeState();}
export function rankFromScore(v){return v>=75?'A':v>=50?'B':v>=25?'C':'none';}
export function applyEffect(n,e){
 const target=e.kind==='trust'?n.trust:e.kind==='world'?n.world:e.kind==='conviction'?n.convictions:e.kind==='bond'?n.bonds:null;
 if(!target||e.kind!=='bond'&&!Object.hasOwn(target,e.id)||!Number.isFinite(e.delta))throw Error('Invalid narrative effect '+JSON.stringify(e));
 target[e.id]=clamp((target[e.id]??0)+e.delta,e.kind==='world'?0:-100,100);
}
export function resolveDue(n,chapter){
 const due=n.pending.filter(e=>e.chapter<=chapter).sort((a,b)=>a.chapter-b.chapter);
 for(const e of due){if(n.applied.includes(e.key))continue;applyEffect(n,e);n.applied.push(e.key);}
 n.pending=n.pending.filter(e=>e.chapter>chapter);
 return due.length;
}
export function recordChoice(n,chapter,flag){
 const opt=choiceDefinitions.find(c=>c.chapter===chapter)?.options.find(o=>o.flag===flag);
 if(!opt||Object.hasOwn(n.choices,chapter))return false;
 n.choices[chapter]=flag;
 opt.effects.forEach((e,i)=>n.pending.push({...e,key:chapter+':'+flag+':'+i}));
 resolveDue(n,chapter);return true;
}
export function syncNarrative(p){
 const n=narrativeState(p);
 for(const u of p.army)if(u.campaignProtagonist)u.conviction=n.convictions[u.id]??0;
 for(let i=0;i<p.army.length;i++)for(let j=i+1;j<p.army.length;j++){
  const a=p.army[i],b=p.army[j];if(!a.campaignProtagonist||!b.campaignProtagonist)continue;
  setBond(a,b,rankFromScore(n.bonds[[a.id,b.id].sort().join('-')]??0));
 }
 p.campaignChoices={...n.choices};
}
export function enterNarrativeChapter(p,chapter){const n=narrativeState(p);resolveDue(n,chapter);syncNarrative(p);return n;}
export function chooseNarrative(p,flag){
 const chapter=p.state.campaignChapter;if(!chapter||p.started)return false;
 if(!recordChoice(narrativeState(p),chapter,flag))return false;syncNarrative(p);return true;
}

 // Require an explicit choice; no hidden default or retroactive changes.
export function narrativeDecisionError(p){
 const chapter=p.state?.campaignChapter;if(!chapter)return '';
 const def=choiceDefinitions.find(c=>c.chapter===chapter);
 if(!def)return 'Missing chapter decision definition.';
 return def.options.some(o=>o.flag===p.narrative?.choices?.[chapter])?'':'Record the chapter decision before beginning battle.';
}
