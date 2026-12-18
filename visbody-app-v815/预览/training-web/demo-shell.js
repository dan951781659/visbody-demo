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
document.body.innerHTML = `<main><nav aria-label="演示工具栏"><button id="collapse" aria-expanded="true">收起</button><span id="mode">正常使用</span><button id="toggle" aria-expanded="false">演示模式</button><div id="choices" hidden><select id="role" aria-label="演示端"><option>用户端</option><option value="专业端">教练端</option><option>安装引导</option></select><select aria-label="演示分组"></select><select aria-label="演示场景"></select><label id="insight-label">本次报告的 AI 解读 <select id="insight-state"></select></label><label id="outline-label">本店训练大纲 <select id="outline-state"></select></label><button id="copy">复制链接</button><button id="exit">返回正常使用</button></div><label class="device">设备尺寸 <select id="device" aria-label="设备尺寸"></select><span id="device-info" aria-live="polite"></span></label></nav><div id="stage"><section aria-label="手机预览"></section></div></main>`;
const byId=id=>document.getElementById(id);
const [role,source,scene]=document.querySelectorAll('#choices select');
const device=byId('device');
const stage=byId('stage');
const phone=document.querySelector('section');
const info=byId('device-info');
byId('collapse').onclick=()=>{
  const closed=document.querySelector('nav').classList.toggle('collapsed');
  byId('collapse').textContent=closed?'展开调试':'收起';
  byId('collapse').setAttribute('aria-expanded',String(!closed));
  applyDevice(device.value);
};
const normal=document.createElement('iframe'); normal.title='正常使用'; phone.append(normal);
function frameUrl(key){
  const url=new URL(location.href); url.hash='';url.searchParams.delete('demo');url.searchParams.delete('reviewShell');
  if(!key)url.searchParams.delete('reviewTarget');
  if(key)url.searchParams.set('fixtureScene',key);else for(const k of ['fixtureScene','source','reports','motion','events','view','state'])url.searchParams.delete(k);
  const coach = key ? key.startsWith('pro-') : url.searchParams.get('client')==='coach';
  const target=url.searchParams.get('reviewTarget');
  if(key?.startsWith('install-')&&!target)url.searchParams.set('reviewTarget',key==='install-motion'?'Motion 码安装引导':'体测码安装引导');
  const scenes={'pro-login':'login','pro-empty':'empty','pro-worker':'gym','pro-member-detail':'member','pro-feedback':'feedback','pro-outline':'outline','pro-adjust':'weekTwo','pro-hospital':'hospital','pro-rehab':'rehab'};
  const app=coach?'coach':'body';
  if (location.pathname.endsWith('/shell.html') || /\/预览\/(body|coach|training-web)\//.test(decodeURI(location.pathname)) ) {
    url.pathname=new URL((location.pathname.endsWith('/shell.html')?'预览/':'../')+app+'/app.html',location.href).pathname;
  } else {
    if (location.port==='8811'||location.port==='8817') url.port=coach?'8811':'8817';
    url.pathname='/app.html';
  }
  if(coach && key) url.searchParams.set('scene',target==='分享详情'?'feedback':scenes[key]||'gym');
  else url.searchParams.delete('scene');
  if(coach) url.searchParams.set('run',key==='pro-empty'?'empty':url.searchParams.get('workbenchSample')||'review-gym');
  if(target==='解读授权')url.searchParams.set('insightState','ready-paid');
  if(target==='游客报告')url.searchParams.set('fixtureScene','today-current');
  return url.href;
}

