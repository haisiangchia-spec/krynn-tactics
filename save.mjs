// Local browser checkpoint. Rehydrate shared roster references after JSON parsing.
export const SAVE_KEY='krynn-tactics-sandbox-v1';
export function encodeSave(p){
 if(p.started)throw Error('Save only during army preparation');
 return JSON.stringify({version:1,preparation:p});
}
export function decodeSave(raw){
 const data=JSON.parse(raw),p=data.preparation;
 if(data.version!==1||!p||p.started!==false||!Array.isArray(p.army)||!Array.isArray(p.state?.units)||!Array.isArray(p.convoy)||!Array.isArray(p.tokens)||p.tokens.length!==4||!p.tokens.every(n=>Number.isInteger(n)&&n>=0)||!Number.isFinite(p.gold)||p.gold<0)throw Error('Invalid or unsupported checkpoint');
 const ids=new Set(p.army.map(u=>u.id));
 if(ids.size!==p.army.length||p.army.some(u=>u.team!=='ally'||!Array.isArray(u.inventory)||u.inventory.length!==4||!Number.isFinite(u.hp)||!Number.isFinite(u.maxHP)||u.hp<0||u.hp>u.maxHP)||p.state.units.filter(u=>u.team==='ally').length!==ids.size||p.state.units.some(u=>u.team==='ally'&&!ids.has(u.id)))throw Error('Invalid saved army');
 p.state.units=p.state.units.map(u=>u.team==='ally'?p.army.find(v=>v.id===u.id):u);
 return p;
}
export function saveCheckpoint(p,storage=localStorage){storage.setItem(SAVE_KEY,encodeSave(p));}
export function loadCheckpoint(storage=localStorage){const raw=storage.getItem(SAVE_KEY);return raw===null?null:decodeSave(raw);}

 // Independent automatic recovery; never overwrite the player's manual checkpoint.
export const RECOVERY_KEY='krynn-tactics-recovery-v1';
export function saveRecovery(p,storage=localStorage){
 if(!p.state?.campaignChapter)return false;
 const raw=encodeSave(p);
 decodeSave(raw);
 storage.setItem(RECOVERY_KEY,raw);
 return true;
}
export function loadRecovery(storage=localStorage){
 const raw=storage.getItem(RECOVERY_KEY);
 if(raw===null)return null;
 const p=decodeSave(raw);
 if(!Number.isInteger(p.state.campaignChapter)||p.state.campaignChapter<1||p.state.campaignChapter>28)throw Error('Invalid campaign recovery checkpoint');
 return p;
}
export function retrySnapshot(p){return decodeSave(encodeSave(p));}

export const COMPLETION_KEY='krynn-tactics-completion-v1';
export function saveCompletion(report,storage=localStorage){
 if(report?.version!==1||report.completed!==true||report.chapter!==28)throw Error('Invalid campaign completion');
 storage.setItem(COMPLETION_KEY,JSON.stringify(report));
}
export function loadCompletion(storage=localStorage){
 const raw=storage.getItem(COMPLETION_KEY);if(raw===null)return null;
 const report=JSON.parse(raw);
 if(report?.version!==1||report.completed!==true||report.chapter!==28||!Array.isArray(report.companions)||!Array.isArray(report.bonds))throw Error('Invalid campaign completion');
 return report;
}
