const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output,result})=>{
 const photo=result.items.find(i=>i.type==='image').files[0].path,root=path.join(output,'adaptive-folders-'+Date.now()),children=[];
 for(let n=0;n<12;n++){const child=path.join(root,`子文件夹${String(n).padStart(2,'0')}_很长的目录名称`);children.push(child);await fs.mkdir(child,{recursive:true});}
 const deep=path.join(children[0],'下一层');await fs.mkdir(deep);await fs.copyFile(photo,path.join(deep,'深层照片.JPG'));await fs.copyFile(photo,path.join(root,'直属照片.JPG'));
 const js=code=>window.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms)),dialog=require('electron').dialog,old=dialog.showOpenDialog;
 window.show();window.focus();
 try{
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[root]});await js("$('folderButton').onclick()");
  const rootId=await js(`folderRoots.find(f=>f.path===${JSON.stringify(root)}).id`);await js(`openLibraryFolder(${JSON.stringify(rootId)})`);await wait(900);
  assert.equal(await js('visibleFolders().length'),12);assert.equal(await js('filtered().length'),1);
  assert(await js('libraryPanes.state().mixed'));assert(!await js("$('libraryDivider').hidden"));
  const boxes=()=>js("(()=>{const f=$('folderGrid').getBoundingClientRect(),m=$('grid').getBoundingClientRect(),d=$('libraryDivider').getBoundingClientRect();return {folderTop:f.top,folderBottom:f.bottom,folderHeight:f.height,mediaTop:m.top,mediaHeight:m.height,x:d.left+d.width/2,y:d.top+d.height/2};})()");
  let bounds=await boxes();window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(bounds.x),y:Math.round(bounds.mediaTop+40)});await wait(650);const mediaFocused=await boxes();
  window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(bounds.x),y:Math.round(bounds.folderTop+30)});await wait(650);const folderFocused=await boxes();
  assert(folderFocused.folderHeight>mediaFocused.folderHeight+10,'Folder hover must expand its pane');assert(folderFocused.folderBottom<=folderFocused.mediaTop,'Panes must not overlap');
  bounds=await boxes();window.webContents.sendInputEvent({type:'mouseDown',x:Math.round(bounds.x),y:Math.round(bounds.y),button:'left',clickCount:1});window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(bounds.x),y:Math.round(bounds.y+60),modifiers:['leftButtonDown']});window.webContents.sendInputEvent({type:'mouseUp',x:Math.round(bounds.x),y:Math.round(bounds.y+60),button:'left',clickCount:1});await wait(200);
  assert(await js('libraryPanes.state().manual'));const manual=await boxes();assert(manual.folderHeight>folderFocused.folderHeight+30);
  window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(manual.x),y:Math.round(manual.mediaTop+30)});await wait(400);assert(Math.abs((await boxes()).folderHeight-manual.folderHeight)<2);
  await js("$('libraryDivider').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))");await wait(450);assert(!await js('libraryPanes.state().manual'));
  const first=await js("(()=>{const r=document.querySelector('.folder-card').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+30};})()");window.webContents.sendInputEvent({type:'mouseMove',x:Math.round(first.x),y:Math.round(first.y)});await wait(650);
  assert(await js("[...document.querySelectorAll('.folder-card')].every(card=>{const cover=card.querySelector('.folder-cover').getBoundingClientRect(),name=card.querySelector('strong').getBoundingClientRect(),r=card.getBoundingClientRect();return cover.width<90&&cover.bottom<=name.top+2&&name.bottom<=r.bottom;})"),'Folder covers and long names must not overlap');
  await fs.writeFile(path.join(output,'adaptive-folder-panes.png'),(await window.webContents.capturePage()).toPNG());
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[output]});await js("$('folderButton').onclick()");assert(await js(`!!document.querySelector('[data-folder="${rootId}"]')`),'Explicitly imported mother folder must stay visible after importing its ancestor');
  await js(`openLibraryFolder(${JSON.stringify(rootId)})`);const childId=await js(`visibleFolders().find(f=>f.path===${JSON.stringify(children[0])}).id`);await js(`openLibraryFolder(${JSON.stringify(childId)})`);assert.equal(await js('visibleFolders().length'),1);assert.equal(await js('filtered().length'),0);assert(await js("$('libraryDivider').hidden"));
  await js("$('backToFolders').click()");assert.equal(await js('activeFolderId'),rootId);await js("$('backToFolders').click()");assert.equal(await js('libraryView'),'folders');
  return {automaticVerticalRatio:true,manualVerticalResize:true,doubleClickRestoresAuto:true,nonOverlappingPanes:true,folderHoverNoScaleJump:true,longNamesFit:true,motherRootPreserved:true,directHierarchy:true,parentNavigation:true,singlePaneFillsSpace:true};
 }finally{dialog.showOpenDialog=old;}
};
