const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output})=>{
 const js=code=>window.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms));
 await js(`for(const item of items)item.status='pending';libraryView='all';typeFilter='all';$('statusFilter').value='all';selectedId=null;render();quickReview.open()`);
 assert(await js('quickReview.isActive()'));assert.equal(await js("document.querySelector('.topbar')"),null);
 assert(await js("$('quickReviewButton').parentElement.classList.contains('top-actions')"));
 window.show();window.focus();await wait(500);
 const first=await js('selectedId');
 assert.equal(await js("$('quickReviewStatus').textContent"),'未筛选');
 assert.equal(await js("document.querySelectorAll('[data-status=pending],[data-batch-status=pending],#statusFilter option[value=pending]').length"),0);
 assert.equal(await js("document.body.textContent.includes('待定')"),false);
 window.webContents.sendInputEvent({type:'keyDown',keyCode:'U'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'U'});await wait(100);assert.equal(await js('selectedId'),first);
 const idle=async()=>{for(let n=0;n<60&&await js('quickReview.isTransitioning()');n++)await wait(50);assert.equal(await js('quickReview.isTransitioning()'),false);};
 const motion=[];
 const key=async keyCode=>{
  await idle();
  window.webContents.sendInputEvent({type:'keyDown',keyCode});window.webContents.sendInputEvent({type:'keyUp',keyCode});await wait(90);
  if(['Space','Up','Q','W'].includes(keyCode)&&!await js("matchMedia('(prefers-reduced-motion: reduce)').matches")){
   const point=await js("(()=>{const node=$('preview').querySelector('.quick-review-snapshot');if(!node)return null;const animation=node.getAnimations()[0];if(!animation)return null;const frames=animation.effect.getKeyframes();const m=new DOMMatrix(frames.at(-1).transform);return {x:m.m41,y:m.m42,label:node.textContent};})()");
   assert(point,'Transition snapshot must remain visible');
   if(keyCode==='Space')assert(point.y<0);if(keyCode==='Up')assert(point.y>0);if(keyCode==='Q'){assert(point.x>0);assert(point.label.includes('已保留'));}
   if(keyCode==='W'){assert(point.x<0);assert(point.label.includes('待删暂存'));}
   motion.push(keyCode);
  }
  if(keyCode==='Q'){
   assert(await js(`(()=>{if(!quickReview.isTransitioning())return true;const before=selectedId;window.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));return selectedId===before;})()`),'A second decision during the animation must not affect the next item');
   if(output)await fs.writeFile(path.join(output,'quick-keep-feedback.png'),(await window.webContents.capturePage()).toPNG());
  }
  await wait(370);await idle();
 };
 await key('Space');assert.notEqual(await js('selectedId'),first);
 await key('Up');assert.equal(await js('selectedId'),first);
 await key('Q');assert(await js("document.querySelector('.quick-review-feedback').textContent.includes('已保留')"));assert.equal(await js(`items.find(i=>i.id===${JSON.stringify(first)}).status`),'keep');assert.notEqual(await js('selectedId'),first);
 await js("$('quickReviewUndo').click()");await wait(450);await idle();assert.equal(await js('selectedId'),first);
 await key('W');assert(await js("document.querySelector('.quick-review-feedback').textContent.includes('待删暂存')"));assert.equal(await js(`items.find(i=>i.id===${JSON.stringify(first)}).status`),'reject');assert.notEqual(await js('selectedId'),first);
 assert(await js("!document.querySelector('.quick-review-reject-host .drawer-peek-button').hidden"));
 const checkDrawerSpace=async()=>{
  const geometry=await js(`(()=>{const host=document.querySelector('.quick-review-reject-host').getBoundingClientRect(),panel=$('rejectDrawer').getBoundingClientRect(),inspector=document.querySelector('.inspector').getBoundingClientRect();return {hostRight:host.right,panelRight:panel.right,contentLeft:inspector.left,contentRight:inspector.right,width:innerWidth,shade:getComputedStyle(document.querySelector('.drawer-shade')).display};})()`);
  assert(geometry.panelRight<=geometry.hostRight+1,'Drawer must stay inside its reserved column');
  assert(geometry.hostRight<=geometry.contentLeft,'Drawer must not cover preview or controls');
  assert(geometry.contentRight<=geometry.width,'Review content must fit the window');
  assert.equal(geometry.shade,'none','Docked drawer must not shade review content');
 };
 await checkDrawerSpace();
 await js("document.querySelector('.drawer-peek-button').click()");
 assert(await js('rejectDrawer.isOpen()'));
 for(const width of [1000,1450]){window.setSize(width,940);await wait(600);await checkDrawerSpace();}
 await js("document.querySelector('.drawer-multi-toggle').click()");await wait(300);await checkDrawerSpace();
 if(output)await fs.writeFile(path.join(output,'quick-review-docked-drawer.png'),(await window.webContents.capturePage()).toPNG());
 await js("document.querySelector('.drawer-multi-toggle').click()");
 await js(`[...document.querySelectorAll('[data-rejected]')].find(tile=>tile.dataset.rejected===${JSON.stringify(first)}).click()`);
 assert.equal(await js('selectedId'),first);
 assert.equal(await js("$('quickReviewStatus').textContent"),'待删');

 await js("$('quickReviewUndo').click()");await wait(450);await idle();assert.equal(await js('selectedId'),first);
 await key('Delete');assert.equal(await js(`items.find(i=>i.id===${JSON.stringify(first)}).status`),'reject');
 await js("$('quickReviewUndo').click()");await wait(450);await idle();assert.equal(await js('selectedId'),first);
 const rect=await js("(()=>{const r=$('preview').getBoundingClientRect();return {x:r.x+30,y:r.y+30}})()");
 for(const [button,status]of [['left','keep'],['right','reject']]){
  window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(rect.x),y:Math.round(rect.y)});
  window.webContents.sendInputEvent({type:'mouseDown',x:Math.round(rect.x),y:Math.round(rect.y),button,clickCount:1});
  window.webContents.sendInputEvent({type:'mouseUp',x:Math.round(rect.x),y:Math.round(rect.y),button,clickCount:1});
  await wait(450);await idle();assert.equal(await js(`items.find(i=>i.id===${JSON.stringify(first)}).status`),status);assert.notEqual(await js('selectedId'),first);
  await js("$('quickReviewUndo').click()");await wait(450);await idle();assert.equal(await js('selectedId'),first);
 }
 window.webContents.sendInputEvent({type:'mouseWheel',x:Math.round(rect.x),y:Math.round(rect.y),deltaY:-120,deltaX:0});await wait(450);await idle();
 assert.notEqual(await js('selectedId'),first);
 await key('Escape');assert.equal(await js('quickReview.isActive()'),false);assert(await js("Boolean(document.querySelector('.library #rejectDrawer'))"));
 assert.equal(await js("$('preview').querySelectorAll('.quick-review-snapshot').length"),0);
 // Keep entry geometry independent of the pointer's last adaptive-pane focus.
 await js("paneController.setInteraction(true);document.querySelector('.workspace').style.gridTemplateColumns='minmax(250px,50%) 9px minmax(0,1fr)'");
 for(const width of [1000,1450]){
  window.setSize(width,940);await wait(700);
  const geometry=await js("(()=>{const e=$('quickReviewButton').getBoundingClientRect(),a=document.querySelector('.library-tools .top-actions').getBoundingClientRect(),s=document.querySelector('.folder-navigation').getBoundingClientRect(),p=document.querySelector('.library-tools').getBoundingClientRect();return {top:e.top,bottom:e.bottom,left:e.left,right:e.right,actionsBottom:a.bottom,searchTop:s.top,panelLeft:p.left,panelRight:p.right};})()");
  assert(geometry.bottom<=geometry.actionsBottom&&geometry.bottom<=geometry.searchTop);
  assert(geometry.left>=geometry.panelLeft&&geometry.right<=geometry.panelRight);
  const search=await js("(()=>{const s=document.querySelector('.top-actions .search').getBoundingClientRect(),p=document.querySelector('.top-actions').getBoundingClientRect();return {left:s.left,right:s.right,top:s.top,bottom:s.bottom,width:s.width,pLeft:p.left,pRight:p.right,pTop:p.top,pBottom:p.bottom,pWidth:p.width};})()");
  assert(search.left>=search.pLeft&&search.right<=search.pRight);
  assert(search.top>=search.pTop&&search.bottom<=search.pBottom);
  assert(search.width<search.pWidth*.6);assert(Math.abs(search.right-search.pRight)<1);

 }
 if(output)await fs.writeFile(path.join(output,'quick-review-entry.png'),(await window.webContents.capturePage()).toPNG());
 await js(`(async()=>{
  const videoItem=items.find(i=>i.type==='video'&&!i.removed&&!i.isOriginal&&!i.hasVirtualClips),photo=items.find(i=>i.type==='image'&&!i.removed);
  if(!videoItem||!photo)throw Error('Audio check needs video and photo fixtures');
  libraryView='all';$('statusFilter').value='all';selectedId=videoItem.id;quickReview.open();
  let video=$('preview').querySelector('video');if(!video?.muted)throw Error('First review video should start muted');
  video.muted=false;video.volume=.4;
  quickReview.selectRejected(photo.id);quickReview.selectRejected(videoItem.id);
  video=$('preview').querySelector('video');if(video.muted||Math.abs(video.volume-.4)>.001)throw Error('Unmute or volume lost across photo');
  video.muted=true;await new Promise(resolve=>setTimeout(resolve,30));
  quickReview.selectRejected(photo.id);quickReview.selectRejected(videoItem.id);
  if(!$('preview').querySelector('video').muted)throw Error('Mute preference lost');
  video=$('preview').querySelector('video');video.muted=false;await new Promise(resolve=>setTimeout(resolve,30));
  quickReview.close();selectedId=videoItem.id;quickReview.open();
  if($('preview').querySelector('video').muted)throw Error('Unmute preference lost on re-entry');
  quickReview.close();
 })()`);

 return {libraryEntry:true,distinctDecisionFeedback:true,rapidDecisionGuard:true,mouseLeftKeep:true,mouseRightDiscard:true,deleteKeyDiscards:true,noPendingAction:true,animatedDirections:motion,spaceNext:true,previous:true,keepAdvances:true,rejectAdvances:true,undo:true,wheelNavigation:true,escapeExit:true};
};

