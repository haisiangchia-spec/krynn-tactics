import {itemLabel} from './theme.mjs';
import {itemById,describeItem,eligible,exchangeItems,consumeItem} from './inventory.mjs';
export function renderInventory(root,p,u,onChange){
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
 const button=(text,fn,disabled=false)=>{const b=node('button',text);b.onclick=fn;b.disabled=disabled;return b};
 const panel=node('div',null,'inventory-panel');root.append(panel);
 panel.append(node('h3',u.name+' · Inventory'),node('p','Slot 1 attunes a Wondrous Item. Trading is free; consuming an item in battle ends the action.','note'));
 const controls=node('div',null,'prep-controls'),source=node('select'),target=node('select');
 source.setAttribute('aria-label','Item source');target.setAttribute('aria-label','Item destination');
 const pool=p.started?p.state.units:p.army;
 const owners=[u,...pool.filter(v=>v!==u&&eligible(p,v)),null];
 const options=(select,includeEmpty)=>{owners.forEach((v,k)=>{const bag=v?v.inventory:p.convoy;const group=node('optgroup');group.label=v?v.name:'Party Inventory';for(let i=0;i<bag.length+(v?0:1);i++){if(!includeEmpty&&!bag[i])continue;const item=itemById(bag[i]);const opt=node('option',(v?'Slot '+(i+1)+': ':'')+(itemLabel(item)));opt.value=k+':'+i;group.append(opt);}if(group.children.length)select.append(group);});};
 options(source,false);options(target,true);
 const parse=select=>{const [k,i]=select.value.split(':').map(Number);return [owners[k],i];};
 controls.append(source,target,button('Transfer / swap',()=>{const [a,i]=parse(source),[b,j]=parse(target);if(exchangeItems(p,a,i,b,j))onChange();},!source.options.length||!eligible(p,u))); 
 for(let i=0;i<4;i++){const item=itemById(u.inventory[i]);const row=node('div',null,'prep-weapon');row.append(node('p','Slot '+(i+1)+(i===0?' · Attunement':'')+' — '+(itemLabel(item))));if(item){row.append(node('p',describeItem(item),'note'));if(item.kind!=='aspect')row.append(button('Use',()=>{if(consumeItem(p,u,i))onChange();},!eligible(p,u)||item.kind!=='boost'&&u.hp>=u.maxHP));}panel.append(row);}
 panel.append(controls);
}
