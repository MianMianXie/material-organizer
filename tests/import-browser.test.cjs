const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {listImportLocation}=require('../electron/import-browser.cjs');
test('unified import browser lists folders and supported files together',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'import-browser-'));t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.mkdir(path.join(root,'子文件夹'));for(const name of ['PHOTO.JPG','VIDEO.MP4','ignored.txt'])await fs.writeFile(path.join(root,name),'fixture');
 const result=await listImportLocation(root);assert.equal(result.entries.length,3);assert.equal(result.entries[0].directory,true);assert(result.entries.some(e=>e.name==='PHOTO.JPG'&&!e.directory));assert.equal(result.parent,path.dirname(root));
});
test('unified import browser rejects non-absolute locations',async()=>{await assert.rejects(listImportLocation('relative'));await assert.rejects(listImportLocation({path:'C:/'}));});