let preview=null;
function selectOptions(select,entries){select.replaceChildren(...Object.entries(entries).map(([key,name])=>new Option(name,key)));}
source.setAttribute('aria-label','用户场景');
selectOptions(device,Object.fromEntries(Object.entries(devicePresets).map(([key,v])=>[key,v.label])));
function defaultDeviceKey(){
  return 'phone-360';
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
  motion:{first:'首次打开（已有训练）',one:'首次训练后',many:'多次训练后'},
  both:{first:'首次打开（已有记录）','1-1':'首测＋首练','1-many':'首测＋多练','many-1':'多测＋首练','many-many':'多测＋多练',due:'复测到期',week2:'第 2 周核对',week4:'第 4 周回顾'}
};
const reviewStates={
  '入会评估与下发':{
    'enrollment-body':{label:'体测已完成', counts:{report:['1','0'],both:['1','0']}},
    'enrollment-motion':{label:'首次动作评估已完成',counts:{motion:['0','1'],both:['0','1']}},
    'enrollment-ready':{label:'两项评估完成 · 生成计划',counts:{both:['1','1']}},
    'enrollment-pending':{label:'计划待教练确认',counts:{report:['1','0'],motion:['0','1'],both:['1','1']}},
    'enrollment-approved':{label:'教练已确认 · 计划下发',counts:{report:['1','0'],motion:['0','1'],both:['1','1']}},
    'enrollment-provisional':{label:'暂定计划已下发 · 待补评估',counts:{both:['1','0']}},
    'enrollment-adjusting':{label:'评估已补齐 · 调整待教练确认',counts:{both:['1','1']}}
  },
  '训练记录与报告':{
    'training-report':{label:'训练报告 · 有 AI 评分',counts:{motion:['0','many'],both:['many','many']}},
    'training-no-ai':{label:'训练报告 · 无 AI 评分',counts:{motion:['0','many'],both:['many','many']}}
  },
  '训练反馈':{
    'training-discomfort':{label:'运动后不适 · 恢复核对',counts:{motion:['0','many'],both:['many','many']}}
  }
};
const reviewStateById=Object.assign({},...Object.values(reviewStates));
function showMemberOptions(sourceKey,selected){
  selectOptions(scene,options[sourceKey]);
  for(const [label,entries] of Object.entries(reviewStates)){
    const group=document.createElement('optgroup');
    group.label=label;
    for(const [key,spec] of Object.entries(entries)){
      if(Object.hasOwn(spec.counts,sourceKey))group.append(new Option(spec.label,key));
    }
    if(group.children.length)scene.append(group);
  }
  scene.value=selected;
}
const serviceStates={ready:'已生成，可直接查看',merchant:'免费预览',limited:'限时免费',buy:'付费预览',generating:'生成中',failed:'生成失败'};
function serviceStart(value,name,q){
  if(value==='ready-paid')return 'ready';
  if(value==='pending'&&name==='outline')return value;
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
  selectOptions(control,name==='outline'?{...serviceStates,pending:'待教练审核'}:serviceStates);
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
  if((state==='assessment'||legacy==='assessment')&&reviewStateById['enrollment-motion'].counts[src])state='enrollment-motion';
  const selectedReview=reviewStateById[state]?.counts[src];
  if(!Object.hasOwn(options[src],state)&&!selectedReview){
    state=src==='empty'?(events.has('first')?'first':'again'):src==='both'?reports+'-'+motion:(src==='report'?reports:motion)==='1'?'one':'many';
    for(const event of ['first','due','assessment','week2','week4'])if(events.has(event)&&Object.hasOwn(options[src],event))state=event;
  }
  if(src==='both'&&['week2','week4'].includes(state)){reports='many';motion='many';}
  if(src==='report'&&['one','many'].includes(state))reports=state==='one'?'1':'many';
  if(src==='motion'&&['one','many'].includes(state))motion=state==='one'?'1':'many';
  if(src==='both'&&/^(1|many)-(1|many)$/.test(state))[reports,motion]=state.split('-');
  if(selectedReview)[reports,motion]=selectedReview;
  for(const e of ['first','due','week2','week4','assessment'])events.delete(e);
  if(['first','due','week2','week4'].includes(state))events.add(state);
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
      const hasReports=member && memberState(q,key).reports!=='0';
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
      showMemberOptions(cfg.source,cfg.state);
    }else if(group==='专业端'){
      selectOptions(scene,{'pro-login':'未登录','pro-worker':'已登录 · 有待办','pro-empty':'已登录 · 无待办'});
      scene.value=key==='pro-login'||key==='pro-empty'?key:'pro-worker';
    }else{selectOptions(scene,groups[group]);scene.value=key;}
    scene.hidden=false;
    preview=document.createElement('iframe');preview.title='演示预览';preview.src=frameUrl(q.get('demo'));phone.append(preview);
  }
  if (!group && normal.src!==frameUrl()) normal.src=frameUrl();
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
  const current=new URL(location.href);
  if (values.device) {
    current.searchParams.set('device',values.device);
    history.replaceState(null,'',current);
    applyDevice(values.device);
    if(parent!==window)parent.postMessage({type:'visbody-review',status:'state',target:current.searchParams.get('reviewTarget'),search:location.search,userChange:true},location.origin);
    return;
  }
  const url=new URL(location.href);
  if(reset && !values.demo)url.searchParams.set('client',role.value==='专业端'?'coach':'member');
  if(values.role || values.demo==='today-current')url.searchParams.set('client','member');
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
scene.onchange=()=>role.value==='用户端'?change({demo:'today-current',state:scene.value,view:reviewStateById[scene.value]?'today':new URL(location.href).searchParams.get('view')||'today'},false,!!reviewStateById[scene.value]):change({demo:scene.value,...(scene.value==='pro-worker'?{workbenchSample:crypto.randomUUID()}:{})},true);
function navigate(key){change(key?{demo:key}:{},true);}
function navigateDevice(key){change({device:key});}
addEventListener('message',e=>{
  if(preview && e.source===preview.contentWindow && e.origin===location.origin &&
    typeof e.data==='string' && e.data.startsWith('review-title:')){
    const target=new URLSearchParams(location.search).get('reviewTarget');
    if(target==='专业工作台' && (e.data.includes('件要你确认')||e.data.includes('今天没有待确认事项'))){
      const empty=e.data.includes('今天没有待确认事项');
      if(empty===(new URL(preview.src).searchParams.get('scene')==='empty'))preview.dataset.visibleTitle=e.data.slice(13);
      scene.value=empty?'pro-empty':'pro-worker';
      return;
    }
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
  applyDevice(device.value);
});
device.onchange=()=>navigateDevice(device.value);
byId('toggle').onclick=()=>navigate(new URLSearchParams(location.search).get('client')==='coach'?'pro-worker':'today-current');byId('exit').onclick=()=>navigate(null);
byId('copy').onclick=async()=>{try{await navigator.clipboard.writeText(reviewShareLink||location.href);byId('copy').textContent='已复制';setTimeout(()=>byId('copy').textContent='复制链接',1400);}catch{window.prompt('复制场景链接',reviewShareLink||location.href);}};
addEventListener('popstate',render);
addEventListener('resize',()=>applyDevice(device.value));
render();
import('./demo-shell-l10n.js?revision=5').then((m) => m.followLanguage());
