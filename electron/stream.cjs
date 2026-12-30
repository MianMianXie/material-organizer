const fs=require('node:fs');const {Readable}=require('node:stream');
function byteRange(header,size){
 if(!header)return null;const match=/^bytes=(\d*)-(\d*)$/.exec(header);if(!match||(!match[1]&&!match[2]))return false;
 let start,end;if(!match[1]){const suffix=Number(match[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return false;start=Math.max(0,size-suffix);end=size-1;}else{start=Number(match[1]);end=match[2]?Number(match[2]):size-1;}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return false;
 return {start,end:Math.min(size-1,end)};
}
async function serveVideo(request,file){
 const stat=await fs.promises.stat(file.path),range=byteRange(request.headers.get('range'),stat.size);
 const headers={'Content-Type':file.path.toLowerCase().endsWith('.mov')?'video/quicktime':file.path.toLowerCase().endsWith('.webm')?'video/webm':'video/mp4','Accept-Ranges':'bytes'};
 if(range===false)return new Response(null,{status:416,headers:{...headers,'Content-Range':`bytes */${stat.size}`}});
 const start=range?.start||0,end=range?.end??stat.size-1;headers['Content-Length']=String(Math.max(0,end-start+1));if(range)headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;
 if(request.method==='HEAD'||!stat.size)return new Response(null,{status:range?206:200,headers});
 const stream=fs.createReadStream(file.path,{start,end});const abort=()=>stream.destroy();request.signal.addEventListener('abort',abort,{once:true});stream.once('close',()=>request.signal.removeEventListener('abort',abort));
 return new Response(Readable.toWeb(stream),{status:range?206:200,headers});
}
module.exports={byteRange,serveVideo};
