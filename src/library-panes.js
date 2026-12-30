'use strict';
window.createLibraryPanes=function({element,folders,media,divider,onInteraction=()=>{}}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const motion=new DampedMotion(150,{duration:.28,bounce:.04,positionEpsilon:.25,velocityEpsilon:1});
 let folderCount=0,mediaCount=0,key='',manual=false,ratio=.4,focus='balanced',raf=0,last=null,available=0,drag=null,timer=0,locked=false;
 function mixed(){return folderCount>0&&mediaCount>0;}
 function limits(){const minimum=Math.min(80,available*.3);return {min:minimum,max:Math.max(minimum,available-minimum)};}
 function clamp(value){const {min,max}=limits();return Math.max(min,Math.min(max,value));}
 function paint(){if(!mixed())return;const height=clamp(motion.position);element.style.gridTemplateRows=`${height.toFixed(2)}px 8px minmax(0,1fr)`;divider.setAttribute('aria-valuenow',String(Math.round(height/Math.max(1,available)*100)));}
 function tick(time){raf=0;if(last!==null)motion.advance(Math.min(.05,(time-last)/1000));last=time;paint();if(motion.active&&!document.hidden)raf=requestAnimationFrame(tick);else last=null;}
 function target(height,immediate=false){motion.targetTo(clamp(height));if(immediate||reduced.matches){motion.finish();paint();return;}if(!raf){last=null;raf=requestAnimationFrame(tick);}}
 function apply(immediate=false){
  if(locked||!mixed()||!element.clientHeight)return;available=Math.max(1,element.clientHeight-8);
  const columns=Math.max(1,Math.floor((element.clientWidth-24+10)/(128+10))),needed=Math.ceil(folderCount/columns)*142+16;
  const fraction=focus==='folders'?.65:focus==='media'?.24:.42;
  target(manual?available*ratio:Math.min(needed,available*fraction),immediate);
 }
 function update(next){
  const changed=key!==next.key;key=next.key;folderCount=next.folderCount;mediaCount=next.mediaCount;if(changed){manual=false;focus='balanced';}
  clearTimeout(timer);divider.hidden=!mixed();element.classList.toggle('mixed-library',mixed());
  if(!mixed()){if(raf)cancelAnimationFrame(raf);raf=0;last=null;element.style.gridTemplateRows='minmax(0,1fr)';return;}
  apply(changed);
 }
 function schedule(next){if(locked||manual||drag||!mixed()||document.body.classList.contains('marquee-active'))return;clearTimeout(timer);timer=setTimeout(()=>{focus=next;apply();},140);}
 folders.addEventListener('pointerenter',()=>schedule('folders'));media.addEventListener('pointerenter',()=>schedule('media'));
 element.addEventListener('pointerleave',()=>clearTimeout(timer));
 divider.onpointerdown=event=>{if(event.button!==0||!mixed())return;clearTimeout(timer);event.preventDefault();manual=true;available=element.clientHeight-8;drag={id:event.pointerId,y:event.clientY,height:folders.getBoundingClientRect().height};if(raf)cancelAnimationFrame(raf);raf=0;motion.finish();divider.setPointerCapture(event.pointerId);onInteraction(true);};
 divider.onpointermove=event=>{if(!drag||event.pointerId!==drag.id)return;const height=clamp(drag.height+event.clientY-drag.y);ratio=height/available;target(height,true);};
 const release=event=>{if(!drag||event.pointerId!==drag.id)return;const id=drag.id;drag=null;if(divider.hasPointerCapture(id))divider.releasePointerCapture(id);onInteraction(false);};
 divider.onpointerup=release;divider.onpointercancel=release;divider.onlostpointercapture=release;
 divider.ondblclick=()=>{manual=false;focus='balanced';apply();};
 divider.onkeydown=event=>{if(!['ArrowUp','ArrowDown','Home'].includes(event.key))return;event.preventDefault();event.stopPropagation();if(event.key==='Home'){manual=false;focus='balanced';}else{manual=true;ratio=clamp(motion.position+(event.key==='ArrowUp'?-20:20))/Math.max(1,available);}apply();};
 new ResizeObserver(()=>{if(!drag)apply();}).observe(element);
 reduced.addEventListener('change',()=>{if(reduced.matches){motion.finish();paint();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;last=null;}else if(!document.hidden)apply(true);});
 return {update,setInteraction(value){locked=value;clearTimeout(timer);if(value){if(raf)cancelAnimationFrame(raf);raf=0;last=null;motion.targetTo(motion.position);motion.finish();paint();}else apply();},state:()=>({mixed:mixed(),manual,focus,ratio:motion.position/Math.max(1,available),folderCount,mediaCount}),reset:()=>{manual=false;focus='balanced';apply();}};
};
