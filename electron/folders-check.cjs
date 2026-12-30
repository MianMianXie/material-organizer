const assert=require('node:assert/strict');const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output,result})=>{
 const dialog=require('electron').dialog,originalDialog=dialog.showOpenDialog;
 const source=result.items.find(i=>i.type==='image'&&i.files.some(f=>/\.jpg$/i.test(f.path)))?.files.find(f=>/\.jpg$/i.test(f.path));assert(source);
 const root=path.join(output,'folder-import-'+Date.now()),first=path.join(root,'微单'),second=path.join(root,'运动相机');
 const paths=[path.join(first,'DCIM','100MEDIA','SAME.JPG'),path.join(second,'DCIM','SAME.JPG')];
 for(const target of paths){await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(source.path,target);}
 const js=code=>window.webContents.executeJavaScript(code);let options;
 const before=await js(`(async()=>{const first=items.find(i=>!i.virtualClip);first.status='keep';await persist();return {count:items.length,id:first.id};})()`);
 try{
  dialog.showOpenDialog=async(_window,settings)=>{options=settings;return {canceled:false,filePaths:[first,second]};};
  await js("document.getElementById('folderButton').onclick()");
  assert(options.properties.includes('openDirectory'));assert(options.properties.includes('multiSelections'));
  const imported=await js(`(()=>{const paths=${JSON.stringify(paths)};const added=items.filter(i=>i.files?.some(f=>paths.includes(f.path)));return {count:items.length,added:added.length,ids:added.map(i=>i.id),sameName:added.every(i=>i.name==='SAME.JPG'),oldStatus:items.find(i=>i.id===${JSON.stringify(before.id)}).status};})()`);
  assert.equal(imported.added,2);assert.equal(new Set(imported.ids).size,2);assert(imported.sameName);assert.equal(imported.oldStatus,'keep');assert.equal(imported.count,before.count+2);
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[root,first,second]});await js("document.getElementById('folderButton').onclick()");assert.equal(await js('items.length'),imported.count);
  const restored=await js('window.desktop.restoreLibrary()');assert(paths.every(p=>restored.items.some(i=>i.files.some(f=>f.path===p))));
  dialog.showOpenDialog=async()=>({canceled:true,filePaths:[]});await js("document.getElementById('folderButton').onclick()");assert.equal(await js('items.length'),imported.count);assert.equal(await js("document.getElementById('folderButton').disabled"),false);
  return {multipleFolders:true,nestedFolders:true,sameNamesKeptSeparate:true,overlappingFoldersDeduplicated:true,existingSelectionStatusKept:true,restorable:true,cancelKeepsLibrary:true};
 }finally{dialog.showOpenDialog=originalDialog;}
};
