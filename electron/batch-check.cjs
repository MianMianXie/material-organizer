const assert=require('node:assert/strict');const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output})=>{
 window.show();window.focus();const js=source=>window.webContents.executeJavaScript(source);
 const result=await js(`(async()=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms));endBatch();for(const i of items)i.status='pending';document.getElementById('searchInput').value='';document.getElementById('statusFilter').value='all';typeFilter='all';render();
  const video=items.find(i=>i.type==='video');video.segments=[{start:1,end:2}];selectItem(video.id);document.getElementById('exitEditingButton').click();if(selectedId!==null||document.querySelector('#preview video')||video.segments.length!==1)throw Error('Exit must preserve edits and clear preview');if(paneController.state().target!==70)throw Error('Exit did not return to library');
  selectItem(video.id);document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));if(selectedId!==null)throw Error('Escape did not exit');
  const visible=filtered(),ids=visible.slice(0,8).map(i=>i.id);const click=(id,modifiers={})=>{virtualLibrary.ensureVisible(id);const card=[...document.querySelectorAll('.card')].find(c=>c.dataset.id===id);card.dispatchEvent(new MouseEvent('click',{bubbles:true,...modifiers}));};
  click(ids[0]);click(ids[1],{ctrlKey:true});if(!batchMode||batchIds.size!==2||selectedId!==null)throw Error('Ctrl click must select two without opening editor');click(ids[5],{shiftKey:true});if(batchIds.size!==5||!ids.slice(1,6).every(id=>batchIds.has(id)))throw Error('Shift range failed');if(document.querySelectorAll('.batch-picked').length!==5)throw Error('Checked card indication missing');
  await setBatchStatus('keep');if(!ids.slice(1,6).every(id=>items.find(i=>i.id===id).status==='keep'))throw Error('Bulk keep failed');if(items.find(i=>i.id===ids[0]).status!=='pending')throw Error('Unselected item changed');
  document.getElementById('searchInput').value=visible[0].name;render();const expected=filtered().map(i=>i.id);selectAllVisible();if(batchIds.size!==expected.length||!expected.every(id=>batchIds.has(id)))throw Error('Select all must respect search');await setBatchStatus('pending');
  document.getElementById('searchInput').value='';render();batchIds.clear();updateBatchUi();if(batchIds.size)throw Error('Clear selection failed');for(const id of ids.slice(1,4))click(id);await setBatchStatus('reject');if(!ids.slice(1,4).every(id=>items.find(i=>i.id===id).status==='reject'))throw Error('Bulk reject failed');if(batchIds.size)throw Error('Rejected items remained checked in main library');if(document.querySelectorAll('[data-rejected]').length<3)throw Error('Rejected items missing from drawer');
  const records=await window.desktop.loadRecords(),target=items.find(i=>i.id===ids[1]),record=target.virtualClip?records[target.sourceId]?.clips?.find(c=>c.id===target.id):records[target.id];if(record?.status!=='reject')throw Error('Bulk status was not saved');
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'a',ctrlKey:true,bubbles:true,cancelable:true}));if(batchIds.size!==filtered().length)throw Error('Ctrl+A missed offscreen materials');document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));if(batchMode||batchIds.size)throw Error('Escape did not exit multiselect');
  beginBatch();for(const id of ids.slice(4,7))batchIds.add(id);updateBatchUi();rejectDrawer.close();await wait(1800);
  return {exitButton:true,escapeExit:true,editsKept:true,ctrlMultiselect:true,shiftRange:true,visibleCheckmarks:true,bulkKeep:true,bulkReject:true,unselectedUnchanged:true,searchScopedSelectAll:true,ctrlAIncludesOffscreen:true,clearSelection:true,persisted:true};
 })()`);
 assert(result.exitButton&&result.bulkReject);
 assert(await js("$('batchSelectionBar').closest('.batch-pill')!==null"));
 await js('window.pillSelection=[...batchIds];endBatch()');await new Promise(r=>setTimeout(r,300));
 const capsule=await js(`(async()=>{const button=$('batchSelectToggle'),pill=button.closest('.batch-pill'),before=button.getBoundingClientRect(),collapsed=pill.getBoundingClientRect().width;beginBatch();for(const id of window.pillSelection)batchIds.add(id);updateBatchUi();let drift=0;const started=performance.now();do{await new Promise(requestAnimationFrame);const current=button.getBoundingClientRect();drift=Math.max(drift,Math.abs(current.x-before.x),Math.abs(current.y-before.y));}while(performance.now()-started<320);return {drift,collapsed,expanded:pill.getBoundingClientRect().width};})()`);
 assert(capsule.drift<1,'Multiselect toggle must remain anchored');assert(capsule.expanded>capsule.collapsed,'Capsule should expand from original button');
 await fs.writeFile(path.join(output,'batch-pill.png'),(await window.webContents.capturePage()).toPNG());
 await js("$('grid').dispatchEvent(new MouseEvent('click',{bubbles:true}))");assert.equal(await js('batchMode'),false);assert.equal(await js('batchIds.size'),0);
await fs.writeFile(path.join(output,'batch-selection.png'),(await window.webContents.capturePage()).toPNG());return result;
};
