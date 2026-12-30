const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
function run(binary,args,{signal,onProgress,timeout=1800000}={}){
 return new Promise((resolve,reject)=>{
  const child=spawn(binary,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});let output='',error='',pending='',settled=false,timedOut=false;
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);err?reject(err):resolve(value);};
  const abort=()=>{child.kill();};signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  const timer=setTimeout(()=>{timedOut=true;child.kill();},timeout);
  child.on('error',err=>finish(err));
  child.stdout.on('data',buffer=>{const text=buffer.toString();output=(output+text).slice(-4*1024*1024);if(onProgress){pending+=text;const lines=pending.split('\n');pending=lines.pop();for(const line of lines){const match=/^out_time_us=(\d+)/.exec(line);if(match)onProgress(Number(match[1])/1e6);}}});
  child.stderr.on('data',buffer=>{error=(error+buffer.toString()).slice(-8000);});
  child.on('close',code=>{if(timedOut)finish(Error('处理超时，任务已停止'));else if(signal?.aborted)finish(Error('任务已取消'));else if(code!==0)finish(Error(error||`媒体工具退出：${code}`));else finish(null,output);});
 });
}
async function probe(binary,file){return JSON.parse(await run(binary,['-v','error','-show_format','-show_streams','-of','json',file],{timeout:30000}));}
function clipArgs(source,target,segment,mode){
 if(!segment||!Number.isFinite(segment.start)||!Number.isFinite(segment.end)||segment.start<0||segment.end<=segment.start)throw Error('片段时间无效');
 if(!['lossless','exact'].includes(mode))throw Error('截取模式无效');
 const args=['-hide_banner','-nostdin','-n','-ss',String(segment.start),'-i',source,'-t',String(segment.end-segment.start)];
 if(mode==='lossless')args.push('-map','0','-c','copy','-avoid_negative_ts','make_zero');
 else args.push('-map','0:v:0','-map','0:a?','-c:v','libx264','-crf','18','-preset','fast','-c:a','aac','-b:a','192k','-map_metadata','0','-movflags','+faststart');
 return [...args,'-progress','pipe:1','-nostats',target];
}
async function uniqueTarget(directory,base,extension){
 for(let n=0;n<10000;n++){const target=path.join(directory,base+(n?'_'+n:'')+extension);try{await fs.access(target);}catch(error){if(error.code==='ENOENT')return target;throw error;}}
 throw Error('同名文件过多，请选择其他输出目录');
}
function compressArgs(source,target,profile,bitrate){
 const quality={quality:18,balanced:23,small:28};if(!(profile in quality))throw Error('压缩偏好无效');
 const args=['-hide_banner','-nostdin','-n','-i',source,'-map','0:v:0','-map','0:a?','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p'];
 if(bitrate!==null){if(!Number.isFinite(bitrate)||bitrate<.1||bitrate>200)throw Error('目标码率须为 0.1 至 200 Mb/s');args.push('-b:v',`${bitrate}M`);}else args.push('-crf',String(quality[profile]));
 return [...args,'-c:a','aac','-b:a','192k','-map_metadata','0','-movflags','+faststart','-progress','pipe:1','-nostats',target];
}
module.exports={run,probe,clipArgs,compressArgs,uniqueTarget};
