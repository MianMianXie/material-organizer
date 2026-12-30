const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {createJsonStore}=require('../electron/json-store.cjs');
const {createThumbnailService}=require('../electron/thumbnails.cjs');
async function workspace(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'organizer-services-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return dir;}
test('JSON writes preserve call order and snapshot values, and flush drains all destinations',async t=>{
 const dir=await workspace(t),store=createJsonStore(),file=path.join(dir,'records.json'),value={n:1};
 const first=store.write(file,value);value.n=2;
 await first;assert.deepEqual(JSON.parse(await fs.readFile(file)),{n:1});
 for(let n=2;n<=50;n++)store.write(file,{n});
 store.write(path.join(dir,'session.json'),['folder']);await store.flush();
 assert.deepEqual(JSON.parse(await fs.readFile(file)),{n:50});
 assert.deepEqual((await fs.readdir(dir)).sort(),['records.json','session.json']);
});
test('failed writes leave the previous file intact, clean temporary files and allow retry',async t=>{
 const dir=await workspace(t),file=path.join(dir,'records.json'),store=createJsonStore();
 await fs.mkdir(file);await assert.rejects(store.write(file,{n:1}));await assert.rejects(store.flush());
 assert.deepEqual(await fs.readdir(dir),['records.json']);await fs.rmdir(file);
 await store.write(file,{n:2});await store.flush();assert.deepEqual(JSON.parse(await fs.readFile(file)),{n:2});
});
test('thumbnail requests deduplicate, bound concurrency and reuse disk cache',async t=>{
 const dir=await workspace(t);let active=0,peak=0,calls=0;
 const service=createThumbnailService({directory:()=>dir,createImage:async()=>{calls++;active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,10));active--;return {isEmpty:()=>false,toJPEG:()=>Buffer.from('image')};}});
 const first=service.get({id:'a',path:'a'});assert.equal(service.get({id:'a',path:'a'}),first);
 await Promise.all([first,...['b','c','d'].map(id=>service.get({id,path:id}))]);assert.equal(peak,2);assert.equal(calls,4);
 assert.equal((await service.get({id:'a',path:'a'})).toString(),'image');assert.equal(calls,4);await service.close();
});
test('thumbnail shutdown rejects queued requests and waits for active decodes',async t=>{
 const dir=await workspace(t);let release;
 const service=createThumbnailService({directory:()=>dir,concurrency:1,createImage:()=>new Promise(r=>{release=()=>r({isEmpty:()=>false,toJPEG:()=>Buffer.from('image')});})});
 const running=service.get({id:'a',path:'a'}),queued=service.get({id:'b',path:'b'});const rejected=assert.rejects(queued);
 let closed=false;const closing=service.close().then(()=>closed=true);await rejected;assert.equal(closed,false);
 while(!release)await new Promise(r=>setImmediate(r));release();await running;await closing;assert.equal(closed,true);await assert.rejects(service.get({id:'c'}));
});

test('thumbnail decode failures release capacity and allow retry',async t=>{
 const dir=await workspace(t);let calls=0;
 const service=createThumbnailService({directory:()=>dir,concurrency:1,createImage:async()=>{
  if(++calls===1)throw Error('decode failed');return {isEmpty:()=>false,toJPEG:()=>Buffer.from('decoded')};
 }});
 await assert.rejects(service.get({id:'a',path:'a'}),/decode failed/);
 assert.equal((await service.get({id:'a',path:'a'})).toString(),'decoded');await service.close();
});
test('thumbnail cache write failures do not discard decoded images',async t=>{
 const dir=await workspace(t),blocked=path.join(dir,'blocked');await fs.writeFile(blocked,'file');
 const service=createThumbnailService({directory:()=>blocked,createImage:async()=>({isEmpty:()=>false,toJPEG:()=>Buffer.from('decoded')})});
 assert.equal((await service.get({id:'a',path:'a'})).toString(),'decoded');await service.close();
});
