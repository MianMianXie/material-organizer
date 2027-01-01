'use strict';
(()=>{
 const icons={
  filter:'<path d="M3 5h18l-7 8v5l-4 2v-7z"/>',
  trim:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8.5 7.5 12 12m-12-3 12-12"/>',
  color:'<circle cx="9" cy="9" r="5"/><circle cx="15" cy="9" r="5"/><circle cx="12" cy="15" r="5"/>',
  edit:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M8 4v5m8-5v5M8 15v5m8-5v5"/>'
 };
 const modules=[
  {id:'filter',name:'筛选',desc:'浏览素材，标记保留与排除。'},
  {id:'trim',name:'截取',desc:'定位视频高光，选取所需片段。'},
  {id:'color',name:'调色',desc:'调整画面色彩与明暗。'},
  {id:'edit',name:'剪辑',desc:'排列片段，构建剪辑时间轴。'}
 ];
 const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[id]}</svg>`;
 const home=document.createElement('section');home.className='home-screen';home.id='homeScreen';home.setAttribute('aria-label','软件首页');
 home.innerHTML=`<header class="home-top"><div class="home-brand"><span class="home-mark"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i} 16 16)" d="M3 9Q7 1 17 1L24 13H17L14 9Z"/>`).join('')}</svg></span>素材整理</div><span class="home-local">本地工作区</span></header>
 <main class="home-main"><section class="home-hero"><div class="home-gallery" aria-label="已导入素材图集"></div><div class="home-intro"><p class="home-kicker">素材库</p><h1>导入第一组素材</h1><p class="home-summary">拖入照片、视频或文件夹，即可开始筛选。</p><div class="home-intro-actions"><button class="home-primary" data-import><span aria-hidden="true">＋</span>导入素材</button><button class="home-import" data-open="filter">打开素材库 <span aria-hidden="true">→</span></button></div></div></section>
 <div class="home-section-head"><h2>工作区</h2></div>
 <div class="home-cards">${modules.map((m,i)=>`<button class="home-card" data-open="${m.id}"><span class="home-card-icon">${icon(m.id)}</span>${i<2?'<span class="home-arrow" aria-hidden="true">↗</span>':'<span class="home-arrow planned">开发中</span>'}<strong>${m.name}</strong><small>${m.desc}</small></button>`).join('')}</div>
 </main>`;
 const back=document.createElement('button');back.type='button';back.className='workspace-home';back.textContent='⌂ 首页';back.id='returnHome';
 document.querySelector('.library-title').prepend(back);
 const placeholder=document.createElement('section');placeholder.className='module-screen';placeholder.hidden=true;
 document.body.append(placeholder,home);
 const gallery=home.querySelector('.home-gallery');
 gallery.setAttribute('role','group');
 const hero=home.querySelector('.home-hero');
 gallery.hidden=true;hero.classList.add('no-media');
 gallery.replaceChildren();
 const tiles=Array.from({length:60},()=>{
  const tile=document.createElement('button');tile.type='button';tile.className='gallery-tile';gallery.append(tile);return tile;
 });
 let galleryKey='',galleryGeneration=0,candidateKey='',randomPreviews=[];
 function updateGallery(){
  if(home.hidden){galleryKey='';return;}
  const candidates=[];
  let photos=0,videos=0;
  for(const item of items){
   if(item.demo||item.removed||item.virtualClip||item.status==='reject'||item.isOriginal)continue;
   if(item.type==='image')photos++;else if(item.type==='video')videos++;
  }
  const populated=photos+videos>0;
  hero.querySelector('h1').textContent=populated?'我的素材':'导入第一组素材';
  hero.querySelector('.home-summary').textContent=populated?
   [photos&&photos.toLocaleString()+' 张照片',videos&&videos.toLocaleString()+' 个视频'].filter(Boolean).join('  ·  '):
   '拖入照片、视频或文件夹，即可开始筛选。';
  for(const item of items){
   if(item.type!=='image'||item.demo||item.removed||item.virtualClip||item.status==='reject'||!item.thumb)continue;
   candidates.push({id:item.id,url:item.thumb,name:item.name});
  }
  const nextCandidateKey=JSON.stringify(candidates);
  if(nextCandidateKey!==candidateKey){
   candidateKey=nextCandidateKey;
   for(let i=candidates.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
   randomPreviews=candidates.slice(0,tiles.length);
  }
  const previews=randomPreviews;
  gallery.style.setProperty('--columns',Math.min(12,Math.ceil(Math.sqrt(previews.length*2.4)))||1);
  gallery.style.setProperty('--rows',Math.ceil(previews.length/Number(gallery.style.getPropertyValue('--columns')))||1);
  gallery.hidden=!previews.length;hero.classList.toggle('no-media',!previews.length);
  const key=JSON.stringify(previews);if(key===galleryKey)return;galleryKey=key;
  const generation=++galleryGeneration,queue=[];
  tiles.forEach((tile,index)=>{
   const preview=previews[index];
   tile.hidden=!preview;
   if(preview&&tile.dataset.url===preview.url&&tile.classList.contains('loaded')){tile.title=preview.name;tile.setAttribute('aria-label','编辑 '+preview.name);return;}
   tile.replaceChildren();tile.classList.remove('loading','loaded');delete tile.dataset.url;
   if(preview){tile.title=preview.name;tile.setAttribute('aria-label','编辑 '+preview.name);tile.dataset.url=preview.url;tile.classList.add('loading');queue.push({tile,url:preview.url});}
   else{tile.removeAttribute('title');tile.removeAttribute('aria-label');}
  });
  let active=0,next=0;
  function pump(){
   if(generation!==galleryGeneration||home.hidden)return;
   while(active<6&&next<queue.length){
    const {tile,url}=queue[next++],image=new Image();active++;image.alt='';image.decoding='async';
    const finish=ok=>{
     active--;
     if(generation!==galleryGeneration)return;
     tile.classList.remove('loading');
     if(ok){tile.append(image);tile.classList.add('loaded');}
     pump();
    };
    image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=url;
   }
  }
  pump();
 }
 let hoveredTile=null;
 function illuminate(index){
  const cols=Number(gallery.style.getPropertyValue('--columns'))||12;
  tiles.forEach((tile,n)=>{
   const distance=Math.hypot(n%cols-index%cols,Math.floor(n/cols)-Math.floor(index/cols));
   const strength=Math.pow(Math.max(0,1-distance/3.2),2);
   tile.style.setProperty('--light-strength',String(strength*.8));
   tile.style.setProperty('--light-delay',Math.round(distance*32)+'ms');
   tile.classList.toggle('grid-lit',strength>0&&!tile.hidden);
  });
 }
 function fadeLight(){
  tiles.forEach(tile=>{tile.style.setProperty('--light-delay','0ms');tile.classList.remove('grid-lit');});
 }
 function refreshTile(tile){
  if(home.hidden||hoveredTile===tile)return;
  const index=tiles.indexOf(tile),old=randomPreviews[index];if(!old)return;
  const used=new Set(randomPreviews.map(p=>p.id));
  const choices=items.filter(i=>i.type==='image'&&!i.demo&&!i.removed&&!i.virtualClip&&i.status!=='reject'&&i.thumb&&!used.has(i.id));
  if(!choices.length)return;
  const item=choices[Math.floor(Math.random()*choices.length)],image=new Image();
  image.alt='';image.decoding='async';
  image.onload=()=>{
   if(home.hidden||hoveredTile===tile||randomPreviews[index]!==old||!tile.isConnected)return;
   randomPreviews[index]={id:item.id,url:item.thumb,name:item.name};
   tile.dataset.url=item.thumb;tile.title=item.name;tile.setAttribute('aria-label','编辑 '+item.name);
   tile.replaceChildren(image);tile.classList.add('loaded');galleryKey=JSON.stringify(randomPreviews);
  };
  image.src=item.thumb;
 }
 tiles.forEach((tile,index)=>{
  tile.addEventListener('focus',()=>illuminate(index));
  tile.addEventListener('blur',fadeLight);
  tile.addEventListener('pointerenter',()=>{
   hoveredTile=tile;illuminate(index);
  });
  tile.addEventListener('pointerleave',()=>{
   if(hoveredTile===tile)hoveredTile=null;
   fadeLight();refreshTile(tile);
  });
  tile.addEventListener('click',()=>{
   const item=items.find(i=>i.id===randomPreviews[index]?.id);if(!item)return;
   openModule('edit',item);
  });
 });
 window.addEventListener('material-library-render',updateGallery);updateGallery();
 let current='home';
 const workspaceLabel=document.createElement('span');workspaceLabel.className='workspace-mode';
 document.querySelector('.library-title').append(workspaceLabel);
 function openHome(){current='home';placeholder.hidden=true;home.hidden=false;document.querySelector('.workspace').inert=true;updateGallery();home.querySelector('.home-primary').focus();}
 function openModule(id,source=null){
  const m=modules.find(x=>x.id===id);if(!m)return;
  hoveredTile=null;
  tiles.forEach(tile=>tile.classList.remove('grid-lit'));
  galleryKey='';galleryGeneration++;
  current=id;home.hidden=true;
  if(id==='filter'||id==='trim'){
   placeholder.hidden=true;document.querySelector('.workspace').inert=false;
   workspaceLabel.textContent=id==='trim'?'截取工作区':'筛选工作区';
   if(id==='trim'){
    document.getElementById('showAllMaterials').click();
    document.querySelector('#typeTabs [data-type="video"]').click();
    window.toast?.('选择视频后，可在预览区标记片段。');
   }
   back.focus();return;
  }
  document.querySelector('.workspace').inert=true;placeholder.hidden=false;
  placeholder.innerHTML=`<header class="module-top"><button data-home>⌂ 首页</button><strong>${m.name}工作区</strong></header><div class="module-body"><div class="module-placeholder"><p class="home-kicker">工作区</p><h1>${m.name}</h1><p>${m.desc}</p><div class="module-visual ${id==='color'?'color':'edit'}">界面预留区域</div><p>框架已就绪，处理功能尚未接入。</p><div class="module-nav"><button data-open="filter">进入素材筛选</button><button data-open="trim">进入截取</button></div></div></div>`;
  if(source&&id==='edit'){
   const visual=placeholder.querySelector('.module-visual'),image=new Image();
   image.src=source.thumb;image.alt=source.name;visual.replaceChildren(image);visual.classList.add('source-preview');
   const name=document.createElement('p');name.textContent=source.name;visual.after(name);
  }
  placeholder.querySelector('[data-home]').focus();
 }
 home.addEventListener('click',e=>{
  if(e.target.closest('[data-import]')){openModule('filter');window.unifiedImport.open();return;}
  const b=e.target.closest('[data-open]');if(b)openModule(b.dataset.open);
 });
 placeholder.addEventListener('click',e=>{if(e.target.closest('[data-home]'))openHome();const b=e.target.closest('[data-open]');if(b)openModule(b.dataset.open);});
 back.onclick=openHome;
 window.addEventListener('keydown',e=>{
  if(current==='filter'||current==='trim'||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&current!=='home'){e.preventDefault();e.stopImmediatePropagation();openHome();return;}
  e.stopImmediatePropagation();
 },true);
 document.querySelector('.workspace').inert=true;
 window.homeNavigation={openHome,openModule,getCurrent:()=>current};
})();
