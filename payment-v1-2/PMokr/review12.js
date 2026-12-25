(()=>{
const $=x=>document.querySelector(x),article=$('article'),nav=$('nav'),C=CPay;
if(!localStorage.getItem(C.KEY))C.save({...C.state(),mode:'customer',enabled:true,merchant:true})
C.seedExamples()
const specs=[
['3 4 5','3 3.1','收费方式决定收款方，先查原单再查新购权限。'],
['11 15','5.1 7.2','组合售卖同时维护两个单价，已有单项仅补购缺少项。'],
['2 9 19 20','10 10.1 7.2 11 11.2','付费标记仅分已付费、未付费。到账或免费解锁后自动发起全部新增项，分项扣分、审核和交付。零元单不参与分佣。'],
['13 10','6.1 3','Pro 到期不再新售，已付款会员仍可履约。'],
['9 16 17 14','8 10 10.1 7.2','教练可生成解读、转派和审核大纲。无 Pro 仅可处理原单。'],
['6','B 4.1 4.2','按生效设备与套餐周期发放。'],
['1 9','4.2 4.5','积分包与会员服务分别定价。'],
['8','4.4','只初始化已生效的存量周期。'],
['12','5.2','优惠券管理发放，使用记录查结果。'],
['12','5.2','单个客户一次入账。'],
['12','5.2','仅系统失败支持单条重试。'],
['1 10','4.6 6.2','总店与授权子店共享同一余额，记录实际门店。仅有效 Pro 总店可补购。'],
['6','B 4.1 4.3','代金券减价不减分。'],
['6','4.1 6.2','付费结算与权益生效分别核对。'],
['1 7','4.3 6.2 4.6 11.2','仅有效 Pro 总店可补购。子店共享余额，无购买入口，补购不延长 Pro。'],
['9 19','4.5 4.7','成功生成时扣分，审核不再扣。'],
['1 2 8','11.1 11.2 12 13','上线检查与异常复核。'],
['18 2','9.1 9.2','停用阻止新领取，保留原截止时间。'],
['18','9.1','领取和使用同时截止，不另设使用天数。'],
['18 19','9.2 10','逐项查看使用截止时间和实扣。'],
['18 13','9.1 9.2','客户承担积分，提前停用不提前释放。'],
];

const fig=n=>'<button class="diagram" data-n="'+n+'">'+lanes[n-1][0]+'　↗<img alt="角色泳道图" src="billing-flows/flow-'+String(n).padStart(2,'0')+'.png"></button>';
article.insertAdjacentHTML('afterbegin','<div class="flow-tabs"><button>整体业务流程</button><button>当前页面规则</button></div><div class="overview-pane"><h2>谁发起，谁收款，谁扣分</h2><p>按编号从上向下读。点击任意泳道图放大。</p>'+fig(1)+fig(2)+ruleBook['收费全景']+'<h3>按角色核对权限</h3>'+ruleBook['操作权限矩阵']+['关闭收费','客户自行收费','维塑统一收费'].map((x,i)=>'<h3>'+x+'</h3>'+fig(i+3)).join('')+'<h3>本次规则复核</h3>'+ruleBook['11.1']+'<h3>评审范围与规则优先级</h3>'+ruleBook['评审范围与规则优先级']+'</div>');
const dialog=document.createElement('dialog');dialog.className='diagram-modal';document.body.append(dialog);
article.onclick=e=>{const b=e.target.closest('[data-n]');if(b){dialog.innerHTML='<button>关闭 ×</button><h2>'+lanes[b.dataset.n-1][0]+'</h2>'+b.querySelector('img').outerHTML;dialog.querySelector('button').onclick=()=>dialog.close();dialog.showModal()}}
function tab(home){article.classList.toggle('overview',home);article.scrollTop=0;document.querySelectorAll('.flow-tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String(home===(i===0))))}
document.querySelectorAll('.flow-tabs button').forEach((b,i)=>b.onclick=()=>tab(!i))
nav.insertAdjacentHTML('beforebegin','<label><input id="diff" type="checkbox"> 仅看本次变更</label>')
for(const [idx,sec] of [...article.querySelectorAll('section')].entries()){
 const [ids,cs,summary]=specs[idx],a=nav.querySelector('a[href="#'+sec.id+'"]'),h=sec.querySelector('h2');h.dataset.name=h.textContent;
 const tag=[8,9,10].includes(idx)?'':'修改';
 if(tag){const label='<span class="change '+(tag==='修改'?'edit':'')+'">'+tag+'</span>';h.insertAdjacentHTML('beforeend',label);a.insertAdjacentHTML('beforeend',label)}
 sec.insertAdjacentHTML('beforeend','<p class=summary>'+summary+'</p>'+ids.split(' ').map(fig).join('')+cs.split(' ').map(x=>'<h3>'+(x==='B'?'设备计费与升级':'PRD § '+x)+'</h3>'+ruleBook[x]).join(''))
}
let first=true;
window.reviewAllowed=id=>!$('#diff').checked||nav.querySelector('a[href="#'+id+'"] .change')
window.reviewRefresh=sec=>{tab(first&&!location.hash);first=false;if(!reviewAllowed(sec.id))$('#diff').checked=false;nav.querySelectorAll('a').forEach(a=>a.hidden=a.dataset.platform!==sec.dataset.platform||!reviewAllowed(a.hash.slice(1)))}
$('#diff').onchange=()=>{if(!reviewAllowed(active.id))location.hash=sections.find(s=>s.dataset.platform===active.dataset.platform&&reviewAllowed(s.id)).id;else reviewRefresh(active)}
nav.onclick=()=>tab(false);
function scene(kind){
 const s=C.state(),id='REVIEW-'+Date.now();
 const previous=new Set(s.orders.filter(o=>o.report===s.fixtureReport&&s.fixtureReport?.startsWith('REVIEW-')).map(o=>o.id));
 s.orders=s.orders.filter(o=>!previous.has(o.id));
 if(previous.size)localStorage.setItem(pointsRollout.key,JSON.stringify(pointsRollout.entries().filter(e=>!previous.has(e.orderId))));
 s.fixtureReport=id;s.currentReport=id;delete s.reviewScene;s.activities=s.activities.filter(a=>!a.fixture);s.syncAI=true;s.pro=true;s.merchant=true;s.enabled=true;s.mode='customer';s.customer.sale='bundle';s.revision++;s.healthReady=true;C.save(s);
 $('#checkActions').hidden=kind!=='trialCheck';
 if(kind==='trialCheck'){
   const order=C.create('ai',id),st=C.state();
   st.orders.find(o=>o.id===order.id).until=Date.now()-1;C.save(st)
 }
 if(kind==='trialCombo'){C.coachAI(id);C.pay(C.create('training',id).id)}
 if(kind==='trialAuto'||kind==='trialRetry')C.pay(C.create('ai',id).id,'success','card',kind==='trialRetry'?'training':null)
 if(kind==='trialFree'){C.scene('customer');const input={date:C.localMinute('10086')};C.create('ai',id,{...C.promotion(input,'ai'),reportDate:input.date})}
 if(kind==='trialExpiry'){let o=C.create('training',id);C.pay(o.id);C.save({...C.state(),pro:false})}
 if(['trialStop','trialEnd'].includes(kind)){
 C.scene('partial');let a=C.state();a.currentReport='limited-partial';const o=a.orders.find(o=>o.demoFree);o.deadline=kind==='trialEnd'?'2020-01-01T00:00':a.activities[0].end;if(kind==='trialStop')a.activities[0].status='stopped';else a.activities[0].end=o.deadline;C.save(a)
 }
 location.hash=['trialCombo','trialRetry','trialAuto','trialExpiry'].includes(kind)?'client-cpay-orders':'admin-cpay-orders';frames.forEach(f=>f.contentWindow.location.reload());$('#scenarioResult').textContent='已载入 · '+$('#'+kind).textContent
}
function checkResult(received){
 const s=C.state(),order=s.orders.find(o=>o.report===s.fixtureReport&&o.status==='checking');
 if(!order)return;
 C.reconcile(order.id,received);$('#checkActions').hidden=true;
 $('#scenarioResult').textContent=received?'已收款，服务已自动发起。':'已确认未收款，预留积分已释放。';
 frames.forEach(f=>f.contentWindow.location.reload())
}
$('#confirmMoney').onclick=()=>checkResult(true);$('#noMoney').onclick=()=>checkResult(false);
$('#checkActions').hidden=!C.state().orders.some(o=>o.report===C.state().fixtureReport&&o.status==='checking');
for(const k of ['trialCheck','trialAuto','trialRetry','trialFree','trialCombo','trialExpiry','trialStop','trialEnd'])$('#'+k).onclick=()=>{try{scene(k)}catch(e){$('#scenarioResult').textContent=e.message}}
const packState=$('#packCheck');
packState.value=C.state().packCheck||'success';
packState.onchange=()=>{C.save({...C.state(),packCheck:packState.value});$('#client').contentWindow.location.reload()};
$('#shopRole').value=C.state().role||'hq';
$('#shopRole').onchange=e=>{C.save({...C.state(),role:e.target.value});$('#scenarioResult').textContent=e.target.value==='branch'?'子店共享余额，仅总店可补购和配置收费。':'已切换到总店管理员。';$('#client').contentWindow.location.reload()};
$('#nextReport').onclick=()=>{let s=C.state();s.currentReport='M60-'+Date.now();C.save(s);location.hash='client-cpay-orders';frames.forEach(f=>f.contentWindow.location.reload())}
})();

document.querySelector('#advanceCycle').onclick=()=>{
 const s=CPay.state(),all=(s.hubBills||[]).flatMap(r=>r.detail.awards||[]).filter(a=>!pointsRollout.entries().some(e=>e.id===a.id)),day=all.map(a=>a.time).sort()[0];
 if(day){all.filter(a=>a.time===day).forEach(a=>pointsRollout.add(a));s.cycleDate=day;CPay.save(s)}
 document.querySelector('#scenarioResult').textContent=day?day+' · 当期赠分已到账':'没有待生效套餐'
}
