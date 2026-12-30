'use strict';
window.clipSplit=(()=>{
 let animations=[],overlay=null,serial=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function cancel(){
  serial++;for(const animation of animations)animation.cancel();animations=[];
  if(overlay){overlay.remove();overlay=null;paneController.setInteraction(false);}
 }
 function capture(item){
  const card=[...document.querySelectorAll('#grid .card')].find(node=>node.dataset.id===item.id);
  const bounds=(card||document.getElementById('preview')).getBoundingClientRect();
  return {rect:{left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height},thumb:item.thumb||item.url,name:item.name};
 }
 function play(origin,ids){
  cancel();
  if(reduced.matches||document.hidden||!ids.length)return;
  const grid=document.getElementById('grid'),bounds=grid.getBoundingClientRect();
  const targets=[...grid.querySelectorAll('.card')].filter(node=>ids.includes(node.dataset.id))
   .filter(node=>{const r=node.getBoundingClientRect();return r.bottom>bounds.top&&r.top<bounds.bottom;}).slice(0,8);
  if(!targets.length||origin.rect.width<=0||origin.rect.height<=0)return;
  paneController.setInteraction(true);
  overlay=document.createElement('div');overlay.className='clip-split-overlay';overlay.setAttribute('aria-hidden','true');document.body.append(overlay);
  const token=serial,from=origin.rect,duration=820;
  targets.forEach((target,index)=>{
   const to=target.getBoundingClientRect(),ghost=document.createElement('div');ghost.className='clip-split-piece';
   ghost.style.cssText=`left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
   if(origin.thumb){const image=document.createElement('img');image.src=origin.thumb;image.alt='';ghost.append(image);}
   const label=document.createElement('span');label.textContent=target.getAttribute('aria-label')||origin.name;ghost.append(label);overlay.append(ghost);
   const spread=(index-(targets.length-1)/2)*16;
   const move=`translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width},${to.height/from.height})`;
   const slice=`inset(0 ${100-(index+1)*100/targets.length}% 0 ${index*100/targets.length}% round 7px)`;
   const options={duration,delay:index*35,easing:'cubic-bezier(.22,.75,.2,1)',fill:'both'};
   animations.push(ghost.animate([
    {transform:'translate(0,0) scale(1)',clipPath:slice,opacity:1},
    {transform:`translate(${spread}px,-16px) scale(1.02)`,clipPath:slice,opacity:1,offset:.2},
    {transform:move,clipPath:'inset(0 0 0 0 round 7px)',opacity:1,offset:.78},
    {transform:move,clipPath:'inset(0 0 0 0 round 7px)',opacity:0}
   ],options));
   animations.push(target.animate([{opacity:0},{opacity:0,offset:.7},{opacity:1}],options));
  });
  Promise.all(animations.map(animation=>animation.finished.catch(()=>{}))).then(()=>{if(token===serial)cancel();});
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
 window.addEventListener('resize',cancel);
 document.getElementById('grid').addEventListener('wheel',cancel,{passive:true});
 document.getElementById('grid').addEventListener('pointerdown',cancel);
 reduced.addEventListener('change',()=>{if(reduced.matches)cancel();});
 return {capture,play,cancel,isAnimating:()=>Boolean(overlay)};
})();
