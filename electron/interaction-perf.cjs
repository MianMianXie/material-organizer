const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async({window,output})=>{
 window.show();window.focus();const js=code=>window.webContents.executeJavaScript(code);
 await js(`items=[];folderRoots=[];loadDemo();const sample=items[0];items=Array.from({length:10000},(_,n)=>({...sample,id:'perf-'+n,name:'素材'+n+'.jpg',status:'pending',segments:[]}));selectedId=null;libraryView='all';typeFilter='all';$('searchInput').value='';$('statusFilter').value='all';render();paneController.setInteraction(true);beginBatch();`);
 const result=await js(`(()=>{
  const measure=(count,fn)=>{const values=[];for(let n=0;n<count;n++){const t=performance.now();fn(n);values.push(performance.now()-t);}values.sort((a,b)=>a-b);return {medianMs:values[Math.floor(values.length/2)],p95Ms:values[Math.floor(values.length*.95)]};};
  const bounds=$('grid').getBoundingClientRect(),r={left:bounds.left+8,right:bounds.left+300,top:bounds.top+8,bottom:bounds.top+220};
  const hits=rect=>virtualLibrary.selectionHits?virtualLibrary.selectionHits(rect):virtualLibrary.selectionRects().filter(t=>t.right>rect.left&&t.left<rect.right&&t.bottom>rect.top&&t.top<rect.bottom).map(t=>t.id);
  virtualLibrary.settle?.();
  const ui=measure(80,n=>{batchIds.clear();batchIds.add('perf-'+n);updateBatchUi();});
  const hitTest=measure(120,()=>hits(r));
  const renderTime=measure(15,()=>render({preserveLibraryScroll:true}));
  const expected=virtualLibrary.selectionRects().filter(t=>t.right>r.left&&t.left<r.right&&t.bottom>r.top&&t.top<r.bottom).map(t=>t.id).sort();
  const actual=hits(r).sort();
  if(virtualLibrary.selectionHits){
   for(const scroll of [0,10000]){
    $('grid').scrollTop=scroll;virtualLibrary.layout();virtualLibrary.settle();
    const rects=virtualLibrary.selectionRects();
    for(let n=0;n<40;n++){
     const left=bounds.left+(n*37)%320,top=bounds.top+(n*31)%420,area={left,top,right:left+30+(n*17)%260,bottom:top+20+(n*23)%330};
     const expected=rects.filter(t=>t.right>area.left&&t.left<area.right&&t.bottom>area.top&&t.top<area.bottom).map(t=>t.id).sort(),actual=virtualLibrary.selectionHits(area).sort();
     if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('Spatial selection diverged at '+JSON.stringify({scroll,area,expected,actual}));
    }
   }
  }
  $('grid').scrollTop=0;virtualLibrary.layout();virtualLibrary.settle();const first=virtualLibrary.selectionRects()[0],gridBounds=$('grid').getBoundingClientRect();if(Math.abs(first.left-gridBounds.left-12)>1||Math.abs(first.top-gridBounds.top-12)>1)throw Error('Leading empty grid slots');
  selectAllVisible();const all=batchIds.size;
  if(typeof invertBatchSelection==='function'){invertBatchSelection();if(batchIds.size!==0)throw Error('Invert all failed');invertBatchSelection();if(batchIds.size!==10000)throw Error('Invert empty failed');clearBatchSelection();if(batchIds.size!==0||!batchMode)throw Error('Clear selection failed');}
  return {items:items.length,domCards:virtualLibrary.count(),selectionUi:ui,marqueeHitTest:hitTest,fullRender:renderTime,expected,actual,selectAllCount:all};
 })()`);
 assert.deepEqual(result.actual,result.expected);assert.equal(result.selectAllCount,10000);assert(result.domCards<120);
 await fs.writeFile(path.join(output,'interaction-performance.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 return result;
};
