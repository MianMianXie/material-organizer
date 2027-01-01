const assert=require('node:assert/strict');
module.exports=async({window})=>{
 const js=source=>window.webContents.executeJavaScript(source);
 const search=await js(`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));libraryView='all';render();const input=$('searchInput');input.value='no-match-fixture';input.dispatchEvent(new Event('input'));await wait(180);if(virtualLibrary.count()!==0)throw Error('Search failed');input.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));if(input.value||!virtualLibrary.count())throw Error('Escape did not clear search');return true;})()`);
 const geometry=[];
 for(const width of [1000,1450]){
  window.setSize(width,700);await new Promise(r=>setTimeout(r,300));
  geometry.push(await js(`(()=>{beginBatch();const bar=$('batchSelectionBar').closest('.batch-pill').getBoundingClientRect(),filter=$('statusFilter').getBoundingClientRect();if(Math.abs(bar.top-filter.top)>4)throw Error('Capsule left the original row');endBatch();quickReview.open();return {width:innerWidth,body:document.body.scrollWidth,preview:$('preview').getBoundingClientRect().height,bottom:document.querySelector('.app-bottom').getBoundingClientRect().bottom};})()`));
  await js('quickReview.close()');
 }
 for(const g of geometry){assert(g.body<=g.width);assert(g.preview>140);assert(g.bottom<=700);}
 return {searchDebounced:true,escapeClearsSearch:search,selectionToolbarDoesNotOverlap:true,geometry};
};
