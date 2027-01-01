 'use strict';
(()=>{
 const filter=document.querySelector('.library-filter-row');filter.prepend($('showAllMaterials'));
 const settings=document.createElement('dialog');settings.id='settingsDialog';settings.setAttribute('aria-labelledby','settingsTitle');
 settings.innerHTML='<div class="dialog-head"><h2 id="settingsTitle">设置</h2><button id="closeSettings" aria-label="关闭设置">✕</button></div><div class="settings-row"><div><strong>界面布局</strong><p>自动展开当前操作的素材栏或预览栏。</p></div><div id="settingsLayout"></div></div><label class="settings-row"><div><strong>界面动效</strong><p>完整动效保留展开、收起和切换过渡。</p></div><select id="motionPreference" aria-label="界面动效"><option value="full">完整动效</option><option value="system">跟随系统</option></select></label>';
 document.body.append(settings);$('settingsLayout').append(document.querySelector('.layout-toggle'));
 $('settingsButton').onclick=()=>{$('motionPreference').value=appMotion.mode;settings.showModal();};
 $('closeSettings').onclick=()=>settings.close();settings.addEventListener('close',()=>$('settingsButton').focus());
 $('motionPreference').onchange=event=>appMotion.setMode(event.target.value);
 const exports=document.createElement('dialog');exports.id='exportMenuDialog';exports.setAttribute('aria-labelledby','exportMenuTitle');
 exports.innerHTML='<div class="dialog-head"><h2 id="exportMenuTitle">导出</h2><button id="closeExportMenu" aria-label="关闭导出">✕</button></div><div class="export-options"><button data-export="exportPhotos"><span>已保留照片</span><small>导出标记为保留的照片，可同时包含 RAW</small></button><button data-export="exportClipsButton"><span>当前视频片段</span><small>导出当前片段，或原视频中已选出的片段</small></button><button data-export="exportPlan"><span>整理记录</span><small>导出筛选状态与片段标记，便于备份</small></button></div>';
 document.body.append(exports);
 $('exportMenuButton').onclick=()=>{const media=selected();exports.querySelector('[data-export="exportPhotos"]').disabled=!keptPhotos().length;exports.querySelector('[data-export="exportClipsButton"]').disabled=!media||media.type!=='video'||(!media.virtualClip&&!media.segments.length);exports.showModal();};
 $('closeExportMenu').onclick=()=>exports.close();exports.addEventListener('close',()=>$('exportMenuButton').focus());
 exports.querySelectorAll('[data-export]').forEach(button=>button.onclick=()=>{exports.close();$(button.dataset.export).click();});
})();
