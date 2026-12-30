const assert=require('node:assert/strict');
module.exports=async({window})=>{
 const js=code=>window.webContents.executeJavaScript(code),dialog=require('electron').dialog,old=dialog.showOpenDialog,requests=[];
 window.show();window.focus();
 try{
  dialog.showOpenDialog=async(_window,options)=>{requests.push(options);return {canceled:true,filePaths:[]};};
  await js("$('importMenuButton').click()");assert(await js("$('importMenu').matches(':popover-open')"));
  await js("$('folderButton').click()");await js('importQueue');assert(requests.at(-1).properties.includes('openDirectory'));assert(!await js("$('importMenu').matches(':popover-open')"));
  await js("$('importMenuButton').click();$('importButton').click()");await js('importQueue');assert(requests.at(-1).properties.includes('openFile'));
  await js("$('importMenuButton').click();$('folderButton').focus()");window.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});window.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});await new Promise(r=>setTimeout(r,100));
  assert(!await js("$('importMenu').matches(':popover-open')"));assert(await js("document.activeElement===$('importMenuButton')"));
  assert(await js("!$('importMenuButton').disabled"));
  return {singleImportEntry:true,folderPicker:true,filePicker:true,cancelRestoresControls:true,escapeClosesMenu:true};
 }finally{dialog.showOpenDialog=old;}
};
