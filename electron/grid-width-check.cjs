const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
module.exports = async ({window, output}) => {
 const js = code => window.webContents.executeJavaScript(code);
 const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
 await js(`items=[];loadDemo();items=Array.from({length:160},(_,n)=>({...items[n%items.length],id:'width-demo-'+n,type:'image'}));selectedId=null;libraryView='all';render();paneController.setInteraction(true)`);
 window.show();window.focus();
 const results = [];
 for (const width of [1000,1450]) {
  window.setSize(width,940);
  for (const percentage of [32,70]) {
   await js(`paneController.resizeTo(${percentage});paneController.setInteraction(false)`);
   await wait(1400);
   await js('paneController.setInteraction(true);virtualLibrary.layout()');
   await wait(700);
   const result = await js(`(()=>{
    const grid=$('grid'),content=grid.querySelector('.virtual-content'),columns=Number(content.dataset.columns);
    const cards=[...content.querySelectorAll('.card')],last=content.querySelector('[data-id="'+items[columns-1].id+'"]').getBoundingClientRect(),first=content.querySelector('[data-id="'+items[0].id+'"]').getBoundingClientRect(),bounds=grid.getBoundingClientRect();
    const rects=virtualLibrary.selectionRects(),offscreen=rects[150];
    return {columns,left:first.left-bounds.left,right:bounds.left+grid.clientWidth-last.right,width:first.width,rendered:cards.length,offscreenWidth:offscreen.right-offscreen.left,scrollOverflow:grid.scrollWidth-grid.clientWidth};
   })()`);
   assert(Math.abs(result.left-12)<1);
   assert(Math.abs(result.right-12)<1, JSON.stringify(result));
   assert(Math.abs(result.width-result.offscreenWidth)<1);
   assert(result.scrollOverflow===0);
   assert(result.rendered<160);
   results.push({windowWidth:width,percentage,...result});
  }
 }
 await fs.writeFile(path.join(output,'grid-width.png'),(await window.webContents.capturePage()).toPNG());
 return results;
};


