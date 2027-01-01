const fs=require('node:fs/promises');const path=require('node:path');const assert=require('node:assert/strict');const tools=require('./media.cjs');
module.exports=async({window,importPaths,mediaBinary,testRoot})=>{
 if(process.argv.includes('--home-only')){
  const run=code=>window.webContents.executeJavaScript(code);
  const initial=await run("({page:homeNavigation.getCurrent(),visible:!document.getElementById('homeScreen').hidden,entries:document.querySelectorAll('.home-card').length})");
  assert.equal(initial.page,'home');assert(initial.visible);assert.equal(initial.entries,4);
  for(const id of ['filter','trim','color','edit']){
   const state=await run(`(()=>{document.querySelector('.home-card[data-open="${id}"]').click();return {page:homeNavigation.getCurrent(),workspace:!document.querySelector('.workspace').inert,placeholder:!document.querySelector('.module-screen').hidden};})()`);
   assert.equal(state.page,id);assert.equal(state.workspace,['filter','trim'].includes(id));assert.equal(state.placeholder,['color','edit'].includes(id));
   await run('homeNavigation.openHome()');
  }
  window.show();await new Promise(r=>setTimeout(r,300));
  const output=path.join(testRoot,'test-output');await fs.mkdir(output,{recursive:true});
  await fs.writeFile(path.join(output,'home-screen.png'),(await window.webContents.capturePage()).toPNG());
  console.log('Home navigation checks passed');return;
 }
 await window.webContents.executeJavaScript("window.homeNavigation.openModule('filter')");
 const folder=process.argv.find(arg=>arg.startsWith('--test-folder='))?.slice('--test-folder='.length);if(!folder)throw Error('Missing --test-folder');
 const output=path.join(testRoot,'test-output');await fs.mkdir(output,{recursive:true});
 const errors=[];window.webContents.on('console-message',details=>{if(details.level==='error')errors.push(details.message);});
 const started=Date.now();const dialogApi=require('electron').dialog;const open=dialogApi.showOpenDialog;let result;dialogApi.showOpenDialog=async()=>({canceled:false,filePaths:[folder]});try{result=await window.webContents.executeJavaScript('window.desktop.openFolder()');}finally{dialogApi.showOpenDialog=open;}const scanMs=Date.now()-started;assert(result.items.length>0);
 await window.webContents.executeJavaScript(`desktopImport(()=>Promise.resolve(${JSON.stringify(result)}))`);
 await window.webContents.executeJavaScript("window.homeNavigation?.openModule('filter')");
 if(process.argv.includes('--quick-playback-only')){console.log(JSON.stringify(await require('./quick-playback-check.cjs')({window,output})));return;}
 if(process.argv.includes('--toolbar-only')){console.log(JSON.stringify(await require('./annotated-ui-check.cjs')({window,output})));return;}
 if(process.argv.includes('--alignment-only')){console.log(JSON.stringify(await require('./alignment-check.cjs')({window,output})));return;}
 if(process.argv.includes('--drawer-motion-only')){console.log(JSON.stringify(await require('./drawer-motion-check.cjs')({window,output})));return;}
 if(process.argv.includes('--playback-only')){console.log(JSON.stringify(await require('./playback-check.cjs')({window,output})));return;}
 if(process.argv.includes('--optimization-only')){console.log(JSON.stringify(await require('./optimization-check.cjs')({window,output})));return;}
 if(process.argv.includes('--photo-export-only')){console.log(JSON.stringify(await require('./photo-export-check.cjs')({window,output})));return;}
 if(process.argv.includes('--grid-width-only')){console.log(JSON.stringify(await require('./grid-width-check.cjs')({window,output})));return;}
 if(process.argv.includes('--quick-review-only')){console.log(JSON.stringify(await require('./quick-review-check.cjs')({window,output})));return;}
 if(process.argv.includes('--interaction-perf-only')){await require('./interaction-perf.cjs')({window,output});return;}
 if(process.argv.includes('--subfolders-only')){console.log(JSON.stringify(await require('./subfolders-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--import-menu-only')){console.log(JSON.stringify(await require('./import-menu-check.cjs')({window})));return;}
 if(process.argv.includes('--unified-import-only')){console.log(JSON.stringify(await require('./unified-import-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--adaptive-library-only')){console.log(JSON.stringify(await require('./adaptive-library-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--usability-only')){console.log(JSON.stringify(await require('./usability-check.cjs')({window})));return;}
 if(process.argv.includes('--folder-actions-only')){console.log(JSON.stringify(await require('./folder-actions-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--folder-view-only')){console.log(JSON.stringify(await require('./folder-view-check.cjs')({window,output,result})));return;}
 await window.webContents.executeJavaScript("libraryView='all';render()");
 if(process.argv.includes('--drop-only')){console.log(JSON.stringify(await require('./drop-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--selection-only')){console.log(JSON.stringify(await require('./selection-check.cjs')({window,output})));return;}
 if(process.argv.includes('--batch-only')){console.log(JSON.stringify(await require('./batch-check.cjs')({window,output})));return;}
 if(process.argv.includes('--folders-only')){console.log(JSON.stringify(await require('./folders-check.cjs')({window,output,result})));return;}
 if(process.argv.includes('--confirm-only')){console.log(JSON.stringify(await require('./confirm-check.cjs')({window,output,mediaBinary})));return;}
 if(process.argv.includes('--drawer-only')){console.log(JSON.stringify(await require('./drawer-check.cjs')({window,output})));return;}
 if(process.argv.includes('--reset-only')){console.log(JSON.stringify(await require('./reset-check.cjs')({window})));return;}
 if(process.argv.includes('--keyboard-only')){console.log(JSON.stringify(await require('./keyboard-check.cjs')({window})));return;}
 if(process.argv.includes('--visual-only')){window.show();window.focus();await window.webContents.executeJavaScript(`(async()=>{selectItem(items.find(i=>i.type==='video'&&!i.removed&&!i.isOriginal).id);await new Promise(r=>setTimeout(r,1600));selected().segments=[{start:1.2,end:3.4},{start:5.1,end:7.2}];timeline.select(0);renderSegments();})()`);for(const [width,height]of [[1450,940],[1000,700]]){window.setSize(width,height);await new Promise(r=>setTimeout(r,500));await fs.writeFile(path.join(output,`graphite-${width}.png`),(await window.webContents.capturePage()).toPNG());}return;}
 if(process.argv.includes('--perf-only')){await require('./perf.cjs')({window,output});return;}
 const interactionChecks=await require('./ui-checks.cjs')({window,output});
 if(process.argv.includes('--layout-only')){console.log(JSON.stringify(interactionChecks));return;}
 await window.webContents.executeJavaScript(`selectItem(items.find(i=>i.type==='image').id)`);
 const checks=await window.webContents.executeJavaScript(`(async()=>{await recordsReady;const wait=ms=>new Promise(r=>setTimeout(r,ms));for(let n=0;n<50;n++){if(document.querySelector('#preview img')?.naturalWidth)break;await wait(100);}const first=selected();if(!first)throw Error('No selected item');const decoded=document.querySelector('#preview img')?.naturalWidth||0;setStatus('keep');await persist();const restored=await window.desktop.loadRecords();if(restored[first.id]?.status!=='keep')throw Error('Persistence failed');const videoItem=items.find(i=>i.type==='video');if(videoItem){selectItem(videoItem.id);for(let n=0;n<80;n++){if(document.querySelector('video')?.readyState>=1)break;await wait(100);}if(!document.querySelector('video')?.duration)throw Error('Video metadata failed');videoItem.segments.push({start:0,end:1});renderSegments();if(!selected().segments.length)throw Error('Segment failed');}const total=items.length;document.getElementById('searchInput').value=first.name;render();if(!filtered().some(i=>i.id===first.id))throw Error('Search failed');document.getElementById('searchInput').value='';render();selectItem(first.id);return {total,decoded,persisted:true,video:!!videoItem,nodeIntegration:typeof require,layoutFits:document.body.scrollWidth<=innerWidth};})()`);
 assert(checks.decoded>0,'Photo must decode');assert.equal(checks.nodeIntegration,'undefined');assert(checks.layoutFits);
 checks.playback=await window.webContents.executeJavaScript(`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));const item=items.find(i=>i.type==='video');if(!item)return null;selectItem(item.id);const video=document.querySelector('video');video.muted=true;await video.play();for(let n=0;n<40&&video.currentTime<.1;n++)await wait(100);const result={width:video.videoWidth,height:video.videoHeight,advanced:video.currentTime>0};video.pause();return result;})()`,true);
 assert(checks.playback?.advanced,'Video must actually play');assert(checks.playback.width>0);
 window.setSize(1000,700);await new Promise(resolve=>setTimeout(resolve,350));await fs.writeFile(path.join(output,'desktop-video.png'),(await window.webContents.capturePage()).toPNG());
 await window.webContents.executeJavaScript(`selectItem(items.find(i=>i.type==='image').id)`);
 for(const [width,height]of [[1450,940],[1000,700]]){window.setSize(width,height);await new Promise(resolve=>setTimeout(resolve,250));const fit=await window.webContents.executeJavaScript(`({width:innerWidth,body:document.body.scrollWidth,height:innerHeight,bottom:document.querySelector('.app-bottom').getBoundingClientRect().bottom,preview:document.getElementById('preview').getBoundingClientRect().height})`);assert(fit.body<=fit.width);assert(fit.bottom<=fit.height+1);assert(fit.preview>150);await fs.writeFile(path.join(output,`desktop-${width}.png`),(await window.webContents.capturePage()).toPNG());}
 const source=result.items.find(item=>item.type==='video')?.files.find(f=>f.type==='video');let clip=null;
 if(source){const dialog=require('electron').dialog;const originalDialog=dialog.showOpenDialog;dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});try{
  const before=await fs.stat(source.path);
  const clips=await window.webContents.executeJavaScript(`window.desktop.exportClips(${JSON.stringify({fileId:source.id,segments:[{start:1,end:3}],mode:'lossless'})})`);assert.equal(clips.length,1);const info=await tools.probe(mediaBinary('ffprobe'),clips[0].path);assert(info.streams.some(s=>s.codec_type==='video'));assert(Number(info.format.duration)>0);clip={name:clips[0].name,duration:info.format.duration};
  const exact=await window.webContents.executeJavaScript(`window.desktop.exportClips(${JSON.stringify({fileId:source.id,segments:[{start:1,end:1.5}],mode:'exact'})})`);assert(Math.abs(exact[0].duration-.5)<.15);checks.exactDuration=exact[0].duration;
  const compressed=await window.webContents.executeJavaScript(`window.desktop.compress(${JSON.stringify({ids:[source.id],profile:'balanced',bitrate:8})})`);assert.equal(compressed.length,1);const compressedInfo=await tools.probe(mediaBinary('ffprobe'),compressed[0].path);assert(compressedInfo.streams.some(s=>s.codec_name==='h264'));checks.compressedSize=(await fs.stat(compressed[0].path)).size;
  checks.cancelled=await window.webContents.executeJavaScript(`(async()=>{const unsubscribe=window.desktop.onProgress(()=>window.desktop.cancelTask());try{const result=await window.desktop.compress(${JSON.stringify({ids:[source.id],profile:'balanced',bitrate:8})});return result?.cancelled===true;}finally{unsubscribe();}})()`);assert(checks.cancelled,'Cancellation must propagate to the media process');
  const after=await fs.stat(source.path);assert.equal(after.size,before.size);assert.equal(after.mtimeMs,before.mtimeMs);checks.sourceUnchanged=true;
  const leftovers=(await fs.readdir(output)).filter(name=>name.startsWith('.processing-'));assert.equal(leftovers.length,0);
 }finally{dialog.showOpenDialog=originalDialog;}}
 const report={scanMs,...interactionChecks,...checks,clip,errors};await fs.writeFile(path.join(output,'integration-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
};
