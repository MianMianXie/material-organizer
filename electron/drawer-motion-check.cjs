const assert=require('node:assert/strict');
module.exports=async({window,output})=>{
 window.show();window.focus();
 const js=code=>window.webContents.executeJavaScript(code);
 window.webContents.debugger.attach('1.3');
 try {
  await window.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  const result=await js(`(async()=>{
   libraryView='all';typeFilter='all';$('searchInput').value='';$('statusFilter').value='all';for(const i of items)i.status='pending';for(const i of items.filter(i=>i.type==='image').slice(0,4))i.status='reject';selectedId=null;render();quickReview.open();
   await new Promise(resolve=>setTimeout(resolve,400));const media=items.find(i=>i.type==='image'&&i.status!=='reject');media.status='reject';rejectDrawer.receive(media);
   const frames=[];let previousTime=0;const sample=async(label,ms)=>{const start=performance.now();do{const frameTime=await new Promise(requestAnimationFrame),gap=previousTime?frameTime-previousTime:0;previousTime=frameTime;const host=document.querySelector('.quick-review-reject-host').getBoundingClientRect(),panel=$('rejectDrawer').getBoundingClientRect(),content=document.querySelector('.inspector').getBoundingClientRect(),p=Math.max(0,Math.min(1,rejectDrawer.state().progress));frames.push({label,gap,error:Math.abs(host.width-24-p*panel.width),overlap:host.right>content.left+.5,progress:p});}while(performance.now()-start<ms);};
   await sample('peek',180);rejectDrawer.open();await sample('open',180);rejectDrawer.close();await sample('reverse-close',100);rejectDrawer.open();await sample('reverse-open',700);rejectDrawer.close();await sample('close',700);
   const gaps=frames.map(f=>f.gap).filter(g=>g>0).sort((a,b)=>a-b);const result={lateFrames:frames.filter(f=>f.gap>25).map(f=>({phase:f.label,ms:f.gap})),p95FrameMs:gaps[Math.floor(gaps.length*.95)],maxFrameMs:gaps.at(-1),frames:frames.length,maxSyncError:Math.max(...frames.map(f=>f.error)),overlap:frames.some(f=>f.overlap),movingFrames:frames.filter(f=>f.progress>.01&&f.progress<.99).length,closed:rejectDrawer.state().progress};quickReview.close();return result;
  })()`);
  await require('node:fs/promises').writeFile(require('node:path').join(output,'drawer-motion.json'),JSON.stringify(result,null,2));
  assert(result.movingFrames>5,'Drawer should animate');assert(result.maxSyncError<1,'Drawer and preview reservation move out of sync: '+result.maxSyncError);assert(!result.overlap);assert(result.closed<.01);
  await window.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert(await js(`(()=>{appMotion.setMode('full',false);quickReview.open();rejectDrawer.open();return !appMotion.reduced.matches&&rejectDrawer.state().progress<1;})()`),'Full motion must override system reduced-motion');
  assert(await js(`(()=>{appMotion.setMode('system',false);quickReview.close();return true;})()`));
  assert(await js(`(()=>{quickReview.open();rejectDrawer.open();const p=rejectDrawer.state().progress;rejectDrawer.close();const closed=rejectDrawer.state().progress;quickReview.close();return p===1&&closed===0;})()`),'Reduced motion should complete directly');
  return {...result,reducedMotion:true};
 } finally {window.webContents.debugger.detach();}
};
