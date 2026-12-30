const fs=require('node:fs/promises');const path=require('node:path');
async function resolveImportPaths(paths,readShortcut){
 const resolved=[],warnings=[];
 for(const original of paths){let current=path.resolve(original);const visited=new Set();try{while(path.extname(current).toLowerCase()==='.lnk'){
   const key=current.toLowerCase();if(visited.has(key)||visited.size>=8)throw Error('快捷方式相互引用');visited.add(key);
   const link=readShortcut(current);if(!link?.target||!path.isAbsolute(link.target))throw Error('快捷方式没有可读取的目标');current=path.resolve(link.target);
  }await fs.access(current);resolved.push(current);
 }catch(error){warnings.push({path:original,code:error.code||'SHORTCUT_FAILED',message:error.message});}}
 return {paths:[...new Set(resolved)],warnings};
}
module.exports={resolveImportPaths};
