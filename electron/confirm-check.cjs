const assert=require('node:assert/strict');
const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output,mediaBinary})=>{
 const dialog=require('electron').dialog,originalDialog=dialog.showOpenDialog;let folderPrompts=0;
 const js=code=>window.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms));
 window.show();window.focus();await wait(400);
 const source=await js(`(()=>{const item=items.find(i=>i.name==='DSC_1002.MP4')||items.find(i=>i.type==='video'&&!i.virtualClip);items=items.filter(i=>!i.virtualClip||i.sourceId!==item.id);item.hasVirtualClips=false;item.status='pending';document.getElementById('searchInput').value='';document.getElementById('statusFilter').value='all';render();selectItem(item.id);item.segments=[{start:5,end:6},{start:1,end:2}];renderSegments();return {id:item.id,path:item.files[0].path};})()`);
 const before=await fs.stat(source.path);await wait(600);
 try{
  dialog.showOpenDialog=async()=>{folderPrompts++;throw Error('Confirm must not open an export dialog');};
  await js('confirmSegments()');assert.equal(folderPrompts,0);
  if(!await js("matchMedia('(prefers-reduced-motion: reduce)').matches")){
   assert.equal(await js("document.querySelectorAll('.clip-split-piece').length"),2,'Original cover must split into two visible pieces');
   assert(await js("[...document.querySelectorAll('.clip-split-piece')].every(node=>node.getAnimations()[0]?.effect.getKeyframes()[0].clipPath.includes('inset'))"));
   await js('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');await wait(100);
   await fs.writeFile(path.join(output,'clip-split.png'),(await window.webContents.capturePage()).toPNG());
   for(let n=0;n<40&&await js('clipSplit.isAnimating()');n++)await wait(50);
   assert.equal(await js('clipSplit.isAnimating()'),false);
  }
  assert(await js("document.getElementById('sourceButton').closest('.bottom-actions')!==null"),'Original video button must be in the bottom actions');
  assert.equal(await js("document.querySelector('.selection-head #sourceButton')"),null);

  const result=await js(`(async()=>{const origin=items.find(i=>i.id===${JSON.stringify(source.id)}),clips=items.filter(i=>i.virtualClip&&i.sourceId===origin.id);if(clips.length!==2)throw Error('Two library clips missing');if(filtered().some(i=>i.id===origin.id))throw Error('Original must be folded');if(!clips.every(i=>filtered().some(x=>x.id===i.id)))throw Error('Clips not in library');if(document.getElementById('startInput')||document.getElementById('endInput'))throw Error('Numeric time controls remain');selectItem(clips[0].id);document.getElementById('sourceButton').click();if(selectedId!==origin.id)throw Error('Original preview failed');document.getElementById('sourceButton').click();if(selectedId!==clips[0].id)throw Error('Return to clip failed');setStatus('keep');const records=await window.desktop.loadRecords();if(records[origin.id]?.clips.length!==2||records[origin.id].clips[0].status!=='keep')throw Error('Library clips or status not saved');return {clips:clips.map(i=>({id:i.id,name:i.name,range:i.sourceRange,duration:i.duration})),originalLink:true,persisted:true,noTimeInputs:true};})()`);
  assert.deepEqual(result.clips.map(c=>c.range.start),[1,5]);assert.deepEqual(result.clips.map(c=>c.duration),[1,1]);
  window.show();window.focus();
  for(let n=0;n<60;n++){if(await js("document.querySelector('video')?.readyState>=2"))break;await wait(100);}
  await js("document.querySelector('video').pause();$('timelineRuler').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}))");await wait(100);
  assert(await js("Math.abs(document.querySelector('video').currentTime-1)<.1"),'Clip must start at its own boundary');
  await js("document.querySelector('video').muted=true;togglePlayback()");
  for(let n=0;n<50;n++){if(await js("document.querySelector('video').paused&&document.querySelector('video').currentTime>=1.95"))break;await wait(100);}
  assert(await js("document.querySelector('video').paused&&Math.abs(document.querySelector('video').currentTime-2)<.1"),'Preview must stop at clip end');
  await js("timeline.select(0);togglePlayback()");await wait(250);assert(await js("!document.querySelector('video').paused&&document.querySelector('video').currentTime<1.8"),'Replay should restart within clip');await js("document.querySelector('video').pause()");
  await new Promise(resolve=>{window.webContents.once('did-finish-load',resolve);window.webContents.reload();});
  for(let n=0;n<100;n++){if(await js('typeof items!=="undefined"&&items.some(i=>i.virtualClip)'))break;await wait(100);}
  assert.equal(await js(`items.filter(i=>i.virtualClip&&i.sourceId===${JSON.stringify(source.id)}).length`),2,'Clips must survive reload');
  assert.equal(await js(`items.find(i=>i.id===${JSON.stringify(result.clips[0].id)})?.status`),'keep');
  await js(`selectItem(${JSON.stringify(result.clips[0].id)})`);for(let n=0;n<80;n++){if(await js("document.querySelector('video')?.readyState>=2&&!paneController.state().active"))break;await wait(100);}await wait(1000);
  assert(await js("document.querySelector('video')?.readyState>=2"),'Restored clip must display video');
  await fs.writeFile(path.join(output,'library-clips.png'),(await window.webContents.capturePage()).toPNG());
  const exportDirectory=path.join(output,'explicit-export-'+Date.now());await fs.mkdir(exportDirectory,{recursive:true});
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[exportDirectory]});
  await js(`selectItem(${JSON.stringify(result.clips[1].id)});document.getElementById('exportClipsButton').click();document.getElementById('beginExport').click()`);
  for(let n=0;n<100;n++){if(await js('!exporting'))break;await wait(100);}
  const exported=await fs.readdir(exportDirectory);assert.equal(exported.length,1);assert(exported[0].includes('_片段02'));
  const tools=require('./media.cjs');await tools.run(mediaBinary('ffmpeg'),['-v','error','-i',path.join(exportDirectory,exported[0]),'-t','0.2','-f','null','-']);
  const after=await fs.stat(source.path);assert.equal(before.size,after.size);assert.equal(before.mtimeMs,after.mtimeMs);
  return {...result,splitAnimation:true,bottomSourceButton:true,folderPrompts,libraryOnly:true,explicitExportIndependent:true,previewBounded:true,reloadRestored:true,sourceUnchanged:true};
 }finally{dialog.showOpenDialog=originalDialog;}
};
