const {docs,rows}=PRD,$=id=>document.getElementById(id),names=Object.keys(docs);
const group=n=>n.startsWith('00')?'总览':n.startsWith('01')?'安装与登录':n.startsWith('02')?'今天':n.startsWith('04')?'我的':n.startsWith('05')?'专业端':n.startsWith('06')?'训练':'身体';
const ordered=['总览','安装与登录','今天','身体','训练','我的','专业端'];
const slug=s=>s.trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-|-$/g,'').toLowerCase();
let active,serial=0;mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'neutral',suppressErrorRendering:true});
const rowById=new Map(rows.map(r=>[r.id,r]));
const trainingRow=rows.find(row=>row.workspace==='training');
const trainingFile='06 训练详细需求.html';
const trainingNav=document.createElement('div');
trainingNav.id='training-nav';
let trainingReview,trainingLoad;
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
  for(const g of ordered){let list=rows.filter(r=>group(r.doc)===g);if(q)list=list.filter(r=>trail(r).includes(q)||r===active&&r===trainingRow);if(!list.length)continue;const d=branch(g,g,nav,q||g===group(active.doc));if(g==='训练'&&active!==trainingRow&&!q)d.querySelector('summary').onclick=e=>{e.preventDefault();location.hash=trainingRow.id+'/app/overview'};if(q)list.forEach(r=>d.append(link(r)));else list.filter(r=>!r.parent).forEach(r=>append(r,d));if(g==='训练'&&active===trainingRow)d.append(trainingNav)}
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
async function mountTraining(){
  const documentURL=new URL('文档/'+encodeURIComponent(trainingFile),location.href);
  let source;
  if(location.protocol==='file:'){
    source=window.visbodyTrainingDocument;
  }else{
    const response=await fetch(documentURL,{cache:'no-cache'});
    if(response.ok)source=await response.text();
  }
  if(!source)throw new Error('缺少训练需求正文，请完整解压评审台目录并运行「启动评审台.cmd」。');
  const templates=new DOMParser().parseFromString(source,'text/html');
  const prefix=trainingRow.id+'/';
  prepareTrainingMarkup(templates,documentURL,prefix);
  const layout=templates.querySelector('.layout');
  const styles=templates.querySelector('style').textContent.replace(/:root\b/g,':host');
  const embeddedStyle=document.createElement('style');
  embeddedStyle.textContent=styles+`
    .layout.training-embedded{grid-template-columns:minmax(300px,.93fr) minmax(370px,1.07fr);height:100%;overflow:hidden}
    .training-embedded>main,.training-embedded>aside{min-width:0;min-height:0;overflow:auto;grid-area:auto}
    @media(max-width:900px){
      .layout.training-embedded{display:block;height:auto;overflow:visible}
      .training-embedded>main,.training-embedded>aside{overflow:visible}
    }
  `;
  const navStyle=document.createElement('style');
  navStyle.textContent=styles+'\nnav.training-nav{width:auto;display:block;position:static;padding:5px 0 0;max-height:none;overflow:visible;border:0;background:none}';
  const nav=layout.querySelector('nav');
  nav.classList.add('training-nav');
  layout.classList.add('training-embedded');
  const navigation=trainingNav.shadowRoot||trainingNav.attachShadow({mode:'open'});
  const host=$('training-workspace');
  const panels=host.shadowRoot||host.attachShadow({mode:'open'});
  navigation.replaceChildren(navStyle,nav);
  panels.replaceChildren(embeddedStyle,layout);
  return createTrainingReview({navigation,panels,templates,documentURL,prefix,embedded:true});
}
async function selectWorkspace(route,rev){
  const show=Boolean(route);
  document.body.classList.toggle('training-review',show);
  $('training-workspace').hidden=!show;
  if(!show){trainingReview?.pause();return;}
  try{
    clearTimeout(waitTimer);
    trainingLoad??=mountTraining();
    trainingReview=await trainingLoad;
    if(rev===serial)trainingReview.load(route);
  }catch(error){
    trainingLoad=null;
    if(rev==serial)$('training-workspace').textContent=error.message;
  }
}
function draw(){
const key=decodeURIComponent(location.hash.slice(1).split('?')[0]),[id,section]=key.split('/'),all=id==='all';
const oldRoute=/^(app|coach|admin|publish)$/.test(id)?key:rowById.get(id)?.trainingRoute||trainingRow?.bookmarks[id];
active=oldRoute?trainingRow:(rowById.get(id)||rows[0]);
const rev=++serial;
document.body.classList.remove('nav');
document.body.classList.toggle('full',all);
const training=!all&&active===trainingRow;
const route=training&&(trainingRow.sections[section]||oldRoute||(section==='app'||section==='admin'||section==='coach'?key.slice(id.length+1):'app/overview'));
tree();
selectWorkspace(route,rev);
if(training)return;
$('page').textContent=active.name;$('volume').textContent=all?'V8.7 完整需求文档':group(active.doc)+' · 需求正文';$('md').href='文档/'+encodeURIComponent(active.doc);$('path').textContent=active.path||'从当前页面开始评审';const explicit=new URLSearchParams(location.hash.split('?')[1]||'');
$('path').textContent=trail(active)+(active.note?' · '+active.note:'');
if(!all)openTarget(active,explicit);
const reader=$('read');reader.innerHTML=(all?ordered.flatMap(g=>names.filter(n=>group(n)===g)):[active.doc]).map(n=>'<section>'+docs[n]+'</section>').join('');const heads=[...reader.querySelectorAll('h1,h2,h3,h4')];for(const h of heads)if(!h.id)h.id=slug(h.textContent);let target=section?reader.querySelector('[id="'+CSS.escape(section)+'"]'):heads.find(h=>h.textContent.trim()===active.head);reader.scrollTop=0;function position(){if(rev!==serial||!target||all)return;if(innerWidth>900)reader.scrollTop=target.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;else reader.scrollTop=0}position();const diagrams=[...reader.querySelectorAll('.mermaid')];diagramQueue=diagramQueue.catch(()=>{}).then(async()=>{if(rev===serial&&diagrams.length){await mermaid.run({nodes:diagrams});if(rev===serial)position()}})}
// Legacy 8817 can still be selected explicitly when its full page locator is available.
const legacy=new URLSearchParams(location.search).get('legacy')==='8817';
const shellURL=legacy?new URL('http://127.0.0.1:8817/'):new URL('预览/body/index.html',location.href);
const shellOrigin=shellURL.origin;
const retained=['device','source','reports','motion','state','events','insightState','outlineState','insightRun','outlineRun'];
let previous=new URLSearchParams(),waitTimer;
function showFailure(marker){const box=$('arrival');box.textContent='未能定位「'+active.name+'」 · '+marker+' ';const retry=document.createElement('button');retry.textContent='重试';retry.onclick=()=>openTarget(active,new URLSearchParams(location.hash.split('?')[1]||''));box.append(retry)}
function openTarget(row,explicit){
  clearTimeout(waitTimer);
  const q=new URLSearchParams({reviewShell:'1',demo:row.scene,device:'phone-360',reviewTarget:row.name});
  for(const k of retained)if(previous.has(k))q.set(k,previous.get(k));
  if(row.view)q.set('view',row.view);
  if(explicit.get('normal')==='1'){q.delete('demo');q.delete('reviewTarget');}
  if(!q.has('source'))q.set('source','both');
  if(row.fixture?.requiresReport && ['empty','motion'].includes(q.get('source'))){q.set('source','both');q.set('state','many-many');q.set('reports','many');}
  for(const [k,v] of Object.entries(row.fixture||{}))if(k!=='requiresReport')q.set(k,v);
  if(row.fixture?.insightState==='generating'&&!explicit.has('insightRun'))q.set('insightRun',crypto.randomUUID());
  for(const [k,v] of explicit)if([...retained,'demo','view'].includes(k))q.set(k,v);
  if(!row.view && row.scene.startsWith('pro-'))q.delete('view');
  const url=new URL(shellURL);url.search=q;
  if(location.protocol==='file:'&&!legacy){
    $('open').href='打开说明.md';
    $('frame').src='about:blank';
    $('arrival').textContent='当前仅展示文档。请双击同目录的「启动评审台.cmd」打开交互原型。';
    return;
  }
  $('open').href=url;$('arrival').textContent='正在定位「'+row.name+'」…';
  // Replace the browsing context so a slow acknowledgement from the previous selection is discarded.
  const frame=$('frame').cloneNode(false);frame.src=url;$('frame').replaceWith(frame);
  if(legacy)waitTimer=setTimeout(()=>showFailure('未收到 8817 的到达确认'),45000);
  else {
    const path=(row.steps||[]).map(s=>typeof s==='string'?s:(s.label||s.text||s.value||'')).filter(Boolean).join(' → ');
    $('arrival').textContent=path?'页面内操作 · '+path:'当前场景 · '+(row.marker||row.name);
  }
}
addEventListener('message',e=>{
  if(active===trainingRow||e.origin!==shellOrigin||e.source!==$('frame').contentWindow||e.data?.type!=='visbody-review')return;
  const {status,target,marker,search}=e.data;
  if(target && target!==active.name)return;
  const next=new URLSearchParams(search);
  if(status==='state' && !target){
    clearTimeout(waitTimer);
    const key=next.get('demo');
    if(key){
      const preferred=key==='pro-empty'||key==='pro-worker'?'专业工作台':key==='today-current'?({body:'总览',me:'我的首页',training:trainingRow?.name}[next.get('view')]||'今天首页'):null;
      const dest=rows.find(r=>r.name===preferred)||rows.find(r=>r.scene===key);
      if(dest && dest!==active){location.hash=dest.id+'?'+new URLSearchParams([...next].filter(([k])=>[...retained,'view','demo'].includes(k)));return}
    }
    $('arrival').textContent=key?'已切换演示场景':'正常使用';
  }
  previous=next;$('open').href=new URL(search,shellURL).href;
  if(status==='state'){
    const q=new URLSearchParams();if(!next.has('demo'))q.set('normal','1');for(const k of [...retained,'demo','view'])if(previous.has(k))q.set(k,previous.get(k));
    const hash='#'+active.id+(location.hash.split('?')[0].includes('/')?'/'+location.hash.split('?')[0].split('/')[1]:'')+'?'+q;
    if(e.data.userChange && location.hash!==hash)history.pushState(null,'',hash);
    else history.replaceState(null,'',hash);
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
