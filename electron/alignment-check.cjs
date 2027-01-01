const assert=require('node:assert/strict');const fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output})=>{
 const js=source=>window.webContents.executeJavaScript(source),wait=ms=>new Promise(r=>setTimeout(r,ms));window.show();window.focus();
 await js(`libraryView='all';$('searchInput').value='';$('statusFilter').value='all';for(const i of items){i.status='pending';i.removed=false;}render();selectItem(filtered().find(i=>i.type==='video').id);paneController.setInteraction(true);document.querySelector('.workspace').style.gridTemplateColumns='minmax(250px,45%) 9px minmax(0,1fr)';`);
 const results=[];
 for(const [width,height]of [[1450,940],[1000,700]]){
  window.setSize(width,height);await js("selectItem(filtered().find(i=>i.type==='video').id);paneController.setInteraction(true);document.querySelector('.workspace').style.gridTemplateColumns='minmax(250px,45%) 9px minmax(0,1fr)'");await wait(850);await js("$('preview').querySelector('video')?.pause()");
  const measure=await js(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),preview=r('#preview'),title=r('.selection-title'),library=r('.library-title'),ruler=r('.timeline-ruler'),track=r('.timeline-track'),bar=r('.top-actions'),search=r('.top-actions .search'),play=r('#playPause'),confirm=r('#confirmSegments');return {width:innerWidth,overflow:document.body.scrollWidth>innerWidth,titleDifference:Math.abs(title.top-library.top),rulerDifference:Math.abs(ruler.left-preview.left),trackDifference:Math.abs(track.left-preview.left),toolbarDifference:Math.abs(play.top-confirm.top),searchFits:search.right<=bar.right+1,bottom:r('.app-bottom').bottom,height:innerHeight};})()`);
  assert(!measure.overflow);assert(measure.titleDifference<1);assert(measure.rulerDifference<1);assert(measure.trackDifference<1);assert(measure.toolbarDifference<1);assert(measure.searchFits);assert(measure.bottom<=measure.height);results.push(measure);
  await fs.writeFile(path.join(output,'aligned-video-'+width+'.png'),(await window.webContents.capturePage()).toPNG());
  await js('beginBatch();selectAllVisible()');await wait(300);
  assert(await js(`(()=>{const bar=$('batchSelectionBar').getBoundingClientRect(),filter=$('statusFilter').getBoundingClientRect();return Math.abs(bar.top-filter.top)<4;})()`));await js('endBatch()');
 }
 await js(`const rejected=items.find(i=>i.type==='image');rejected.status='reject';rejectDrawer.render();quickReview.open();rejectDrawer.open()`);await wait(1000);
 assert(await js(`(()=>{const host=document.querySelector('.quick-review-reject-host').getBoundingClientRect(),inspector=document.querySelector('.inspector').getBoundingClientRect();return host.right<=inspector.left&&document.querySelector('.app-bottom').getBoundingClientRect().bottom<=innerHeight;})()`));
 await fs.writeFile(path.join(output,'aligned-quick-review.png'),(await window.webContents.capturePage()).toPNG());await js('quickReview.close()');return {alignment:results,batchToolbar:true,quickReviewAndDrawer:true};
};
