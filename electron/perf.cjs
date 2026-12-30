const fs=require('node:fs/promises');const path=require('node:path');
module.exports=async({window,output})=>{
 window.show();window.focus();
 await window.webContents.executeJavaScript(`selectItem(items.find(i=>i.type==='image').id)`);
 const result=await window.webContents.executeJavaScript(`(async()=>{await new Promise(r=>setTimeout(r,700));const gaps=[];let previous=0,done=false;function frame(t){if(previous)gaps.push(t-previous);previous=t;if(!done)requestAnimationFrame(frame);}requestAnimationFrame(frame);for(const width of [58,32,58,32]){paneController.resizeTo(width);await new Promise(r=>setTimeout(r,700));}done=true;const ordered=gaps.slice().sort((a,b)=>a-b);return {samples:gaps.length,p95Ms:ordered[Math.floor(ordered.length*.95)],maxMs:Math.max(...gaps),over32ms:gaps.filter(n=>n>32).length,domCards:document.querySelectorAll('.card').length};})()`);
 await fs.writeFile(path.join(output,process.argv.includes('--perf-after')?'perf-after.json':'perf-before.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
};
