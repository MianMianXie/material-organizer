'use strict';
// All edits here describe source times. Export mode remains an explicit choice.
window.createTimeline = function createTimeline({container,getItem,onChange,onSeek,onEdit,onInteraction}) {
 const root=document.createElement('section');root.className='timeline';root.setAttribute('aria-label','视频播放与裁切时间轴');
 root.innerHTML='<div class="timeline-heading"><span><span class="timeline-label">播放 / 裁切</span> <span id="timelineClock">00:00.0</span></span><span class="timeline-help">点击刻度跳转 · 拖动播放头定位 · 拖动空白处选段</span><button type="button" class="text-button" id="newTimelineSegment">新片段</button></div><div class="timeline-ruler" id="timelineRuler" role="slider" tabindex="0" aria-label="播放位置" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"></div><div class="timeline-track" id="timelineTrack"><div class="timeline-empty">拖动选择要保留的部分</div><div class="timeline-progress"></div><div class="timeline-bands"></div><div class="timeline-draft" hidden></div><div class="timeline-playhead" role="slider" tabindex="0" aria-label="播放位置" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"></div></div>';
 container.prepend(root);
 const ruler=root.querySelector('.timeline-ruler'),track=root.querySelector('.timeline-track'),bands=root.querySelector('.timeline-bands'),draft=root.querySelector('.timeline-draft'),head=root.querySelector('.timeline-playhead'),fill=root.querySelector('.timeline-progress'),clock=root.querySelector('#timelineClock');
 let active=null,sourceId=null,gesture=null,current=0,rows=1,lastDuration=-1,history=[];
 const item=()=>getItem();const duration=()=>Number.isFinite(item()?.duration)?Math.max(0,item().duration):0;
 const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
 const format=value=>{value=Math.max(0,value||0);return `${String(Math.floor(value/60)).padStart(2,'0')}:${(value%60).toFixed(1).padStart(4,'0')}`;};
 const at=(clientX,bounds=track.getBoundingClientRect())=>clamp((clientX-bounds.left)/Math.max(1,bounds.width),0,1)*duration();
 const snapshot=()=>item()?.segments.map(s=>({...s}))||[];
 function remember(before){history.push(before);if(history.length>40)history.shift();}
 function setActive(index,seek=false){active=index;const segment=item()?.segments[index];if(segment){onEdit(segment,index);if(seek)onSeek(segment.start);}else onEdit(null,null);paint();}
 function paint(){
  const media=item(),d=duration();if(sourceId!==media?.id){sourceId=media?.id;active=null;history=[];current=0;}
  root.classList.toggle('unavailable',!d);root.querySelector('.timeline-empty').hidden=!!media?.segments.length;
  if(active!==null&&!media?.segments[active])active=null;
  const occupied=[];rows=1;
  bands.innerHTML=(media?.segments||[]).map((s,index)=>{
   let row=occupied.findIndex(end=>end<=s.start);if(row<0)row=occupied.length;occupied[row]=s.end;rows=Math.max(rows,row+1);
   const left=d?clamp(s.start/d*100,0,100):0,width=d?clamp((s.end-s.start)/d*100,0,100-left):0;
   return `<div class="timeline-band ${active===index?'active':''}" data-index="${index}" style="left:${left}%;width:${width}%;top:${row*29+5}px" role="button" tabindex="0" aria-label="片段 ${index+1}，${format(s.start)} 到 ${format(s.end)}"><button class="timeline-handle start" data-edge="start" role="slider" aria-label="片段 ${index+1} 起点" aria-valuemin="0" aria-valuemax="${s.end}" aria-valuenow="${s.start}" title="拖动调整起点"></button><span>${index+1}</span><button class="timeline-handle end" data-edge="end" role="slider" aria-label="片段 ${index+1} 终点" aria-valuemin="${s.start}" aria-valuemax="${d}" aria-valuenow="${s.end}" title="拖动调整终点"></button></div>`;
  }).join('');
  track.style.height=Math.min(4,rows)*29+10+'px';bands.style.height=rows*29+10+'px';
  track.classList.toggle('stacked',rows>4);
  if(lastDuration!==d){lastDuration=d;ruler.setAttribute('aria-valuemax',d);ruler.innerHTML=Array.from({length:7},(_,n)=>`<span style="left:${n/6*100}%">${format(d*n/6)}</span>`).join('');}
  updatePlayhead(current);
 }
 function updatePlayhead(seconds){current=clamp(Number(seconds)||0,0,duration());clock.textContent=format(current)+' / '+format(duration());head.style.left=(duration()?current/duration()*100:0)+'%';fill.style.transform='scaleX('+(duration()?current/duration():0)+')';ruler.setAttribute('aria-valuenow',current);head.setAttribute('aria-valuemax',duration());head.setAttribute('aria-valuenow',current);head.setAttribute('aria-valuetext',format(current)+' / '+format(duration()));}
 function begin(event){
  if(root.classList.contains('playback-only'))return;
  if(event.button!==0||!duration())return;event.preventDefault();
  const block=event.target.closest('.timeline-band'),edge=event.target.closest('[data-edge]')?.dataset.edge;
  if(block){active=Number(block.dataset.index);onEdit(item().segments[active],active);}
  else active=null;
  gesture={pointerId:event.pointerId,sourceId:item().id,kind:block?(edge||'move'):'new',index:active,startX:event.clientX,origin:at(event.clientX),bounds:track.getBoundingClientRect(),before:snapshot(),moved:false};
  track.setPointerCapture(event.pointerId);onInteraction(true);root.classList.add('editing');
  if(!block){draft.hidden=false;draft.style.left=clamp((event.clientX-gesture.bounds.left)/gesture.bounds.width,0,1)*100+'%';draft.style.width='0';}
 }
 function move(event){
  if(!gesture||gesture.pointerId!==event.pointerId||gesture.sourceId!==item()?.id)return;
  const d=duration(),minimum=Math.min(.04,d),point=at(event.clientX,gesture.bounds);gesture.moved=gesture.moved||Math.abs(event.clientX-gesture.startX)>3;
  if(gesture.kind==='new'){
   const start=Math.min(gesture.origin,point),end=Math.max(gesture.origin,point);draft.style.left=start/d*100+'%';draft.style.width=(end-start)/d*100+'%';onEdit({start,end},null);onSeek(point);
  }else{
   const original=gesture.before[gesture.index];let value={...original};
   if(gesture.kind==='start')value.start=clamp(point,0,original.end-minimum);
   else if(gesture.kind==='end')value.end=clamp(point,original.start+minimum,d);
   else{const length=Math.min(d,original.end-original.start);value.start=clamp(original.start+point-gesture.origin,0,d-length);value.end=value.start+length;}
   item().segments[gesture.index]=value;onEdit(value,gesture.index);paint();if(gesture.kind==='start')onSeek(value.start);else if(gesture.kind==='end')onSeek(value.end);
  }
 }
 function finish(event,cancel=false){
  if(!gesture||gesture.pointerId!==event.pointerId)return;
  const done=gesture;gesture=null;root.classList.remove('editing');draft.hidden=true;
  if(track.hasPointerCapture(event.pointerId))track.releasePointerCapture(event.pointerId);
  if(item()?.id===done.sourceId){
   if(cancel){item().segments=done.before;setActive(null);}
   else if(done.kind==='new'){
    const point=at(event.clientX,done.bounds),start=Math.min(point,done.origin),end=Math.max(point,done.origin);
    if(done.moved&&end-start>=Math.min(.04,duration())){remember(done.before);item().segments.push({start,end});active=item().segments.length-1;onEdit({start,end},active);onChange();}
    else{onSeek(point);setActive(null);}
   }else if(done.moved){remember(done.before);onChange();}
   else setActive(done.index,true);
  }
  paint();onInteraction(false);
 }
 track.addEventListener('pointerdown',begin);track.addEventListener('pointermove',move);track.addEventListener('pointerup',event=>finish(event));track.addEventListener('pointercancel',event=>finish(event,true));track.addEventListener('lostpointercapture',event=>{if(gesture)finish(event,true);});
 const seekBounds=()=>root.classList.contains('playback-only')?track.getBoundingClientRect():ruler.getBoundingClientRect();
 let seeking=false,seekPointer=null;
 for(const surface of [ruler,head,track]){
  surface.onpointerdown=event=>{if(surface===track&&!root.classList.contains('playback-only'))return;if(!duration()||event.button!==0)return;event.preventDefault();event.stopPropagation();seeking=true;root.classList.add('seeking');seekPointer=event.pointerId;surface.setPointerCapture(event.pointerId);onInteraction(true);onSeek(at(event.clientX,seekBounds()));};
  surface.onpointermove=event=>{if(seeking&&event.pointerId===seekPointer)onSeek(at(event.clientX,seekBounds()));};
  surface.onpointerup=surface.onlostpointercapture=surface.onpointercancel=()=>{if(seeking)stopSeek();};
  surface.onkeydown=event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();event.stopPropagation();const step=event.shiftKey?1:.1;onSeek(event.key==='Home'?0:event.key==='End'?duration():current+(event.key==='ArrowLeft'?-step:step));}};
 }
 const stopSeek=()=>{root.classList.remove('seeking');seeking=false;seekPointer=null;onInteraction(false);};
 track.onkeydown=event=>{
  if(root.classList.contains('playback-only')){ruler.onkeydown(event);return;}
  const block=event.target.closest('.timeline-band');if(!block)return;const index=Number(block.dataset.index),segment=item()?.segments[index];if(!segment)return;
  if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();setActive(index,true);return;}
  if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();event.stopPropagation();const before=snapshot(),step=(event.shiftKey?1:.1)*(event.key==='ArrowLeft'?-1:1),edge=event.target.dataset.edge,d=duration(),minimum=Math.min(.04,d);if(edge==='start')segment.start=clamp(segment.start+step,0,segment.end-minimum);else if(edge==='end')segment.end=clamp(segment.end+step,segment.start+minimum,d);else{const length=segment.end-segment.start;segment.start=clamp(segment.start+step,0,d-length);segment.end=segment.start+length;}remember(before);setActive(index);onChange();queueMicrotask(()=>root.querySelector(`[data-index="${index}"] ${edge?'.'+edge:'.start'}`)?.focus());}
 };
 root.querySelector('#newTimelineSegment').onclick=()=>setActive(null);
 return {
  sync:paint,updatePlayhead,isDragging:()=>!!gesture||seeking,activeIndex:()=>active,
  select:index=>setActive(index,true),clear:()=>setActive(null),
  beforeEdit:()=>remember(snapshot()),
  undo:()=>{if(!history.length||!item())return false;item().segments=history.pop();setActive(null);onChange();return true;},
  cancel:()=>{const busy=!!gesture||seeking;if(gesture)finish({pointerId:gesture.pointerId},true);if(seeking)stopSeek();return busy;},
  reset:()=>{if(seeking)stopSeek();if(gesture){if(item()?.id===gesture.sourceId)item().segments=gesture.before;gesture=null;}active=null;sourceId=null;lastDuration=-1;draft.hidden=true;onEdit(null,null);onInteraction(false);paint();}
 };
};
