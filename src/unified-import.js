'use strict';
window.unifiedImport=(()=>{
 const dialog=document.createElement('dialog');dialog.id='unifiedImportDialog';dialog.setAttribute('aria-labelledby','importPickerTitle');
 dialog.innerHTML='<div class="dialog-head"><h2 id="importPickerTitle">导入</h2><button id="closeImportPicker" aria-label="关闭">✕</button></div><div class="import-navigation"><button id="importComputer">此电脑</button><button id="importParent">上一级</button><input id="importPath" aria-label="文件夹路径" placeholder="文件夹路径"></div><div id="importPickerError" role="status"></div><div id="importPickerList" class="import-picker-list" role="listbox" aria-multiselectable="true" aria-label="文件和文件夹"></div><footer class="import-picker-footer"><span id="importPickerCount">Ctrl / Shift 多选</span><button id="cancelImportPicker">取消</button><button id="confirmImportPicker" class="primary">导入</button></footer>';
 document.body.append(dialog);
 let data=null,request=0,limit=120,anchor=-1,lastPath='';const chosen=new Map();
 function sync(){
  $('importPickerCount').textContent=chosen.size?`已选 ${chosen.size} 项`:'Ctrl / Shift 多选';$('confirmImportPicker').disabled=!chosen.size&&!data?.path;
  dialog.querySelectorAll('[data-import-path]').forEach(row=>{const selected=chosen.has(row.dataset.importPath);row.classList.toggle('picked',selected);row.setAttribute('aria-selected',String(selected));});
 }
 function select(index,event={}){
  const entry=data.entries[index];if(!entry)return;
  if(event.shiftKey){if(!event.ctrlKey&&!event.metaKey)chosen.clear();for(const item of data.entries.slice(Math.min(anchor<0?index:anchor,index),Math.max(anchor,index)+1))chosen.set(item.path,item);}
  else{if(event.ctrlKey||event.metaKey){if(chosen.has(entry.path))chosen.delete(entry.path);else chosen.set(entry.path,entry);}else{chosen.clear();chosen.set(entry.path,entry);}anchor=index;}
  sync();
 }
 function paint(){
  const list=$('importPickerList');list.replaceChildren();
  data.entries.slice(0,limit).forEach((entry,index)=>{
   const row=document.createElement('button');row.className='import-picker-row';row.type='button';row.dataset.importPath=entry.path;row.setAttribute('role','option');row.textContent=(entry.directory?'▰　':'▧　')+entry.name;row.title=entry.path;
   row.onclick=event=>select(index,event);row.ondblclick=()=>{if(entry.directory)navigate(entry.path);else{chosen.clear();chosen.set(entry.path,entry);$('confirmImportPicker').click();}};
   row.onkeydown=event=>{if(event.key==='Enter'&&entry.directory){event.preventDefault();navigate(entry.path);}else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();const next=Math.max(0,Math.min(limit-1,data.entries.length-1,index+(event.key==='ArrowDown'?1:-1)));select(next,event);list.querySelectorAll('[data-import-path]')[next]?.focus();}};
   list.append(row);
  });
  if(data.entries.length>limit){const more=document.createElement('button');more.textContent=`更多（${data.entries.length-limit}）`;more.onclick=()=>{limit+=120;paint();};list.append(more);}
  if(!data.entries.length){const empty=document.createElement('p');empty.textContent='空文件夹';list.append(empty);}
  sync();
 }
 async function navigate(location){
  const token=++request;$('importPickerList').inert=true;$('importPickerError').textContent='读取中…';$('importParent').disabled=true;
  try{const next=await window.desktop.browseImport(location);if(token!==request||!dialog.open)return;data=next;lastPath=data.path;chosen.clear();anchor=-1;limit=120;$('importPickerList').inert=false;$('importPath').value=data.path;$('importParent').disabled=!data.path;$('importPickerError').textContent='';paint();$('importPickerList').scrollTop=0;}
  catch(error){if(token===request){$('importPickerList').inert=false;$('importPickerError').textContent='无法打开：'+error.message;$('importParent').disabled=!data?.path;}}
 }
 async function open(location=lastPath){
  if(!window.desktop){$('fileInput').click();return;}
  if(dialog.open)return;chosen.clear();data=null;$('importPickerList').replaceChildren();dialog.showModal();sync();await navigate(location);
 }
 function close(){request++;dialog.close();$('importMenuButton').focus();}
 $('importMenuButton').onclick=()=>open();$('closeImportPicker').onclick=close;$('cancelImportPicker').onclick=close;
 dialog.addEventListener('cancel',()=>{request++;});$('importComputer').onclick=()=>navigate('');$('importParent').onclick=()=>navigate(data?.parent||'');
 $('importPath').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();navigate(event.target.value.trim());}};
 $('importPickerList').onclick=event=>{if(event.target===$('importPickerList')){chosen.clear();anchor=-1;sync();}};
 $('confirmImportPicker').onclick=async()=>{const paths=chosen.size?[...chosen.keys()]:data?.path?[data.path]:[];if(!paths.length)return;close();await desktopImport(()=>window.desktop.importPaths(paths),{notify:true});};
 return {open,close,navigate,state:()=>({path:data?.path,selected:[...chosen.keys()],entries:data?.entries||[]})};
})();
