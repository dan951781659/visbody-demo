(()=>{
const C=window.CPay,esc=x=>String(x??'').replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';');
const prices=p=>p==='bundle'?C.costs().ai+C.costs().training:C.costs()[p];
const info=(s,a)=>a.orgs.map(id=>id+' · '+C.claims(s,a,id).length+'/'+a.limit+' · '+C.phase(a,s,id)).join('<br>');
function editor(box,hub,a={},done,readonly=false){
 const s=C.state(),mode=hub?'customer':'platform',now=C.localMinute('10086'),later=C.localMinute('10086',new Date(Date.now()+7*86400000));
 const field=(label,body)=>'<div class="cp-row"><label>'+label+'</label><div>'+body+'</div></div>';
 const input=(key,type,value)=>'<input name="'+key+'" type="'+type+'" value="'+esc(a[key]??value)+'" required '+(type==='number'?'min="1" step="1"':'')+'>';
 const ids=readonly?a.orgs:hub?['10086']:Object.keys(C.zones).filter(x=>x!=='10086'||s.mode==='platform');
 box.innerHTML='<fieldset class="of-fields" '+(readonly?'disabled':'')+'>'+field('活动名称',input('name','text',hub?'门店限时体验':''))+
 field('适用机构',ids.map(id=>'<label class="of-org"><input type="checkbox" name="org" value="'+id+'" '+(hub||a.orgs?.includes(id)?'checked':'')+' '+(hub?'disabled':'')+'> '+id+' · '+C.zones[id]+'</label>').join(''))+
 field('限免服务','<select name="product">'+(s[mode].sale==='bundle'?['bundle']:['ai','training']).concat(a.product?[a.product]:[]).filter((v,i,l)=>l.indexOf(v)===i).map(k=>'<option value="'+k+'" '+(k===a.product?'selected':'')+'>'+C.labels[k]+'</option>').join('')+'</select>')+
 field('开始时间',input('start','datetime-local',now))+field('结束时间',input('end','datetime-local',later))+
 field('适用报告','<select name="scope"><option value="new">活动期间新测量报告</option><option value="all" '+(a.scope==='all'?'selected':'')+'>全部有效报告</option></select>')+
 field('每人限免次数',input('per','number',1))+field('每机构总次数',input('limit','number',10))+
 field('活动说明','<input name="note" maxlength="150" value="'+esc(a.note)+'">')+
 '<p class="cp-hint">按各机构当地时间生效，领取与使用同时截止，未发起项过期释放预留。提前停用保留原截止时间。</p><p class="of-budget"></p><p role="alert" class="cp-error"></p></fieldset>';
 const get=k=>box.querySelector('[name='+k+']'),values=()=>({...a,mode,orgs:hub?['10086']:[...box.querySelectorAll('[name=org]:checked')].map(i=>i.value),...Object.fromEntries(['name','start','end','scope','product','note'].map(k=>[k,get(k).value.trim()])),per:+get('per').value,limit:+get('limit').value});
 const calc=()=>{const v=values(),n=v.limit*prices(v.product)*v.orgs.length,remain=C.balance(mode)-C.reserved(mode);box.querySelector('.of-budget').textContent=(hub?'本机构':'维塑')+'可用 '+remain+' 积分 · 预计最多消耗 '+n+' 积分。'+(n>remain?'按当前余额无法覆盖全部名额。':'')+'领取时预留，生成成功后扣分。'};
 box.oninput=calc;calc();
 return ()=>{try{C.activity(values());done()}catch(e){box.querySelector('[role=alert]').textContent=e.message}};
}
function admin(el,kind){
 C.seedExamples();const s=C.state(),records=kind==='free-records',base=records?'coupon-records':'coupons';
 const list=s.activities.filter(a=>a.mode==='platform');
 const orders=s.orders.filter(o=>o.activityId);
 el.innerHTML='<div class="cp-panel"><div class="cp-tabs"><button id="back-tab">'+(records?'优惠券使用记录':'优惠券管理')+'</button><button class="active">'+(records?'C 端限免记录':'C 端限免活动')+'</button></div>'+
 (records?'':'<button class="btn primary" id="of-new">＋ 新建限免活动</button>')+' <input class="of-search" placeholder="搜索活动、机构或状态"><p role="status"></p><div style="overflow:auto"><table class="cp-table"><thead><tr>'+
 (records?['活动 / 订单','机构 / 用户','服务','领取时间','原价 / 实付','交付 / 实扣积分','承担方']:['活动名称','机构 · 已领/总量','限免服务','活动时间','状态','创建人','操作']).map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+
 (records?orders.map(o=>'<tr><td>'+esc(o.activityName)+'<br>'+esc(o.id)+'</td><td>'+esc(o.customer)+' / '+esc(o.user)+'</td><td>'+esc(o.label)+'</td><td>'+esc(o.created)+'<br>截止 '+esc(o.deadline||'—')+'</td><td>'+o.original+' / 0 '+o.currency+'</td><td>'+o.items.map(i=>C.labels[i.type]+' '+(C.itemText(i)+' '+(i.status==='done'?i.points:0)+' 分')).join('<br>')+'</td><td>'+(o.mode==='platform'?'维塑':'客户')+'</td></tr>'):list.map((a,i)=>'<tr><td>'+esc(a.name)+'</td><td>'+info(s,a)+'</td><td>'+C.labels[a.product]+'</td><td>'+a.start.replace('T',' ')+'<br>'+a.end.replace('T',' ')+'</td><td>'+C.phase(a,s)+'</td><td>'+esc(a.creator)+'</td><td>'+['详情',...(['未开始','待审核'].includes(C.phase(a,s))?['编辑']:[]),...(a.status==='pending'?['审核通过']:[]),...(['已停用','已结束'].includes(C.phase(a,s))?[]:['停用'])].map(op=>'<button class="cp-list-action" data-index="'+i+'">'+op+'</button>').join(' ')+'</td></tr>')).join('')+'</tbody></table></div><dialog class="of-modal"><form class="cp-form"><h2></h2><div class="of-body"></div><footer><button type="button" class="btn">关闭</button> <button class="btn primary">提交审核</button></footer></form></dialog></div>';
 const $=q=>el.querySelector(q),dlg=$('dialog'),say=t=>$('[role=status]').textContent=t;
 $('#back-tab').onclick=()=>window.cpNavigate(base);
 $('.of-search').oninput=e=>{let n=0;el.querySelectorAll('tbody tr').forEach(t=>{t.hidden=!t.textContent.includes(e.target.value.trim());if(!t.hidden)n++});say(n?'':'暂无匹配记录')};$('.of-search').dispatchEvent(new Event('input'));
 const refresh=()=>{dlg.close();admin(el,'free-list')};
 function show(a,read){$('h2').textContent=read?'活动详情':a?'编辑限免活动':'新建限免活动';$('footer .primary').hidden=read;$('footer button').onclick=()=>dlg.close();const submit=editor($('.of-body'),false,a,refresh,read);$('form').onsubmit=e=>{e.preventDefault();submit()};dlg.showModal()}
 if(!records)$('#of-new').onclick=()=>show(undefined,false);
 el.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{const a=list[b.dataset.index],op=b.textContent;try{if(['详情','编辑'].includes(op))return show(a,op==='详情');if(op==='停用'&&!confirm('停止新领取？已领取权益将保留。'))return;C.activity(a,op==='停用'?'stop':'approve');refresh();say('操作成功')}catch(e){say(e.message)}});
 if(kind==='free-new')show(undefined,false);
}
function hub(el){
 const s=C.state(),box=el.querySelector('#cp-charge-fields');if(!box)return;
 const root=document.createElement('div');box.append(root);root.id='of-hub';
 const acts=s.activities.filter(a=>a.mode==='customer'&&['进行中','未开始','已领完'].includes(C.phase(a,s)));
 root.innerHTML='<h3>限时免费设置</h3>'+acts.map((a,i)=>'<p>'+esc(a.name)+' · '+C.labels[a.product]+' · '+C.phase(a,s)+' · '+a.end.replace('T',' ')+' · '+C.claims(s,a).length+'/'+a.limit+' <button type="button" class="cp-list-action" data-stop="'+i+'">停用</button></p>').join('')+'<label><input type="checkbox" id="of-on"> '+(acts.length?'新增限免活动':'开启限时免费')+'</label><p class="cp-hint">请先保存收费方式和收款主体，再单独保存限免活动。</p><div hidden><div class="of-body"></div><button type="button" class="btn primary">保存限免活动</button></div>';
 root.querySelectorAll('[data-stop]').forEach(b=>b.disabled=!s.pro);
 const on=root.querySelector('#of-on'),form=root.lastElementChild;
 on.disabled=!s.pro||!s.enabled;on.onchange=()=>{form.hidden=!on.checked;form.querySelector('.of-body').innerHTML='';if(on.checked)form.querySelector('button').onclick=editor(form.querySelector('.of-body'),true,{},()=>{root.remove();hub(el)})};
 root.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>{if(confirm('停用后已领取权益可使用至原定截止时间，确认停用？')){C.activity(acts[b.dataset.stop],'stop');root.remove();hub(el)}});
}
window.Offers={admin,hub};
})();
