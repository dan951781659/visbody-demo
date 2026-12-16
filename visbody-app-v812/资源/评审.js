const {docs,rows}=PRD,$=id=>document.getElementById(id),names=Object.keys(docs);
const group=n=>n.startsWith('07')?'后台管理':n.startsWith('00')?'总览':n.startsWith('01')?'安装与登录':n.startsWith('02')?'今天':n.startsWith('04')?'我的':n.startsWith('05')?'专业端':n.startsWith('06')?'训练':'身体';
const ordered=['总览','安装与登录','今天','身体','训练','我的','专业端','后台管理'];
const slug=s=>s.trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-|-$/g,'').toLowerCase();
let active,serial=0;mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'neutral',suppressErrorRendering:true});
const rowById=new Map(rows.map(r=>[r.id,r]));
const trainingRow=rows.find(row=>row.workspace==='training');
const trainingFile='06 训练详细需求.html';
function ancestors(row){const out=[];while(row){out.unshift(row);row=rowById.get(row.parent)}return out}
const trail=row=>[group(row.doc),...ancestors(row).map(r=>r.name)].join(' › ');
function tree(){
  const q=$('filter').value.trim(),nav=$('tree');
  const opened=new Set([...nav.querySelectorAll('details[open]')].map(d=>d.dataset.branch));
  const selected=new Set(ancestors(active).map(r=>r.id));
  nav.replaceChildren();
  function link(row){const a=document.createElement('a');a.href='#'+row.id;a.textContent=q?trail(row):row.name;if(active===row)a.setAttribute('aria-current','page');return a}
  function branch(key,label,parent,open){const d=document.createElement('details'),summary=document.createElement('summary');d.dataset.branch=key;d.open=open||opened.has(key);summary.append(label);d.append(summary);parent.append(d);return d}
  function append(row,parent){const children=rows.filter(r=>r.parent===row.id);if(children.length){const d=branch(row.id,link(row),parent,selected.has(row.id));const actions=children.filter(c=>c.kind==='操作定位'&&!rows.some(r=>r.parent===c.id));
      children.filter(c=>!actions.includes(c)).forEach(c=>append(c,d));
      if(actions.length){const tray=document.createElement('div');tray.className='page-actions';tray.setAttribute('aria-label','页内操作');for(const action of actions)tray.append(link(action));d.append(tray)}}else parent.append(link(row))}
  for(const g of ordered){
    let list=rows.filter(r=>!!r.adminPath===!!active.adminPath&&group(r.doc)===g);
    if(q)list=list.filter(r=>trail(r).includes(q));
    if(!list.length)continue;
    const d=branch(g,g,nav,q||g===group(active.doc));
    if(q)list.forEach(r=>d.append(link(r)));else list.filter(r=>!r.parent).forEach(r=>append(r,d))
  }
}
let diagramQueue=Promise.resolve();
function prepareTrainingMarkup(root,documentURL,prefix){
  for(const node of root.querySelectorAll('[href],[src]')){
    for(const attr of ['href','src']){
      const value=node.getAttribute(attr);
      if(!value)continue;
      if(/^#(?:app|admin|coach|publish)\//.test(value))node.setAttribute(attr,'#'+prefix+value.slice(1));
      else if(!/^(?:#|[a-z]+:)/i.test(value))node.setAttribute(attr,new URL(value,documentURL).href);
    }
  }
  for(const template of root.querySelectorAll('template'))prepareTrainingMarkup(template.content,documentURL,prefix);
}
const legacyLinks=['report-course-mixed','report-course-ai','report-course-ai','report-course-mixed','report-free-cardio/1','report-free-cardio/2','report-free-strength','report-loading','report-free-cardio','report-free-pilates'];
const legacyNames={
 'report-ai-strength':'report-course-ai',
 'report-ai-pilates':'report-course-ai',
 'report-mixed-mode':'report-course-mixed',
 'report-mixed-ai':'report-course-mixed',
 'report-no-ai':'report-course-standard',
 'report-cardio-standing':'report-free-cardio/1',
 'report-cardio-rowing':'report-free-cardio/2',
};
const presets = {
  'viewport': { label: '跟随窗口', follow: true },
  'phone-360': { label: '直板竖屏 360×780', w: 360, h: 780 },
  'phone-412': { label: '旗舰竖屏 412×915', w: 412, h: 915 },
  'fold-cover': { label: '折叠外屏 444×970', w: 444, h: 970 },
  'flip-cover': { label: '翻盖外屏 361×399', w: 361, h: 399 },
  'fold8-outer': { label: 'Fold8 外屏 476×752', w: 476, h: 752 },
  'fold-ultra-outer': { label: 'Fold8 Ultra 外屏 360×840', w: 360, h: 840 },
  'fold-inner': { label: '折叠内屏 750×832', w: 750, h: 832 },
  'fold-inner-cn': { label: '国行内屏 790×855', w: 790, h: 855 },
  'mate-x8-inner': { label: 'Mate X8 内屏(估) 808×780', w: 808, h: 780 },
  'fold-wide': { label: '内屏横置 933×704', w: 933, h: 704 },
  'duo-open': { label: '双屏展开 951×669', w: 951, h: 669 },
  'phone-land-s': { label: '直板横屏 780×360', w: 780, h: 360 },
  'phone-land': { label: 'iPhone 横屏 874×402', w: 874, h: 402 },
  'phone-land-xl': { label: '大屏横屏 997×448', w: 997, h: 448 },
};
const lastPage={app:rows[0].id,admin:'tr-admin'};
let watcher;
function resolveLegacy(id,key,section){
 let route=/^(app|admin|coach|publish)$/.test(id)?key:trainingRow.bookmarks[id]||({history:'app/history','loop-report':'app/loop-report','loop-discomfort-coach':'coach/recovery'})[id]|| (id===trainingRow.id&&section?(trainingRow.sections[section]||key.slice(id.length+1)):null);
 if(!route)return;
 if(route==='admin'||route==='admin/builder'||route==='admin/versions'||route==='admin/exercises')return route.endsWith('exercises')?'tr-exercises':'tr-admin';
 if(route==='coach')return 'p-f1f134b6d';
 if(route==='app')return trainingRow.id;
 if(route.startsWith('publish/'))route='admin/entries/'+(route.endsWith('1')?'1':'0');
 if(route==='coach/workbench/1')return 'p-f1f134b6d?demo=pro-empty&workbenchSample=empty';
 if(route.startsWith('coach/workbench'))return 'p-f1f134b6d';
 if(route.startsWith('coach/members'))return 'p-5e8d89c69';
 if(route==='app/loop-discomfort/coach')route='coach/recovery';
 if(route.startsWith('admin/overview'))return 'tr-admin';
 if(route.startsWith('app/recommended'))return 'tr-recommended';
 if(route==='app/training-catalog-review')return 'tr-recommended';
 const [,name,v]=route.split('/');
 const mapped=name==='loop-report'&&v?legacyLinks[v]:legacyNames[name];
 if(mapped)route='app/'+mapped;
 const match=rows.find(r=>r.trainingRoute===route&&r.id.startsWith('tr-'))||rows.find(r=>r.trainingRoute===route);
 if(match)return match.id;
 const base=route.split('/').slice(0,2).join('/');
 const fallback=rows.find(r=>r.trainingRoute===base&&r.id.startsWith('tr-'))||rows.find(r=>r.trainingRoute===base);
 if(fallback)return fallback.id+'?variant='+encodeURIComponent(route.split('/')[2]||'0');
}
function special(row,params,rev){
 const prefix=trainingRow.id+'/',documentURL=new URL('文档/'+trainingFile,location.href);
 const templates=new DOMParser().parseFromString(window.visbodyTrainingDocument,'text/html');
 prepareTrainingMarkup(templates,documentURL,prefix);
 const host=document.createElement('div'),panels=host.attachShadow({mode:'open'});
 const style=document.createElement('style');
 style.textContent=templates.querySelector('style').textContent.replace(/:root\b/g,':host')+
 'aside{display:block!important;width:100%!important;position:static!important;height:auto!important;max-height:none!important;padding:0!important;overflow:visible!important;border:0!important} :host{display:block;min-width:0;overflow-wrap:anywhere}';
 panels.append(style,templates.querySelector('aside'));
 $('read').replaceChildren(host);
 if(row.trainingRoute==='app/report-loading'){
   $('arrival').textContent='本地训练版本未提供生成中样例，右侧可查需求。';
   $('open').href=new URL('文档/'+trainingFile+'#app/report-loading',location.href);
   $('frame').srcdoc='<p style="font:16px system-ui;padding:30px;color:#43536b">训练报告生成中 · 暂无独立演示数据</p>';
 }
 $('read').scrollTop=0;
 const [side,mod,sub]=row.trainingRoute.split('/');
 const selected=params.get('variant')||sub||(mod==='loop-outline'?'3':'');
 const tools=$('tools');tools.hidden=false;
 const admin=!!row.adminPath;
 const onPreview=({base,pair,states,variant,reviewTools,doc})=>{
   if(row.trainingRoute==='app/report-loading')return;
   const frame=$('frame'),href=admin?new URL('文档/动作跟练后台演示.html#/',location.href).href+row.adminPath:pair?.href||base;
   const update=(key,value)=>{params.set(key,value);location.hash=row.id+'?'+params};
   if(pair){params.set('run',pair.run);history.replaceState(null,'','#'+row.id+'?'+params)}
   if(!admin){
    tools.innerHTML='<button id="fold">收起</button><span id="choices"></span><select aria-label="设备尺寸" id="size"></select><small id="ratio"></small><button id="share">复制链接</button>';
    $('fold').onclick=()=>{$('choices').hidden=!$('choices').hidden;$('fold').textContent=$('choices').hidden?'展开':'收起'};
    $('share').onclick=async()=>{await navigator.clipboard.writeText(location.href);$('share').textContent='已复制'};
    const picker=templates.getElementById('reviewVariant');
    $('choices').append(picker);
    picker.onchange=()=>{
     const route=side+'/'+mod+(+picker.value?'/'+picker.value:'');
     const to=rows.find(r=>r.trainingRoute===route&&r.id.startsWith('tr-'));
     params.delete('variant');
     if(to&&to!==row)location.hash=to.id+'?'+params;else update('variant',picker.value)
    };
    if(pair){const anchor=document.createElement('span');$('choices').append(anchor);reviewTools(pair,frame,anchor)}
    const size=$('size');
    for(const [id,d] of Object.entries(presets))size.add(new Option(d.label,id));
    size.value=params.get('device')||previous.get('device')||'phone-360';
    if(!size.value)size.value='phone-360';
    function fit(){
      const stage=$('stage'),d=presets[size.value],w=d.w||stage.clientWidth,h=d.h||stage.clientHeight;
      const scale=Math.min(1,stage.clientWidth/w,stage.clientHeight/h);
      frame.style.cssText='width:'+w+'px;height:'+h+'px;left:50%;transform-origin:top center;transform:translateX(-50%) scale('+scale+')';
      $('ratio').textContent=Math.round(scale*100)+'%';
    }
    previous.set('device',size.value);
    size.onchange=()=>{previous.set('device',size.value);params.set('device',size.value);history.pushState(null,'','#'+row.id+'?'+params);fit()};
    watcher=new ResizeObserver(fit);watcher.observe($('stage'));fit();
   }else{tools.hidden=true;if(row.adminPath==='exercises')host.remove();$('read').insertAdjacentHTML('afterbegin',docs[row.doc])}
   $('open').href=href;
   $('arrival').textContent='正在打开 · '+row.name;
   frame.src=href;
   waitTimer=setTimeout(()=>showFailure('未收到目标界面确认'),30000);
   if(admin)return;
   frame.onload=()=>{
     if(rev!==serial)return;
     const check=()=>{
       if(rev!==serial||!frame.contentDocument)return;
       const d=frame.contentDocument;
       d.querySelector('flt-semantics-placeholder')?.click();
       const txt=[...d.querySelectorAll('flt-semantics')].map(n=>n.getAttribute('aria-label')||n.innerText).filter(Boolean).join(' ');
       if(txt.length>4){
          if(mod==='muscle'){
            const muscle=[...d.querySelectorAll('flt-semantics')].find(n=>/^肌肉$|^Muscle(s)?$/i.test(n.getAttribute('aria-label')||n.innerText));
            muscle?.scrollIntoView({block:'center'});
          }
          clearTimeout(waitTimer);
          const related={
            'loop-load':'从待开始页进入组间反馈',
            'loop-discomfort':'恢复复核样例',
            'loop-training-start':'从开始前确认查看暂缓条件',
            'loop-kuafu-cycle':'从训练首页进入周期计划',
            muscle:'训练首页下滑至肌肉统计',
            device:'从待开始页连接设备',
            settle:'从待开始页进入结算',
            confirm:'从计划详情进入训练',
            history:'统计页切换全部记录'
          }[mod];
          $('arrival').textContent=(related?'关联演示 · '+related+' · ':doc?'关联演示 · ':'预览 · ')+txt.replace(/\s+/g,' ').slice(0,52);
       }else if($('arrival').textContent.startsWith('正在打开'))setTimeout(check,400)
     };check()
   };
 };
 const renderer=createTrainingReview({navigation:templates,panels,templates,documentURL,prefix,embedded:true,onPreview});
 renderer.load(side+'/'+mod+'/'+selected)
}
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==$('frame').contentWindow||e.data?.type!=='visbody-admin'||!active.adminPath||!e.data.title)return;
 clearTimeout(waitTimer);
 if(e.data.path==='#/'+active.adminPath)$('arrival').textContent='后台管理 · '+e.data.title.slice(0,38);
 else $('arrival').textContent='后台管理 · '+e.data.path;
});
function draw(){
const key=decodeURIComponent(location.hash.slice(1).split('?')[0]),[id,section]=key.split('/'),all=id==='all';
const legacy=resolveLegacy(id,key,section);
if(legacy){
 const [dest,extra]=legacy.split('?'),p=new URLSearchParams(location.hash.split('?')[1]);
 for(const [k,v] of new URLSearchParams(extra))p.set(k,v);
 history.replaceState(null,'','#'+dest+(p.size?'?'+p:''));return draw()
}
active=rowById.get(id)||rows[0];
const rev=++serial;
clearTimeout(waitTimer);watcher?.disconnect();
$('tools').replaceChildren();$('tools').hidden=true;
const fresh=$('frame').cloneNode(false);fresh.removeAttribute('style');fresh.removeAttribute('srcdoc');fresh.removeAttribute('src');fresh.title=active.name;$('frame').replaceWith(fresh);
document.body.classList.remove('nav');document.body.classList.toggle('full',all);
const mode=active.adminPath?'admin':'app';
lastPage[mode]=active.id+ (location.hash.includes('?')?'?'+location.hash.split('?')[1]:'');
for(const btn of $('platform').children){
 btn.setAttribute('aria-pressed',btn.value===mode);
 btn.onclick=()=>{if(mode!==btn.value){$('filter').value='';location.hash=lastPage[btn.value]}}
}
tree();
$('page').textContent=active.name;$('volume').textContent=all?'V8.12 完整需求文档':group(active.doc)+' · 需求正文';$('md').href='文档/'+encodeURIComponent(active.doc);$('path').textContent=active.path||'从当前页面开始评审';const explicit=new URLSearchParams(location.hash.split('?')[1]||'');
$('path').textContent=trail(active)+(active.note?' · '+active.note:'');
if(!all&&active.trainingRoute){try{special(active,explicit,rev)}catch(e){console.error(e);showFailure(e.message)}return}
if(!all)openTarget(active,explicit);else clearTimeout(waitTimer);
const reader=$('read');reader.innerHTML=(all?ordered.flatMap(g=>names.filter(n=>group(n)===g)):[active.doc]).map(n=>'<section>'+docs[n]+'</section>').join('');const heads=[...reader.querySelectorAll('h1,h2,h3,h4')];for(const h of heads)if(!h.id)h.id=slug(h.textContent);let target=section?reader.querySelector('[id="'+CSS.escape(section)+'"]'):heads.find(h=>h.textContent.trim()===active.head);reader.scrollTop=0;function position(){if(rev!==serial||!target||all)return;if(innerWidth>900)reader.scrollTop=target.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;else reader.scrollTop=0}position();const diagrams=[...reader.querySelectorAll('.mermaid')];diagramQueue=diagramQueue.catch(()=>{}).then(async()=>{if(rev===serial&&diagrams.length){await mermaid.run({nodes:diagrams});if(rev===serial)position()}})}
// Legacy 8817 can still be selected explicitly when its full page locator is available.
const shellURL=new URL('shell.html',location.href);
const shellOrigin=shellURL.origin;
const retained=['device','source','reports','motion','state','events','insightState','outlineState','insightRun','outlineRun','client','workbenchSample'];
let previous=new URLSearchParams(),waitTimer;
function showFailure(marker){

const box=$('arrival');box.textContent='未能定位「'+active.name+'」 · '+marker+' ';const retry=document.createElement('button');retry.textContent='重试';retry.onclick=draw;box.append(retry)}
function openTarget(row,explicit){
  clearTimeout(waitTimer);
  const q=new URLSearchParams({reviewShell:'1',demo:row.scene,device:'phone-360',reviewTarget:row.name});
  for(const k of retained)if(previous.has(k))q.set(k,previous.get(k));
  if(row.view)q.set('view',row.view);
  if(explicit.get('normal')==='1'){q.delete('demo');q.delete('reviewTarget');}
  if(!q.has('source'))q.set('source','both');
  if(row.fixture?.requiresReport && ['empty','motion'].includes(q.get('source'))){q.set('source','both');q.set('state','many-many');q.set('reports','many');}
  for(const [k,v] of Object.entries(row.fixture||{}))if(k!=='requiresReport')q.set(k,v);
  for(const name of ['insight','outline']){
    if(row.fixture?.[name+'State'] && !explicit.has(name+'Run')) q.set(name+'Run',crypto.randomUUID());
  }
  for(const [k,v] of explicit)if([...retained,'demo','view'].includes(k))q.set(k,v);
  if(!row.view && row.scene.startsWith('pro-'))q.delete('view');
  const url=new URL(shellURL);
  if(q.has('demo'))q.set('client',q.get('demo').startsWith('pro-')?'coach':'member');
  if(q.get('demo')==='pro-worker'&&!q.has('workbenchSample'))q.set('workbenchSample',crypto.randomUUID());
  if(q.get('state')?.startsWith('enrollment-')||q.get('state')?.startsWith('training-')){
    if(!explicit.has('state')){for(const k of ['state','motion','reports','events'])q.delete(k)}
    else q.delete('reviewTarget');
  }
  url.search=q;
  if(location.protocol==='file:'){
    $('open').href='打开说明.md';
    $('frame').src='about:blank';
    $('arrival').textContent='当前仅展示文档。请双击同目录的「启动评审台.cmd」打开交互原型。';
    return;
  }
  $('open').href=url;$('arrival').textContent='正在定位「'+row.name+'」…';
  // Replace the browsing context so a slow acknowledgement from the previous selection is discarded.
  const frame=$('frame').cloneNode(false);frame.src=url;$('frame').replaceWith(frame);
  if(q.has('demo') && q.has('reviewTarget'))waitTimer=setTimeout(()=>showFailure('未收到预览页 的到达确认'),80000);
  else {
    const path=(row.steps||[]).map(s=>typeof s==='string'?s:(s.label||s.text||s.value||'')).filter(Boolean).join(' → ');
    $('arrival').textContent=path?'页面内操作 · '+path:'当前场景 · '+(row.marker||row.name);
  }
}
addEventListener('message',e=>{
  if(document.body.classList.contains('full')||active.trainingRoute||e.origin!==shellOrigin||e.source!==$('frame').contentWindow||e.data?.type!=='visbody-review')return;
  const {status,target,marker,search}=e.data;
  if(target && target!==active.name)return;
  const next=new URLSearchParams(search);
  if(status==='state' && !target){
    clearTimeout(waitTimer);
    const key=next.get('demo');
    if(key){
      const preferred=key==='pro-empty'||key==='pro-worker'?'专业工作台':key==='today-current'?({body:'总览',me:'我的首页',training:'训练首页'}[next.get('view')]||'今天首页'):null;
      const dest=rows.find(r=>r.name===preferred)||rows.find(r=>r.scene===key);
      if(dest && dest!==active && !next.get('state')?.startsWith('enrollment-') && !next.get('state')?.startsWith('training-')){location.hash=dest.id+'?'+new URLSearchParams([...next].filter(([k])=>[...retained,'view','demo'].includes(k)));return}
    }
    $('arrival').textContent=key?'已切换演示场景':'正常使用';
  }
  previous=next;$('open').href=new URL(search,shellURL).href;
  if(status==='state'){
    const q=new URLSearchParams();if(!next.has('demo'))q.set('normal','1');for(const k of [...retained,'demo','view'])if(previous.has(k))q.set(k,previous.get(k));
    const hash='#'+active.id+(location.hash.split('?')[0].includes('/')?'/'+location.hash.split('?')[0].split('/')[1]:'')+'?'+q;
    if(e.data.userChange && location.hash!==hash)history.pushState(null,'',hash);
    else if(location.hash!==hash)history.replaceState(null,'',hash);
    $('frame').contentWindow.postMessage({type:'visbody-review-link',href:location.href},shellOrigin);
  }else{clearTimeout(waitTimer);if(status==='arrived')$('arrival').textContent='已定位 · '+marker;else showFailure(marker)}
});

$('read').onclick=e=>{
  const a=e.target.closest('a');if(!a)return;
  const href=decodeURIComponent(a.getAttribute('href')||'');
  const [file,sec]=href.replace(/^文档\//,'').split('#');
  if(trainingRow&&file===trainingFile){
    e.preventDefault();
    location.hash=trainingRow.id+'/'+(trainingRow.detailRoutes[sec]||sec||'app/overview');
    return;
  }
  const r=rows.find(x=>x.doc===file);
  if(r){e.preventDefault();location.hash=r.id+(sec?'/'+sec:'');}
};
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('demo').requestFullscreen();$('menu').onclick=()=>document.body.classList.toggle('nav');$('filter').oninput=tree;addEventListener('hashchange',draw);draw();
