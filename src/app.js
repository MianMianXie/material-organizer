'use strict';
const $ = id => document.getElementById(id);
const RAW = /\.(nef|nrw|arw|cr2|cr3|raf|dng|orf|rw2)$/i;
const IMAGE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
const VIDEO = /\.(mp4|mov|m4v|mkv|avi|webm|mts|m2ts)$/i;
let items = [], selectedId = null, typeFilter = 'all', objectUrls = [], dragDepth = 0;
let folderRoots=[],activeFolderId=null,libraryView='folders';
let markedStart=0;
let clearedStatuses=null;
let lastViewedClipId=null;let removedUndo=null;
let batchMode=false,batchAnchorId=null;const batchIds=new Set();let visibleBatchIds=new Set();
let recordsReady = window.desktop ? window.desktop.loadRecords().then(records => {saved=records;}).catch(()=>toast('读取整理记录失败，请先导出备份。')) : Promise.resolve();
let saved = {};
try { if(!window.desktop)saved = JSON.parse(localStorage.getItem('material-organizer-records-v1') || '{}'); } catch {}
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let itemIndexSource=null,itemIndexLength=-1;const itemIndex=new Map();
function findItem(id){if(!id)return null;if(itemIndexSource!==items||itemIndexLength!==items.length){itemIndex.clear();for(const item of items)itemIndex.set(item.id,item);itemIndexSource=items;itemIndexLength=items.length;}return itemIndex.get(id);}
const selected=()=>selectedId?(findItem(selectedId)||folderEntry(folderRoots.find(f=>f.id===selectedId))):null;
const stem = name => name.replace(/\.[^.]+$/, '');
const ext = name => name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
const time = seconds => { seconds = Math.max(0, Number(seconds) || 0); return `${String(Math.floor(seconds / 60)).padStart(2,'0')}:${(seconds % 60).toFixed(1).padStart(4,'0')}`; };
const size = bytes => bytes > 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
function toast(message) { $('toast').textContent = message; $('toast').classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').classList.remove('show'), 3800); }
const clipRecord=i=>({id:i.id,start:i.sourceRange.start,end:i.sourceRange.end,status:i.status,removed:!!i.removed,segments:i.segments.map(s=>({...s}))});
function attachClipCards(sources,recordsFor){return sources.flatMap(source=>{const clips=recordsFor(source).filter(c=>Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.end>c.start).sort((a,b)=>a.start-b.start||a.end-b.end);source.hasVirtualClips=clips.length>0;return [source,...clips.map((record,n)=>({...source,id:record.id,name:`${stem(source.name)}_片段${String(n+1).padStart(2,'0')}${ext(source.name)}`,virtualClip:true,isOriginal:false,hasVirtualClips:false,sourceId:source.id,sourceRange:{start:record.start,end:record.end},duration:record.end-record.start,status:record.status||'pending',removed:!!record.removed,segments:record.segments||[],meta:'素材库片段 · 尚未导出文件'}))];});}
let saveRevision=0;
async function persist(changed=null) {
 const revision=++saveRevision,sourceIds=changed?new Set(changed.map(i=>i.virtualClip?i.sourceId:i.id)):null;
 const clipsBySource=new Map();for(const clip of items)if(clip.virtualClip&&(!sourceIds||sourceIds.has(clip.sourceId))){if(!clipsBySource.has(clip.sourceId))clipsBySource.set(clip.sourceId,[]);clipsBySource.get(clip.sourceId).push(clipRecord(clip));}
 const patch={};for(const item of items)if(!item.demo&&!item.virtualClip&&(!sourceIds||sourceIds.has(item.id)))patch[item.id]={status:item.status,removed:!!item.removed,segments:item.segments,clips:clipsBySource.get(item.id)||[]};
 for(const folder of folderRoots){const record={status:folder.status||'pending',removed:!!folder.removed,segments:[]};if(!changed||saved[folder.id]?.status!==record.status||saved[folder.id]?.removed!==record.removed)patch[folder.id]=record;}
 Object.assign(saved,patch);$('saveState').textContent='保存中…';
 try{if(window.desktop)await window.desktop.saveRecords(changed?patch:saved);else localStorage.setItem('material-organizer-records-v1',JSON.stringify(saved));if(revision===saveRevision)$('saveState').textContent='已自动保存';}
 catch{if(revision===saveRevision){$('saveState').textContent='保存失败';toast('保存失败，请导出整理记录备份。');}}
}

function landscape(n) {
 const palettes = [['#b5c6b9','#dce4cb','#617f69','#3f6357','#9bada0'],['#b7c8ca','#e1d9bd','#8b9d8d','#4b6d63','#78948d'],['#b6c9d2','#e7e9d5','#91a19c','#5e7875','#b7bfa8'],['#aabec1','#d6dfc9','#718a76','#395c50','#8ea696']];
 const p = palettes[n % palettes.length];
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient><linearGradient id="w" x2="0" y2="1"><stop stop-color="${p[4]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><path fill="url(#s)" d="M0 0h1200v800H0z"/><circle cx="${850 - n * 25}" cy="170" r="65" fill="#f3eed4" opacity=".65"/><path fill="${p[2]}" d="M0 460 190 240 350 420 560 160 760 390 970 220 1200 430V800H0z"/><path fill="#e6e8dd" opacity=".7" d="m560 160-75 93 57-22 28 18 32-7 35 19z"/><path fill="${p[3]}" d="M0 440 220 370 420 490 730 365 940 460 1200 350V800H0z"/><path fill="url(#w)" d="M0 520Q300 470 600 535T1200 515V800H0z"/><path fill="${p[3]}" d="M0 660q160-65 270-25t230 165H0z"/><path fill="${p[2]}" d="M1200 620q-130-20-250 180h250z"/><g stroke="#e3e8d7" opacity=".35"><path d="M350 590h370m-250 40h360m-290 45h160m-70 50h300"/></g></svg>`;
 return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function loadDemo() {
 if (items.some(i => !i.demo) && !confirm('切换为示例素材？整理记录会保留，之后可重新导入原文件。')) return;
 releaseUrls();
 const names = ['山间清晨.jpg','湖边漫步.mp4','远山与风.NEF','沿途风景.jpg','午后湖面.MOV','山谷日落.jpg','林间光影.jpg','出发之前.jpg'];
 items = names.map((name,n) => ({id:`demo-${n}`,name,type:VIDEO.test(name)?'video':'image',url:landscape(n),thumb:landscape(n),demo:true,pair:n===2?'RAW＋JPEG':n===4?'实况照片 · 示例':null,status:n===0||n===3?'keep':'pending',segments:n===1?[{start:12.5,end:26.8}]:[],duration:VIDEO.test(name)?126.8:0,meta:n===2?'配对素材示意':VIDEO.test(name)?'视频示例 · 非真实播放':'界面示例 · 绘制风景'}));
 selectedId = items[0].id; render(); renderPreview();
}
function releaseUrls(){ objectUrls.forEach(url=>URL.revokeObjectURL(url)); objectUrls=[]; }
const normalizedPath=value=>String(value||'').replaceAll('\\','/').replace(/\/+$/,'').toLowerCase();
function inFolder(item,folder){const root=normalizedPath(folder.path);return item.files?.some(file=>{const p=normalizedPath(file.path||file.webkitRelativePath);return p===root||p.startsWith(root+'/');});}
let membershipItems=null,membershipRoots=null,membershipLength=-1;const folderMembership=new Map();
function rawFolderMembers(folder){
 if(membershipItems!==items||membershipRoots!==folderRoots||membershipLength!==items.length){
  folderMembership.clear();membershipItems=items;membershipRoots=folderRoots;membershipLength=items.length;
  const roots=new Map(folderRoots.map(f=>[normalizedPath(f.path),f.id]));for(const f of folderRoots)folderMembership.set(f.id,[]);
  for(const item of items){const memberships=new Set();for(const file of item.files||[]){let directory=normalizedPath(file.path||file.webkitRelativePath),end=directory.lastIndexOf('/');directory=end<0?'':directory.slice(0,end);while(directory){const id=roots.get(directory);if(id)memberships.add(id);end=directory.lastIndexOf('/');if(end<0)break;directory=directory.slice(0,end);}}for(const id of memberships)folderMembership.get(id).push(item);}
 }
 return folderMembership.get(folder.id)||[];
}

function inDirectFolder(item,folder){const root=normalizedPath(folder?.path);return item.files?.some(file=>{const p=normalizedPath(file.path||file.webkitRelativePath);return p.slice(0,p.lastIndexOf('/'))===root;});}
function folderMembers(folder){return rawFolderMembers(folder).filter(i=>!i.removed);}
function folderStatus(folder){if(folder.status==='reject')return 'reject';const members=folderMembers(folder).filter(i=>!i.isOriginal&&!i.hasVirtualClips);if(!members.length)return folder.status||'pending';if(members.every(i=>i.status==='keep'))return 'keep';if(members.every(i=>i.status==='pending'))return 'pending';return 'mixed';}
function folderEntry(folder){if(!folder)return null;const members=folderMembers(folder);return {...folder,isFolder:true,type:'folder',status:folderStatus(folder),segments:[],thumb:members.find(i=>i.thumb)?.thumb,meta:`文件夹 · ${childFolderCount(folder)} 个子文件夹 · ${members.filter(i=>!i.isOriginal&&!i.hasVirtualClips).length} 项素材`,files:[]};}
let treeSource=null;const folderParents=new Map(),folderChildren=new Map();
function parentFolderId(folder){if(treeSource!==folderRoots){treeSource=folderRoots;folderParents.clear();folderChildren.clear();const byPath=new Map(folderRoots.map(f=>[normalizedPath(f.path),f.id]));for(const f of folderRoots){let directory=normalizedPath(f.path),parent=null;while(directory.includes('/')){directory=directory.slice(0,directory.lastIndexOf('/'));if(byPath.has(directory)){parent=byPath.get(directory);break;}}folderParents.set(f.id,parent);if(!folderChildren.has(parent))folderChildren.set(parent,[]);folderChildren.get(parent).push(f);}}return folderParents.get(folder.id)||null;}
function isLibraryRoot(folder){return folder.importRoot||!parentFolderId(folder);}
function childFolderCount(folder){parentFolderId(folder);return (folderChildren.get(folder.id)||[]).filter(f=>!f.removed&&f.status!=='reject').length;}
function visibleFolders(){if(libraryView==='all')return [];const query=$('searchInput').value.toLowerCase(),status=$('statusFilter').value,parent=libraryView==='folder'?activeFolderId:null;return folderRoots.filter(f=>!f.removed&&f.status!=='reject'&&(libraryView==='folders'?isLibraryRoot(f):parentFolderId(f)===parent)&&(!query||f.name.toLowerCase().includes(query)||f.path.toLowerCase().includes(query))&&(status==='all'||folderStatus(f)===status||folderMembers(f).some(i=>i.status===status))).map(folderEntry);}
function visibleEntries(){return libraryView==='folders'?visibleFolders():[...visibleFolders(),...filtered()];}
let folderTrail=[];
function backLibraryFolder(){const current=folderRoots.find(f=>f.id===activeFolderId),parent=folderTrail.pop()||(!current?.importRoot&&current&&parentFolderId(current));if(parent)openLibraryFolder(parent,{fromBack:true});else showFolderOverview();}

function selectedFolders(ids){const chosen=new Set(ids),roots=folderRoots.filter(f=>chosen.has(f.id));return folderRoots.filter(f=>chosen.has(f.id)||roots.some(parent=>normalizedPath(f.path).startsWith(normalizedPath(parent.path)+'/')));}
function outerFolders(folders){return folders.filter(f=>!folders.some(parent=>parent.id!==f.id&&normalizedPath(f.path).startsWith(normalizedPath(parent.path)+'/')));}
function expandedSelection(ids){const chosen=new Set(ids),folders=selectedFolders(ids);return items.filter(i=>!i.removed&&(chosen.has(i.id)||folders.some(f=>inFolder(i,f))));}
function drawerEntries(){const scope=libraryScopeItems().filter(i=>!i.removed),folders=folderRoots.filter(f=>!f.removed&&f.status==='reject'&&(libraryView!=='folder'||f.id===activeFolderId||normalizedPath(f.path).startsWith(normalizedPath(folderRoots.find(root=>root.id===activeFolderId)?.path)+'/')));return [...outerFolders(folders).map(folderEntry),...scope.filter(i=>!folders.some(f=>inFolder(i,f)))];}
function ungroupRejectedFolders(targets){for(const f of folderRoots)if(f.status==='reject'&&targets.some(i=>inFolder(i,f)))f.status='pending';}
async function setFolderStatus(ids,status){const folders=selectedFolders(ids).filter(f=>!f.removed),targets=expandedSelection(ids);if(!folders.length)return;const flights=status==='reject'?outerFolders(folders).slice(0,6).map(f=>({entry:folderEntry(f),rect:$('folderGrid').querySelector(`[data-folder="${f.id}"]`)?.getBoundingClientRect()})):[];for(const f of folders)f.status=status;for(const i of targets)i.status=status;clearedStatuses=null;$('undoClearStatesButton').hidden=true;if(status==='reject'&&folders.some(f=>f.id===selectedId))exitEditing();render({preserveLibraryScroll:true});renderPreview();for(const flight of flights)if(flight.rect)rejectDrawer.receive({...flight.entry,status:'reject'},flight.rect);await persist();toast(`已${{keep:'保留',pending:'清除标记',reject:'排除'}[status]} ${folders.length} 个文件夹及其中 ${targets.length} 项素材`);}
function libraryScopeItems(){const folder=libraryView==='folder'?folderRoots.find(f=>f.id===activeFolderId):null;return folder?rawFolderMembers(folder):items;}
function revealItemFolder(item){if(libraryView==='all')return;if(libraryView==='folder'&&inDirectFolder(item,folderRoots.find(f=>f.id===activeFolderId)))return;const root=folderRoots.filter(f=>inFolder(item,f)).sort((a,b)=>b.path.length-a.path.length)[0];activeFolderId=root?.id||null;libraryView=root?'folder':'all';}
function openLibraryFolder(id,{fromBack=false}={}){if(!fromBack){const target=folderRoots.find(f=>f.id===id);if(libraryView==='folder'&&target&&parentFolderId(target)===activeFolderId)folderTrail.push(activeFolderId);else folderTrail=[];}exitEditing();endBatch();activeFolderId=id;libraryView=id?'folder':'all';$('searchInput').value='';$('statusFilter').value='all';typeFilter='all';$('typeTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='all'));render();}
function showFolderOverview(){folderTrail=[];exitEditing();endBatch();activeFolderId=null;libraryView='folders';$('searchInput').value='';render();}
function renderFolders(mediaCount=0){
 const overview=libraryView==='folders',folder=folderRoots.find(f=>f.id===activeFolderId),query=$('searchInput').value.toLowerCase();
 const folders=visibleFolders();$('folderGrid').hidden=!overview&&!folders.length;$('grid').hidden=overview||(!mediaCount&&folders.length>0);$('typeTabs').hidden=overview;document.querySelector('.library-filter-row').hidden=false;$('backToFolders').hidden=overview;const parent=folder&&folderRoots.find(f=>f.id===(folderTrail.at(-1)||(!folder.importRoot&&parentFolderId(folder))));$('backToFolders').textContent=parent?'‹ '+parent.name:'‹ 文件夹';$('showAllMaterials').hidden=libraryView==='all';
 $('folderLocation').textContent=overview?`文件夹 · ${folders.length}`:folder?.name||'全部素材';$('folderLocation').title=folder?.path||'';$('searchInput').placeholder=overview?'搜索文件夹':'搜索文件名';
 libraryPanes.update({folderCount:overview?folders.length:folders.length,mediaCount:overview?0:mediaCount,key:libraryView+':'+activeFolderId});
 if(!overview&&!folders.length){$('folderGrid').replaceChildren();return;}
 $('folderGrid').innerHTML=folders.map(f=>{const members=folderMembers(f).filter(i=>!i.isOriginal&&!i.hasVirtualClips),visible=members.filter(i=>i.status!=='reject'),covers=(visible.length?visible:members).filter(i=>i.thumb).slice(0,3);return `<button class="folder-card ${f.id===selectedId?'active':''} ${batchIds.has(f.id)?'batch-picked':''}" data-folder="${escapeHtml(f.id)}" title="${escapeHtml(f.path)} · 单击预览，双击打开"><div class="folder-cover"><svg viewBox="0 0 120 84" aria-hidden="true"><path d="M7 16a7 7 0 0 1 7-7h32l10 10h50a7 7 0 0 1 7 7v45a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7Z" fill="#455773"/><path d="M7 30a7 7 0 0 1 7-7h92a7 7 0 0 1 7 7v41a7 7 0 0 1-7 7H14a7 7 0 0 1-7-7Z" fill="#7890b0"/><path d="M14 24h92" stroke="#b6c9e4" opacity=".5"/></svg><div class="folder-mini">${covers.map(i=>`<img loading="lazy" draggable="false" src="${escapeHtml(i.thumb)}" alt="">`).join('')}</div></div><strong>${escapeHtml(f.name)}${folderStatus(f)==='keep'?'<span class="folder-state keep">保留</span>':folderStatus(f)==='mixed'?'<span class="folder-state">部分已整理</span>':''}</strong><span>${childFolderCount(f)} 个文件夹 · ${visible.length} 项素材${members.length>visible.length?` · ${members.length-visible.length} 项排除`:''}</span><small>${escapeHtml(f.path)}</small></button>`;}).join('')||'<div class="folders-empty"><strong>拖入文件夹，开始整理</strong><span>支持多个文件夹，按原来的位置分开管理</span></div>';
 $('folderGrid').querySelectorAll('[data-folder]').forEach(button=>{button.onclick=event=>onLibrarySelect(button.dataset.folder,event);button.ondblclick=()=>openLibraryFolder(button.dataset.folder);});$('folderGrid').querySelectorAll('img').forEach(img=>img.onerror=()=>img.style.visibility='hidden');
}
function filtered() { const query=$('searchInput').value.toLowerCase(),status=$('statusFilter').value;const folder=libraryView==='folder'?folderRoots.find(f=>f.id===activeFolderId):null;return libraryScopeItems().filter(i=>(!folder||inDirectFolder(i,folder))&&!i.removed&&!i.isOriginal&&!i.hasVirtualClips&&(i.status!=='reject'||folder?.status==='reject')&&(!query||i.name.toLowerCase().includes(query))&&(typeFilter==='all'||(typeFilter==='pair'?i.pair:i.type===typeFilter))&&(status==='all'||i.status===status)); }

function render({preserveLibraryScroll=false}={}) {
 window.dispatchEvent(new Event('material-library-render'));
 const visible=libraryView==='folders'?[]:filtered();renderFolders(visible.length);visibleBatchIds=new Set((libraryView==='folders'?visibleFolders():[...visibleFolders(),...visible]).map(i=>i.id));
 const currentFolder=folderRoots.find(f=>f.id===activeFolderId);$('totalCount').textContent=libraryView==='folders'?folderRoots.filter(f=>!f.removed&&isLibraryRoot(f)).length:visibleFolders().length+libraryScopeItems().filter(i=>!i.removed&&!i.isOriginal&&!i.hasVirtualClips&&(libraryView!=='folder'||inDirectFolder(i,currentFolder))).length;
 $('visibleCount').textContent = libraryView==='folders'?`${visibleEntries().length} 个文件夹`:`${visibleBatchIds.size} 项`;
 $('librarySummary').textContent = `${libraryScopeItems().filter(i=>!i.removed&&i.status==='keep').length} 项保留 · ${libraryScopeItems().filter(i=>!i.removed&&i.status==='reject').length} 项排除`;
 virtualLibrary.render(visible,{preserveScroll:preserveLibraryScroll});rejectDrawer.render();
 if (selectedId&&!visibleEntries().some(i=>i.id===selectedId)&&selected()?.status!=='reject'&&!selected()?.isOriginal&&!selected()?.hasVirtualClips) { selectedId=null; renderPreview(); }
 updateSelectionUi();updateBatchUi({prune:true});
}
function selectItem(id) { const target=findItem(id)||folderEntry(folderRoots.find(f=>f.id===id));if(target?.removed)return;if(window.quickReview?.isActive()){if(selectedId===id)return;selectedId=id;updateSelectionUi();renderPreview();return;}if(target&&!target.isFolder&&target.status!=='reject'){const oldView=libraryView,oldFolder=activeFolderId;revealItemFolder(target);if(oldView!==libraryView||oldFolder!==activeFolderId)render();}if(id&&batchMode)endBatch();if(selectedId===id||timeline.isDragging())return;const old=$('grid').querySelector('.card.active');if(old){old.classList.remove('active');old.setAttribute('aria-pressed','false');}selectedId=id;virtualLibrary.ensureVisible(id);const card=[...$('grid').querySelectorAll('.card')].find(node=>node.dataset.id===id);if(card){card.classList.add('active');card.setAttribute('aria-pressed','true');card.scrollIntoView({block:'nearest'});}updateSelectionUi();renderPreview();updateBatchUi(); }
function exitEditing(){timeline.cancel();selectItem(null);$(libraryView==='folders'?'folderGrid':'grid').focus({preventScroll:true});}
let batchPillFrame=0;
function syncBatchPill(){if(batchPillFrame)return;batchPillFrame=requestAnimationFrame(()=>{batchPillFrame=0;const slot=document.querySelector('.library-filter-row .batch-pill-slot'),pill=slot.querySelector('.batch-pill');let width=46;if(batchMode&&!document.body.classList.contains('marquee-active')){const available=slot.getBoundingClientRect().right-document.querySelector('.library-tools').getBoundingClientRect().left-10;const content=$('batchSelectionCount').parentElement.getBoundingClientRect().width+$('batchSelectionBar').querySelector('.batch-selection-actions').scrollWidth+64;width=Math.max(46,Math.min(available,content));}pill.style.width=Math.ceil(width)+'px';});}
function updateBatchUi({prune=false}={}){const visible=visibleBatchIds;if(prune)for(const id of batchIds)if(!visible.has(id))batchIds.delete(id);$('batchSelectionBar').hidden=!batchMode;$('batchSelectToggle').textContent='多选';document.querySelector('.library-tools').classList.toggle('batch-selecting',batchMode);$('batchSelectToggle').setAttribute('aria-pressed',String(batchMode));$('batchSelectionCount').textContent=`已选 ${batchIds.size} 项`;$('grid').classList.toggle('batch-mode',batchMode);$('folderGrid').classList.toggle('batch-mode',batchMode);$('batchSelectionBar').querySelectorAll('[data-batch-status]').forEach(button=>button.disabled=!batchIds.size);$('selectAllVisible').disabled=!visible.size;$('deleteBatchSelection').disabled=!batchIds.size;$('clearBatchSelection').disabled=!batchIds.size;$('invertBatchSelection').disabled=!visible.size;document.querySelectorAll('#grid .card,#folderGrid .folder-card').forEach(card=>{const id=card.dataset.id||card.dataset.folder;card.classList.toggle('batch-picked',batchIds.has(id));card.classList.toggle('active',id===selectedId);card.setAttribute('aria-pressed',String(batchIds.has(id)||id===selectedId));});syncBatchPill();}
function beginBatch(){if(batchMode)return true;batchMode=true;batchAnchorId=selectedId;if(visibleEntries().some(i=>i.id===selectedId))batchIds.add(selectedId);exitEditing();updateBatchUi();}
function endBatch(){batchMode=false;batchIds.clear();batchAnchorId=null;updateBatchUi();}
function onLibrarySelect(id,event={}){if(!batchMode&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey){batchAnchorId=id;selectItem(id);return;}beginBatch();const visible=visibleEntries();if(event.shiftKey){const anchor=visible.findIndex(i=>i.id===batchAnchorId),index=visible.findIndex(i=>i.id===id);if(!event.ctrlKey&&!event.metaKey)batchIds.clear();for(const i of visible.slice(Math.max(0,Math.min(anchor<0?index:anchor,index)),Math.max(anchor,index)+1))batchIds.add(i.id);}else{if(batchIds.has(id))batchIds.delete(id);else batchIds.add(id);batchAnchorId=id;}updateBatchUi();}
function selectAllVisible(){beginBatch();for(const id of visibleBatchIds)batchIds.add(id);updateBatchUi();}
function invertBatchSelection(){beginBatch();for(const id of visibleBatchIds){if(batchIds.has(id))batchIds.delete(id);else batchIds.add(id);}updateBatchUi();}
function clearBatchSelection(){batchIds.clear();batchAnchorId=null;updateBatchUi();}
async function setBatchStatus(status){if(selectedFolders([...batchIds]).length)return setFolderStatus([...batchIds],status);const targets=filtered().filter(i=>batchIds.has(i.id));if(!targets.length)return;clearedStatuses=null;$('undoClearStatesButton').hidden=true;const flights=status==='reject'?targets.slice(0,6).map(item=>({item,rect:[...$('grid').querySelectorAll('.card')].find(card=>card.dataset.id===item.id)?.getBoundingClientRect()})):[];if(status!=='reject')ungroupRejectedFolders(targets);for(const i of targets)i.status=status;render({preserveLibraryScroll:true});if(status==='reject')for(const {item,rect}of flights)if(rect)rejectDrawer.receive(item,rect);await persist();toast(`已将 ${targets.length} 项设为${{keep:'保留',pending:'未筛选',reject:'排除'}[status]}`);}
async function removeFromLibrary(ids){
 const folders=selectedFolders(ids).filter(f=>!f.removed),expanded=expandedSelection(ids),chosen=new Set(expanded.map(i=>i.id)),roots=new Set(expanded.filter(i=>!i.virtualClip).map(i=>i.id)),targets=items.filter(i=>!i.removed&&(chosen.has(i.id)||roots.has(i.sourceId)));if(!targets.length&&!folders.length)return;
 removedUndo=new Set([...targets,...folders].map(i=>i.id));for(const i of [...targets,...folders])i.removed=true;if(removedUndo.has(selectedId))exitEditing();if(folders.some(f=>f.id===activeFolderId)){libraryView='folders';activeFolderId=null;}
 clearedStatuses=null;$('undoClearStatesButton').hidden=true;$('undoRemoveButton').hidden=false;render({preserveLibraryScroll:true});await persist();toast(folders.length?`已从软件移除 ${folders.length} 个文件夹及其中 ${targets.length} 项素材，原文件保留`:`已从软件移除 ${targets.length} 项，原文件保留`);
}
async function undoRemoveFromLibrary(){if(!removedUndo)return;for(const i of [...items,...folderRoots])if(removedUndo.has(i.id))i.removed=false;removedUndo=null;$('undoRemoveButton').hidden=true;render({preserveLibraryScroll:true});await persist();toast('已撤销删除');}
async function restoreRejected(ids){const folders=selectedFolders(ids),targets=expandedSelection(ids);for(const f of folders)f.status='pending';ungroupRejectedFolders(targets);for(const i of targets)if(i.status==='reject')i.status='pending';clearedStatuses=null;$('undoClearStatesButton').hidden=true;render({preserveLibraryScroll:true});await persist();}
function updateSelectionUi() {
 window.quickReview?.updateStatus(selected());
 const reviewing=window.quickReview?.isActive();
 const i=selected(), visible=reviewing?[]:visibleEntries();
 const timelineRoot=document.querySelector('.timeline');timelineRoot.classList.toggle('playback-only',!!reviewing);timelineRoot.setAttribute('aria-label',reviewing?'视频播放进度':'视频播放与裁切时间轴');timelineRoot.querySelector('.timeline-label').textContent=reviewing?'播放进度':'播放 / 裁切';
 document.querySelectorAll('[data-rejected]').forEach(tile=>tile.classList.toggle('active',tile.dataset.rejected===selectedId));
 $('exitEditingButton').hidden=!i;
 $('selectionName').textContent=i?.name || '选择一份素材';
 $('selectionMeta').textContent=i ? i.meta + (i.isFolder?'':i.demo?' · 示例素材': ' · 本地文件') : '从素材栏选择素材开始预览';
 $('selectionIndex').textContent=reviewing?'快速筛选':i?(i.isOriginal||i.hasVirtualClips?'原视频':i.status==='reject'?'排除暂存':`${visible.findIndex(x=>x.id===i.id)+1} / ${visible.length}`):'';
 const source=findItem(i?.sourceId),candidate=findItem(lastViewedClipId),returnClip=candidate?.sourceId===i?.id?candidate:null;
 $('sourceButton').hidden=!source&&!returnClip;$('sourceButton').textContent=source?'原视频':'返回片段';
 $('clipOrigin').hidden=!i?.virtualClip;$('clipOrigin').textContent=i?.virtualClip?'当前为素材库片段，导出时才生成独立文件':'';
 $('statusButtons').querySelectorAll('button').forEach(b=>{b.classList.toggle('active',b.dataset.status===i?.status);b.disabled=!i;});
 $('videoTools').hidden=!i||i.type!=='video'; $('photoTools').hidden=!i||i.type!=='image';
 $('pairNote').textContent=i?.isFolder?'操作会应用到整个文件夹':i?.virtualClip?'片段预览':i?.sourceRange?'独立片段':i?.pair ? `${i.pair}${i.demo?'':' · 候选配对，需核对'}` : '';
 $('prevButton').disabled=!i||visible[0]?.id===i.id;
 $('nextButton').disabled=!i||visible.at(-1)?.id===i.id;
 renderSegments();
 paneController.updateSelection(i?.id||null);
}
function syncVideoAudio(video){const silent=video.muted||video.volume===0,label=silent?'取消静音':'静音';$('videoMute').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4Z"/>'+(silent?'<path d="m16 9 6 6m0-6-6 6"/>':'<path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>')+'</svg>';$('videoMute').setAttribute('aria-label',label);$('videoMute').title=label;$('videoMute').setAttribute('aria-pressed',String(silent));$('videoVolume').value=video.volume;}
let previewMuted=false,previewVolume=1;
function renderPreview() {
 const i=selected(), preview=$('preview');markedStart=0;preview.classList.remove('zoom');$('zoomButton').textContent='原始尺寸';const previousVideo=preview.querySelector('video');if(previousVideo){previousVideo.pause();previousVideo.removeAttribute('src');previousVideo.load();}preview.replaceChildren();timeline.reset();$('playPause').textContent='播放';$('playPause').dataset.playing='false';
 if(!i){preview.innerHTML='<div class="empty-preview"><strong>选择素材预览</strong><p>打开文件夹，或将文件拖入窗口</p></div>';return;}
 if(i.isFolder){const members=folderMembers(i).filter(x=>!x.isOriginal&&!x.hasVirtualClips),covers=members.filter(x=>x.thumb).slice(0,6);preview.innerHTML=`<div class="folder-preview"><div class="folder-preview-covers">${covers.map(x=>`<img src="${escapeHtml(x.thumb)}" alt="">`).join('')}</div><strong>${escapeHtml(i.name)}</strong><span>${members.length} 项素材 · 整个文件夹可以统一筛选</span><button id="openSelectedFolder" class="primary">打开文件夹</button><small>${escapeHtml(i.path)}</small></div>`;$('openSelectedFolder').onclick=()=>{rejectDrawer.close();openLibraryFolder(i.id);};return;}
 if(i.demo || (i.type==='image'&&i.url)) {
  const img=document.createElement('img'); img.src=i.url; img.alt=i.name;img.onload=()=>{if(selectedId===i.id&&!i.demo)$('selectionMeta').textContent=[i.meta,`${img.naturalWidth} × ${img.naturalHeight}`].filter(Boolean).join(' · ');}; img.onerror=()=>showUnsupported(i); preview.append(img);
 } else if(i.type==='video'&&i.url){
  const video=document.createElement('video');video.src=i.url;video.controls=false;video.muted=previewMuted;video.volume=previewVolume;video.preload='metadata';video.playsInline=true;video.onerror=()=>showUnsupported(i);
  const offset=i.virtualClip?i.sourceRange.start:0,limit=i.virtualClip?i.sourceRange.end:Infinity;
  const update=()=>{if(selectedId!==i.id)return;if(i.virtualClip&&video.currentTime>=limit){video.pause();if(video.currentTime>limit+.015)video.currentTime=limit;}timeline.updatePlayhead(video.currentTime-offset);};
  video.onloadedmetadata=()=>{if(selectedId!==i.id)return;if(!i.virtualClip)i.duration=video.duration;video.currentTime=video.dataset.pendingSeek?Number(video.dataset.pendingSeek):offset;delete video.dataset.pendingSeek;timeline.sync();if(!window.quickReview?.isActive())video.play().catch(()=>{});};
  video.onseeking=()=>{if(i.virtualClip){const point=Math.max(offset,Math.min(limit,video.currentTime));if(Math.abs(point-video.currentTime)>.005)video.currentTime=point;}};
  video.ontimeupdate=()=>{if(video.paused||document.hidden)update();};video.onseeked=update;let frame=0;const tick=()=>{if(video.isConnected&&!video.paused){update();frame=requestAnimationFrame(tick);}};
  video.onplay=()=>{$('playPause').dataset.playing='true';$('playPause').textContent='暂停';cancelAnimationFrame(frame);tick();};video.onpause=()=>{$('playPause').dataset.playing='false';$('playPause').textContent='播放';cancelAnimationFrame(frame);};video.onvolumechange=()=>{if(!video.isConnected||selectedId!==i.id)return;if(!window.quickReview?.isActive()){previewMuted=video.muted;previewVolume=video.volume;}syncVideoAudio(video);};syncVideoAudio(video);preview.append(video);
 } else {showUnsupported(i);}
 if(i.demo) {const label=document.createElement('span');label.className='preview-label';label.textContent=i.type==='video'?'示例画面 · 导入真实视频后可播放':'示例画面 · 非真实摄影素材';preview.append(label);}
 timeline.sync();
 if(window.desktop&&!i.demo&&i.type==='video'){window.desktop.probe(i.displayId).then(info=>{if(selectedId!==i.id)return;const stream=info.streams?.find(s=>s.codec_type==='video');const duration=Number(info.format?.duration);if(i.type==='video'&&!i.virtualClip&&Number.isFinite(duration)&&duration>0){i.duration=duration;timeline.sync();}const dimensions=stream?.width&&stream?.height?`${stream.width} × ${stream.height}`:'';$('selectionMeta').textContent=[i.meta,dimensions,i.type==='video'&&i.duration?time(i.duration):''].filter(Boolean).join(' · ');}).catch(()=>{});}
}
function showUnsupported(i){if(selectedId!==i.id)return;$('preview').innerHTML='<div class="empty-preview"><strong>▧</strong><p>当前原型无法预览此格式。<br>你仍可标记与整理，原文件不会改变。<br>RAW、HEIC 与部分视频需要后续接入专用解码组件。</p></div>';}
function renderSegments(){const i=selected();$('segments').innerHTML=i?.segments.length?i.segments.map((s,n)=>`<div class="segment-row ${timeline.activeIndex()===n?'active':''}"><button data-select="${n}">片段 ${n+1}　${time(s.start)} → ${time(s.end)}</button><button data-remove="${n}" aria-label="移除片段 ${n+1}">✕</button></div>`).join(''):'<p class="hint">在时间轴上拖动，选出第一段高光</p>';$('segments').querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>{timeline.select(Number(b.dataset.select));renderSegments();});$('segments').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{timeline.beforeEdit();selected().segments.splice(Number(b.dataset.remove),1);timeline.clear();persist();renderSegments();});timeline.sync();}
function setStatus(status){const i=selected();if(i?.isFolder)return setFolderStatus([i.id],status);if(!i||i.status===status)return;clearedStatuses=null;$('undoClearStatesButton').hidden=true;if(status==='reject'){const before=filtered(),index=before.findIndex(x=>x.id===i.id),card=$('grid').querySelector('.card.active');const rect=card?.getBoundingClientRect()||$('preview').getBoundingClientRect();i.status='reject';selectedId=(before[index+1]||before[index-1])?.id||null;persist([i]);render({preserveLibraryScroll:true});virtualLibrary.ensureVisible(selectedId);renderPreview();rejectDrawer.receive(i,rect);return;}const wasRejected=i.status==='reject';if(status!=='reject')ungroupRejectedFolders([i]);i.status=status;persist([i]);if(wasRejected){render({preserveLibraryScroll:true});return;}if($('statusFilter').value!=='all'){render();return;}const card=$('grid').querySelector('.card.active');if(card){card.classList.toggle('reject',status==='reject');card.querySelector('.status-dot')?.remove();if(status==='keep'){const badge=document.createElement('span');badge.className='status-dot';badge.textContent='✓';card.querySelector('.thumb').append(badge);}}$('librarySummary').textContent=`${libraryScopeItems().filter(x=>!x.removed&&x.status==='keep').length} 项保留 · ${libraryScopeItems().filter(x=>!x.removed&&x.status==='reject').length} 项排除`;updateSelectionUi();}
async function clearAllStatuses(){const changed=[...items,...folderRoots].filter(i=>i.status!=='pending'||i.segments?.length);if(!changed.length){toast('已无筛选状态和高光标记');return;}clearedStatuses=new Map(changed.map(i=>[i.id,{status:i.status,segments:(i.segments||[]).map(s=>({...s}))}]));for(const i of [...items,...folderRoots]){i.status='pending';i.segments=[];}timeline.reset();$('statusFilter').value='all';$('undoClearStatesButton').hidden=false;render();await persist();toast(`已清除 ${changed.length} 项筛选状态，高光标记也已清除`);}
async function undoClearStatuses(){if(!clearedStatuses)return;for(const i of [...items,...folderRoots])if(clearedStatuses.has(i.id)){const record=clearedStatuses.get(i.id);i.status=record.status;i.segments=record.segments.map(s=>({...s}));}clearedStatuses=null;$('undoClearStatesButton').hidden=true;render();await persist();toast('已恢复清除前的筛选状态');}
function navigate(delta){const visible=visibleEntries(), n=visible.findIndex(i=>i.id===selectedId);if(visible[n+delta])selectItem(visible[n+delta].id);}
function importFiles(files){
 const valid=Array.from(files).filter(f=>RAW.test(f.name)||IMAGE.test(f.name)||VIDEO.test(f.name));
 if(!valid.length){toast('未找到支持的照片或视频文件。');return;}
 if(items.some(i=>i.demo)){items=[];releaseUrls();}
 const groups=new Map();
 for(const file of valid){const path=file.webkitRelativePath||file.name;const base=path.replace(/\.[^.]+$/,'').toLowerCase();if(!groups.has(base))groups.set(base,[]);groups.get(base).push(file);}
 let added=0;
 for(const group of groups.values()){
  const raw=group.find(f=>RAW.test(f.name)), jpg=group.find(f=>/\.jpe?g$/i.test(f.name));
  const still=group.find(f=>/\.(heic|heif|jpe?g)$/i.test(f.name)), mov=group.find(f=>/\.mov$/i.test(f.name));
  const pair=raw&&jpg?[raw,jpg]:still&&mov?[still,mov]:null;
  const bundles=pair?[pair,...group.filter(f=>!pair.includes(f)).map(f=>[f])]:group.map(f=>[f]);
  for(const bundle of bundles){const file=bundle.find(f=>IMAGE.test(f.name))||bundle[0];const id=bundle.map(f=>`${f.webkitRelativePath||f.name}:${f.size}:${f.lastModified}`).sort().join('|');if(items.some(i=>i.id===id))continue;
   if(RAW.test(file.name))continue;
   const type=VIDEO.test(file.name)?'video':'image';let url=null;if(!RAW.test(file.name)){url=URL.createObjectURL(file);objectUrls.push(url);}
   const record=saved[id]||{};items.push({id,name:file.name,type,url,thumb:type==='image'?url:null,pair:bundle.length>1?(raw&&bundle.includes(raw)?'RAW＋JPEG':'疑似实况照片'):null,status:record.status||'pending',segments:Array.isArray(record.segments)?record.segments:[],meta:`${ext(file.name).slice(1).toUpperCase()} · ${size(bundle.reduce((n,f)=>n+f.size,0))}`,files:bundle});added++;
  }
 }
 selectedId=items.find(i=>i.id===selectedId)?.id||null;render();renderPreview();toast(`已添加 ${added} 项。配对目前按路径和同名推测，需核对。`);
}
function mark(which){const i=selected(),video=$('preview').querySelector('video');if(!i||!video)return;const point=video.currentTime-(i.virtualClip?i.sourceRange.start:0);if(which==='start'){markedStart=point;toast('已标记起点，按 O 标记终点');return;}if(point<=markedStart){toast('请在起点之后标记终点');return;}timeline.beforeEdit();i.segments.push({start:markedStart,end:Math.min(i.duration,point)});persist();renderSegments();timeline.select(i.segments.length-1);}
async function exportRecords(){const data={version:1,createdAt:new Date().toISOString(),note:'整理记录，非剪辑视频；不包含原始素材。',items:items.filter(i=>!i.removed).map(i=>({id:i.id,name:i.name,virtualClip:!!i.virtualClip,sourceId:i.sourceId,sourceRange:i.sourceRange,demo:!!i.demo,pair:i.pair,status:i.status,segments:i.segments,files:i.files?.map(f=>({name:f.name,path:f.path||f.webkitRelativePath||f.name,size:f.size,lastModified:f.lastModified}))}))};if(window.desktop){try{if(await window.desktop.exportRecords(data))toast('整理记录已导出');}catch{toast('导出失败，请检查保存位置。');}return;}const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='素材整理记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('整理记录已导出');}
function compressionCandidates(){const folders=selectedFolders(batchMode?[...batchIds]:selected()?.isFolder?[selectedId]:[]);return libraryScopeItems().filter(i=>!i.removed&&!i.demo&&!i.isOriginal&&!i.hasVirtualClips&&!i.virtualClip&&i.type==='video'&&i.status!=='reject'&&(!batchMode||batchIds.has(i.id)||folders.some(f=>inFolder(i,f)))&&(!folders.length||batchMode||folders.some(f=>inFolder(i,f))));}
function renderRename(){const prefix=$('renamePrefix').value;$('renameList').innerHTML=libraryScopeItems().filter(i=>!i.removed&&!i.isOriginal&&i.status!=='reject'&&(!batchMode||batchIds.has(i.id)||selectedFolders([...batchIds]).some(f=>inFolder(i,f)))).slice(0,100).map((i,n)=>`<div class="rename-item"><span>${escapeHtml(i.name)}</span><span>→ ${escapeHtml(prefix+String(n+1).padStart(3,'0')+ext(i.name))}${i.pair?'（配对同名）':''}</span></div>`).join('')||'<p class="hint">没有可预览的素材</p>';}
let importQueue=Promise.resolve();
function desktopImport(operation,options={}){const task=importQueue.then(()=>performDesktopImport(operation,options));importQueue=task.catch(()=>{});return task;}
async function performDesktopImport(operation,{notify=false}={}){
 const controls=[$('importButton'),$('folderButton'),$('importMenuButton')];controls.forEach(b=>b.disabled=true);$('saveState').textContent='正在读取素材…';
 try{
  await recordsReady;const result=await operation();if(!result){$('saveState').textContent=items.length?'本地素材':'导入素材开始整理';return;}
  releaseUrls();const previousFolders=new Map(folderRoots.map(f=>[f.id,f]));const previous=new Map(items.map(i=>[i.id,i])),previousClips=items.filter(i=>i.virtualClip),incoming=new Set(result.importedFileIds||[]);let restored=0,changed=false;
  const belongs=i=>i.files?.some(file=>incoming.has(file.id));
  if(result.folders)folderRoots=result.folders.map(f=>{const record=previousFolders.get(f.id)||saved[f.id]||{},restore=notify&&record.removed&&(result.importedPaths||[]).some(p=>(normalizedPath(p)===normalizedPath(f.path)||normalizedPath(f.path).startsWith(normalizedPath(p)+'/')));if(restore){changed=true;restored++;}return {...f,status:restore?'pending':record.status||'pending',removed:restore?false:!!record.removed};});
  const sources=result.items.map(i=>{const record=previous.get(i.id)||saved[i.id]||(i.pair&&(previous.get(i.displayId)||saved[i.displayId]))||{},restore=notify&&belongs(i)&&record.removed;if(restore){restored++;changed=true;}return {...i,status:restore?'pending':record.status||'pending',removed:restore?false:!!record.removed,segments:record.segments||[],meta:`${ext(i.name).slice(1).toUpperCase()} · ${size(i.size)}`};});
  items=attachClipCards(sources,source=>{
   let clips=previous.has(source.id)?previousClips.filter(c=>c.sourceId===source.id).map(clipRecord):saved[source.id]?.clips||[];
   if(notify&&belongs(source)){
    const wasRemoved=(previous.get(source.id)||saved[source.id])?.removed;
    if(wasRemoved)clips=clips.map(c=>{if(!c.removed)return c;restored++;return {...c,removed:false,status:'pending'};});
    else if(clips.length&&clips.every(c=>c.removed)){clips=[];changed=true;restored++;}
   }return clips;
  });
  selectedId=items.some(i=>i.id===selectedId&&!i.removed)?selectedId:null;
  if(notify){libraryView='folders';activeFolderId=null;}if(notify&&incoming.size){rejectDrawer.close();$('searchInput').value='';$('statusFilter').value='all';typeFilter='all';$('typeTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='all'));endBatch();}
  render();renderPreview();const visible=filtered(),incomingSources=new Set(sources.filter(belongs).map(i=>i.id)),matches=i=>incomingSources.has(i.id)||incomingSources.has(i.sourceId),shown=visible.filter(matches);
  if(notify&&shown.length&&libraryView!=='folders')virtualLibrary.ensureVisible(shown[0].id);
  if(changed){removedUndo=null;$('undoRemoveButton').hidden=true;await persist();}
  $('saveState').textContent=`已读取 ${items.filter(i=>!i.removed&&!i.isOriginal&&!i.hasVirtualClips).length} 项`;
  if(result.warnings.length)toast(`${result.warnings.length} 个位置未能读取${result.warnings[0]?.message?'：'+result.warnings[0].message:''}`);
  else if(notify){const summary=result.importSummary;if(restored)toast(`已恢复 ${restored} 项，已显示在素材库`);else if(summary?.added)toast(`已导入 ${summary.added} 个文件，点击文件夹查看`);else if(shown.length)toast(`该文件夹已在列表中，点击打开查看，没有重复添加`);else if(summary?.scanned){const rejected=items.filter(i=>!i.removed&&i.status==='reject'&&matches(i));if(rejected.length){rejectDrawer.open();toast(`该位置的 ${rejected.length} 项在排除暂存中，可恢复到素材库`);}else toast('该位置已导入，请从对应片段查看原视频');}else toast('这个位置没有找到支持的照片或视频');}
 }catch(error){$('saveState').textContent='导入失败';toast('读取素材失败：'+error.message);}finally{controls.forEach(b=>b.disabled=false);}
}
$('importButton').onclick=()=>window.desktop?desktopImport(()=>window.desktop.openFiles(),{notify:true}):$('fileInput').click();
$('folderButton').onclick=()=>window.desktop?desktopImport(()=>window.desktop.openFolder(),{notify:true}):$('folderInput').click();
for(const id of ['fileInput','folderInput'])$(id).onchange=e=>{importFiles(e.target.files);e.target.value='';};
let searchTimer=0;
$('searchInput').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>render(),120);};
$('searchInput').addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();clearTimeout(searchTimer);$('searchInput').value='';render();}else if(event.key==='Enter'){clearTimeout(searchTimer);render();}});$('statusFilter').onchange=()=>{if($('statusFilter').value==='reject'){$('statusFilter').value='all';rejectDrawer.open();}render();};
$('typeTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{typeFilter=b.dataset.type;$('typeTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render();});
$('statusButtons').querySelectorAll('button').forEach(b=>b.onclick=()=>setStatus(b.dataset.status));
$('exitEditingButton').onclick=exitEditing;
$('backToFolders').onclick=backLibraryFolder;$('showAllMaterials').onclick=()=>openLibraryFolder(null);

$('batchSelectToggle').onclick=()=>batchMode?endBatch():beginBatch();
$('selectAllVisible').onclick=selectAllVisible;$('deleteBatchSelection').onclick=()=>removeFromLibrary([...batchIds]);$('undoRemoveButton').onclick=undoRemoveFromLibrary;
$('batchSelectionBar').querySelectorAll('[data-batch-status]').forEach(button=>button.onclick=()=>setBatchStatus(button.dataset.batchStatus));
$('grid').addEventListener('click',event=>{if(!batchMode&&!event.target.closest('.card'))exitEditing();});
$('prevButton').onclick=()=>navigate(-1);$('nextButton').onclick=()=>navigate(1);$('zoomButton').onclick=()=>{const zoom=$('preview').classList.toggle('zoom');$('zoomButton').textContent=zoom?'适应窗口':'原始尺寸';};


$('exportPlan').onclick=exportRecords;
const keptPhotos=()=>items.filter(item=>item.type==='image'&&item.status==='keep'&&!item.removed&&!item.demo);
$('exportPhotos').onclick=()=>{
 if(!window.desktop){toast('请在桌面程序中导出照片');return;}
 const photos=keptPhotos();
 if(!photos.length){toast('请先标记要保留的照片');return;}
 $('photoExportSummary').textContent=`将导出素材库中已保留的 ${photos.length} 张照片。`;
 $('includePhotoRaw').checked=false;
 $('batchDialog').close();
 $('photoExportDialog').showModal();
};
$('closePhotoExport').onclick=()=>$('photoExportDialog').close();
$('confirmPhotoExport').onclick=async()=>{
 if(exporting){toast('请等待当前任务结束');return;}
 const ids=keptPhotos().map(item=>item.id);
 if(!ids.length){toast('没有可导出的照片');return;}
 exporting=true;
 $('confirmPhotoExport').disabled=true;
 try{
  const result=await window.desktop.exportPhotos({ids,includeRaw:$('includePhotoRaw').checked});
  if(result){
   $('photoExportDialog').close();
   toast(`已导出 ${result.completed} 张照片${result.rawCount?' 和 '+result.rawCount+' 个 RAW 文件':''}`);
  }
 }catch(error){toast('照片导出未完成：'+error.message);}
 finally{exporting=false;$('confirmPhotoExport').disabled=false;}
};
$('clearStatesButton').onclick=clearAllStatuses;$('undoClearStatesButton').onclick=undoClearStatuses;
$('batchButton').onclick=()=>{renderRename();const count=compressionCandidates().length;$('compressCount').textContent=batchMode?`将处理已勾选的 ${count} 个独立视频`:`将处理${libraryView==='folder'?'当前文件夹':'素材库'}中 ${count} 个未排除的独立视频（不受搜索条件影响）`;$('beginCompress').disabled=!count;$('batchDialog').showModal();};$('closeDialog').onclick=()=>$('batchDialog').close();$('renamePrefix').oninput=renderRename;
$('batchTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('renamePanel').hidden=b.dataset.batch!=='rename';$('compressPanel').hidden=b.dataset.batch!=='compress';$('batchTabs').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));});
$('videoMute').onclick=()=>{const video=$('preview').querySelector('video');if(video){if(video.muted||video.volume===0){if(video.volume===0)video.volume=.5;video.muted=false;}else video.muted=true;}};
$('videoVolume').oninput=event=>{const video=$('preview').querySelector('video');if(video){video.volume=Number(event.target.value);if(video.volume>0)video.muted=false;}};
function togglePlayback(){const i=selected(),video=$('preview').querySelector('video');if(!video)return;if(video.paused||video.ended){if(video.ended||(i?.virtualClip&&video.currentTime>=i.sourceRange.end-.015))video.currentTime=i?.virtualClip?i.sourceRange.start:0;video.play().catch(()=>toast('暂时无法播放此视频'));}else video.pause();}
let spaceHeld=false;
document.addEventListener('keydown',e=>{if(e.code!=='Space'&&e.key!==' ')return;if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;if(!$('preview').querySelector('video'))return;e.preventDefault();e.stopImmediatePropagation();if(spaceHeld||e.repeat)return;spaceHeld=true;togglePlayback();},true);
document.addEventListener('keyup',e=>{if(e.code==='Space'||e.key===' ')spaceHeld=false;},true);
window.addEventListener('blur',()=>spaceHeld=false);
$('playPause').onclick=togglePlayback;
document.addEventListener('keydown',e=>{if(e.defaultPrevented||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.target.isContentEditable||document.querySelector('dialog[open]')||e.altKey)return;const key=e.key.toLowerCase();if(key==='delete'){e.preventDefault();removeFromLibrary(batchMode?[...batchIds]:selectedId?[selectedId]:[]);return;}if((e.ctrlKey||e.metaKey)&&key==='a'){e.preventDefault();if(rejectDrawer.isOpen()){rejectDrawer.selectAll();return;}selectAllVisible();return;}if((e.ctrlKey||e.metaKey)&&key==='z'){if(timeline.undo())e.preventDefault();return;}if(e.ctrlKey||e.metaKey)return;if(['arrowleft','arrowright','q','w','/','i','o','escape'].includes(key)){e.preventDefault();if(key==='escape'){if(batchMode)endBatch();else if(!timeline.cancel())exitEditing();}if(key==='arrowleft'&&!batchMode)navigate(-1);if(key==='arrowright'&&!batchMode)navigate(1);if(key==='q')(batchMode?setBatchStatus:setStatus)('keep');if(key==='w')(batchMode?setBatchStatus:setStatus)('reject');if(key==='/')$('searchInput').focus();if(key==='i')mark('start');if(key==='o')mark('end');}});
let dropOverlayTimer;
const isFileDrag=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
const resetDropOverlay=()=>{dragDepth=0;$('dropOverlay').classList.remove('show');clearTimeout(dropOverlayTimer);};
document.addEventListener('dragenter',e=>{if(!isFileDrag(e))return;e.preventDefault();dragDepth++;$('dropOverlay').classList.add('show');},true);
document.addEventListener('dragover',e=>{if(!isFileDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';$('dropOverlay').classList.add('show');clearTimeout(dropOverlayTimer);dropOverlayTimer=setTimeout(resetDropOverlay,1200);},true);
document.addEventListener('dragleave',()=>{if(--dragDepth<=0)resetDropOverlay();},true);
document.addEventListener('drop',e=>{e.preventDefault();resetDropOverlay();const files=Array.from(e.dataTransfer?.files||[]);if(!files.length)for(const entry of Array.from(e.dataTransfer?.items||[])){const file=entry.getAsFile?.();if(file)files.push(file);}if(!files.length){toast('没有读取到拖入内容，请点击“导入文件夹”选择');return;}if(window.desktop)desktopImport(()=>window.desktop.importDropped(files),{notify:true});else importFiles(files);},true);
window.addEventListener('blur',resetDropOverlay);
function activeDrawerEntries(){
 if(window.quickReview?.isActive())return items.filter(item=>item.status==='reject'&&!item.removed&&!item.isOriginal&&!item.hasVirtualClips);
 return drawerEntries();
}
const rejectDrawer=window.createRejectDrawer({
 library:document.querySelector('.library'),
 getItems:activeDrawerEntries,
 onRemove:async ids=>{await removeFromLibrary(ids);window.quickReview?.refreshAfterRemoval();},
 onBulkRestore:restoreRejected,
 onBeginSelection:()=>{if(!window.quickReview?.isActive()){endBatch();exitEditing();}},
 onInteraction:busy=>{if(!window.quickReview?.isActive())paneController.setInteraction(busy);},
 escapeHtml,
 onSelect:id=>window.quickReview?.isActive()?window.quickReview.selectRejected(id):selectItem(id),
 onRestore:id=>restoreRejected([id]),
 onRestoreAll:()=>restoreRejected(activeDrawerEntries().filter(i=>i.status==='reject').map(i=>i.id))
});
const virtualLibrary=window.createVirtualLibrary({element:$('grid'),onSelect:onLibrarySelect,isSelected:id=>id===selectedId,isBatchSelected:id=>batchIds.has(id),cardHTML:i=>`<div class="thumb"><span class="file-icon">${i.type==='video'?'▷':'▧'}</span>${i.thumb?`<img loading="lazy" decoding="async" src="${escapeHtml(i.thumb)}" alt="">`:''}<span class="media-badge">${i.virtualClip?'片段':i.pair?escapeHtml(i.pair):i.type==='video'?'视频':'照片'}</span>${i.duration?`<span class="duration">${time(i.duration)}</span>`:''}</div><p class="card-name">${escapeHtml(i.name)}</p><p class="card-sub">${escapeHtml(i.meta)}</p>`});
const timeline=window.createTimeline({container:$('videoTools'),getItem:selected,onChange:()=>{persist();renderSegments();},onSeek:seconds=>{const i=selected(),target=Math.max(0,Math.min(i?.duration||0,seconds));const video=$('preview').querySelector('video');if(video){const sourceTime=target+(i?.virtualClip?i.sourceRange.start:0);if(video.readyState>=1)video.currentTime=sourceTime;else video.dataset.pendingSeek=String(sourceTime);}timeline.updatePlayhead(target);},onEdit:(range,index)=>{$('segments').querySelectorAll('.segment-row').forEach((row,n)=>row.classList.toggle('active',n===index));},onInteraction:busy=>{libraryPanes.setInteraction(busy);paneController.setInteraction(busy);if(!busy)updateBatchUi();}});
const libraryPanes=window.createLibraryPanes({element:$('libraryContent'),folders:$('folderGrid'),media:$('grid'),divider:$('libraryDivider'),onInteraction:busy=>paneController.setInteraction(busy)});
const paneController=window.createAdaptivePanes({workspace:document.querySelector('.workspace'),divider:$('divider'),hasSelection:()=>!!selected(),isBusy:()=>timeline.isDragging()||!!document.querySelector('dialog[open]')});
window.coverHover=window.createCoverHover();
const libraryMarquee=window.createMarquee({element:$('grid'),getSelected:()=>batchMode?batchIds:selectedId?[selectedId]:[],getRects:()=>virtualLibrary.selectionRects(),getHits:rect=>virtualLibrary.selectionHits(rect),onStart:()=>{virtualLibrary.settle();if(!batchMode)$('batchSelectionBar').classList.add('marquee-created');beginBatch();},onSelection:ids=>{batchIds.clear();for(const id of ids)batchIds.add(id);updateBatchUi();},onInteraction:busy=>{libraryPanes.setInteraction(busy);paneController.setInteraction(busy);if(!busy)updateBatchUi();}});
const folderMarquee=window.createMarquee({element:$('folderGrid'),getSelected:()=>batchMode?batchIds:selectedId?[selectedId]:[],getRects:()=>[...$('folderGrid').querySelectorAll('[data-folder]')].map(tile=>{const r=tile.getBoundingClientRect();return {id:tile.dataset.folder,left:r.left,right:r.right,top:r.top,bottom:r.bottom};}),onStart:()=>{if(!batchMode)$('batchSelectionBar').classList.add('marquee-created');beginBatch();},onSelection:ids=>{batchIds.clear();for(const id of ids)batchIds.add(id);updateBatchUi();},onInteraction:busy=>{libraryPanes.setInteraction(busy);paneController.setInteraction(busy);if(!busy)updateBatchUi();}});
const clipButton=document.createElement('button');clipButton.id='exportClipsButton';clipButton.textContent='导出片段';$('confirmSegments').after(clipButton);
const clipDialog=document.createElement('dialog');clipDialog.id='clipDialog';clipDialog.innerHTML='<div class="dialog-head"><h2>导出高光片段</h2><button id="closeClips" aria-label="关闭">✕</button></div><p class="muted">每段保存为独立文件，保留原文件名主体，加上片段编号；已有文件不会被覆盖。</p><label class="field">截取方式<select id="clipMode"><option value="">请选择截取方式</option><option value="lossless">无损快速截取：不再次压缩，切点可能有偏差</option><option value="exact">精确截取：重新编码，高画质，但并非无损</option></select></label><p class="hint">智能截取仍待验证。无损模式导出后，请检查片段开头与结尾。</p><div id="clipSummary" class="notice"></div><footer class="dialog-footer"><button class="primary" id="beginExport">选择输出文件夹并导出</button></footer>';
document.body.append(clipDialog);
const taskbar=document.createElement('div');taskbar.className='taskbar';taskbar.hidden=true;taskbar.innerHTML='<span id="taskText"></span><progress id="taskProgress" max="100" value="0"></progress><button id="cancelTask">取消任务</button>';$('videoTools').before(taskbar);
let exporting=false;
$('sourceButton').onclick=()=>{const i=selected();if(i?.sourceId){lastViewedClipId=i.id;selectItem(i.sourceId);}else if(lastViewedClipId)selectItem(lastViewedClipId);};
async function confirmSegments(){
 const i=selected();if(!i||i.type!=='video')return;if(timeline.isDragging())return;
 if(!i.segments.length){toast('请先在时间轴上选出片段');return;}
 const source=i.virtualClip?items.find(x=>x.id===i.sourceId):i;if(!source)return;
 const offset=i.virtualClip?i.sourceRange.start:0;
 const ranges=i.segments.map(s=>({start:s.start+offset,end:s.end+offset})).sort((a,b)=>a.start-b.start||a.end-b.end);
 if(ranges.some(r=>!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.start<0||r.end<=r.start||r.end>offset+(i.duration||Infinity)+.01)){toast('片段范围无效，请重新选择');return;}
 const splitOrigin=window.clipSplit.capture(i);const newClipIds=[];
 let records=items.filter(c=>c.virtualClip&&c.sourceId===source.id&&c.id!==i.id).map(clipRecord),firstId=null,created=0;
 for(const range of ranges){let record=records.find(c=>!c.removed&&Math.abs(c.start-range.start)<.001&&Math.abs(c.end-range.end)<.001);if(!record){record={id:source.id+':clip:'+crypto.randomUUID(),...range,status:'pending',segments:[]};records.push(record);newClipIds.push(record.id);created++;}firstId??=record.id;}
 const otherRecords=new Map(items.filter(c=>c.virtualClip&&c.sourceId!==source.id).map(c=>[c.id,c]));
 items=attachClipCards(items.filter(c=>!c.virtualClip),root=>root.id===source.id?records:[...otherRecords.values()].filter(c=>c.sourceId===root.id).map(clipRecord));
 $('searchInput').value='';$('statusFilter').value='all';if(typeFilter!=='all'&&typeFilter!=='video'){typeFilter='all';$('typeTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.type==='all'));}
 revealItemFolder(items.find(i=>i.id===firstId));selectedId=firstId;lastViewedClipId=firstId;render();renderPreview();virtualLibrary.ensureVisible(firstId);if(created)window.clipSplit.play(splitOrigin,newClipIds);await persist();toast(created?`已在素材栏创建 ${created} 个片段`:'所选片段已在素材栏');
}
$('confirmSegments').onclick=confirmSegments;
clipButton.onclick=()=>{const i=selected();if(!window.desktop||!i||i.demo){toast('请在桌面版导入真实视频后使用。');return;}if(!i.virtualClip&&!i.segments.length){toast('请先在时间轴上选择高光片段。');return;}$('clipSummary').textContent=`${i.name} · ${i.virtualClip&&!i.segments.length?1:i.segments.length} 个片段`;$('clipMode').value='lossless';clipDialog.showModal();};
$('closeClips').onclick=()=>clipDialog.close();
$('beginExport').onclick=async()=>{const i=selected(),mode=$('clipMode').value;if(!mode){toast('请先选择截取方式');return;}if(exporting||!i)return;const request={fileId:i.displayId,firstNumber:i.virtualClip?items.filter(c=>c.virtualClip&&c.sourceId===i.sourceId).findIndex(c=>c.id===i.id)+1:1,segments:i.virtualClip?(i.segments.length?i.segments.map(s=>({start:s.start+i.sourceRange.start,end:s.end+i.sourceRange.start})):[{...i.sourceRange}]):i.segments.map(s=>({...s})),mode};exporting=true;$('beginExport').disabled=true;clipDialog.close();taskbar.hidden=false;$('taskText').textContent='等待选择输出文件夹…';$('taskProgress').value=0;try{const outputs=await window.desktop.exportClips(request);if(outputs?.cancelled){toast(`已取消，保留 ${outputs.completed} 个完成的片段`);$('saveState').textContent='任务已取消';}else if(outputs){toast(`已导出 ${outputs.length} 个片段，原片保持不变`);$('saveState').textContent=`导出完成 · ${outputs.length} 个片段`;}else toast('已取消导出');}catch(error){toast('导出未完成：'+error.message);$('saveState').textContent='导出未完成';}finally{exporting=false;taskbar.hidden=true;$('beginExport').disabled=false;}};
$('cancelTask').onclick=()=>window.desktop?.cancelTask();
if(window.desktop)window.desktop.onProgress(progress=>{$('taskText').textContent=`正在处理 ${progress.index} / ${progress.total}`;$('taskProgress').value=progress.percent;});
$('compressPanel').innerHTML='<p id="compressCount" class="muted"></p><label class="field">压缩偏好<select id="compressProfile"><option value="quality">画质优先</option><option value="balanced" selected>平衡画质与体积</option><option value="small">节省空间</option></select></label><label class="field">目标码率（可选，Mb/s）<input id="compressBitrate" type="number" min="0.1" max="200" step="0.1" placeholder="留空则按画质偏好自动分配"></label><p class="hint">码率是每秒使用的数据量。压缩会重新编码；实际大小取决于原片。保存为带“_压缩”后缀的 MP4 副本，保留原片。HDR 视频暂不处理。</p><footer class="dialog-footer"><button id="beginCompress" class="primary">选择输出文件夹并压缩</button></footer>';
$('batchDialog').querySelector('.muted').textContent='重命名当前仅预览；视频压缩生成副本，保留原片；素材库片段请先导出，再压缩。';
$('beginCompress').onclick=async()=>{if(!window.desktop){toast('请在桌面程序中使用视频压缩。');return;}if(exporting){toast('请等待当前任务结束');return;}const ids=compressionCandidates().map(i=>i.displayId);if(!ids.length){toast('没有可压缩的视频');return;}const input=$('compressBitrate').value;const bitrate=input===''?null:Number(input);if(bitrate!==null&&(!Number.isFinite(bitrate)||bitrate<.1||bitrate>200)){toast('码率须为 0.1 至 200 Mb/s');return;}exporting=true;$('batchDialog').close();taskbar.hidden=false;$('taskText').textContent='等待选择输出文件夹…';$('taskProgress').value=0;try{const result=await window.desktop.compress({ids,profile:$('compressProfile').value,bitrate});if(result?.cancelled){toast(`已取消，保留 ${result.completed} 个完成的副本`);$('saveState').textContent='任务已取消';}else if(result){toast(`已完成 ${result.length} 个压缩副本`);$('saveState').textContent=`压缩完成 · ${result.length} 个视频`;}else toast('已取消压缩');}catch(error){toast('压缩未完成：'+error.message);}finally{exporting=false;taskbar.hidden=true;}};
render();renderPreview();
if(window.desktop)desktopImport(()=>window.desktop.restoreLibrary());

$('invertBatchSelection').onclick=invertBatchSelection;$('clearBatchSelection').onclick=clearBatchSelection;

document.addEventListener('click',event=>{
 if(!batchMode||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const target=event.target;
 if(target.closest('.workspace')&&!target.closest('button,input,select,a,label,.card,.folder-card,[data-rejected],.batch-pill,.search,video,img,.timeline'))endBatch();
});



new ResizeObserver(syncBatchPill).observe(document.querySelector(".library-tools"));
