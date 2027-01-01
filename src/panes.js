'use strict';
window.createAdaptivePanes=function({workspace,divider,hasSelection,isBusy}){
 let automatic=true,resizing=false,pending=null,timer=null,focus='library',raf=0,lastTime=null,drag=null,suspended=false,lastPointerInLibrary=false,lastSelection;
 const reduced=window.appMotion.reduced;
 const spring=new DampedMotion(38,{duration:.32,bounce:.06,min:25,max:70});
 const toggle=document.createElement('button');toggle.className='text-button layout-toggle';toggle.textContent='自动布局';toggle.setAttribute('aria-pressed','true');toggle.title='移向素材栏或预览栏展开。拖动分隔线改为手动，双击恢复自动。';document.querySelector('.layout-actions').prepend(toggle);
 function paint(){const value=Math.max(25,Math.min(70,spring.position));workspace.style.gridTemplateColumns=`minmax(250px,${value.toFixed(4)}%) 9px minmax(0,1fr)`;divider.setAttribute('aria-valuenow',value.toFixed(2));}
 function tick(time){raf=0;if(lastTime!==null)spring.advance((time-lastTime)/1000);lastTime=time;paint();if(spring.active&&!document.hidden)raf=requestAnimationFrame(tick);else lastTime=null;}
 function wake(){if(suspended)return;if(reduced.matches){spring.finish();paint();return;}if(!raf&&!document.hidden){lastTime=null;raf=requestAnimationFrame(tick);}}
 function resizeTo(value){spring.targetTo(value);wake();}
 function apply(){if(!automatic||resizing||isBusy())return;resizeTo(!hasSelection()||focus==='library'?70:32);}
 function cancel(){clearTimeout(timer);timer=null;pending=null;}
 function schedule(next){if(next===pending)return;cancel();if(next===focus)return;pending=next;timer=setTimeout(()=>{focus=next;pending=null;apply();},100);}
 workspace.addEventListener('pointermove',event=>{lastPointerInLibrary=!!event.target.closest('.library');if(!automatic||resizing||isBusy()||event.pointerType==='touch')return;const bounds=workspace.getBoundingClientRect(),x=(event.clientX-bounds.left)/bounds.width;if(lastPointerInLibrary&&x<.28)schedule('library');else if(event.target.closest('.inspector'))schedule('preview');else cancel();});
 workspace.addEventListener('pointerleave',cancel);
 document.querySelector('.library').addEventListener('wheel',()=>{if(automatic&&!resizing&&!isBusy())schedule('library');},{passive:true});
 document.querySelector('.library').addEventListener('click',event=>{if(event.target.closest('.card,.folder-card,[data-rejected]')){lastPointerInLibrary=true;cancel();focus='library';apply();}});
 document.querySelector('.app-bottom').addEventListener('pointerenter',()=>{cancel();if(hasSelection()){focus='preview';apply();}});
 function mode(){toggle.textContent=automatic?'自动布局':'手动布局';toggle.setAttribute('aria-pressed',String(automatic));}
 toggle.onclick=()=>{automatic=!automatic;cancel();mode();apply();};divider.setAttribute('aria-valuemax','70');
 divider.onpointerdown=event=>{if(event.button!==0)return;cancel();automatic=false;mode();resizing=true;const bounds=workspace.getBoundingClientRect();drag={x:event.clientX,position:spring.position,time:event.timeStamp,width:Math.max(1,bounds.width-28)};spring.beginDrag();if(raf)cancelAnimationFrame(raf);raf=0;lastTime=null;divider.setPointerCapture(event.pointerId);};
 divider.onpointermove=event=>{if(!resizing)return;const dt=(event.timeStamp-drag.time)/1000;if(dt<=0)return;spring.dragTo(drag.position+(event.clientX-drag.x)/drag.width*100,dt);drag.time=event.timeStamp;paint();};
 function release(event){if(!resizing)return;resizing=false;const idle=Math.max(0,(event.timeStamp-drag.time)/1000);spring.velocity*=Math.exp(-idle/ .06);spring.release();drag=null;wake();}
 divider.onpointerup=release;divider.onlostpointercapture=release;divider.onpointercancel=release;
 divider.ondblclick=()=>{automatic=true;focus='preview';mode();apply();};
 divider.onkeydown=event=>{if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();event.stopPropagation();automatic=false;mode();resizeTo(spring.target+(event.key==='ArrowLeft'?-2:2));}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;lastTime=null;}else if(spring.active)wake();});
 reduced.addEventListener('change',()=>{if(reduced.matches){if(raf)cancelAnimationFrame(raf);raf=0;spring.finish();paint();}});
 return {updateSelection:id=>{if(id===lastSelection)return;lastSelection=id;cancel();if(!id||lastPointerInLibrary)focus='library';apply();},releaseInteraction:cancel,setInteraction:locked=>{suspended=locked;cancel();if(locked){if(raf)cancelAnimationFrame(raf);raf=0;lastTime=null;}else if(spring.active)wake();},resizeTo,state:()=>({position:spring.position,velocity:spring.velocity,target:spring.target,active:spring.active,mode:spring.mode,focus})};
};
