'use strict';
// Reuse the existing preview and record format; a snapshot keeps the review order
// stable when decisions change the active library filter.
window.quickReview=(()=>{
 let animations=[],transitioning=false,gesture=null,transitionId=0,rightPress=null;
 const reduced=window.appMotion.reduced;
 let active=false,queue=[],position=0,history=[],previousView=null,wheelTotal=0,lastWheel=0;
 let reviewMuted=true,reviewVolume=1,audioVideo=null;
 function rememberAudio(video){reviewMuted=video.muted;reviewVolume=video.volume;}
 const entry=document.createElement('button');entry.id='quickReviewButton';entry.innerHTML='<span>快速筛选</span>';entry.title='按当前文件夹、搜索和筛选范围开始';
 document.querySelector('.library-tools .top-actions').insertBefore(entry,$('batchButton'));
 const bar=document.createElement('div');bar.className='quick-review-bar';bar.hidden=true;
 bar.innerHTML='<strong>快速筛选</strong><span id="quickReviewProgress"></span><span id="quickReviewStatus" class="quick-review-status" hidden></span><span class="quick-review-help">空格播放 / 暂停 · 滚轮切换 · Q / 左键保留 · W / 右键待删</span><button id="quickReviewUndo" disabled>撤销上次标记</button><button id="quickReviewExit">退出快速筛选</button>';
 const inspector=document.querySelector('.inspector');
 const player=createReviewPlayer({stage:document.querySelector('.preview-stage'),tools:$('videoTools'),isActive:()=>active});
 const rejectHost=document.createElement('div');rejectHost.className='quick-review-reject-host panel';rejectHost.hidden=true;
 inspector.before(rejectHost);
 inspector.prepend(bar);
 const feedback=document.createElement('div');feedback.className='quick-review-feedback';feedback.hidden=true;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');bar.insertAdjacentElement('afterend',feedback);
 function announce(status,name){
  feedback.dataset.decision=status;feedback.textContent=(status==='keep'?'✓ 已保留':'← 已移入待删暂存')+' · '+name;feedback.hidden=false;
  $('quickReviewUndo').textContent=status==='reject'?'撤销上次待删':'撤销上次保留';
 }
 function warmNext(){
  const next=findItem(queue[position+1]);
  if(next?.type==='image'&&next.url){const image=new Image();image.src=next.url;image.decode().catch(()=>{});}
 }

 function current(){const item=findItem(queue[position]);return item&&!item.removed?item:null;}
 function updateStatus(item){
  const badge=$('quickReviewStatus');
  badge.hidden=!active||!item||item.isFolder;
  if(badge.hidden)return;
  badge.dataset.reviewStatus=item.status;
  badge.textContent=item.status==='keep'?'已保留':item.status==='reject'?'待删':'未筛选';
 }
 function show(){
  const previousVideo=$('preview').querySelector('video');
  if(previousVideo&&previousVideo===audioVideo)rememberAudio(previousVideo);
  while(position<queue.length&&!current())position++;
  selectedId=null;
  const item=current();
  if(item){selectItem(item.id);const video=$('preview').querySelector('video');if(video){audioVideo=video;video.muted=reviewMuted;video.volume=reviewVolume;video.addEventListener('volumechange',()=>{if(active&&video.isConnected&&$('preview').querySelector('video')===video)rememberAudio(video);});video.play().catch(()=>{});}}
  else{updateSelectionUi();renderPreview();$('preview').innerHTML='<div class="empty-preview"><strong>本轮已浏览完</strong><p>可返回上一项，或退出快速筛选</p></div>';}
  $('quickReviewProgress').textContent=item?`${position+1} / ${queue.length}`:`${queue.length} / ${queue.length} · 已浏览完`;
  $('quickReviewUndo').disabled=!history.length;
  $('prevButton').disabled=position===0;$('nextButton').disabled=position>=queue.length;player.sync();warmNext();
 }
 function stopTransition(){
  transitionId++;for(const animation of animations)animation.cancel();animations=[];transitioning=false;
  $('preview').querySelectorAll('.quick-review-snapshot').forEach(node=>node.remove());
 }
 function transition(change,direction){
  if(transitioning)return;
  const preview=$('preview'),media=preview.querySelector('video,img');
  const snapshot=document.createElement('div');snapshot.className='quick-review-snapshot';snapshot.setAttribute('aria-hidden','true');
  if(media?.tagName==='VIDEO'){
   const canvas=document.createElement('canvas');canvas.width=Math.min(media.videoWidth||640,1280);canvas.height=Math.round(canvas.width*(media.videoHeight||360)/(media.videoWidth||640));
   try{canvas.getContext('2d').drawImage(media,0,0,canvas.width,canvas.height);snapshot.append(canvas);}catch{}
  }else if(media)snapshot.append(media.cloneNode(true));
  else if(preview.querySelector('.empty-preview'))snapshot.append(preview.querySelector('.empty-preview').cloneNode(true));
  const decision=direction==='keep'||direction==='reject';
  if(decision){snapshot.dataset.decision=direction;const label=document.createElement('span');label.className='quick-review-decision';label.textContent=direction==='keep'?'✓ 已保留':'← 待删暂存';snapshot.append(label);}
  change();
  if(reduced.matches||document.hidden)return;
  const incoming=document.createElement('div');incoming.className='quick-review-current';incoming.append(...preview.childNodes);preview.append(incoming,snapshot);transitioning=true;
  const token=++transitionId,height=preview.clientHeight+24,width=preview.clientWidth+24;
  const outgoing=decision?`translateX(${direction==='reject'?-width:width}px) rotate(${direction==='reject'?-5:5}deg)`:`translateY(${direction==='previous'?height:-height}px)`;
  const entering=direction==='restore'?`translateX(${-width}px)`:decision?'translateY(24px) scale(.98)':`translateY(${direction==='previous'?-height:height}px)`;
  const options={duration:decision?280:220,easing:'cubic-bezier(.2,.75,.2,1)',fill:'both'};
  const frames=decision?[{transform:'translate(0,0)',opacity:1},{transform:`translateX(${direction==='reject'?-10:10}px)`,opacity:1,offset:.18},{transform:outgoing,opacity:.35}]:[{transform:'translate(0,0)',opacity:1},{transform:outgoing,opacity:.85}];
  animations=[snapshot.animate(frames,options),incoming.animate([{transform:entering,opacity:decision?.45:1},{transform:'translate(0,0)',opacity:1}],options)];
  Promise.all(animations.map(animation=>animation.finished.catch(()=>{}))).then(()=>{
   if(token===transitionId)stopTransition();
  });
 }
 function open(){
  if(active)return;
  previousView={view:libraryView,folder:activeFolderId};
  if(selected()?.isFolder)openLibraryFolder(selectedId);
  else if(libraryView==='folders'){libraryView='all';render();}
  queue=filtered().map(i=>i.id);
  if(!queue.length){libraryView=previousView.view;activeFolderId=previousView.folder;render();toast('当前范围没有可筛选的素材');return;}
  position=Math.max(0,queue.indexOf(selectedId));history=[];endBatch();rejectDrawer.close();
  active=true;player.enter();feedback.hidden=true;$('statusButtons').querySelector('[data-status=keep]').innerHTML='✓ 保留 <kbd>Q · 左键</kbd>';$('statusButtons').querySelector('[data-status=reject]').innerHTML='← 待删 <kbd>W · 右键</kbd>';document.body.classList.add('quick-review');bar.hidden=false;entry.hidden=true;
  rejectHost.hidden=false;rejectDrawer.setHost(rejectHost);rejectDrawer.render();
  paneController.setInteraction(true);wheelTotal=0;lastWheel=0;show();$('quickReviewExit').focus();
 }
 function close(){
  if(active&&audioVideo?.isConnected)rememberAudio(audioVideo);
  if(!active)return;stopTransition();gesture=null;rightPress=null;feedback.hidden=true;player.leave();active=false;$('statusButtons').querySelector('[data-status=keep]').innerHTML='保留 <kbd>Q</kbd>';$('statusButtons').querySelector('[data-status=reject]').innerHTML='排除 <kbd>W</kbd>';bar.hidden=true;entry.hidden=false;document.body.classList.remove('quick-review');
  rejectDrawer.setHost(document.querySelector('.library'));
  rejectHost.hidden=true;
  libraryView=previousView.view;activeFolderId=previousView.folder;paneController.setInteraction(false);render();renderPreview();entry.focus();
 }
 function move(delta){const next=Math.max(0,Math.min(queue.length,position+delta));if(next===position)return;transition(()=>{position=next;show();},delta<0?'previous':'next');}
 function decide(status){
  const item=current();if(!item||transitioning)return;
  transition(()=>{
  history.push({id:item.id,status:item.status});announce(status,item.name);item.status=status;ungroupRejectedFolders([item]);
  clearedStatuses=null;$('undoClearStatesButton').hidden=true;persist([item]);rejectDrawer.render();position=Math.min(queue.length,position+1);show();
  if(status==='reject')rejectDrawer.receive(item);
  },status==='reject'?'reject':'keep');
 }
 function undo(){
  if(transitioning)return;const record=history.pop();if(!record)return;const item=items.find(i=>i.id===record.id);
  if(item&&!item.removed){
   const direction=item.status==='reject'?'restore':'previous';
   transition(()=>{
    if(direction==='restore')rejectDrawer.close();
    item.status=record.status;persist([item]);rejectDrawer.render();
    position=queue.indexOf(record.id);show();
    feedback.dataset.decision='undo';feedback.textContent='↶ 已撤销 · '+item.name;feedback.hidden=false;
   },direction);
  }else $('quickReviewUndo').disabled=!history.length;
 }
 function selectRejected(id){
  stopTransition();
  const index=queue.indexOf(id);
  if(index<0)queue.splice(position,0,id);
  else position=index;
  rejectDrawer.close();
  show();
 }
 entry.onclick=open;$('quickReviewExit').onclick=close;$('quickReviewUndo').onclick=undo;
 document.addEventListener('click',event=>{
  if(!active)return;const button=event.target.closest('button');if(!button)return;
  const status=button.closest('#statusButtons')&&button.dataset.status;
  if(status||['prevButton','nextButton','exitEditingButton'].includes(button.id)){
   event.preventDefault();event.stopImmediatePropagation();
   if(status)decide(status);else if(button.id==='exitEditingButton')close();else move(button.id==='prevButton'?-1:1);
  }
 },true);
 // Window capture runs before the normal player's document-level Space handler.
 window.addEventListener('keydown',event=>{
  if(!active||(/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)&&!event.target.matches('input[type=range]'))||event.target.isContentEditable||document.querySelector('dialog[open]'))return;
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.target.matches('input[type=range]')&&event.key!==' ')return;
  if(event.target.closest('#videoTools')){const controlKey=event.key.toLowerCase();if(['arrowleft','arrowright','home','end'].includes(controlKey)&&event.target.closest('[role=slider]'))return;if(controlKey===' '){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)togglePlayback();return;}}
  const key=event.key.toLowerCase();if(![' ','arrowdown','arrowup','arrowleft','arrowright','q','w','delete','escape'].includes(key))return;
  if(rejectDrawer.isOpen()){
   if(key==='escape'||(key==='delete'&&rejectDrawer.state().selected.length))return;
   if(key!==' '||!event.target.closest('button,[data-rejected]'))event.preventDefault();
   if(!event.target.closest('[data-rejected]')||key!==' ')event.stopImmediatePropagation();
   return;
  }
  event.preventDefault();event.stopImmediatePropagation();if(event.repeat)return;
  if(key===' '){if(!transitioning)togglePlayback();return;}
  if(key==='escape')close();else if(key==='q')decide('keep');else if(key==='w'||key==='delete')decide('reject');else move(['arrowup','arrowleft'].includes(key)?-1:1);
 },true);
 $('preview').addEventListener('wheel',event=>{
  if(!active||event.ctrlKey)return;event.preventDefault();
  if(transitioning){wheelTotal=0;return;}
  const now=performance.now();if(now-lastWheel<300)return;
  wheelTotal+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?$('preview').clientHeight:1);
  if(Math.abs(wheelTotal)<45)return;move(wheelTotal>0?1:-1);wheelTotal=0;lastWheel=now;
 },{passive:false});
 $('preview').addEventListener('dragstart',event=>{if(active)event.preventDefault();});
 $('preview').addEventListener('pointerdown',event=>{
  if(!active||!event.isPrimary||player.blocksDecision())return;
  if(event.button===2){rightPress=transitioning?null:{id:selectedId};return;}
  if(transitioning||event.button!==0)return;
  const bounds=$('preview').getBoundingClientRect();
  if($('preview').querySelector('video')?.controls&&event.clientY>bounds.bottom-70)return;
  gesture={id:event.pointerId,itemId:selectedId,x:event.clientX,y:event.clientY};
 });
 $('preview').addEventListener('pointerup',event=>{
  if(player.blocksDecision()){gesture=null;return;}
  if(!gesture||gesture.id!==event.pointerId)return;
  if(gesture.itemId!==selectedId){gesture=null;return;}
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;gesture=null;
  if(Math.abs(dx)>80&&Math.abs(dx)>Math.abs(dy)*1.3){if(dx<0)decide('reject');}
  else if(Math.abs(dy)>80&&Math.abs(dy)>Math.abs(dx)*1.3)move(dy<0?1:-1);
  else if(Math.abs(dx)<10&&Math.abs(dy)<10){event.preventDefault();decide('keep');}
 });
 $('preview').addEventListener('contextmenu',event=>{
  if(!active)return;
  if(player.blocksDecision()){event.preventDefault();rightPress=null;return;}
  const bounds=$('preview').getBoundingClientRect();
  if($('preview').querySelector('video')?.controls&&event.clientY>bounds.bottom-70)return;
  event.preventDefault();event.stopPropagation();gesture=null;
  const press=rightPress;rightPress=null;if(press?.id===selectedId)decide('reject');
 });
 $('preview').addEventListener('pointercancel',()=>{gesture=null;rightPress=null;});
 window.addEventListener('blur',()=>{gesture=null;rightPress=null;wheelTotal=0;});
 reduced.addEventListener('change',()=>{if(reduced.matches)stopTransition();});
 return {open,close,updateStatus,selectRejected,refreshAfterRemoval:()=>{if(active&&!current()){stopTransition();show();}},isActive:()=>active,isTransitioning:()=>transitioning};
})();
