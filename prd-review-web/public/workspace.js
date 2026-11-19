const main = document.querySelector('main');
const rail = document.createElement('nav');
rail.className = 'workspace-nav';
rail.setAttribute('aria-label','工作台导航');
rail.innerHTML = '<button class="btn mobile-menu" aria-expanded="false">菜单</button><div class="nav-items"><a href="#/new">新建审阅</a><a href="#/history">审阅记录</a><a href="#/rules">评审规范</a></div>';
main.before(rail);
rail.querySelector('.nav-items').append($('manageAccounts'));
rail.append($('statusList'));
rail.querySelector('button').onclick=e=>{const open=rail.classList.toggle('open');e.target.setAttribute('aria-expanded',open)};
const title = document.createElement('h1');
main.prepend(title);
const task = document.createElement('section');
task.className='card pad';task.id='taskState';main.append(task);
const rulePage=$('rubrics').closest('section');
main.append(rulePage,$('accountsDialog'));
const composer=document.querySelector('.composer');
main.append(composer);
const pages=[composer,rulePage,historyBox,jobsBox,task,$('results'),$('accountsDialog')];
const filters=document.createElement('form');
filters.className='filters';
filters.innerHTML='<label>文档名称<input name="q" type="search"></label><label>开始日期<input type="date" name="from"></label><label>结束日期<input type="date" name="to"></label><label>分档<select name="grade"><option value="">全部</option>'+['优秀','达标','需整改','需重点整改'].map(x=>'<option>'+x+'</option>').join('')+'</select></label><label hidden>上传人<input name="uploader"></label><button class="btn" type="submit">筛选</button>';
$('historyList').before(filters);
$('refreshHistory').hidden=true;
let pageNumber=1,timer,requestNumber=0;
const positions=new Map();
let visibleRoute=location.hash;
window.addEventListener('scroll',()=>{if(visibleRoute===location.hash)positions.set(visibleRoute,scrollY)},{passive:true});
const resetFilters=document.createElement('button');resetFilters.type='button';resetFilters.className='btn';resetFilters.textContent='清空';
filters.append(resetFilters);resetFilters.onclick=()=>{filters.reset();pageNumber=1;route()};
function renameReport(report,trigger){
 const form=document.createElement('form');form.className='rename-form';
 form.innerHTML='<label>文档名称<input required maxlength="120"></label><small></small><p role="alert"></p><button class="btn primary">保存</button> <button type="button" class="btn">取消</button>';
 const input=form.querySelector('input'),save=form.querySelector('button'),cancel=form.querySelector('[type=button]');
 input.value=report.title;trigger.disabled=true;trigger.closest('.report-tools').after(form);
 function count(){form.querySelector('small').textContent=input.value.length+' / 120'}
 count();input.oninput=count;input.focus();input.select();
 function close(){form.remove();trigger.disabled=false;trigger.focus()}
 cancel.onclick=close;input.onkeydown=e=>{if(e.key==='Escape'&&!save.disabled)close()};
 form.onsubmit=async e=>{e.preventDefault();if(!input.value.trim()||save.disabled)return;
  save.disabled=cancel.disabled=true;
  try{const result=await api('/api/history/title',{id:report.id,title:input.value.trim()});report.title=result.title;title.textContent=result.title;close();toast('文档名称已保存')}
  catch(error){form.querySelector('[role=alert]').textContent=error.message;input.focus()}
  finally{save.disabled=cancel.disabled=false}
 };
}
async function read(url){
 const response=await fetch(url);
 if(!response.ok)throw Error(response.status===401?'请先登录账号':'读取失败，请检查权限或稍后重试');
 return response.json();
}
async function historyPage(){
 const order=++requestNumber;
 filters.elements.uploader.parentElement.hidden=state.status?.user?.role!=='admin';
 const query=new URLSearchParams(new FormData(filters));query.set('page',pageNumber);
 let data;
 try{data=await read('/api/history?'+query)}catch(error){if(order!==requestNumber)return;throw error}
 if(order!==requestNumber)return;
 $('historyList').innerHTML=data.items.map(r=>'<article class="record"><div><a href="#/report/'+esc(r.id)+'">'+esc(r.title)+'</a><small>'+esc(r.uploader)+' · '+esc(r.created.replace("T"," ").slice(0,16))+'</small></div><strong>'+esc(r.score)+' 分 · '+esc(r.grade)+'</strong></article>').join('')||'<p>没有符合条件的报告</p>';
 const total=Math.max(1,Math.ceil(data.total/20));
 $('historyList').insertAdjacentHTML('beforeend','<div class="pager"><button class="btn" id="prev">上一页</button> '+pageNumber+' / '+total+' <button class="btn" id="next">下一页</button></div>');
 $('prev').disabled=pageNumber<=1;$('next').disabled=pageNumber>=total;
 for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{pageNumber+=step;route()};
}
filters.onsubmit=e=>{e.preventDefault();pageNumber=1;route()};
async function route(){
 clearTimeout(timer);
 const current=location.hash;
 const [name,id]=current.replace(/^#\/?/,'').split('/');
 const labels={new:'新建审阅',history:'审阅记录',rules:'评审规范',report:'审阅报告',task:'任务详情',accounts:'账号管理'};
 const page=labels[name]?name:'new';
 const active={new:[composer,jobsBox],history:[historyBox],rules:[rulePage],report:[$('results')],task:[task],accounts:[$('accountsDialog')]}[page];
 pages.forEach(el=>el.hidden=!active.includes(el));rail.classList.remove('open');rail.querySelector('.mobile-menu').setAttribute('aria-expanded','false');
 title.textContent=labels[page];document.title=labels[page]+' · 需求审阅台';
 rail.querySelectorAll('a').forEach(a=>a.setAttribute('aria-current',a.hash==='#/'+page?'page':'false'));
 try{
  if(page==='history')await historyPage();
  if(page==='accounts'){await refreshAccounts()}
  if(page==='new'){
   jobsBox.querySelector('h3').textContent='进行中的任务';
   const jobs=await read('/api/jobs');const ongoing=jobs.items.filter(j=>['running','queued'].includes(j.status));
   if(location.hash!==current)return;
   jobsBox.hidden=!ongoing.length;
   $('jobsList').innerHTML=ongoing.map(j=>'<a class="record" href="#/task/'+esc(j.id)+'">'+esc(j.stage)+' →</a>').join('');
  }
  if(page==='task'){
   const job=await read('/api/jobs/'+encodeURIComponent(id));
   if(location.hash!==current)return;
   const message=job.error||job.stage;
   if(task.dataset.message!==message||task.querySelector('button')){
    task.dataset.message=message;task.innerHTML='<strong></strong><p></p>';task.setAttribute('role','status');
    task.querySelector('strong').textContent=({queued:'排队中',running:'审阅中',failed:'审阅失败',interrupted:'任务中断',completed:'已完成'})[job.status]||'任务状态';
    task.querySelector('p').textContent=message;
   }
   if(job.report_id)location.replace('#/report/'+job.report_id);
   else if(['running','queued'].includes(job.status))timer=setTimeout(route,2000);
  }
  if(page==='report'){
   const report=await read('/api/history/'+encodeURIComponent(id));
   if(location.hash!==current)return;
   title.textContent=report.title;renderReport(report);
   const tools=document.createElement('div');tools.className='report-tools';
   tools.innerHTML='<a href="#/history">返回审阅记录</a> <button class="btn">修改文档名称</button> <button class="btn">材料核验</button> <button class="btn">修改计划</button>';
   $('results').prepend(tools);
   tools.querySelectorAll('button')[0].onclick=e=>renameReport(report,e.currentTarget);
   tools.querySelectorAll('button')[1].onclick=()=>{$('coverage').open=true;$('coverage').scrollIntoView()};
   tools.querySelectorAll('button')[2].onclick=()=>document.querySelector('.plan-card')?.scrollIntoView();
   $('results').querySelectorAll('a[href^="#dim-"]').forEach(a=>a.onclick=e=>{e.preventDefault();$(a.hash.slice(1))?.scrollIntoView()});

  }
  if(visibleRoute!==current && location.hash===current){visibleRoute=current;window.scrollTo(0,positions.get(current)||0)}
 }catch(error){
  if(location.hash!==current)return;
  if(page!=='new')active.forEach(el=>el.hidden=true);
  task.hidden=false;task.textContent=error.message+' ';
  const retry=document.createElement('button');retry.className='btn';retry.textContent='重新读取';retry.onclick=route;task.append(retry);retry.focus();
 }
}
$('accountsDialog').style.cssText='';
window.addEventListener('hashchange',()=>{requestNumber++;$('accountSecrets').textContent='';$('accountCredentials').classList.add('hidden');route()});
route();
