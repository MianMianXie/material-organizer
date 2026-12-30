const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { dialog } = require('electron');

module.exports = async ({ window, output }) => {
 const js = code => window.webContents.executeJavaScript(code);
 await js("libraryView='all';render()");
 const photos = await js("items.map(({name,id,files})=>({name,id,count:files.length}))");
 assert.deepEqual(photos.map(photo => photo.name).sort(), ['paired.JPG','reject.JPG']);
 const paired = photos.find(photo => photo.name === 'paired.JPG');
 assert.equal(paired.count, 2);
 await js(`selectItem(${JSON.stringify(paired.id)});setStatus('keep')`);
 await js(`selectItem(${JSON.stringify(photos.find(photo=>photo.name==='reject.JPG').id)});setStatus('reject')`);
 const originalDialog = dialog.showOpenDialog;
 try {
  for (const includeRaw of [false, true]) {
   const target = await fs.mkdtemp(path.join(output,'photos-'));
   if (includeRaw) await fs.writeFile(path.join(target,'paired.NEF'),'existing');
   dialog.showOpenDialog = async () => ({canceled:false,filePaths:[target]});
   await js(`$('batchDialog').showModal();$('exportPhotos').click();$('includePhotoRaw').checked=${includeRaw};$('confirmPhotoExport').click();`);
   for (let attempt = 0; attempt < 50 && await js('exporting'); attempt++) await new Promise(resolve=>setTimeout(resolve,100));
   assert.equal(await js("$('photoExportDialog').open"),false);
   assert.deepEqual((await fs.readdir(target)).sort(),includeRaw?['paired.NEF','paired_1.JPG','paired_1.NEF']:['paired.JPG']);
   if (includeRaw) assert.equal(await fs.readFile(path.join(target,'paired.NEF'),'utf8'),'existing');
  }
 } finally {
  dialog.showOpenDialog = originalDialog;
 }
 return { rawHidden:true, pairedSelection:true, optionalRaw:true, collisionSafe:true };
};
