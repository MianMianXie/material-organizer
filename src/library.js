'use strict';
window.createVirtualLibrary=function({element,cardHTML,onSelect,isSelected,isBatchSelected=()=>false}){
 const minimumCardWidth=128,cardHeight=96,gap=9,rowHeight=cardHeight+gap;
 let cardWidth=minimumCardWidth;
 let items=[],columns=1,offset=0,first=-1,last=-1,raf=0,previousTime=null,maxCardX=128;
 const indices=new Map();
 const nodes=new Map(),content=document.createElement('div');content.className='virtual-content';element.classList.add('virtualized');element.replaceChildren(content);
 function decorate(node,item){node.classList.toggle('active',isSelected(item.id));node.classList.toggle('batch-picked',isBatchSelected(item.id));node.classList.toggle('reject',item.status==='reject');node.setAttribute('aria-pressed',String(isSelected(item.id)||isBatchSelected(item.id)));let badge=node.querySelector('.status-dot');if(item.status==='keep'&&!badge){badge=document.createElement('span');badge.className='status-dot';badge.textContent='✓';node.querySelector('.thumb').append(badge);}else if(item.status!=='keep')badge?.remove();}
 function paint(node){const x=isSelected(node.button.dataset.id)?Math.min(node.x.position,maxCardX):node.x.position;const transform=`translate3d(${x.toFixed(2)}px,${node.y.position.toFixed(2)}px,0)`;if(node.transform!==transform){node.transform=transform;node.button.style.transform=transform;}}
 function tick(time){raf=0;const dt=previousTime===null?0:(time-previousTime)/1000;previousTime=time;let active=false;for(const node of nodes.values()){node.x.advance(dt);node.y.advance(dt);paint(node);active=active||node.x.active||node.y.active;}if(active&&!document.hidden)raf=requestAnimationFrame(tick);else previousTime=null;}
 function wake(){if(!raf&&!document.hidden){previousTime=null;raf=requestAnimationFrame(tick);}}
 const reduced=window.appMotion.reduced;
 function layout(force=false){
  const nextColumns=Math.max(1,Math.floor((element.clientWidth-24+gap)/(minimumCardWidth+gap)));
  const nextCardWidth=Math.max(1,(element.clientWidth-24-(nextColumns-1)*gap)/nextColumns);
  const widthChanged=Math.abs(nextCardWidth-cardWidth)>.01;
  if(nextColumns!==columns){
   const oldScroll=element.scrollTop,topIndex=Math.max(0,Math.floor(oldScroll/rowHeight)*columns-offset);
   const pinned=[...nodes.values()].find(node=>isSelected(node.button.dataset.id)&&node.y.position-oldScroll>=-1&&node.y.position-oldScroll+cardHeight<=element.clientHeight+1);
   columns=nextColumns;
   if(pinned){const index=indices.get(pinned.button.dataset.id),screenY=pinned.y.position-oldScroll;offset=0;content.style.height=Math.ceil(items.length/columns)*rowHeight+24+'px';element.scrollTop=12+Math.floor(index/columns)*rowHeight-screenY;}
   else{offset=0;content.style.height=Math.ceil(items.length/columns)*rowHeight+24+'px';element.scrollTop=Math.floor(topIndex/columns)*rowHeight;}
   const delta=element.scrollTop-oldScroll;
   // Compensate the scroll shift before retargeting: existing cards start from
   // the same screen coordinates; the selected card stays anchored in its slot.
   for(const node of nodes.values()){node.y.position+=delta;node.y.target+=delta;}
  }
  cardWidth=nextCardWidth;
  maxCardX=Math.max(12,element.clientWidth-cardWidth-12);
  const start=Math.max(0,(Math.floor(element.scrollTop/rowHeight)-2)*columns-offset);
  const end=Math.min(items.length,(Math.ceil((element.scrollTop+element.clientHeight)/rowHeight)+2)*columns-offset);
  for(const node of nodes.values())if(isSelected(node.button.dataset.id))paint(node);
  if(!force&&!widthChanged&&first===start&&last===end&&content.dataset.columns===String(columns))return;
  first=start;last=end;content.dataset.columns=columns;content.style.height=Math.max(100,Math.ceil((items.length+offset)/columns)*rowHeight+24)+'px';
  const needed=new Set();
  if(!items.length){content.innerHTML='<div class="empty-grid">没有素材<br>打开文件夹或拖入照片、视频</div>';nodes.clear();return;}
  content.querySelector('.empty-grid')?.remove();
  for(let index=start;index<end;index++){
   const item=items[index],slot=index+offset,x=12+(slot%columns)*(cardWidth+gap),y=12+Math.floor(slot/columns)*rowHeight;needed.add(item.id);let node=nodes.get(item.id);
   const signature=JSON.stringify([item.name,item.meta,item.thumb,item.duration,item.pair,item.virtualClip]);
   if(!node){const button=document.createElement('button');button.className='card';button.dataset.id=item.id;button.setAttribute('aria-label',item.name);button.title=item.name+'\n'+item.meta;button.onclick=event=>onSelect(item.id,event);button.querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove());content.append(button);node={button,x:new DampedMotion(x,{duration:.28,bounce:.06,positionEpsilon:.1,velocityEpsilon:.5}),y:new DampedMotion(y,{duration:.28,bounce:.06,positionEpsilon:.1,velocityEpsilon:.5})};nodes.set(item.id,node);}
   else{node.x.targetTo(x);node.y.targetTo(y);if(reduced.matches){node.x.finish();node.y.finish();}}
   if(node.signature!==signature){node.signature=signature;node.button.setAttribute('aria-label',item.name);node.button.title=item.name+'\n'+item.meta;node.button.innerHTML=cardHTML(item);node.button.querySelectorAll('img').forEach(img=>{img.loading='eager';img.onerror=()=>img.remove();});}
   if(node.width!==cardWidth){node.width=cardWidth;node.button.style.width=cardWidth+'px';}decorate(node.button,item);paint(node);
  }
  for(const[id,node]of nodes)if(!needed.has(id)){node.button.remove();nodes.delete(id);}
  wake();
 }
 element.addEventListener('scroll',()=>layout(),{passive:true});const observer=new ResizeObserver(()=>layout());observer.observe(element);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;previousTime=null;}else wake();});
 return {
  render(next,{preserveScroll=false}={}){const changed=items.length!==next.length||items.some((item,n)=>item.id!==next[n]?.id);items=next;if(changed){indices.clear();items.forEach((item,index)=>indices.set(item.id,index));offset=0;if(!preserveScroll)element.scrollTop=0;}layout(true);},
  ensureVisible(id){const index=indices.get(id);if(index===undefined)return;const slot=index+offset,top=12+Math.floor(slot/columns)*rowHeight,bottom=top+cardHeight;if(top<element.scrollTop)element.scrollTop=top;else if(bottom>element.scrollTop+element.clientHeight)element.scrollTop=bottom-element.clientHeight;layout();},
  layout:()=>layout(true),count:()=>nodes.size,
  settle(){if(raf)cancelAnimationFrame(raf);raf=0;previousTime=null;for(const node of nodes.values()){node.x.finish();node.y.finish();paint(node);}},
  selectionHits(rect){
   const bounds=element.getBoundingClientRect(),baseX=bounds.left+12,baseY=bounds.top+12-element.scrollTop;
   const fromRow=Math.max(0,Math.floor((rect.top-baseY-cardHeight)/rowHeight)+1),toRow=Math.min(Math.ceil((items.length+offset)/columns)-1,Math.ceil((rect.bottom-baseY)/rowHeight)-1);
   const fromColumn=Math.max(0,Math.floor((rect.left-baseX-cardWidth)/(cardWidth+gap))+1),toColumn=Math.min(columns-1,Math.ceil((rect.right-baseX)/(cardWidth+gap))-1),hits=[];
   for(let row=fromRow;row<=toRow;row++)for(let column=fromColumn;column<=toColumn;column++){const index=row*columns+column-offset;if(index>=0&&index<items.length)hits.push(items[index].id);}
   return hits;
  }
  ,selectionRects:()=>{const bounds=element.getBoundingClientRect();return items.map((item,index)=>{const node=nodes.get(item.id);if(node){const r=node.button.getBoundingClientRect();return {id:item.id,left:r.left,right:r.right,top:r.top,bottom:r.bottom};}const slot=index+offset,left=bounds.left+12+(slot%columns)*(cardWidth+gap),top=bounds.top+12+Math.floor(slot/columns)*rowHeight-element.scrollTop;return {id:item.id,left,right:left+cardWidth,top,bottom:top+cardHeight};});}
 };
};
