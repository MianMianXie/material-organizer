const fs=require('node:fs/promises'),path=require('node:path');
const {supported}=require('./catalog.cjs');
async function listImportLocation(location){
 if(typeof location!=='string'||!path.isAbsolute(location))throw Error('请输入完整文件夹路径');
 const directory=path.resolve(location),entries=await fs.readdir(directory,{withFileTypes:true});
 return {path:directory,parent:path.dirname(directory)===directory?null:path.dirname(directory),entries:entries.filter(e=>!e.isSymbolicLink()&&(e.isDirectory()||e.isFile()&&(supported(e.name)||path.extname(e.name).toLowerCase()==='.lnk'))).map(e=>({name:e.name,path:path.join(directory,e.name),directory:e.isDirectory()})).sort((a,b)=>Number(b.directory)-Number(a.directory)||a.name.localeCompare(b.name,undefined,{numeric:true}))};
}
module.exports={listImportLocation};
