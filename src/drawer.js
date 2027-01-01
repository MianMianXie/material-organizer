'use strict';
window.createRejectDrawer=function({library,getItems,onRestore,onRestoreAll,onSelect,onRemove,onBulkRestore,onBeginSelection,onInteraction,escapeHtml}){
 const rail=document.createElement('button');rail.id='rejectDrawerToggle';rail.className='reject-rail';rail.title='展开排除暂存抽屉；原文件未移动';rail.setAttribute('aria-expanded','false');rail.setAttribute('aria-controls','rejectDrawer');
 const panel=document.createElement('aside');panel.id='rejectDrawer';panel.className='reject-drawer';panel.setAttribute('aria-label','排除暂存抽屉');panel.innerHTML=`
  <header>
   <div class="drawer-heading"><strong>排除暂存</strong><p>只在应用中收纳，原文件未移动</p></div>
   <div class="batch-pill-slot">
    <div class="batch-pill">
     <button class="drawer-multi-toggle" aria-pressed="false">多选</button>
     <div class="drawer-batch" hidden>
      <div class="batch-selection-actions">
       <button class="drawer-restore-selected">恢复</button>
       <button class="drawer-delete-selected" title="仅从软件移除，原文件保留">删除</button>
       <button class="drawer-select-all">全选</button>
      </div>
      <strong class="drawer-selected-count">已选 0 项</strong>
     </div>
    </div>
   </div>
   <button class="drawer-close" aria-label="收起抽屉">‹</button>
  </header>
  <div class="drawer-list"></div>
  <footer><span class="drawer-count"></span><button class="drawer-restore-all">全部恢复</button></footer>`;
 const slot=panel.querySelector('.batch-pill-slot');
 const pill=slot.querySelector('.batch-pill');
 const batchBar=slot.querySelector('.drawer-batch');
 const count=batchBar.querySelector('.drawer-selected-count');
 const shade=document.createElement('button');shade.className='drawer-shade';shade.setAttribute('aria-label','收起排除抽屉');shade.hidden=true;
 const peekButton=document.createElement('button');
 peekButton.className='drawer-peek-button';
 peekButton.setAttribute('aria-label','展开待删栏');
 peekButton.setAttribute('aria-controls','rejectDrawer');
 peekButton.hidden=true;
 library.prepend(shade,panel,peekButton,rail);
 const motion=new DampedMotion(0,{duration:.42,bounce:.1,positionEpsilon:.001,velocityEpsilon:.005});const reduced=window.appMotion.reduced;
 const peekWidth=160;
 let multi=false,anchor=null;const picked=new Set();let opened=false,frame=0,last=null,width=280,closeTimer=null,limit=80,signature='',recent=[],receiving=new Set(),flights=new Map();
 function paint(){
  if(library.classList.contains('quick-review-reject-host')){const reserved=(24+Math.round(Math.max(0,Math.min(1,motion.position))*width*2)/2)+'px';if(library.style.width!==reserved)library.style.width=reserved;}
  panel.style.transform=`translate3d(${(motion.position-1)*width}px,0,0)`;
  panel.style.visibility=motion.position>.001||motion.active?'visible':'hidden';
  peekButton.hidden=opened||motion.target<=0||motion.position<=.001;
  if(!peekButton.hidden)peekButton.style.width=Math.min(width,motion.position*width)+'px';
 }
 function tick(t){frame=0;if(last!==null)motion.advance(Math.min(.05,(t-last)/1000));last=t;paint();if(motion.active)frame=requestAnimationFrame(tick);else last=null;}
 function target(value){motion.targetTo(value);if(reduced.matches){motion.finish();paint();return;}if(!frame){last=null;frame=requestAnimationFrame(tick);}}
 const tileAnimations=new Map();
 function presentation(peek){
  if(panel.classList.contains('peek')===peek)return;
  const panelBounds=panel.getBoundingClientRect(),before=new Map();
  if(!reduced.matches&&motion.position>.001)for(const tile of panel.querySelectorAll('[data-rejected]')){const r=tile.getBoundingClientRect();if(r.bottom>panelBounds.top&&r.top<panelBounds.bottom)before.set(tile,r);}
  for(const animation of tileAnimations.values())animation.cancel();tileAnimations.clear();
  panel.classList.toggle('peek',peek);
  for(const [tile,previous]of before){const next=tile.getBoundingClientRect();if(!next.width||!next.height)continue;const animation=tile.animate([{transform:`translate(${previous.left-next.left}px,${previous.top-next.top}px) scale(${previous.width/next.width},${previous.height/next.height})`,transformOrigin:'0 0'},{transform:'none',transformOrigin:'0 0'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});tileAnimations.set(tile,animation);animation.finished.catch(()=>{}).then(()=>{if(tileAnimations.get(tile)===animation)tileAnimations.delete(tile);});}
 }
 function setOpen(value){opened=value;clearTimeout(closeTimer);rail.setAttribute('aria-expanded',String(value));panel.inert=!value;panel.setAttribute('aria-hidden',String(!value));shade.hidden=!value;panel.classList.toggle('open',value);presentation(!value);target(value?1:0);if(!value)endSelection();if(value){render();}}
 function render(){const rejected=getItems().filter(item=>item.status==='reject').sort((a,b)=>{const ai=recent.indexOf(a.id),bi=recent.indexOf(b.id);return (ai<0?Infinity:ai)-(bi<0?Infinity:bi);});rail.textContent=`排除 ${rejected.length}`;rail.setAttribute('aria-label',`排除暂存，${rejected.length} 项`);panel.querySelector('.drawer-count').textContent=`${rejected.length} 项`;
  panel.querySelector('.drawer-restore-all').disabled=!rejected.length;const valid=new Set(rejected.map(i=>i.id));for(const id of picked)if(!valid.has(id))picked.delete(id);paintSelection();
  const next=rejected.map(i=>i.id+':'+i.name).join('|')+':'+limit+':'+[...receiving].join(',');if(next===signature)return;signature=next;
  const list=panel.querySelector('.drawer-list');list.innerHTML=rejected.length?rejected.slice(0,limit).map(item=>`<div class="drawer-item ${receiving.has(item.id)?'receiving':''}" data-rejected="${escapeHtml(item.id)}">${item.thumb?`<img src="${escapeHtml(item.thumb)}" loading="lazy" alt="">`:'<span class="drawer-file">▧</span>'}${item.isFolder?'<span class="drawer-folder-badge">文件夹</span>':''}<div title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div><button data-restore="${escapeHtml(item.id)}">恢复</button></div>`).join('')+(rejected.length>limit?'<button class="drawer-more">再显示 80 项</button>':''):'<div class="drawer-empty">暂时没有排除的素材<br><span>点击“排除”后会收纳在这里</span></div>';
  list.querySelectorAll('[data-rejected]').forEach(tile=>{tile.tabIndex=0;tile.setAttribute('role','group');tile.setAttribute('aria-label','预览 '+tile.querySelector('[title]').title);tile.onclick=e=>{if(!e.target.closest('button'))choose(tile.dataset.rejected,e);};tile.onkeydown=e=>{if(e.target===tile&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choose(tile.dataset.rejected,e);}};});
  list.querySelectorAll('[data-restore]').forEach(button=>button.onclick=()=>onRestore(button.dataset.restore));list.querySelectorAll('img').forEach(img=>img.onerror=()=>img.style.visibility='hidden');paintSelection();const more=list.querySelector('.drawer-more');if(more)more.onclick=()=>{limit+=80;signature='';render();};
 }
 let pillFrame=0;
 function fitBatchPill(){if(pillFrame)return;pillFrame=requestAnimationFrame(()=>{pillFrame=0;let availableWidth=46;if(multi&&opened&&!batchBar.classList.contains('marquee-created')){const available=slot.getBoundingClientRect().right-panel.getBoundingClientRect().left-12;const content=batchBar.querySelector('.batch-selection-actions').scrollWidth+count.offsetWidth+64;availableWidth=Math.max(46,Math.min(available,content));}pill.style.width=Math.floor(availableWidth)+'px';});}
 function paintSelection(){
  batchBar.hidden=!multi;
  pill.classList.toggle('drawer-pill-expanded',multi);
  panel.querySelector('.drawer-multi-toggle').setAttribute('aria-pressed',String(multi));
  count.textContent=`已选 ${picked.size} 项`;
  panel.querySelector('.drawer-list').classList.toggle('drawer-selecting',multi);
  panel.querySelector('.drawer-restore-selected').disabled=!picked.size;
  panel.querySelector('.drawer-delete-selected').disabled=!picked.size;
  panel.querySelectorAll('[data-rejected]').forEach(tile=>tile.classList.toggle('batch-picked',picked.has(tile.dataset.rejected)));
  fitBatchPill();
  
 }
 function endSelection(){
  multi=false;
  anchor=null;
  picked.clear();
  batchBar.scrollLeft=0;
  paintSelection();
 }
 function beginSelection(){if(multi)return;multi=true;onBeginSelection?.();paintSelection();}
 function selectAll(){beginSelection();for(const i of getItems())if(i.status==='reject')picked.add(i.id);paintSelection();}
 function choose(id,event={}){if(!multi&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){onSelect?.(id);return;}beginSelection();const ids=[...panel.querySelectorAll('[data-rejected]')].map(tile=>tile.dataset.rejected);if(event.shiftKey){const a=ids.indexOf(anchor),b=ids.indexOf(id);if(!event.ctrlKey&&!event.metaKey)picked.clear();for(const key of ids.slice(Math.max(0,Math.min(a<0?b:a,b)),Math.max(a,b)+1))picked.add(key);}else{if(picked.has(id))picked.delete(id);else picked.add(id);anchor=id;}paintSelection();}
 const list=panel.querySelector('.drawer-list');
 const marquee=window.createMarquee({element:list,getSelected:()=>picked,getRects:()=>[...list.querySelectorAll('[data-rejected]')].map(tile=>{const r=tile.getBoundingClientRect();return {id:tile.dataset.rejected,left:r.left,right:r.right,top:r.top,bottom:r.bottom};}),onStart:()=>{if(!multi)panel.querySelector('.drawer-batch').classList.add('marquee-created');beginSelection();},onSelection:ids=>{picked.clear();for(const id of ids)picked.add(id);paintSelection();},onInteraction:busy=>{onInteraction?.(busy);if(!busy)fitBatchPill();}});
 list.addEventListener('scroll',()=>{if(list.scrollTop+list.clientHeight>=list.scrollHeight-80&&limit<getItems().filter(i=>i.status==='reject').length){limit+=80;signature='';render();}},{passive:true});
 panel.querySelector('.drawer-multi-toggle').onclick=()=>{if(multi)endSelection();else beginSelection();};
 panel.addEventListener('click',event=>{
  if(multi&&!event.target.closest('button,[data-rejected],.batch-pill'))endSelection();
 });
 panel.querySelector('.drawer-select-all').onclick=selectAll;
 panel.querySelector('.drawer-restore-selected').onclick=async()=>{await onBulkRestore?.([...picked]);picked.clear();render();};
 panel.querySelector('.drawer-delete-selected').onclick=async()=>{await onRemove?.([...picked]);picked.clear();render();};
 function tileFor(id){return [...panel.querySelectorAll('[data-rejected]')].find(tile=>tile.dataset.rejected===id);}
 function finishArrival(id){const flight=flights.get(id);flight?.ghost.remove();flights.delete(id);receiving.delete(id);tileFor(id)?.classList.remove('receiving');if(!opened&&!flights.size){clearTimeout(closeTimer);closeTimer=setTimeout(()=>{if(!opened&&!flights.size)target(0);},1600);}}
 function receive(item,rect){
  recent=recent.filter(id=>id!==item.id);recent.unshift(item.id);clearTimeout(closeTimer);receiving.add(item.id);signature='';render();panel.querySelector('.drawer-list').scrollTop=0;
  if(!opened){presentation(true);target(Math.min(1,peekWidth/width));}
  if(reduced.matches||!rect?.width){receiving.delete(item.id);tileFor(item.id)?.classList.remove('receiving');if(!opened)closeTimer=setTimeout(()=>target(0),2000);return;}
  if(rect.width>200)rect={left:rect.left+rect.width/2-64,top:rect.top+rect.height/2-48,width:128,height:96};
  const ghost=document.createElement('div');ghost.className='drawer-flight';ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';if(item.thumb){const img=document.createElement('img');img.src=item.thumb;ghost.append(img);}const label=document.createElement('span');label.textContent=item.name;ghost.append(label);document.body.append(ghost);flights.set(item.id,{ghost});
  const options={duration:.38,bounce:.04,positionEpsilon:.15,velocityEpsilon:.6},x=new DampedMotion(rect.left,options),y=new DampedMotion(rect.top,options),sx=new DampedMotion(1,{duration:.38,bounce:0,positionEpsilon:.001,velocityEpsilon:.005}),sy=new DampedMotion(1,{duration:.38,bounce:0,positionEpsilon:.001,velocityEpsilon:.005});let previous=null;
  const fly=t=>{if(!flights.has(item.id))return;const tile=tileFor(item.id);if(!tile){finishArrival(item.id);return;}const bounds=tile.getBoundingClientRect();const projectedX=bounds.left+(motion.target-motion.position)*width;const dt=previous===null?0:(t-previous)/1000;previous=t;x.targetTo(projectedX);y.targetTo(bounds.top);sx.targetTo(bounds.width/rect.width);sy.targetTo(bounds.height/rect.height);x.advance(dt);y.advance(dt);sx.advance(dt);sy.advance(dt);ghost.style.transform=`translate3d(${x.position}px,${y.position}px,0) scale(${sx.position},${sy.position})`;ghost.style.opacity='1';if(x.active||y.active||sx.active||sy.active||motion.active)requestAnimationFrame(fly);else finishArrival(item.id);};requestAnimationFrame(fly);
 }

 rail.onclick=()=>setOpen(!opened);shade.onclick=()=>setOpen(false);panel.querySelector('.drawer-close').onclick=()=>{setOpen(false);rail.focus();};panel.querySelector('.drawer-restore-all').onclick=onRestoreAll;
 peekButton.onclick=()=>{setOpen(true);rail.focus();};
 document.addEventListener('keydown',event=>{if(!opened)return;if(event.key==='Delete'&&multi&&picked.size){event.preventDefault();event.stopImmediatePropagation();onRemove?.([...picked]);return;}if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(multi)endSelection();else{setOpen(false);rail.focus();}}},true);
 function resize(){
  const docked=library.classList.contains('quick-review-reject-host');
  const nextWidth=docked?Math.min(360,Math.max(260,innerWidth*.3)):Math.min(460,Math.max(220,library.clientWidth-12));
  if(nextWidth===width)return;
  width=nextWidth;
  panel.style.width=width+'px';
  if(!opened&&motion.target>0)target(Math.min(1,peekWidth/width));
  paint();if(multi)fitBatchPill();
 }
 reduced.addEventListener('change',()=>{if(reduced.matches){motion.finish();paint();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;last=null;}else if(motion.active)target(motion.target);});
 const observer=new ResizeObserver(resize);
 observer.observe(library);panel.inert=true;panel.setAttribute('aria-hidden','true');paint();render();
 function setHost(host){
  for(const animation of tileAnimations.values())animation.cancel();tileAnimations.clear();
  setOpen(false);
  motion.finish();
  paint();
  observer.unobserve(library);
  library=host;
  library.prepend(shade,panel,peekButton,rail);
  observer.observe(library);
  resize();
 }
 return {render,receive,selectAll,setHost,open:()=>setOpen(true),close:()=>setOpen(false),isOpen:()=>opened,state:()=>({opened,progress:motion.position,flights:flights.size,receiving:receiving.size,multi,selected:[...picked]})};
};
