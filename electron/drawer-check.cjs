const assert=require('node:assert/strict');const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output})=>{
 window.show();window.focus();
 const landing=await window.webContents.executeJavaScript(`(async()=>{await recordsReady;const wait=ms=>new Promise(r=>setTimeout(r,ms));for(const item of items)item.status='pending';render();selectItem(items[0].id);await wait(500);setStatus('reject');await wait(250);if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('.drawer-flight'))throw Error('Transfer was not visible');for(let n=0;n<80&&rejectDrawer.state().flights;n++)await wait(30);const tile=document.querySelector('[data-rejected]'),rect=tile.getBoundingClientRect(),library=document.querySelector('.library').getBoundingClientRect();if(!tile||getComputedStyle(tile).opacity!=='1')throw Error('Real tile did not replace flying cover');if(rect.left<library.left||rect.right>library.right)throw Error('Landed material not visible in peek');if(rejectDrawer.state().progress*document.querySelector('.reject-drawer').offsetWidth<145)throw Error('Drawer closed before showing arrival');const result={visibleLanding:true,coverRemainsVisible:true,drawerGrid:getComputedStyle(document.querySelector('.drawer-list')).display==='grid'};return result;})()`);
 await fs.writeFile(path.join(output,'drawer-arrival.png'),(await window.webContents.capturePage()).toPNG());
 await window.webContents.executeJavaScript(`(async()=>{
  const tile=document.querySelector('[data-rejected]');
  const bounds=tile.getBoundingClientRect();
  const hit=document.elementFromPoint(bounds.left+bounds.width/2,bounds.top+bounds.height/2);
  if(!hit?.matches('.drawer-peek-button'))throw Error('Peek surface is not clickable');
  hit.click();
  await new Promise(resolve=>setTimeout(resolve,500));
  const drawer=document.querySelector('.reject-drawer');
  if(!rejectDrawer.isOpen()||drawer.inert||drawer.offsetWidth<Math.min(450,drawer.parentElement.clientWidth-12))throw Error('Peek did not open the wider drawer');
  rejectDrawer.close();
 })()`);
 const result=await window.webContents.executeJavaScript(`(async()=>{await recordsReady;const wait=ms=>new Promise(r=>setTimeout(r,ms));for(const item of items)item.status='pending';document.getElementById('searchInput').value='';document.getElementById('statusFilter').value='all';render();const [first,second]=filtered();first.segments=[{start:1,end:2}];selectItem(first.id);await wait(600);setStatus('reject');if(first.status!=='reject'||filtered().some(i=>i.id===first.id))throw Error('Excluded item remained in main list');if(!document.getElementById('rejectDrawerToggle').textContent.includes('1'))throw Error('Drawer counter failed');if(selectedId!==second.id)throw Error('Next material was not selected');if(first.segments.length!==1)throw Error('Source markers changed');rejectDrawer.open();await wait(700);document.querySelector('[data-rejected]').click();if(selectedId!==first.id)throw Error('Drawer preview failed');if(document.getElementById('selectionIndex').textContent!=='排除暂存')throw Error('Drawer preview context missing');document.querySelector('[data-restore]').click();if(first.status!=='pending'||!filtered().some(i=>i.id===first.id))throw Error('Restore failed');selectItem(first.id);setStatus('reject');selectItem(second.id);setStatus('reject');rejectDrawer.open();await wait(700);const records=await window.desktop.loadRecords();if(records[first.id]?.status!=='reject')throw Error('Drawer status not persisted');return {drawerReceives:true,nextSelected:true,restorable:true,segmentsPreserved:true,persisted:true,excludedCount:items.filter(i=>i.status==='reject').length};})()`);
 assert.equal(result.excludedCount,2);
 await window.webContents.executeJavaScript(`(async()=>{
  const toggle=document.querySelector('.drawer-multi-toggle');
  const slot=toggle.closest('.batch-pill-slot');
  const pill=slot.querySelector('.batch-pill');
  const bar=slot.querySelector('.drawer-batch');
  const before=toggle.getBoundingClientRect();
  const collapsed=pill.getBoundingClientRect().width;
  toggle.click();
  document.querySelector('.drawer-select-all').click();
  const started=performance.now();
  let drift=0;
  while(performance.now()-started<280){
   await new Promise(requestAnimationFrame);
   const current=toggle.getBoundingClientRect();
   drift=Math.max(drift,Math.abs(current.x-before.x),Math.abs(current.y-before.y));
  }
  if(bar.hidden||rejectDrawer.state().selected.length!==2)throw Error('Drawer selection capsule did not expand in place');
  const toolbar=pill.getBoundingClientRect(),heading=document.querySelector('.drawer-heading').getBoundingClientRect();if(toolbar.top<heading.bottom)throw Error('Selection toolbar covers drawer heading');
  document.querySelector('.drawer-list').click();
  if(!bar.hidden||rejectDrawer.state().multi||rejectDrawer.state().selected.length)throw Error('Blank click did not end drawer selection');
 })()`);await fs.writeFile(path.join(output,'reject-drawer.png'),(await window.webContents.capturePage()).toPNG());return {...landing,...result};
};
