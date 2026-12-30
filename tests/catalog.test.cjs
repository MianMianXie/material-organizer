const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');
const {scan,groupFiles,cleanRecord}=require('../electron/catalog.cjs');
test('recursive catalog ignores unrelated files, deduplicates, and limits candidate pairing to the same directory',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'material-catalog-'));
 try{await fs.mkdir(path.join(dir,'other'));for(const name of ['DSC_1.NEF','DSC_1.JPG','DSC_2.MP4','other/DSC_1.JPG','ignore.txt','IMG_1.HEIC','IMG_1.MOV'])await fs.writeFile(path.join(dir,name),'fixture');const result=await scan([dir,path.join(dir,'other'),path.join(dir,'DSC_1.JPG'),dir]);assert.equal(result.files.length,6);const groups=groupFiles(result.files);assert.equal(groups.length,5);assert.equal(groups.filter(x=>x.pair).length,1);assert.equal(groups.find(x=>x.pair).files.length,2);assert.equal(groups.filter(x=>x.name.startsWith('IMG_1')).length,2);assert.equal(result.warnings.length,0);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('records reject invalid status and malformed or non-finite segment times',()=>{assert.equal(cleanRecord({status:'delete'}),null);assert.deepEqual(cleanRecord({status:'keep',segments:[{start:1,end:2},{start:-1,end:3},{start:5,end:1},{start:NaN,end:3},{start:1,end:Infinity}]}),{status:'keep',segments:[{start:1,end:2}]});});
test('missing paths are reported without hiding readable files',async()=>{const result=await scan([__filename,path.join(__dirname,'absent.mp4')]);assert.equal(result.files.length,0);assert.equal(result.warnings.length,1);});
test('library clips preserve range, selection status and local highlights while rejecting invalid ranges',()=>{
 const clean=cleanRecord({status:'pending',segments:[],clips:[{id:'clip-1',start:1,end:2,status:'keep',segments:[{start:0,end:.5}]},{id:'bad',start:3,end:2},{id:'infinite',start:0,end:Infinity}]});
 assert.deepEqual(clean.clips,[{id:'clip-1',start:1,end:2,status:'keep',segments:[{start:0,end:.5}]}]);
});
test('software removal is saved for both source files and library clips',()=>{
 const record=cleanRecord({status:'pending',removed:true,segments:[],clips:[{id:'clip-removed',start:1,end:2,status:'reject',removed:true}]});
 assert.equal(record.removed,true);assert.equal(record.clips[0].removed,true);assert.equal(cleanRecord({status:'keep',removed:'true'}).removed,undefined);
});

test('recursive catalog exposes nested and empty directories without duplicating media',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'material-folders-'));
 try{
  const a=path.join(dir,'Camera A'),nested=path.join(a,'DCIM'),b=path.join(dir,'Camera B'),empty=path.join(dir,'Empty');
  for(const folder of [nested,b,empty])await fs.mkdir(folder,{recursive:true});
  await fs.writeFile(path.join(nested,'SAME.JPG'),'first');await fs.writeFile(path.join(b,'SAME.JPG'),'second');
  const result=await scan([dir,a,nested]);assert.equal(result.files.length,2);assert.equal(new Set(result.directories).size,5);
  for(const folder of [dir,a,nested,b,empty])assert(result.directories.includes(folder));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
