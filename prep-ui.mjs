import {encounters,selectEncounter} from './encounters.mjs';
import {maps,selectMap,exitTiles} from './maps.mjs';
import {height,movementCost,terrainAt} from './terrain.mjs';
import {difficulties,setDifficulty,settings} from './difficulty.mjs';
import {personalSkills,selectPersonal} from './personal.mjs';
import {saveCheckpoint,loadCheckpoint} from './save.mjs';
import {stock,purchase,sell} from './shop.mjs';
import {renderInventory} from './inventory-ui.mjs';
import {aspects,equipAspect} from './aspects.mjs';
import {createPreparation,roster,train,choosePromotion,buyUpgrade,deployAt,launch,setLinearLevels} from './preparation.mjs';
import {promotionOptions,promote,classWeapon,growthKeys} from './engine.mjs';
import {referenceWeapon,family} from './weapons.mjs';
import {paths,H} from './battle.mjs';
export async function mountPreparation(root,onLaunch,existing=null){
 root.textContent='Loading army data…';
 let classes;try{const response=await fetch(new URL('./rules.json',import.meta.url));if(!response.ok)throw Error('HTTP '+response.status);classes=(await response.json()).classes;}catch(e){root.textContent='Unable to load army data: '+e.message;return;}
 if(root.hidden)return;
 let p=existing||createPreparation(classes);let saveStatus='',u=roster(p)[0],candidate=null,tab='classes';
 const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn,disabled=false)=>{const b=element('button',text);b.disabled=disabled;b.onclick=fn;return b;};
 const statLabels=['HP','STR','MAG','DEF','FOR','DEX','MAS','SPD','LCK'];
 function render(){
 root.replaceChildren();const saves=element('div',null,'prep-controls');saves.append(button('Save checkpoint',()=>{try{saveCheckpoint(p);saveStatus='Checkpoint saved on this browser.'}catch(e){saveStatus=e.message}render()}),button('Load checkpoint',()=>{try{const loaded=loadCheckpoint();if(loaded){p=loaded;u=roster(p)[0];candidate=null;saveStatus='Checkpoint loaded.'}else saveStatus='No checkpoint found.'}catch(e){saveStatus=e.message}render()}),element('span',saveStatus,'note'));root.append(saves);root.append(element('h2','Army preparation'),element('p','Training sandbox · Choose your army, class paths and equipment before deployment.','note'));
 const difficulty=element('div',null,'prep-controls');difficulty.append(element('span','Difficulty'));for(const [id,d] of Object.entries(difficulties)){const choice=button(d.name,()=>{setDifficulty(p,id);render()});choice.setAttribute('aria-pressed',String((p.state.difficulty?.id??'hero')===id));difficulty.append(choice);}const d=settings(p.state);difficulty.append(element('span','Enemies '+d.enemy+'% · XP '+d.xp+'% · Gold '+d.gold+'% (sandbox values)','note'));root.append(difficulty);const linear=button(p.state.linearLevels?'Linear Levels: On':'Linear Levels: Off',()=>{setLinearLevels(p,!p.state.linearLevels);render()});linear.setAttribute('aria-pressed',String(!!p.state.linearLevels));difficulty.append(linear);
 const mapPicker=element('div',null,'prep-controls');mapPicker.append(element('span','Battlefield'));for(const [id,m] of Object.entries(maps)){const choice=button(m.name+' · '+m.rows[0].length+'×'+m.rows.length,()=>{selectMap(p,id);render()});choice.setAttribute('aria-pressed',String((p.state.mapId??'training')===id));mapPicker.append(choice);}root.append(mapPicker);
 const mission=element('div',null,'prep-controls');mission.append(element('span','Training objective'));const objectives=[['rout','Rout'],['defend','Defend 7 turns'],['timed-rout','Timed rout 9 turns'],['boss','Defeat Guard'],['quota','Defeat 3 enemies'],['escape-one','Reach exit'],['escape-all','Evacuate army']];for(const [kind,name] of objectives){const btn=button(name,()=>{if(p.state.encounterId)selectMap(p,p.state.mapId);p.state.objective={kind,...(kind==='defend'?{turns:7}:kind==='timed-rout'?{turns:9}:kind==='boss'?{ids:['e1']}:kind==='quota'?{count:3}:kind.startsWith('escape')?{tiles:exitTiles(p.state)}:{})};render()});btn.setAttribute('aria-pressed',String((p.state.objective?.kind??'rout')===kind));mission.append(btn);}root.append(mission);const specials=element('div',null,'prep-controls');specials.append(element('span','Scripted encounters'));for(const [id,e] of Object.entries(encounters)){const choice=button(e.name,()=>{selectEncounter(p,id);render()});choice.setAttribute('aria-pressed',String(p.state.encounterId===id));specials.append(choice);}root.append(specials);
 const layout=element('div',null,'prep-layout'),left=element('div',null,'prep-roster'),right=element('div',null,'prep-detail');layout.append(left,right);root.append(layout);
 for(const v of roster(p)){const row=button(v.name+' · '+v.className+' · Lv '+v.level,()=>{u=v;candidate=null;render()});row.className='roster-row'+(v===u?' active':'');row.setAttribute('aria-pressed',String(v===u));left.append(row);}
 right.append(element('h2',u.name+' — '+u.className),element('p','Level '+u.level+' · XP '+(u.xp||0)+'/100 · Tier '+u.tier+' · '+u.armor+' · MOV '+u.mov));
 const stats=element('div',null,'prep-stats');growthKeys.forEach((key,i)=>stats.append(element('span',statLabels[i]+' '+u[key])));right.append(stats);
 const controls=element('div',null,'prep-controls');controls.append(button('Train +1 level',()=>{train(p,u,classes);render()},u.level>=50||promotionOptions(u,classes).length>0),button('Train to next milestone',()=>{while(train(p,u,classes)){}render()},u.level>=50||promotionOptions(u,classes).length>0));right.append(controls);
 const tabs=element('div',null,'prep-controls');for(const [key,name] of [['classes','Classes'],['weapons','Weapons'],['aspects','Inventory'],['shop','Shop'],['deploy','Deployment']]){const b=button(name,()=>{tab=key;render()});b.setAttribute('aria-pressed',String(tab===key));tabs.append(b);}right.append(tabs);
 if(tab==='classes'){
 const personalLabel=element('label','Personal template (sandbox only; affects future growth)');const ps=element('select');for(const entry of [{id:'',description:'None'},...personalSkills]){const opt=element('option',entry.id?entry.id+' — '+entry.description:entry.description);opt.value=entry.id;opt.disabled=entry.status==='pending';ps.append(opt);}ps.value=u.personalSkill||'';ps.onchange=()=>{selectPersonal(u,ps.value);render()};personalLabel.append(ps);right.append(personalLabel);
 const skills=classes.flatMap(c=>c.skills||[]);right.append(element('h3','Retained passives'));for(const id of u.skills)right.append(element('p',id+' — '+(skills.find(s=>s.id===id)?.description||''),'note'));if(!u.skills.length)right.append(element('p','No promoted-class passives yet.','note'));
 const options=promotionOptions(u,classes);right.append(element('h3','Promotion'));if(!options.length)right.append(element('p',u.tier===3?'Final class tier reached.':'Available at level '+(u.tier===1?10:30)+'.'));
 const cards=element('div',null,'prep-options');for(const c of options){const b=button(c.name,()=>{candidate=c.id;render()});b.setAttribute('aria-pressed',String(candidate===c.id));cards.append(b);}right.append(cards);
 const c=options.find(c=>c.id===candidate);if(c){const next=promote(u,c.id,classes);right.append(element('h3',c.name+' preview'),element('p','Armour '+u.armor+' → '+next.armor+' · MOV '+u.mov+' → '+next.mov+' · HP '+u.maxHP+' → '+next.maxHP));const growth=element('div',null,'prep-stats');statLabels.forEach((label,i)=>growth.append(element('span',label+' '+(u.growth[i]+(u.personalGrowth?.[i]||0))+'% → '+(next.growth[i]+(u.personalGrowth?.[i]||0))+'%')));right.append(growth);for(const s of c.skills||[])right.append(element('p',s.id+' — '+s.description));right.append(button('Confirm promotion',()=>{choosePromotion(p,u,c.id,classes);candidate=null;render()}));}
 }else if(tab==='weapons'){
 right.append(element('h3','Weapon tokens'),element('p',p.tokens.map((n,i)=>'Tier '+(i+1)+': '+n).join(' · ')));
 const fmt=w=>w?'PWR '+w.power+' · ACC '+w.hit+' · CRT '+w.crit+' · WT '+w.weight:'Unavailable';
 for(let i=0;i<4;i++){const stage=u.upgrades[i],w=referenceWeapon(u,i),next=referenceWeapon(u,i,stage+1),block=element('div',null,'prep-weapon');block.append(element('h3',paths[i]+' · '+family(u,i)+' · Stage '+(stage+1)+'/8'),element('p',fmt(w)),element('p',next?'Next: '+fmt(next):'Maximum stage','note'));block.append(button('Upgrade · Tier '+(Math.floor(stage/2)+1)+' token',()=>{buyUpgrade(p,u,i);render()},!next||!p.tokens[Math.floor(stage/2)]));right.append(block);}
 }else if(tab==='shop'){
 right.append(element('h3','Shop · '+p.gold+' gold'),element('p','Sandbox prices; relics cannot be sold.','note'));for(const item of stock){const row=element('div',null,'prep-weapon');row.append(element('p',item.name+' · '+item.price+' gold'),button('Buy',()=>{purchase(p,item.id);render()},p.gold<item.price));right.append(row);}right.append(element('h3','Sell from convoy'));for(const [index,id] of p.convoy.entries()){const item=stock.find(i=>i.id===id);if(item)right.append(button('Sell '+item.name+' · '+Math.floor(item.price/2)+' gold',()=>{sell(p,index);render()}));}
 }else if(tab==='aspects'){
 renderInventory(right,p,u,render);
 }else{
 const b=button(u.deployed?'Bench '+u.name:'Deploy '+u.name,()=>{u.deployed=!u.deployed;render()});right.append(b,element('p','Select a starting tile to move or swap your selected unit.','note'));const map=element('div',null,'prep-map');for(let y=0;y<height(p.state);y++)for(let x=0;x<3;x++){const v=roster(p).find(a=>a.x===x&&a.y===y);const tile=button(v?v.name[0]+(v.deployed?'':'×'):'·',()=>{deployAt(p,u,x,y);render()},!Number.isFinite(movementCost(p.state,x,y)));tile.classList.add('tile',terrainAt(p.state,x,y));tile.setAttribute('aria-label',(v?v.name:'Empty')+' at '+(x+1)+','+(y+1));tile.setAttribute('aria-pressed',String(v===u));map.append(tile);}right.append(map);
 }
 const deployed=roster(p).filter(v=>v.deployed).length;const footer=element('div',null,'prep-controls');footer.append(element('span',deployed+' / '+roster(p).length+' units deployed'),button('Begin battle',()=>{const state=launch(p);if(state)onLaunch(state,p)},!deployed||roster(p).some(v=>promotionOptions(v,classes).length)));root.append(footer);
 }
 render();
}
