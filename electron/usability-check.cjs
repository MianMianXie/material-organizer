const assert=require('node:assert/strict');
module.exports=async({window})=>{
 const result=await window.webContents.executeJavaScript(`(async()=>{
  const ids=['markIn','markOut','demoButton','saveButton'];if(ids.some(id=>document.getElementById(id)))throw Error('Redundant controls remain');
  endBatch();for(const i of items){i.removed=false;i.status='pending';}document.getElementById('searchInput').value='';document.getElementById('statusFilter').value='all';render();
  const video=filtered().find(i=>i.type==='video'&&!i.virtualClip);if(!video)throw Error('Video sample missing');beginBatch();batchIds.clear();batchIds.add(video.id);updateBatchUi();document.getElementById('batchButton').click();
  if(document.getElementById('compressPanel').hidden||!document.getElementById('renamePanel').hidden)throw Error('Working compression should be the initial tool');
  if(compressionCandidates().length!==1||compressionCandidates()[0].id!==video.id)throw Error('Compression ignored checked materials');
  if(!document.getElementById('exportPlan').closest('dialog'))throw Error('Record export unavailable in tools');
  document.getElementById('batchDialog').close();batchIds.clear();updateBatchUi();document.getElementById('batchButton').click();if(!document.getElementById('beginCompress').disabled)throw Error('Empty selection must not compress entire library');document.getElementById('batchDialog').close();endBatch();
  return {primaryControlsSimplified:true,advancedToolsAvailable:true,compressionRespectsSelection:true,noSelectionNoAccidentalBatch:true};
 })()`);assert(result.compressionRespectsSelection);return result;
};
