const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output,result})=>{
 const source=result.items.find(i=>i.type==='image').files[0].path,root=path.join(output,'subfolders-'+Date.now());
 const cameraA=path.join(root,'相机A'),nested=path.join(cameraA,'DCIM'),cameraB=path.join(root,'相机B'),empty=path.join(root,'空目录');
 for(const directory of [nested,cameraB,empty])await fs.mkdir(directory,{recursive:true});
 const files=[path.join(cameraA,'PHOTO.JPG'),path.join(nested,'NESTED.JPG'),path.join(cameraB,'PHOTO.JPG')];
 for(const file of files)await fs.copyFile(source,file);
 const js=code=>window.webContents.executeJavaScript(code),dialog=require('electron').dialog,original=dialog.showOpenDialog;
 window.show();window.focus();
 try{
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[root]});await js("$('folderButton').onclick()");
  const ids=await js(`(${JSON.stringify([root,cameraA,nested,cameraB,empty])}).map(p=>folderRoots.find(f=>f.path===p)?.id)`);
  assert(ids.every(Boolean),'Parent, nested and empty folders must all be indexed');
  assert(await js(`!!document.querySelector('[data-folder="${ids[0]}"]')`),'Mother folder must remain the top-level entry');
  assert(!await js(`!!document.querySelector('[data-folder="${ids[1]}"]')`),'Children must not be flattened into the overview');
  await js(`openLibraryFolder(${JSON.stringify(ids[0])})`);
  assert(await js(`${JSON.stringify([ids[1],ids[3],ids[4]])}.every(id=>document.querySelector('[data-folder="'+id+'"]'))`),'Direct children must appear inside the mother folder');
  await js(`openLibraryFolder(${JSON.stringify(ids[1])})`);assert.equal(await js('filtered().length'),1);assert(await js(`!!document.querySelector('[data-folder="${ids[2]}"]')`));
  await js(`openLibraryFolder(${JSON.stringify(ids[2])})`);assert.equal(await js('filtered().length'),1);await js("$('backToFolders').click()");assert.equal(await js('activeFolderId'),ids[1]);
  await js(`openLibraryFolder(${JSON.stringify(ids[3])})`);assert.equal(await js('filtered().length'),1);
  await js(`setFolderStatus([${JSON.stringify(ids[1])}],'keep')`);
  assert(await js(`folderMembers(folderRoots.find(f=>f.id===${JSON.stringify(ids[1])})).every(i=>i.status==='keep')`));
  assert(await js(`folderMembers(folderRoots.find(f=>f.id===${JSON.stringify(ids[3])})).every(i=>i.status==='pending')`));
  await js("$('folderButton').onclick()");assert.equal(await js(`items.filter(i=>${JSON.stringify(files)}.includes(i.files[0].path)).length`),3);
  assert(await js(`folderMembers(folderRoots.find(f=>f.id===${JSON.stringify(ids[1])})).every(i=>i.status==='keep')`));
  await new Promise(resolve=>{window.webContents.once('did-finish-load',resolve);window.webContents.reload();});await js('importQueue');
  assert(await js(`${JSON.stringify(ids)}.every(id=>folderRoots.some(f=>f.id===id))`));
  assert(await js(`folderMembers(folderRoots.find(f=>f.id===${JSON.stringify(ids[1])})).every(i=>i.status==='keep')`));
  await js(`removeFromLibrary([${JSON.stringify(ids[1])}])`);await js("$('folderButton').onclick()");
  assert(await js(`${JSON.stringify([ids[1],ids[2]])}.every(id=>!folderRoots.find(f=>f.id===id).removed)`),'Explicit parent reimport must restore removed descendants');
  await js(`openLibraryFolder(${JSON.stringify(ids[0])})`);await new Promise(r=>setTimeout(r,700));
  await fs.writeFile(path.join(output,'subfolder-cards.png'),(await window.webContents.capturePage()).toPNG());
  return {motherFolderPreserved:true,hierarchicalChildren:true,parentNavigation:true,parentAndChildrenVisible:true,nestedVisible:true,emptyFolderVisible:true,scopedContents:true,parentIncludesDescendants:true,siblingUnaffected:true,noDuplicateMedia:true,statusPreserved:true,reloadRestored:true,parentReimportRestoresChildren:true};
 }finally{dialog.showOpenDialog=original;}
};
