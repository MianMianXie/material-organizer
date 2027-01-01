const {app,BrowserWindow,ipcMain,dialog,protocol,net,nativeImage,nativeTheme,shell}=require('electron');
const path=require('node:path');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {folderId,scan,groupFiles,cleanRecord}=require('./catalog.cjs');
const mediaTools=require('./media.cjs');
const {exportPhotos}=require('./photo-export.cjs');
let photoCatalog=new Map();
const {serveVideo}=require('./stream.cjs');
const {resolveImportPaths}=require('./import-paths.cjs');
const crypto=require('node:crypto');
const {createJsonStore}=require('./json-store.cjs');
const {createThumbnailService}=require('./thumbnails.cjs');
const jsonStore=createJsonStore();
const testMode=process.argv.includes('--smoke-test');
const testRoot=app.isPackaged?path.dirname(process.execPath):path.join(__dirname,'..');
if(testMode)app.setPath('userData',path.join(testRoot,'.test-profile'));
app.setName('素材整理');nativeTheme.themeSource='dark';
protocol.registerSchemesAsPrivileged([{scheme:'app-media',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
const media=new Map(), allowedRecords=new Set(), indexedDirectories=new Set();
let window,recordData={},sessionPaths=[],splitLinks={};
let mediaJob=null;const metadataCache=new Map();
const toolsDirectory=()=>app.isPackaged?path.join(process.resourcesPath,'media-tools'):path.join(__dirname,'..','downloads','LosslessCut','resources');
const mediaBinary=name=>path.join(toolsDirectory(),name+'.exe');
const entry=pathToFileURL(path.join(__dirname,'..','src','index.html')).href;
const recordFile=()=>path.join(app.getPath('userData'),'records-v1.json');
const thumbnails=createThumbnailService({directory:()=>path.join(app.getPath('userData'),'thumbnails'),createImage:(file,size)=>nativeImage.createThumbnailFromPath(file,size)});
const thumbnail=file=>thumbnails.get(file);
const finishThumbnails=()=>thumbnails.close();
function trusted(event){if(event.senderFrame!==window?.webContents.mainFrame||event.senderFrame.url!==entry)throw Error('Untrusted frame');}
async function importPaths(paths,{restoring=false}={}){
 const resolved=await resolveImportPaths(paths,file=>shell.readShortcutLink(file));
 const result=await scan(resolved.paths,{restoreRecords:restoring?recordData:undefined});
 if(restoring){media.clear();indexedDirectories.clear();}
 const before=media.size;result.warnings.unshift(...resolved.warnings);
 for(const file of result.files)media.set(file.id,file);
 for(const directory of result.directories)indexedDirectories.add(directory);
 const items=groupFiles([...media.values()]);
 photoCatalog=new Map(items.filter(item=>item.type==='image').map(item=>[item.id,item]));
 items.sort((a,b)=>{const ap=media.get(a.displayId).path,bp=media.get(b.displayId).path;return (splitLinks[ap]?.sourcePath||ap).localeCompare(splitLinks[bp]?.sourcePath||bp,undefined,{numeric:true})||ap.localeCompare(bp,undefined,{numeric:true});});
 for(const item of items)allowedRecords.add(item.id);
 const byPath=new Map(items.map(item=>[media.get(item.displayId).path,item]));
 const originalPaths=new Set([...byPath.keys()].map(p=>splitLinks[p]?.sourcePath).filter(Boolean));
 const folders=new Map();
 const addFolder=(directory,importRoot=false)=>{const key=directory.toLowerCase();if(!folders.has(key))folders.set(key,{id:folderId(directory),name:path.basename(directory)||directory,path:directory,importRoot});else if(importRoot)folders.get(key).importRoot=true;};
 for(const directory of indexedDirectories)addFolder(directory);
 for(const root of new Set([...sessionPaths,...resolved.paths])){if(path.extname(root).toLowerCase()==='.lnk')continue;try{const stat=await fs.stat(root);addFolder(stat.isDirectory()?root:path.dirname(root),true);}catch{}}

 for(const folder of folders.values())allowedRecords.add(folder.id);
 return {items:items.map(item=>{const file=media.get(item.displayId),link=splitLinks[file.path],original=link?byPath.get(link.sourcePath):null;return {...item,isOriginal:originalPaths.has(file.path),sourceId:original?.id,sourceName:link?path.basename(link.sourcePath):null,sourceRange:link?{start:link.start,end:link.end}:null,url:file.raw?null:`app-media://local/file/${item.displayId}`,thumb:`app-media://local/thumb/${item.displayId}`};}),warnings:result.warnings,folders:[...folders.values()].sort((a,b)=>a.path.localeCompare(b.path,undefined,{numeric:true})),importedPaths:resolved.paths,importedFileIds:result.files.map(file=>file.id),importSummary:{scanned:result.files.length,added:media.size-before,existing:result.files.length-(media.size-before)}};
}
async function rememberPaths(paths){sessionPaths=[...new Set([...sessionPaths,...paths])];await jsonStore.write(path.join(app.getPath('userData'),'session.json'),sessionPaths);}
function registerHandlers(){
 ipcMain.handle('photos:export',async(event,request)=>{
  trusted(event);
  if(!Array.isArray(request?.ids)||!request.ids.length||typeof request.includeRaw!=='boolean')throw Error('请选择要导出的照片');
  const photos=[...new Set(request.ids)].map(id=>photoCatalog.get(id));
  if(photos.some(photo=>!photo))throw Error('导出列表已变更，请重新选择');
  const result=await dialog.showOpenDialog(window,{title:'选择照片导出文件夹',properties:['openDirectory','createDirectory']});
  if(result.canceled)return null;
  return exportPhotos(result.filePaths[0],photos,request.includeRaw);
 });
 ipcMain.handle('catalog:browse',async(event,location)=>{
  trusted(event);
  if(location)return require('./import-browser.cjs').listImportLocation(location);
  const entries=new Map();for(const key of ['pictures','videos','desktop','home']){const directory=app.getPath(key);entries.set(directory.toLowerCase(),{name:{pictures:'图片',videos:'视频',desktop:'桌面',home:'用户文件夹'}[key],path:directory,directory:true});}
  await Promise.all(Array.from({length:26},(_,i)=>String.fromCharCode(65+i)+':\\').map(async directory=>{try{if((await fs.stat(directory)).isDirectory())entries.set(directory.toLowerCase(),{name:directory,path:directory,directory:true});}catch{}}));
  return {path:'',parent:null,entries:[...entries.values()]};
 });

 ipcMain.handle('catalog:restore',async event=>{trusted(event);try{const paths=JSON.parse(await fs.readFile(path.join(app.getPath('userData'),'session.json'),'utf8'));if(!Array.isArray(paths)||paths.some(p=>typeof p!=='string'||!path.isAbsolute(p)))return null;sessionPaths=paths;return paths.length?importPaths(paths,{restoring:true}):null;}catch{return null;}});
 ipcMain.handle('media:compress',async(event,request)=>{
  trusted(event);if(mediaJob)throw Error('已有媒体任务正在运行');if(!Array.isArray(request?.ids)||!request.ids.length||request.ids.length>5000)throw Error('请选择待压缩的视频');mediaTools.compressArgs('source','target',request.profile,request.bitrate);
  const files=[...new Set(request.ids)].map(id=>media.get(id));if(files.some(file=>!file||file.type!=='video'))throw Error('压缩列表包含无效素材');
  const selection=await dialog.showOpenDialog(window,{title:'选择压缩副本的输出文件夹',properties:['openDirectory','createDirectory']});if(selection.canceled)return null;
  if(mediaJob)throw Error('已有媒体任务正在运行');const controller=new AbortController();mediaJob=controller;const outputs=[];
  try{for(let n=0;n<files.length;n++){
   const file=files[n];const info=await mediaTools.probe(mediaBinary('ffprobe'),file.path);if(info.streams?.some(s=>['smpte2084','arib-std-b67'].includes(s.color_transfer)))throw Error(`${file.name} 是 HDR 视频，当前压缩模式暂不处理，避免改变色彩。`);
   const duration=Number(info.format?.duration)||1;const target=await mediaTools.uniqueTarget(selection.filePaths[0],path.basename(file.path,path.extname(file.path))+'_压缩','.mp4');const temporary=path.join(selection.filePaths[0],`.processing-${crypto.randomUUID()}.mp4`);
   try{await mediaTools.run(mediaBinary('ffmpeg'),mediaTools.compressArgs(file.path,temporary,request.profile,request.bitrate),{signal:controller.signal,onProgress:seconds=>{if(!window.isDestroyed())window.webContents.send('media:progress',{index:n+1,total:files.length,percent:Math.min(99,Math.round(seconds/duration*100))});}});const verified=await mediaTools.probe(mediaBinary('ffprobe'),temporary);if(!verified.streams?.some(s=>s.codec_type==='video')||!(Number(verified.format?.duration)>0))throw Error('输出文件验证失败');await fs.copyFile(temporary,target,require('node:fs').constants.COPYFILE_EXCL);outputs.push({name:path.basename(target),path:target});}finally{await fs.unlink(temporary).catch(()=>{});}
  }return outputs;}catch(error){if(controller.signal.aborted)return {cancelled:true,completed:outputs.length};if(outputs.length)error.message+=`；前 ${outputs.length} 个视频已完成。`;throw error;}finally{mediaJob=null;}
 });
 ipcMain.handle('media:probe',async(event,id)=>{trusted(event);const file=media.get(id);if(!file)throw Error('未导入此素材');if(!metadataCache.has(id))metadataCache.set(id,mediaTools.probe(mediaBinary('ffprobe'),file.path).catch(error=>{metadataCache.delete(id);throw error;}));return metadataCache.get(id);});
 ipcMain.handle('media:cancel',event=>{trusted(event);mediaJob?.abort();});
 ipcMain.handle('media:clips',async(event,request)=>{
  trusted(event);if(mediaJob)throw Error('已有媒体任务正在运行');const file=media.get(request?.fileId);if(!file||file.type!=='video')throw Error('请选择真实视频');if(!['lossless','exact'].includes(request.mode)||!Array.isArray(request.segments)||!request.segments.length||request.segments.length>500)throw Error('无效的导出设置');
  if(request.firstNumber!==undefined&&(!Number.isInteger(request.firstNumber)||request.firstNumber<1||request.firstNumber>500))throw Error('无效的片段编号');
  const details=await mediaTools.probe(mediaBinary('ffprobe'),file.path);const duration=Number(details.format?.duration);
  if(request.mode==='exact'&&details.streams?.some(s=>['smpte2084','arib-std-b67'].includes(s.color_transfer)))throw Error('此视频为 HDR，当前精确模式尚未验证色彩。请使用无损模式。');
  for(const segment of request.segments){mediaTools.clipArgs(file.path,'unused',segment,request.mode);if(!Number.isFinite(duration)||segment.end>duration+.05)throw Error('片段超出视频时长');}
  const result=await dialog.showOpenDialog(window,{title:'选择片段输出文件夹（原片保持不变）',properties:['openDirectory','createDirectory']});if(result.canceled)return null;
  request.segments=[...request.segments].sort((a,b)=>a.start-b.start||a.end-b.end);
  if(mediaJob)throw Error('已有媒体任务正在运行');const controller=new AbortController();mediaJob=controller;const outputs=[];
  try{for(let n=0;n<request.segments.length;n++){
   const segment=request.segments[n];const extension=request.mode==='exact'?'.mp4':path.extname(file.path);const stem=path.basename(file.path,path.extname(file.path));const target=await mediaTools.uniqueTarget(result.filePaths[0],`${stem}_片段${String(n+(request.firstNumber||1)).padStart(2,'0')}`,extension);
   const temporary=path.join(result.filePaths[0],`.processing-${crypto.randomUUID()}${extension}`);
   try{await mediaTools.run(mediaBinary('ffmpeg'),mediaTools.clipArgs(file.path,temporary,segment,request.mode),{signal:controller.signal,onProgress:seconds=>{if(!window.isDestroyed())window.webContents.send('media:progress',{index:n+1,total:request.segments.length,percent:Math.min(99,Math.round(seconds/(segment.end-segment.start)*100))});}});const verified=await mediaTools.probe(mediaBinary('ffprobe'),temporary);if(!verified.streams?.some(s=>s.codec_type==='video')||!(Number(verified.format?.duration)>0))throw Error('输出文件验证失败');await fs.copyFile(temporary,target,require('node:fs').constants.COPYFILE_EXCL);outputs.push({name:path.basename(target),duration:Number(verified.format.duration),path:target});}catch(error){error.message+=outputs.length?`；前 ${outputs.length} 个片段已完成。`:'';throw error;}finally{await fs.unlink(temporary).catch(()=>{});}
  }if(request.addToLibrary){for(let n=0;n<outputs.length;n++)splitLinks[outputs[n].path]={sourcePath:file.path,start:request.segments[n].start,end:request.segments[n].end};await jsonStore.write(path.join(app.getPath('userData'),'split-links.json'),splitLinks);await rememberPaths(outputs.map(output=>output.path));return {outputs,catalog:await importPaths(outputs.map(output=>output.path))};}return outputs;}catch(error){if(controller.signal.aborted)return {cancelled:true,completed:outputs.length};throw error;}finally{mediaJob=null;}
 });
 ipcMain.handle('catalog:open',async(event,kind)=>{trusted(event);const result=await dialog.showOpenDialog(window,{title:kind==='folder'?'选择素材文件夹（可多选，自动包含子文件夹）':'选择照片和视频',properties:kind==='folder'?['openDirectory','multiSelections']:['openFile','multiSelections'],filters:kind==='folder'?[]:[{name:'照片和视频',extensions:['jpg','jpeg','png','nef','mp4','mov','arw','cr2','cr3','dng','heic','heif','tif','tiff','mkv','avi','webm','raf','orf','rw2','nrw','m4v','mts','m2ts','bmp','gif','avif','webp']}]});if(result.canceled)return null;const catalog=await importPaths(result.filePaths);await rememberPaths(catalog.importedPaths);return catalog;});
 ipcMain.handle('catalog:drop',async(event,paths)=>{trusted(event);if(!Array.isArray(paths)||!paths.length||paths.length>20000||paths.some(p=>typeof p!=='string'||!path.isAbsolute(p)))throw Error('Invalid paths');const catalog=await importPaths(paths);await rememberPaths(catalog.importedPaths);return catalog;});
 ipcMain.handle('records:load',event=>{trusted(event);return recordData;});
 ipcMain.handle('records:save',async(event,records)=>{trusted(event);if(!records||typeof records!=='object')throw Error('Invalid records');for(const [id,value]of Object.entries(records)){if(!allowedRecords.has(id))continue;const clean=cleanRecord(value);if(clean)recordData[id]=clean;}await jsonStore.write(recordFile(),recordData);return true;});
 ipcMain.handle('records:export',async(event,data)=>{trusted(event);const contents=JSON.stringify(data,null,2);if(contents.length>20*1024*1024)throw Error('Export too large');const result=await dialog.showSaveDialog(window,{title:'保存整理记录',defaultPath:'素材整理记录.json',filters:[{name:'JSON 整理记录',extensions:['json']}]});if(result.canceled)return false;await fs.writeFile(result.filePath,contents);return true;});
}
async function createWindow(){
 window=new BrowserWindow({width:1450,height:940,minWidth:1000,minHeight:700,title:'素材整理',backgroundColor:'#14191f',show:false,autoHideMenuBar:true,webPreferences:{backgroundThrottling:!testMode,preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',(event,url)=>{if(url!==entry)event.preventDefault();});
 window.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
 if(!testMode)window.once('ready-to-show',()=>window.show());await window.loadFile(path.join(__dirname,'..','src','index.html'));
}
app.whenReady().then(async()=>{
 try{splitLinks=JSON.parse(await fs.readFile(path.join(app.getPath('userData'),'split-links.json'),'utf8'));if(!splitLinks||typeof splitLinks!=='object')splitLinks={};}catch{}
 try{const stored=JSON.parse(await fs.readFile(recordFile(),'utf8'));for(const[id,value]of Object.entries(stored)){const clean=cleanRecord(value);if(clean)recordData[id]=clean;}}catch(error){if(error.code!=='ENOENT')console.error('Records could not be loaded:',error.message);}
 protocol.handle('app-media',async request=>{try{const url=new URL(request.url);const[,mode,id]=url.pathname.split('/');const file=media.get(id);if(url.host!=='local'||!file||!['file','thumb'].includes(mode))return new Response(null,{status:404});if(mode==='thumb'){try{return new Response(await thumbnail(file),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=31536000'}});}catch{return new Response(null,{status:404});}}if(file.type==='video')return await serveVideo(request,file);return net.fetch(pathToFileURL(file.path).href,{headers:request.headers});}catch{return new Response(null,{status:500});}});
 registerHandlers();await createWindow();
 if(testMode){try{await require('./smoke.cjs')({window,importPaths,mediaBinary,testRoot});await jsonStore.flush();await finishThumbnails();app.exit(0);}catch(error){console.error(error);await fs.writeFile(path.join(testRoot,'test-failure.log'),error.stack||String(error));await finishThumbnails();app.exit(1);}return;}
 app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
}).catch(error=>{dialog.showErrorBox('启动失败',error.message);app.quit();});
app.on('window-all-closed',()=>{mediaJob?.abort();if(process.platform!=='darwin')app.quit();});
let quitting=false;app.on('before-quit',event=>{if(quitting)return;event.preventDefault();mediaJob?.abort();jsonStore.flush().catch(error=>console.error('Save failed:',error.message)).then(finishThumbnails).finally(()=>{quitting=true;app.quit();});});
