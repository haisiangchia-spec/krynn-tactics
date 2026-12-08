import {classLabel} from './theme.mjs';
// Presentation only: never mutates the battle or consumes combat RNG.
export async function playCombat(queue,dialog,{speed=1}={}){
 if(!queue.length||speed===0)return;
 let skip=false,fast=speed===2,finishDelay=null;
 const sleep=ms=>new Promise(resolve=>{if(skip){resolve();return;}const t=setTimeout(()=>{finishDelay=null;resolve()},fast?ms/2:ms);finishDelay=()=>{clearTimeout(t);finishDelay=null;resolve()};});
 const skipNow=()=>{skip=true;finishDelay?.()};
 const onCancel=e=>{e.preventDefault();skipNow()};
 const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e};
 dialog.replaceChildren();
 const head=node('div','combat-header'),title=node('h2','','Combat'),controls=node('div','combat-controls');
 const faster=node('button','','Speed ×'+(fast?2:1)),skipButton=node('button','','Skip');faster.onclick=()=>{fast=!fast;faster.textContent='Speed ×'+(fast?2:1);finishDelay?.()};skipButton.onclick=skipNow;controls.append(faster,skipButton);head.append(title,controls);dialog.append(head);
 const stage=node('div','combat-stage'),message=node('div','combat-message',''),effects=node('div','combat-effects','');message.setAttribute('aria-live','polite');dialog.append(stage,message,effects);
 dialog.addEventListener('cancel',onCancel);dialog.showModal();skipButton.focus();
 try{
 for(const exchange of queue){
 if(skip)break;
 stage.replaceChildren();message.textContent='';effects.textContent='';
 const cards=new Map();
 for(const u of [...exchange.units].sort((a,b)=>Number(a.team==='enemy')-Number(b.team==='enemy'))){
 const card=node('div','combatant '+u.team),name=node('div','combat-name',classLabel(u)===u.name?u.name:u.name+' · '+classLabel(u)),hp=node('div','combat-hp'),bar=node('i',''),value=node('div','combat-hp-value'),sprite=node('div','combat-sprite'),figure=node('span','combat-figure',classLabel(u)[0]),damage=node('div','combat-damage','');
 sprite.append(figure,damage);hp.append(bar);card.append(name,value,hp,sprite);stage.append(card);cards.set(u.id,{card,bar,value,sprite,damage,max:u.maxHP});
 function initial(){bar.style.width=(100*u.hp/u.maxHP)+'%';value.textContent=u.hp+' / '+u.maxHP+' HP'}initial();
 }
 const setHP=(id,n)=>{const c=cards.get(id);c.bar.style.width=(100*n/c.max)+'%';c.value.textContent=n+' / '+c.max+' HP';c.card.classList.toggle('fallen',n===0)};
 title.textContent=exchange.units[0].name+' attacks '+exchange.units[1].name;
 await sleep(240);
 for(const ev of exchange.events){
 if(skip)break;
 const a=cards.get(ev.actor),b=cards.get(ev.target);
 for(const c of cards.values()){c.sprite.classList.remove('lunge','recoil','evade');c.damage.textContent='';c.damage.className='combat-damage'}
 a.sprite.classList.add('lunge');effects.textContent=ev.effects.join(' · ');message.textContent=ev.kind==='miss'?'Miss':ev.kind==='critical'?'Critical hit!':'Hit';
 await sleep(160);if(skip)break;
 b.sprite.classList.add(ev.kind==='miss'?'evade':'recoil');b.damage.textContent=ev.kind==='miss'?'MISS':'−'+ev.damage;b.damage.classList.toggle('critical',ev.kind==='critical');
 setHP(ev.actor,ev.after[0]);setHP(ev.target,ev.after[1]);await sleep(480);
 }
 if(!skip){message.textContent=exchange.units.some(u=>cards.get(u.id).card.classList.contains('fallen'))?'Combat finished':'Exchange complete';await sleep(250)}
 }
 }finally{dialog.removeEventListener('cancel',onCancel);if(dialog.open)dialog.close();dialog.replaceChildren()}
}
