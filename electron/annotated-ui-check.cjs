const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output})=>{
 const js=code=>window.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms));window.show();window.focus();
 await js(`libraryView='all';$('searchInput').value='';$('statusFilter').value='all';for(const i of items){i.removed=false;i.status='pending';}render();selectItem(filtered().find(i=>i.type==='video').id);`);
 await wait(700);
 assert(await js("$('exportMenuButton').parentElement===$('importMenuButton').parentElement"));
 assert(await js("document.querySelector('.layout-toggle').parentElement.id==='settingsLayout'"));
 assert(await js("$('showAllMaterials').parentElement.classList.contains('library-filter-row')"));
 await js("$('settingsButton').click()");assert(await js("$('settingsDialog').open"));
 const mode=await js("document.querySelector('.layout-toggle').getAttribute('aria-pressed')");await js("document.querySelector('.layout-toggle').click()");assert.notEqual(await js("document.querySelector('.layout-toggle').getAttribute('aria-pressed')"),mode);await js("document.querySelector('.layout-toggle').click()");
 await js("$('motionPreference').value='system';$('motionPreference').dispatchEvent(new Event('change'))");assert.equal(await js('appMotion.mode'),'system');await js("$('motionPreference').value='full';$('motionPreference').dispatchEvent(new Event('change'))");
 await wait(250);await fs.writeFile(path.join(output,'annotated-settings.png'),(await window.webContents.capturePage()).toPNG());
 window.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});await wait(100);assert(await js("!$('settingsDialog').open&&document.activeElement===$('settingsButton')"));
 await js(`const photo=items.find(i=>i.type==='image');photo.status='keep';const current=selected();if(!current.virtualClip)current.segments=[{start:.5,end:1.5}];$('exportMenuButton').click()`);assert(await js("$('exportMenuDialog').open"));
 await wait(250);await fs.writeFile(path.join(output,'annotated-export.png'),(await window.webContents.capturePage()).toPNG());
 await js(`document.querySelector('[data-export="exportPhotos"]').click()`);assert(await js("$('photoExportDialog').open&&!$('exportMenuDialog').open"));await js("$('photoExportDialog').close();$('exportMenuButton').click();document.querySelector('[data-export=exportClipsButton]').click()");assert(await js("$('clipDialog').open"));await js("$('clipDialog').close()");
 await js("$('preview').querySelector('video').pause();$('videoMute').click()");await wait(50);assert(await js("$('videoMute').querySelector('svg')!==null&&$('videoMute').textContent===''") );assert(await js("$('videoMute').getAttribute('aria-label')===($('preview').querySelector('video').muted?'取消静音':'静音')"));
 for(const width of [1450,1000]){window.setSize(width,800);await js(`paneController.setInteraction(true);document.querySelector('.workspace').style.gridTemplateColumns='minmax(250px,45%) 9px minmax(0,1fr)'`);await wait(650);
  assert(await js(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),a=r('#importMenuButton'),b=r('#exportMenuButton'),audio=r('.video-audio-controls'),row=r('.mark-row');return Math.abs(a.top-b.top)<1&&Math.abs(a.height-b.height)<1&&Math.abs(audio.right-row.right)<1&&document.body.scrollWidth<=innerWidth;})()`));
  await fs.writeFile(path.join(output,'annotated-toolbar-'+width+'.png'),(await window.webContents.capturePage()).toPNG());
 }
 return {importExportAligned:true,settingsAndKeyboard:true,layoutMoved:true,allMaterialsMoved:true,exportActions:true,iconAndRightAlignedAudio:true};
};
