const assert=require('node:assert/strict');
module.exports=async({window})=>{
 window.show();window.focus();const js=code=>window.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms));
 await js(`selectItem(filtered().find(i=>i.type==='video').id)`);
 for(let n=0;n<60;n++){if(await js("document.querySelector('video')?.readyState>=1"))break;await wait(100);}
 await js("document.querySelector('video').muted=true;document.querySelector('video').pause();document.querySelector('.card.active').focus()");
 const space=async()=>{window.webContents.sendInputEvent({type:'keyDown',keyCode:'Space'});await wait(70);window.webContents.sendInputEvent({type:'keyUp',keyCode:'Space'});await wait(100);};
 await space();assert.equal(await js("document.querySelector('video').paused"),false,'Space from the selected thumbnail should play');
 await js("document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:' ',repeat:true,bubbles:true,cancelable:true}))");assert.equal(await js("document.querySelector('video').paused"),false,'Holding Space should not toggle repeatedly');
 await space();assert.equal(await js("document.querySelector('video').paused"),true,'Second Space should pause');
 await js("document.getElementById('searchInput').focus()");await space();assert.equal(await js("document.querySelector('video').paused"),true,'Search input should not toggle playback');
 await js("document.querySelector('[data-status=pending]').focus()");await space();assert.equal(await js("document.querySelector('video').paused"),false,'One Space must play even when a status button has focus');await space();assert.equal(await js("document.querySelector('video').paused"),true,'One more Space must pause without activating status again');
 await js("document.getElementById('clipDialog').showModal();document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));document.getElementById('clipDialog').close()");assert.equal(await js("document.querySelector('video').paused"),true,'Dialogs should not toggle playback');
 return {spacePlay:true,spacePause:true,noRepeatToggle:true,inputAndDialogSafe:true,buttonFocusSpace:true};
};
