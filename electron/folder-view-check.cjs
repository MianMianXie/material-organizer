const assert=require('node:assert/strict');const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output,result})=>{
 const source=result.items.find(i=>i.type==='image'&&i.files.some(f=>/\.jpg$/i.test(f.path)))?.files.find(f=>/\.jpg$/i.test(f.path));assert(source);
 const root=path.join(output,'folder-view-'+Date.now()),first=path.join(root,'微单'),second=path.join(root,'运动相机'),files=[path.join(first,'SAME.JPG'),path.join(first,'DCIM','NESTED.JPG'),path.join(second,'SAME.JPG')];
 for(const file of files){await fs.mkdir(path.dirname(file),{recursive:true});await fs.copyFile(source.path,file);}
 const js=code=>window.webContents.executeJavaScript(code),dialog=require('electron').dialog,originalDialog=dialog.showOpenDialog;
 try{
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[first,second]});await js("document.getElementById('folderButton').onclick()");
  const folders=await js(`({a:folderRoots.find(f=>f.path===${JSON.stringify(first)}),b:folderRoots.find(f=>f.path===${JSON.stringify(second)}),overview:libraryView==='folders',cards:document.querySelectorAll('.folder-card').length,gridHidden:document.getElementById('grid').hidden})`);
  assert(folders.a&&folders.b&&folders.overview&&folders.gridHidden);assert(folders.cards>=2);assert.notEqual(folders.a.id,folders.b.id);
  await js(`openLibraryFolder(${JSON.stringify(folders.a.id)})`);assert.equal(await js('filtered().length'),1,'Folder view must show direct files only');assert(await js(`filtered().every(i=>inFolder(i,folderRoots.find(f=>f.id===${JSON.stringify(folders.a.id)})))`));
  await js(`selectItem(filtered()[0].id);setStatus('reject');rejectDrawer.open()`);assert.equal(await js("document.querySelectorAll('[data-rejected]').length"),1);
  await js(`rejectDrawer.close();showFolderOverview();openLibraryFolder(${JSON.stringify(folders.b.id)})`);assert.equal(await js('filtered().length'),1);await js('rejectDrawer.open()');assert.equal(await js("document.querySelectorAll('[data-rejected]').length"),0,'Other folder rejection must stay separate');
  await js('rejectDrawer.close();showFolderOverview()');const count=await js('folderRoots.length');await js("document.getElementById('folderButton').onclick()");assert.equal(await js('folderRoots.length'),count,'Repeated folder import must not duplicate cards');
  await js("document.getElementById('showAllMaterials').click()");assert.equal(await js('libraryView'),'all');assert(await js(`filtered().some(i=>i.files.some(f=>f.path===${JSON.stringify(files[2])}))`));
  await new Promise(resolve=>{window.webContents.once('did-finish-load',resolve);window.webContents.reload();});await js('importQueue');assert.equal(await js('libraryView'),'folders');assert(await js(`folderRoots.some(f=>f.id===${JSON.stringify(folders.a.id)})&&folderRoots.some(f=>f.id===${JSON.stringify(folders.b.id)})`));
  window.show();window.focus();await new Promise(r=>setTimeout(r,1000));await fs.writeFile(path.join(output,'folder-overview.png'),(await window.webContents.capturePage()).toPNG());
  return {folderCards:true,multipleFolders:true,nestedContents:true,folderIsolation:true,scopedRejectDrawer:true,allMaterialsAvailable:true,noDuplicateFolders:true,restoredOnRestart:true};
 }finally{dialog.showOpenDialog=originalDialog;}
};
