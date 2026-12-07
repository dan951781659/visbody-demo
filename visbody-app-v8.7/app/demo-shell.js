let reviewShareLink='';
let reviewParentOrigin;
try{reviewParentOrigin=new URL(document.referrer).origin}catch{}
addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==reviewParentOrigin||e.data?.type!=='visbody-review-link')return;
  try{const link=new URL(e.data.href);if(link.origin===e.origin)reviewShareLink=link.href}catch{}
});
const groups = {
  '专业端': {
    'pro-empty':'已登录 · 无待办','pro-login':'未登录','pro-worker':'专业端 · 健身房','pro-rehab':'专业端 · 康复中心',
    'pro-inbox':'专业端 · 待确认','pro-overview':'专业端总览','pro-member-detail':'专业端看一个人',
    'pro-hospital':'看一个人 · 医院','pro-outline':'专业端确认 · 训练大纲','pro-outline-confirm':'确认 · 训练大纲',
    'pro-adjust':'专业端确认 · 计划调整','pro-adjust-confirm':'确认 · 计划调整','pro-feedback':'回复会员'
  },
  '安装引导': { 'install-report':'未安装 · 扫体测码','install-motion':'未安装 · 扫 Motion 码' },
  '今天': {'today-current':'按所选用户展示','today-first':'首次打开','today-baseline':'首份体测后','today-repeat':'多次体测后','today-regular':'日常','today-week2':'第 2 周核对','today-due':'复测到期','today-assessment':'首练测评后','today-week4':'第 4 周回顾','today-timeline':'完整身体年表'},
  '身体': {'body-overview':'总览','body-shape':'外形','body-fat':'脂肪','body-muscle':'肌肉','body-posture':'体态','body-balance':'平衡','body-function':'功能','body-health':'健康','body-neck':'仅测肩颈','body-t55':'T55 功能测量','body-motion':'仅 Motion 数据','body-overseas':'海外版'}
};
const devicePresets = {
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
const style = document.createElement('link');
style.rel='stylesheet'; style.href='demo-shell.css'; document.head.append(style);
document.body.innerHTML = `<main><nav aria-label="演示工具栏"><span id="mode">正常使用</span><button id="toggle" aria-expanded="false">演示模式</button><div id="choices" hidden><select id="role" aria-label="演示端"><option>用户端</option><option>专业端</option><option>安装引导</option></select><select aria-label="演示分组"></select><select aria-label="演示场景"></select><label id="insight-label">本次报告的 AI 解读 <select id="insight-state"></select></label><label id="outline-label">本店训练大纲 <select id="outline-state"></select></label><button id="copy">复制链接</button><button id="exit">返回正常使用</button></div><label class="device">设备尺寸 <select id="device" aria-label="设备尺寸"></select><span id="device-info" aria-live="polite"></span></label></nav><div id="stage"><section aria-label="手机预览"></section></div></main>`;
const byId=id=>document.getElementById(id);
const [role,source,scene]=document.querySelectorAll('#choices select');
const device=byId('device');
const stage=byId('stage');
const phone=document.querySelector('section');
const info=byId('device-info');
const normal=document.createElement('iframe'); normal.title='正常使用'; phone.append(normal);
function frameUrl(key){
  const url=new URL(location.href); url.hash='';url.searchParams.delete('demo');url.searchParams.delete('reviewShell');
  if(!key)url.searchParams.delete('reviewTarget');
  if(key)url.searchParams.set('fixtureScene',key);else for(const k of ['fixtureScene','source','reports','motion','events','view','state'])url.searchParams.delete(k);
  return url.href;
}
if (!new URLSearchParams(location.search).has('demo')) normal.src=frameUrl();
let preview=null;
function selectOptions(select,entries){select.replaceChildren(...Object.entries(entries).map(([key,name])=>new Option(name,key)));}
source.setAttribute('aria-label','用户场景');
selectOptions(device,Object.fromEntries(Object.entries(devicePresets).map(([key,v])=>[key,v.label])));
function defaultDeviceKey(){
  return matchMedia('(pointer: coarse)').matches ? 'viewport' : 'phone-412';
}
function applyDevice(key){
  const preset=devicePresets[key]||devicePresets[defaultDeviceKey()];
  phone.dataset.device=key;
  phone.classList.toggle('follow', !!preset.follow);
  stage.classList.toggle('follow', !!preset.follow);
  phone.style.transform='';
  phone.style.width='';
  phone.style.height='';
  phone.style.flex='';
  stage.style.width='';
  stage.style.height='';
  if(preset.follow){
    info.textContent='窗口实际尺寸';
    return;
  }
  const w=preset.w, h=preset.h;
  // Keep the iframe at the preset logical size so Flutter sees the real width.
  phone.style.width=`${w}px`;
  phone.style.height=`${h}px`;
  const navH=document.querySelector('nav').getBoundingClientRect().height||48;
  const availW=Math.max(120, window.innerWidth - 24);
  const availH=Math.max(120, window.innerHeight - navH - 16);
  const scale=Math.min(availW / w, availH / h, 1);
  phone.style.transform=`scale(${scale})`;
  phone.style.transformOrigin='top center';
  stage.style.width=`${Math.round(w * scale)}px`;
  stage.style.height=`${Math.round(h * scale)}px`;
  info.textContent=scale < 0.999
    ? `${w}×${h}，缩放 ${Math.round(scale * 100)}%`
    : `${w}×${h}`;
}
const sources={empty:'暂无数据',report:'仅体测',motion:'仅 Motion',both:'体测＋Motion'};
selectOptions(source,sources);
const options={
  empty:{first:'首次打开',again:'再次打开'},
  report:{first:'首次打开（已有报告）',one:'首份体测后',many:'多次体测后',due:'复测到期'},
  motion:{first:'首次打开（已有训练）',one:'首次训练后',many:'多次训练后',assessment:'首练测评后'},
  both:{first:'首次打开（已有记录）','1-1':'首测＋首练','1-many':'首测＋多练','many-1':'多测＋首练','many-many':'多测＋多练',due:'复测到期',week2:'第 2 周核对',week4:'第 4 周回顾'}
};
const serviceStates={ready:'已生成，可直接查看',merchant:'未生成，可直接生成',buy:'未生成，需付费生成'};
function serviceStart(value,name,q){
  if(value==='ready-paid')return 'ready';
  if(Object.hasOwn(serviceStates,value))return value;
  if(value==='paid')return 'buy';
  if(value==='generating'||value==='failed')return 'merchant';
  if(value==='hidden'||q.get('sale')==='hidden')return '';
  const benefits=q.get('benefits');
  if(benefits==='none'||(benefits==='outline-only'&&name==='insight')||(benefits==='insight-only'&&name==='outline')){
    return q.get('sale')==='merchant'?'merchant':'buy';
  }
  return 'ready';
}
for(const name of ['insight','outline']){
  const control=byId(name+'-state');
  selectOptions(control,serviceStates);
  control.onchange=()=>change({[name+'State']:control.value,[name+'Run']:crypto.randomUUID()});
}
function memberState(q,key){
  const legacy=key.replace(/^today-/,'');
  let src=q.get('source');
  if(!Object.hasOwn(sources,src))src='both';
  if(legacy==='first'&&!q.has('source'))src='empty';
  if(['baseline','repeat','due'].includes(legacy)&&src!=='both')src='report';
  if(!q.has('source')&&['baseline','repeat','due'].includes(legacy))src='report';
  if(key==='body-motion'&&(!q.has('source')||src==='report'))src='motion';
  if(!q.has('source')&&legacy==='assessment')src='motion';
  let reports=legacy==='baseline'?'1':legacy==='repeat'?'many':q.get('reports')==='1'?'1':'many';
  let motion=q.get('motion')==='1'?'1':'many';
  const events=new Set((q.get('events')||'').split(',').filter(Boolean));
  if(['due','week2','week4','first','assessment'].includes(legacy))events.add(legacy);
  let state=q.get('state');
  if(!Object.hasOwn(options[src],state)){
    state=src==='empty'?(events.has('first')?'first':'again'):src==='both'?reports+'-'+motion:(src==='report'?reports:motion)==='1'?'one':'many';
    for(const event of ['first','due','assessment','week2','week4'])if(events.has(event)&&Object.hasOwn(options[src],event))state=event;
  }
  if(src==='both'&&['week2','week4'].includes(state)&&reports==='1')state=reports+'-'+motion;
  if(src==='report'&&['one','many'].includes(state))reports=state==='one'?'1':'many';
  if(src==='motion'&&['one','many'].includes(state))motion=state==='one'?'1':'many';
  if(src==='both'&&state.includes('-'))[reports,motion]=state.split('-');
  for(const e of ['first','due','week2','week4','assessment'])events.delete(e);
  if(['first','due','week2','week4','assessment'].includes(state))events.add(state);
  if(src==='empty'){events.clear();if(state==='first')events.add('first');}
  if(!['both','report'].includes(src))reports='0';
  if(!['both','motion'].includes(src))motion='0';
  return {source:src,state,reports,motion,events:[...events].join(',')};
}
function render(userChange=false){
  const url=new URL(location.href),q=url.searchParams,key=q.get('demo');
  const group=Object.keys(groups).find(g=>Object.hasOwn(groups[g],key));
  preview?.remove();preview=null;
  byId('choices').hidden=!group;byId('toggle').hidden=!!group;normal.hidden=!!group;
  byId('mode').textContent=group?'演示模式':'正常使用';
  byId('toggle').setAttribute('aria-expanded',String(!!group));
  device.value=Object.hasOwn(devicePresets,q.get('device'))?q.get('device'):defaultDeviceKey();
  if(group){
    const member=group==='今天'||group==='身体';
    role.value=member?'用户端':group;source.hidden=!member;
    for(const name of ['insight','outline']){
      const hasReports=member && ['both','report'].includes(memberState(q,key).source);
      byId(name+'-label').hidden=!hasReports;
      const param=name+'State';
      if(hasReports && !q.has(param) && !q.has('benefits') && !q.has('sale'))q.set(param,'ready');
      byId(name+'-state').value=serviceStart(q.get(param),name,q);
    }
    if(member){
      if(!q.has('view'))q.set('view',group==='身体'?'body':'today');
      const cfg=memberState(q,key);
      for(const [k,v] of Object.entries(cfg))q.set(k,v);
      if(group==='今天'&&key!=='today-timeline')q.set('demo','today-current');
      if(url.href!==location.href)history.replaceState(null,'',url);
      source.value=cfg.source;
      const available={...options[cfg.source]};
      if(cfg.source==='both'&&cfg.reports==='1'){delete available.week2;delete available.week4;}
      selectOptions(scene,available);scene.value=cfg.state;
    }else if(group==='专业端'){
      selectOptions(scene,{'pro-login':'未登录','pro-worker':'已登录 · 有待办','pro-empty':'已登录 · 无待办'});
      scene.value=key==='pro-login'||key==='pro-empty'?key:'pro-worker';
    }else{selectOptions(scene,groups[group]);scene.value=key;}
    scene.hidden=member&&!q.has('reviewShell')&&(q.get('view')|| (group==='身体'?'body':'today'))!=='today';
    preview=document.createElement('iframe');preview.title='演示预览';preview.src=frameUrl(q.get('demo'));phone.append(preview);
  }
  if (!group && !normal.hasAttribute('src')) normal.src=frameUrl();
  applyDevice(device.value);
  const target=q.get('reviewTarget');
  if (q.get('reviewShell')==='1') {
    const send=(status,marker='')=>parent!==window && parent.postMessage({type:'visbody-review', target, status, marker, userChange:userChange===true, search:location.search},reviewParentOrigin && reviewParentOrigin!=='null' ? reviewParentOrigin : '*');
    send('state');
    if (preview && target) {
      const frame=preview;
      import('./review-navigation.js').then(m=>m.locate(frame,target,(status,marker)=>{
        if(frame===preview)send(status,marker);
      })).catch(()=>{if(frame===preview)send('failed',target)});
    }
  }
}
function change(values,reset=false,leaveTarget=false){
  const url=new URL(location.href);
  if(leaveTarget || reset && (!values.demo || values.demo.startsWith('pro-') || values.demo.startsWith('install-') || (role.value!=='用户端')))url.searchParams.delete('reviewTarget');
  if(values.source && ['empty','motion'].includes(values.source) && url.searchParams.get('view')==='body')url.searchParams.delete('reviewTarget');
  if(reset)for(const k of ['demo','view','state','source','reports','motion','events','workbenchSample'])url.searchParams.delete(k);
  for(const [k,v] of Object.entries(values))url.searchParams.set(k,v);
  if(url.href!==location.href){
    if(url.searchParams.has('reviewShell') && window!==parent)history.replaceState(null,'',url);
    else history.pushState(null,'',url);
  }
  render(true);
}
role.onchange=()=>change({demo:role.value==='专业端'?'pro-login':role.value==='安装引导'?'install-report':'today-current'},true,true);
source.onchange=()=>change({demo:'today-current',source:source.value,state:({empty:'first',report:'one',motion:'one',both:'many-many'})[source.value],view:new URL(location.href).searchParams.get('view')||'today'},true);
scene.onchange=()=>role.value==='用户端'?change({demo:'today-current',state:scene.value,view:'today'}):change({demo:scene.value,...(scene.value==='pro-worker'?{workbenchSample:crypto.randomUUID()}:{})},true);
function navigate(key){change(key?{demo:key}:{},true);}
function navigateDevice(key){change({device:key});}
addEventListener('message',e=>{
  if(preview && e.source===preview.contentWindow && e.origin===location.origin &&
    typeof e.data==='string' && e.data.startsWith('review-title:')){
    const target=new URLSearchParams(location.search).get('reviewTarget');
    if(({体测记录:'测量记录',完整身体年表:'身体年表',专业工作台:'专业端'})[target]===e.data.slice(13))
      preview.dataset.visibleTitle=e.data.slice(13);
    return;
  }
  if(preview && e.source===preview.contentWindow && e.origin===location.origin && role.value==='专业端' && ['workbench:pro-login','workbench:pro-empty','workbench:pro-worker'].includes(e.data)){
    scene.value=e.data.slice('workbench:'.length);
    return;
  }
  if(!preview||e.source!==preview.contentWindow||e.origin!==location.origin||role.value!=='用户端'||!['today','body','training','me'].includes(e.data))return;
  const url=new URL(location.href);url.searchParams.set('view',e.data);history.replaceState(null,'',url);
  scene.hidden=!url.searchParams.has('reviewShell')&&e.data!=='today';applyDevice(device.value);
});
device.onchange=()=>navigateDevice(device.value);
byId('toggle').onclick=()=>navigate('today-regular');byId('exit').onclick=()=>navigate(null);
byId('copy').onclick=async()=>{try{await navigator.clipboard.writeText(reviewShareLink||location.href);byId('copy').textContent='已复制';setTimeout(()=>byId('copy').textContent='复制链接',1400);}catch{window.prompt('复制场景链接',reviewShareLink||location.href);}};
addEventListener('popstate',render);
addEventListener('resize',()=>applyDevice(device.value));
render();
import('./demo-shell-l10n.js?revision=4').then((m) => m.followLanguage());
