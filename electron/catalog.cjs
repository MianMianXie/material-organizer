const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const RAW = new Set(['.nef','.nrw','.arw','.cr2','.cr3','.raf','.dng','.orf','.rw2']);
const IMAGES = new Set(['.jpg','.jpeg','.png','.webp','.gif','.bmp','.avif','.heic','.heif','.tif','.tiff']);
const VIDEOS = new Set(['.mp4','.mov','.m4v','.mkv','.avi','.webm','.mts','.m2ts']);
const extension = file => path.extname(file).toLowerCase();
const supported = file => RAW.has(extension(file)) || IMAGES.has(extension(file)) || VIDEOS.has(extension(file));
const folderId=directory=>'folder-'+crypto.createHash('sha256').update(directory.toLowerCase()).digest('hex').slice(0,20);
async function scan(paths,{restoreRecords}={}) {
 const files = new Map(), directories=new Set(), warnings = [], visited=new Set();
 const pending = [...paths];
 while(pending.length) {
  const file = path.resolve(pending.pop());
  const key=process.platform==='win32'?file.toLowerCase():file;if(visited.has(key))continue;visited.add(key);
  try {
   const stat = await fs.lstat(file);
   if(stat.isSymbolicLink()) continue;
   if(stat.isDirectory()) {
    directories.add(file);
    // Keep the removed folder's record for undo/reimport, but never discover new children through it.
    if(restoreRecords?.[folderId(file)]?.removed)continue;
    const entries = await fs.readdir(file,{withFileTypes:true});
    for(const entry of entries) if(!entry.isSymbolicLink()) pending.push(path.join(file,entry.name));
   } else if(stat.isFile() && supported(file)) {
    const identity = [process.platform==='win32'?file.toLowerCase():file,stat.size,stat.mtimeMs].join('|');
    const id = crypto.createHash('sha256').update(identity).digest('hex');
    files.set(id,{id,path:file,name:path.basename(file),size:stat.size,lastModified:stat.mtimeMs,type:VIDEOS.has(extension(file))?'video':'image',raw:RAW.has(extension(file))});
   }
  } catch(error) {warnings.push({path:file,code:error.code||'READ_FAILED'});}
 }
 return {directories:[...directories].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),files:[...files.values()].sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true})),warnings};
}
function groupFiles(files) {
 const groups=new Map(), result=[];
 for(const file of files){const base=path.join(path.dirname(file.path),path.basename(file.path,path.extname(file.path)));const key=process.platform==='win32'?base.toLowerCase():base;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(file);}
 for(const group of groups.values()) {
  const raws=group.filter(f=>f.raw),jpg=group.find(f=>['.jpg','.jpeg'].includes(extension(f.path)));
  // Live Photos need embedded identifiers. Do not infer a Live Photo from name alone.
  for(const display of group.filter(file=>!file.raw)){
   const paired=display===jpg&&raws.length>0;
   const bundle=paired?[display,...raws]:[display];
   // Retain the existing JPEG/RAW record ID when additional RAW variants are found.
   const id=paired?[display.id,raws[0].id].sort().join('-'):display.id;
   result.push({id,name:display.name,type:display.type,pair:paired?'RAW＋JPEG · 候选':null,files:bundle,displayId:display.id,size:display.size});
  }
 }
 return result;
}
function cleanRecord(record) {
 if(!record||!['keep','pending','reject'].includes(record.status))return null;
 const segments=Array.isArray(record.segments)?record.segments.filter(s=>s&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start).slice(0,10000).map(s=>({start:s.start,end:s.end})):[];
 const clean={status:record.status,segments};
 if(record.removed===true)clean.removed=true;
 if(Array.isArray(record.clips))clean.clips=record.clips.filter(c=>c&&typeof c.id==='string'&&c.id.length<=180&&Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start).slice(0,500).map(c=>({id:c.id,start:c.start,end:c.end,status:['keep','pending','reject'].includes(c.status)?c.status:'pending',...(c.removed===true?{removed:true}:{}),segments:cleanRecord({status:'pending',segments:c.segments}).segments}));
 return clean;
}
module.exports={folderId,scan,groupFiles,cleanRecord,supported};
