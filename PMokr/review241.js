(()=>{
const specs={
'admin-cpay-config':'客户其他配置|维塑统一收费？|维塑统一定价|客户自主或关闭|保存模式|按机构选择运营模式|关闭、客户开启、维塑统一开启|关闭后隐藏 Hub 收费配置|客户 Pro 到期暂停新服务|已购结果保留，维塑模式独立扣分',
'admin-cpay-prices':'选择售卖方式|价格是否有效？|保存商品原价|修正金额|管理限免活动|维塑运营在积分模式配置中维护|币种必选，单项或组合价大于零，最多两位小数|点管理限免活动进入优惠券管理|变价后用户需重新确认|活动不改常规售价，零元单不分佣',
'admin-cpay-orders':'查询服务订单|是否限免订单？|核对优惠和交付|核对实收|导出对账|维塑运营可查所有机构|订单号、原价、优惠、实付及币种|详情按服务项查看交付与扣分|失败不扣分，历史退款只读|维塑实收按币种线下核对，限免不参与',
'client-cpay-store':'总门店平台配置|客户模式且有效？|开启并填写主体|隐藏或暂停|保存收费设置|仅客户模式显示，Pro 到期只读|主体名、国家、地址、邮箱必填，税号选填|关闭保留价格和主体，开启可设限免|缺失资料阻止保存|客户收款，完整交付扣客户积分',
'client-cpay-orders':'查看本机构订单|是否限免？|查看活动优惠|查看实收|核对实际交付|限本机构，子门店归总店|关联报告、用户、活动、金额及币种|查看详情或导出|暂停交付保留历史内容，无退款申请|按实际成功项核对积分',
'h5-cpay-me':'选择训练大纲|资料是否齐全？|查看训练预览|完善资料后重试|按权益解锁|从我的或主页进入|训练目标、运动习惯和限制均需填写|符合活动时显示限时免费|到期隐藏新入口，保留历史|预览不占名额或积分',
'h5-cpay-report':'查看测量报告|已拥有该服务？|继续使用或查看|预览并按报价解锁|原页展开结果|本人登录且有报告权限|显示对应报告、商品、次数和实付|未购买时按限免、门店承担或收银台路径解锁|取消返回预览，生成失败免费重试|完整成功才按项扣分',
'h5-cpay-orders':'筛选服务订单|是否已交付？|查看完整内容|查看待办状态|查看订单详情|仅本人可见|订单号、原价、实付、交付项|待支付继续支付，已解锁可继续生成|到期暂停，历史退款只读|组合另一项无需再次付款',
'module-3':'编辑付费模式|赠分设置有效？|保存档位|修正输入|订单生效后发分|Pro 付费模式内配置|按台填写月付、年付和永久档积分|订单结算并生效后发放|待生效不入账|同一设备权益周期不重复入账',
'admin-points':'编辑通用规则|积分与价格有效？|保存规则|修正输入|新服务读取规则|积分模式配置默认只读，点击编辑|各能力单次积分、积分包档位和币种|保存生效，取消恢复|范围或步长不符时修正|限免成本也读取通用扣分值',
'module-2':'核对存量设备|权益仍有效？|按剩余周期折算|排除到期设备|核对初始化清单|上线迁移预览|设备、周期、剩余天数、预计积分|按设备折算并汇总到客户|永久档存量口径待确认|同一周期初始化与订单发放互斥',
'admin-grant':'选择已审核活动|客户为有效 Pro？|确认发放数量|排除无资格客户|查看发放结果|优惠券管理选择积分发放|每位客户一份，核对剩余数量|确认时再次核对资格|过期或禁用不得发放|成功进入客户池，区别于 C 端免单',
'coupon-new':'新建优惠券|积分和数量有效？|提交审核|修正必填项|通过后可发放|优惠券管理的新建弹窗|名称、有效期、每人积分及份数必填|积分类型固定 Pro，无币种|起止时间错误或非正整数不可提交|创建活动不改变积分余额',
'coupon-records':'查询使用记录|系统发放失败？|复核后重试|只读查看|核对到账|独立优惠券使用记录入口|按活动、客户名称或 ID 查询|成功、资格不符和重复拦截均保留|仅系统失败可重试|同活动同客户只成功入账一次',
'module-1':'我的套餐|有有效 Pro？|查看余额与期限|查看续费入口|管理套餐|总门店客户及有权限的门店|设备、权益周期、余额|可续费或补购积分|到期停止新耗分服务|有权限的子门店共用客户积分池',
'module-4':'选择设备和周期|使用代金券？|抵扣应付金额|按原价结算|生效后赠分|我的套餐进入购买|设备数、档位、优惠、实付、预计积分|确认支付后查看缴费记录|失败或未生效不发分|代金券减价不减分',
'client-orders':'查询缴费记录|订单是否生效？|核对到账|等待生效|查看订单详情|仅 B 端套餐及积分包订单|订单金额、优惠及到账积分|按订单查询实际结果|重复回调不发第二次|与 C 端服务订单独立',
'module-5':'选择积分包|Pro 是否有效？|按档位支付|先续费|核对到账|有效 Pro 可主动补购|积分数量、币种与价格|成功后增加余额|取消或失败不入账|不延长原 Pro 期限',
'client-usage':'积分使用记录|属于到账吗？|查看正向来源|核对消耗|核对积分池余额|客户查看本机构流水|时间、来源、金额或积分变动|活动到账显示活动名|失败生成不扣减|客户承担的限免成功项也记消耗',
'module-6':'核对上线配置|验收是否通过？|按计划启用|修复再验收|核对首笔流水|评审清单，中间展示套餐基线|核对档位、设备权益及初始余额|先预览再核对，不触发真实迁移|账单差异需先排查|检查订单、余额、流水一致',
'free-list':'新建限免活动|审核是否通过？|按时段生效|编辑再提交|领完或到期结束|优惠券管理 → C 端限免活动|按活动、状态或机构搜索，展示每家已领和总数|待审核可编辑，审核后按当地时间生效。生效后只可查看或停用|停用停止新增领取，已领取保留|维塑承担，活动不改变原价',
'free-new':'选定机构和商品|时段与额度有效？|提交审核|修改重叠规则|审核后按时开放|仅维塑统一收费机构可选，多选独立计量|名称、机构、商品、起止必填。每人默认一次，每机构总数为正整数。默认活动期新报告，可选全部。说明选填|分别售卖按单项建活动，组合整包限免。预计消耗按机构数乘总次数乘单份积分|同服务同机构时间不得重叠。开始含，结束不含|保存不消耗积分，领取后预留',
'free-records':'查询限免记录|服务生成成功？|按项核销积分|保留重试权益|按订单核对|优惠券使用记录 → C 端限免记录|活动、订单、机构、用户、领取时间、实付、扣分账户|直接读取零元单，每份订单一条|失败不重复领，未完成项保留|维塑承担订单不参与分账',
'free-store':'开启客户收费|Pro 与主体有效？|设置限免时段|补齐资料或续费|保存门店活动|总门店平台配置，先保存收费设置。维塑模式或关闭时不显示|限免商品、时间、报告范围、每人及总次数。默认仅新测量|开启后核对可用余额和最大成本，保存活动。可提前停用|Pro 到期暂停，重叠时段不可保存|客户承担，用户免付，完整生成成功扣分',
'free-h5':'查看免费预览|符合活动资格？|免费解锁零元单|确认原价并支付|生成并查看结果|从左侧评审场景切换维塑或客户活动。已拥有权益直接继续|按报告归属、时间、用户次数、机构名额和余额复核|预览不占名额，确认后预留并跳过收银台。组合两项各一次|活动失效不自动扣款，积分不足阻止下单，失败可免费重试|成功按项扣分。到期不追收已领权益'
};
const {overview,moduleFlow,changes,badge}=FeeFlows;
const $=s=>document.querySelector(s),article=$('article'),nav=$('nav');
const tag=t=>t?'<span class="change '+(t==='修改'?'edit':'')+'">'+t+'</span>':'';
const tabs='<div class="flow-tabs"><button>整体业务流程</button><button>当前页面规则</button></div>';
const hint='A、B、C 为三种互斥模式。B 和 C 共用下单流程，符合限免走 D，其余走 E。';
article.insertAdjacentHTML('afterbegin',tabs+'<div class="overview-pane"><h2>C 端付费与交付</h2><p class="route-note">'+hint+'</p><button class="diagram" data-flow="overview">放大查看三端泳道图　↗'+overview(false)+'</button><p>订单按交付项回传，历史退款状态只读。</p></div>');
nav.insertAdjacentHTML('beforebegin','<div class="review-switches"><label><input type="checkbox" id="onlyDiff"> 仅看本次变更</label><label><input type="checkbox" checked id="markDiff"> 显示变更标识</label></div>');
const only=$('#onlyDiff'),mark=$('#markDiff'),buttons=[...document.querySelectorAll('.flow-tabs button')];
function tab(home){
 article.classList.toggle('overview',home);article.scrollTop=0;
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(home===(i===0))));
}
buttons.forEach((b,i)=>b.onclick=()=>tab(i===0));tab(true);
function rules(id){
 if(!changes[id])return '';
 const a=changes[id].split('|');let str='';
 for(let j=0;j<a.length;j+=2)str+='<div class="diff-rule '+(badge(id)==='修改'?'edit':'')+'"><b>'+a[j]+tag(badge(id))+'</b>'+a[j+1]+'</div>';
 return str;
}
for(const sec of document.querySelectorAll('article section')){
 const id=sec.id,fields=specs[id].split('|'),title=sec.querySelector('h2'),body=document.createElement('div');
 title.dataset.name=title.textContent;
 title.insertAdjacentHTML('beforeend',tag(badge(id)));
 nav.querySelector('a[href="#'+id+'"]').insertAdjacentHTML('beforeend',tag(badge(id)));
 body.innerHTML='<button class="diagram" data-flow="'+id+'">跨端业务流程　↗'+moduleFlow(id,fields)+'</button>'+['入口与条件','字段及校验','操作与状态','异常处理','订单、积分与跨端影响'].map((h,i)=>'<h3>'+h+'</h3><p>'+fields[i+5]+'</p>'+(i===1?rules(id):'')).join('');
 if(sec.textContent.trim()!==title.textContent.trim()){const more=document.createElement('details');more.innerHTML='<summary>查看详细业务规则</summary>';while(title.nextSibling)more.append(title.nextSibling);sec.append(more)}
 title.after(body);
}
const dlg=document.createElement('dialog');document.body.append(dlg);
article.querySelectorAll('.diagram').forEach(b=>b.onclick=()=>{
 const id=b.dataset.flow,home=id==='overview';
 dlg.className='diagram-modal'+(home?' wide':'');
 dlg.innerHTML='<button>关闭 ×</button><h2>'+(home?'C 端付费与交付':$('#'+id+' h2').dataset.name)+'</h2>'+(home?'<p>'+hint+'</p>'+overview(true):moduleFlow(id,specs[id].split('|')));
 dlg.querySelector('button').onclick=()=>dlg.close();dlg.showModal();dlg.scrollTop=0;
});
let first=true;
function refresh(sec){
 if(!first)tab(false);first=false;
 const platform=sec.dataset.platform;
 if(only.checked&&!badge(sec.id))only.checked=false;
 for(const a of nav.querySelectorAll('a'))a.hidden=a.dataset.platform!==platform||only.checked&&!badge(a.hash.slice(1));
}
only.onchange=()=>{
 if(only.checked&&!badge(active.id))location.hash=sections.find(s=>s.dataset.platform===active.dataset.platform&&badge(s.id)).id;
 else refresh(active);
};
nav.addEventListener('click',e=>{if(e.target.closest('a'))tab(false)});
document.querySelectorAll('.platforms button').forEach(b=>b.addEventListener('click',()=>tab(false)));
window.reviewRefresh=refresh;
window.reviewAllowed=id=>!only.checked||!!badge(id);
// Review overlays live outside the applications' component trees.
const targets={
'free-list':['#of-new','#page-free .cp-table th:first-child'],
'free-new':['.of-body [name=name]','.of-body [name=org]','.of-body [name=start]','.of-body [name=per]','.of-budget','.of-body [name=note]'],
'free-records':['#page-free .cp-tabs .active','#page-free .cp-table th:nth-child(6)'],
'free-store':['#of-hub h3','#of-hub [name=per]','#of-hub .of-budget'],
'client-cpay-store':['#of-hub h3'],
'admin-cpay-prices':['[onclick*="free-list"]'],
'admin-points':['#page-points-mode h4'],
'client-usage':['.records-head h2'],
'h5-cpay-me':['.me-outline-entry b','.report-ai-btn'],
'h5-cpay-report':['.cp-payment-dock button','.cp-promo','.cp-unlock-bar strong:has(s)'],
'h5-cpay-orders':['.cp-order-main b','.cp-detail-heading'],
'free-h5':['.cp-promo','.cp-unlock-bar strong:has(s)']
};
for(const id of ['admin-cpay-orders','client-cpay-orders'])targets[id]=['.cp-table th:nth-child(5)','#cp-order-detail-body h2'];
function jump(id,i){
 tab(false);
 const sec=$('#'+id),items=sec.querySelectorAll('.diff-rule'),rule=items[i]||items[0];
 if(!rule)return;
 article.scrollTop+=rule.getBoundingClientRect().top-article.getBoundingClientRect().top-80;
 rule.animate([{background:'#ffefc7'},{background:'transparent'}],{duration:1700});
}
function decorate(f){
 const d=f.contentDocument;
 if(!d)return;
 const sec=$('article section:not([hidden])'),id=sec?.id;
 const visible=!f.hidden&&mark.checked&&targets[id];
 const mount=d.querySelector('dialog[open]')||d.body;
 if(!mount)return;
 const layer=[...d.querySelectorAll('[data-review-pin]')];
 let count=0;
 if(visible)targets[id].forEach((selector,i)=>{
 const el=[...mount.querySelectorAll(selector)].find(n=>n.getClientRects().length);
 if(!el)return;
 const rect=(el.name==='org'?el.closest('label').parentElement:el).getBoundingClientRect(),mobile=f.id==='h5';
 if(rect.bottom<0||rect.top>f.clientHeight||rect.width<3)return;
 const hit=d.elementFromPoint(Math.min(rect.right-2,f.clientWidth-1),Math.max(0,rect.top+3));
 if(!hit||(el.name!=='org'&&!el.contains(hit)&&!hit.contains(el)&&!hit.hasAttribute('data-review-pin')))return;
 const pin=layer[count++]||d.createElement('button'),kind=badge(id);
 if(pin.parentElement!==mount)mount.append(pin);
 pin.type='button';pin.dataset.reviewPin=id;
 pin.title='查看变更说明 · '+(changes[id].split('|')[i*2]||changes[id].split('|')[0]);
 if(pin.textContent!==kind)pin.textContent=kind;
 const x=Math.max(1,Math.min(rect.right-(mobile?29:37),f.clientWidth-42));
 pin.style.cssText='position:fixed;z-index:2147483645;cursor:pointer;line-height:1.4;border:1px solid white;border-radius:5px;box-shadow:0 1px 4px #18263225;min-width:0;width:auto;height:auto;min-height:0;padding:2px 5px;font:600 '+(mobile?10:14)+'px system-ui;white-space:nowrap;background:'+(kind==='新增'?'#d2fae6;color:#05653d':'#ffe7c9;color:#914300')+';left:'+x+'px;top:'+Math.max(0,rect.top-(mobile?12:15))+'px';
 pin.onclick=e=>{e.preventDefault();e.stopPropagation();jump(id,i)};
 });
 layer.slice(count).forEach(n=>n.remove());
}
function drawPins(){document.querySelectorAll('iframe').forEach(decorate)}
mark.onchange=()=>{document.body.classList.toggle('no-tags',!mark.checked);drawPins()};
setInterval(()=>{if(!document.hidden&&mark.checked)drawPins()},250);
})();
