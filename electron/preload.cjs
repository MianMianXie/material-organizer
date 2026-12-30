const {contextBridge,ipcRenderer,webUtils}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
 browseImport:location=>ipcRenderer.invoke('catalog:browse',location),
 importPaths:paths=>ipcRenderer.invoke('catalog:drop',paths),
 openFiles:()=>ipcRenderer.invoke('catalog:open','files'),
 openFolder:()=>ipcRenderer.invoke('catalog:open','folder'),
 restoreLibrary:()=>ipcRenderer.invoke('catalog:restore'),
 importDropped:files=>{const paths=[];for(const file of Array.from(files)){try{const target=webUtils.getPathForFile(file);if(target)paths.push(target);}catch{}}if(!paths.length)throw Error('未读取到拖入位置，请从资源管理器拖入文件夹，或点击“导入文件夹”');return ipcRenderer.invoke('catalog:drop',paths);},
 loadRecords:()=>ipcRenderer.invoke('records:load'),
 saveRecords:records=>ipcRenderer.invoke('records:save',records),
 exportPhotos:request=>ipcRenderer.invoke('photos:export',request),
 exportRecords:data=>ipcRenderer.invoke('records:export',data),
 probe:id=>ipcRenderer.invoke('media:probe',id),
 exportClips:request=>ipcRenderer.invoke('media:clips',request),
 compress:request=>ipcRenderer.invoke('media:compress',request),
 cancelTask:()=>ipcRenderer.invoke('media:cancel'),
 onProgress:callback=>{const listener=(_event,value)=>callback(value);ipcRenderer.on('media:progress',listener);return()=>ipcRenderer.removeListener('media:progress',listener);}
});
