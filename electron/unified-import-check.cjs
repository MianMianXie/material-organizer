const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
module.exports=async({window,output,result})=>{
 const source=result.items.find(i=>i.type==='image').files[0].path,root=path.join(output,'mixed-import-'+Date.now()),child=path.join(root,'子文件夹'),loose=path.join(root,'单独照片.JPG');
 await fs.mkdir(child,{recursive:true});await fs.copyFile(source,loose);await fs.copyFile(source,path.join(child,'内部照片.JPG'));
 const js=code=>window.webContents.executeJavaScript(code);window.show();window.focus();
 await js(`unifiedImport.open(${JSON.stringify(root)})`);assert(await js("$('unifiedImportDialog').open"));
 assert(await js(`unifiedImport.state().entries.some(e=>e.path===${JSON.stringify(child)}&&e.directory)&&unifiedImport.state().entries.some(e=>e.path===${JSON.stringify(loose)}&&!e.directory)`));
 await js(`(()=>{const rows=[...document.querySelectorAll('[data-import-path]')];rows.find(node=>node.dataset.importPath===${JSON.stringify(child)}).click();})()`);
 assert.equal(await js('unifiedImport.state().path'),root,'Single click must select, not enter a directory');
 await js(`(()=>{const row=[...document.querySelectorAll('[data-import-path]')].find(node=>node.dataset.importPath===${JSON.stringify(loose)});row.dispatchEvent(new MouseEvent('click',{bubbles:true,ctrlKey:true}));})()`);
 assert.equal(await js('unifiedImport.state().selected.length'),2);await new Promise(r=>setTimeout(r,250));await fs.writeFile(path.join(output,'unified-picker.png'),(await window.webContents.capturePage()).toPNG());
 await js("$('confirmImportPicker').click()");await js('importQueue');assert(!await js("$('unifiedImportDialog').open"));
 assert(await js(`items.some(i=>i.files.some(f=>f.path===${JSON.stringify(loose)}))&&items.some(i=>i.files.some(f=>f.path===${JSON.stringify(path.join(child,'内部照片.JPG'))}))`));
 await js(`unifiedImport.open(${JSON.stringify(root)})`);assert.equal(await js('unifiedImport.state().selected.length'),0);await js(`(()=>{const row=[...document.querySelectorAll('[data-import-path]')].find(node=>node.dataset.importPath===${JSON.stringify(child)});row.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));})()`);for(let n=0;n<30&&await js('unifiedImport.state().path')!==child;n++)await new Promise(r=>setTimeout(r,50));assert.equal(await js('unifiedImport.state().path'),child);await js('unifiedImport.close()');
 await js("$('importMenuButton').click()");assert(await js("$('unifiedImportDialog').open"));await js('unifiedImport.close()');
 return {singleClickSelect:true,doubleClickEnter:true,singleButtonSingleDialog:true,mixedFileAndFolderSelection:true,folderContentsImported:true,cancelAndReopen:true};
};
