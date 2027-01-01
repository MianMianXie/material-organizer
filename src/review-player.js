 'use strict';
window.createReviewPlayer=function({stage,tools,isActive}){
 const IDLE_MS=3000,WAKE_DISTANCE=14,CLICK_QUIET_MS=220;
 let visible=false,timer=0,anchor=null,lastPoint=null,lastPress=-Infinity,safeUntil=0,interacting=false,keyboard=false,entered=false;
 const video=()=>stage.querySelector('video');
 function clearTimer(){clearTimeout(timer);timer=0;}
 function hide(grace=false){clearTimer();if(grace&&visible)safeUntil=performance.now()+CLICK_QUIET_MS;visible=false;tools.classList.remove('controls-visible');tools.inert=entered;}
 function arm(){clearTimer();if(visible&&!interacting&&!keyboard)timer=setTimeout(()=>hide(true),IDLE_MS);}
 function reveal(){if(!entered||!isActive()||!video()||tools.hidden)return;visible=true;tools.inert=false;tools.classList.add('controls-visible');arm();}
 function sync(){if(!entered)return;hide();anchor=lastPoint?{...lastPoint}:null;interacting=false;keyboard=false;stage.tabIndex=video()?0:-1;}
 stage.addEventListener('pointerenter',event=>{if(entered){lastPoint={x:event.clientX,y:event.clientY};anchor={...lastPoint};}});
 stage.addEventListener('pointermove',event=>{
  if(!entered||!isActive()||!video())return;lastPoint={x:event.clientX,y:event.clientY};
  if(interacting||event.buttons||performance.now()-lastPress<CLICK_QUIET_MS)return;
  if(!anchor){anchor={...lastPoint};return;}
  if(Math.hypot(lastPoint.x-anchor.x,lastPoint.y-anchor.y)<WAKE_DISTANCE)return;
  anchor={...lastPoint};keyboard=false;reveal();
 },{capture:true,passive:true});
 stage.addEventListener('pointerdown',event=>{
  if(!entered)return;lastPress=performance.now();lastPoint={x:event.clientX,y:event.clientY};anchor={...lastPoint};keyboard=false;
  if(tools.contains(event.target)){interacting=true;safeUntil=lastPress+CLICK_QUIET_MS;clearTimer();}
  else hide();
 },true);
 function release(){if(!entered)return;lastPress=performance.now();if(interacting){interacting=false;anchor=lastPoint?{...lastPoint}:null;arm();}}
 window.addEventListener('pointerup',release,true);window.addEventListener('pointercancel',release,true);
 stage.addEventListener('pointerleave',()=>{anchor=null;if(!interacting&&!keyboard)hide();});
 tools.addEventListener('contextmenu',event=>{if(entered){event.preventDefault();event.stopPropagation();}});
 window.addEventListener('keydown',event=>{if(entered&&event.key==='Tab')keyboard=true;},true);
 stage.addEventListener('focusin',event=>{if(entered&&keyboard&&(event.target===stage||tools.contains(event.target)))reveal();});
 tools.addEventListener('keydown',()=>{if(entered){keyboard=true;reveal();}});
 stage.addEventListener('focusout',()=>{queueMicrotask(()=>{if(entered&&!stage.contains(document.activeElement)){keyboard=false;arm();}});});
 window.addEventListener('blur',()=>{if(entered){interacting=false;keyboard=false;hide();anchor=null;}});
 return {
  enter(){entered=true;stage.append(tools);tools.classList.add('review-player-overlay');stage.setAttribute('aria-label','视频预览，空格播放或暂停');sync();},
  leave(){hide();entered=false;tools.inert=false;tools.classList.remove('review-player-overlay','controls-visible');stage.removeAttribute('tabindex');stage.removeAttribute('aria-label');const footer=document.querySelector('.inspector .app-bottom');footer.insertBefore(tools,footer.querySelector('.bottom-row'));},
  sync,blocksDecision:()=>entered&&(interacting||performance.now()<safeUntil),
  state:()=>({visible,interacting})
 };
};
