// Each stage reads left to right in the full swimlane, top to bottom in the sidebar.
const FeeFlows=(()=>{
const roles=['维塑大中台','客户 Hub','用户 H5'];
const colors=[['#eaf2ff','#164eae'],['#f2eeff','#6641b0'],['#e1f7f6','#096762'],['#fff3cf','#875408'],['#e1f6eb','#126846'],['#ffeded','#a53131']];
const story=[
['01　选择机构收费模式','客户信息管理 → 其他配置，选择下方三条路径之一','读取授权，按模式显示配置','扫码登录，查看基础报告。已有结果直接回看'],
['A　关闭 C 端收费','关闭用户收费，保留客户原权益','按原 Pro 权益及移动端 AI 开关提供服务','不显示购买或限免。可用服务沿用门店权益'],
['B　客户自主收费','授权客户自行决定是否收费','Pro 有效且开启收费 → 配置单项或组合、价格、币种与主体。关停走 A','显示客户报价，款项归客户。Pro 到期暂停新购、新生成，保留历史'],
['C　维塑统一收费','维塑定价、收款并提供平台额度','隐藏收费配置，无须购买 Pro，保留订单查询','按维塑报价购买。B、C 两条收费路径从下一步汇合'],
['02　限免活动','维塑模式由运营在优惠券管理选机构和商品，提交审核后按时生效','客户模式由总店设置时段、报告范围及次数上限，核对预计积分','符合条件显示限时免费。无需领券，常规售价保留','新增'],
['03　服务资格与预览','提供生效价格和按项扣分规则','同步移动端 AI 权限与可用额度','选择解读或大纲，含大纲先补资料。已有权益直接继续，否则先看免费摘要'],
['04　确认能否免费解锁','复核机构、服务、时段、报告、个人次数与剩余名额','复核承担方可用积分。余额不足拦截新单，不转收费','命中走 D。未命中走 E。已结束或领完须重新确认原价','新增'],
['D　限免路径','创建零元订单，记录活动、原价和全额优惠','占一份名额，预留全部服务积分。组合按整包领取','点击免费解锁，跳过收银台。已领权益不因活动结束而失效','新增'],
['E　常规购买','保留服务、价格及收款主体快照，确认到账','客户模式由客户收款，维塑模式由平台收款','确认实付 → 收银台。取消或失败不交付，重试仍需确认'],
['05　逐项交付与扣分','维塑模式按成功项扣平台额度，零元单不分佣','客户模式按成功项扣客户积分。失败不扣，重试不重复扣','原页生成。组合两项分别交付，失败项免费重试，成功项随时查看','修改'],
['06　订单回传与核对','查全部机构订单与限免记录。平台实收按币种线下分账','仅查本客户订单、优惠及逐项消耗','仅查个人订单。保留历史退款状态，无在线申请入口','修改']
];
const changes={
'admin-cpay-prices':'管理限免活动|从定价页跳转到活动管理，常规售价独立保存。',
'admin-points':'单次消耗积分|解读与大纲沿用通用扣分值，组合成本按两项相加。',
'admin-cpay-orders':'限免来源与金额|显示活动、原价、优惠、实付及交付积分。零元订单不参与分账。',
'client-cpay-store':'限时免费设置|仅客户模式且开启收费时展开。Pro 到期保留配置并暂停领取。',
'client-cpay-orders':'本机构限免订单|原价减优惠等于实付。成功交付才核对扣分。',
'client-usage':'限免服务消耗|客户承担的成功项计入本机构流水，预留与失败均不计实扣。',
'h5-cpay-me':'服务入口|符合活动条件且尚未获得权益时标注限时免费。',
'h5-cpay-report':'解锁报价|展示原价、截止时间和次数。资格变化后用户重新确认。',
'h5-cpay-orders':'限免订单|显示已免费解锁、活动名称和每项交付进度。',
'free-list':'活动列表|机构独立计数，按状态审核、编辑或停用。',
'free-new':'活动名称|必填，同步至订单与限免记录。|机构与服务|仅维塑统一收费机构，单项或整包须与在售商品一致。|活动时间与报告|按机构当地时间，含开始不含结束。默认仅活动期新报告。|每人及每机构次数|均为正整数，每人默认一次，不超过机构总数。|预计消耗积分|只读，按机构数 × 每机构总数 × 单份积分计算。|活动说明|选填，最多 150 字。',
'free-records':'领取与核销|按订单查活动、用户、时间、原价、实付、承担方及各项实扣。',
'free-store':'限免服务与时间|默认关闭。开启后设置商品及当地时间，默认仅新测量报告。|每人及总次数|正整数，每人默认一次，机构名额独立。|最大消耗积分|对比可用余额与预计消耗，客户承担成本。',
'free-h5':'限时免费|展示活动名、划线原价、截止时间和次数。|免费解锁|复核资格后建零元单，组合只占一份。'
};
const badge=id=>id.startsWith('free-')?'新增':changes[id]?'修改':'';
// Upstream and downstream responsibilities surround each module's actual decision.
const handoff={
'admin-cpay-config':[0,'选定客户',1,'客户模式校验 Pro，关闭或维塑模式隐藏配置',2,'读取生效权限及报价'],
'admin-cpay-prices':[0,'授权维塑统一收费',2,'按平台价格或生效限免报价',1,'仅查本机构订单'],
'admin-cpay-orders':[2,'支付或免费解锁后逐项生成',1,'按机构查交付与积分',0,'平台实收线下核对，零元单除外'],
'client-cpay-store':[0,'授权客户自主收费',2,'按客户报价或活动解锁',1,'成功扣客户积分'],
'client-cpay-orders':[2,'购买或限免解锁',0,'汇总订单与承担方',1,'核对客户实收与积分'],
'h5-cpay-me':[1,'提供移动端权限和门店配置',2,'生成大纲，失败可重试',0,'按成功项记录消耗'],
'h5-cpay-report':[0,'读取机构授权和生效商品',1,'客户模式承担积分',0,'维塑模式扣平台额度'],
'h5-cpay-orders':[0,'同步订单与交付状态',2,'未完成项继续支付或生成',1,'同步本机构服务进度'],
'module-3':[0,'按国家与周期配置赠分',1,'查看本次到账及有效期',1,'门店共用积分池'],
'admin-points':[0,'读取能力单次扣分规则',1,'按规则估算活动积分',2,'仅完整服务成功才耗分'],
'module-2':[0,'按上线时点区分生效与待生效',0,'按客户、设备和周期去重',1,'核对初始化流水'],
'admin-grant':[0,'审核通过后选择目标客户',1,'活动积分进入统一池',0,'按活动与客户去重'],
'coupon-new':[0,'优惠券类型选积分发放',0,'选择有效 Pro 客户发放',1,'成功后可查到账记录'],
'coupon-records':[0,'按活动及客户查发放结果',1,'核对积分来源和余额',0,'成功记录禁止重复发放'],
'module-1':[0,'同步 Pro 权益与积分',1,'按权限查看可用余额',1,'续费或补购后核对流水'],
'module-4':[0,'提供套餐与可用代金券',1,'核对实际到账积分',0,'按设备权益周期去重'],
'client-orders':[0,'同步支付与生效状态',1,'核对实付与到账差异',1,'未生效权益待生效再入账'],
'module-5':[0,'配置积分包与币种价格',0,'订单成功只入账一次',1,'在积分记录查询'],
'client-usage':[2,'完整服务按项交付',1,'仅客户承担项影响本池',0,'平台承担项单独对账'],
'module-6':[0,'对齐初始化和订单切换时点',1,'复核可用余额',2,'回归付费、限免和历史查看'],
'free-list':[0,'筛选维塑统一收费机构',2,'生效期内匹配，结束恢复原价',0,'保留已领取订单'],
'free-new':[0,'读取售价和通用积分',2,'按报告资格显示限免',0,'领取时复核名额并记录'],
'free-records':[2,'确认免费解锁并生成',1,'查询本机构交付及实扣',0,'核对平台承担项，排除分佣'],
'free-store':[0,'授权客户模式',2,'领取零元权益并生成',1,'成功按项扣客户积分'],
'free-h5':[0,'平台或总店发布限免活动',1,'客户模式成功扣客户积分',0,'维塑模式成功扣平台额度']
};
let counter=0;
function svg(w,h,title,content){
 const marker='tip'+w+'-'+(++counter);
 content=content.replaceAll('url(#tip'+w+')','url(#'+marker+')');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+title+'" font-family="system-ui,sans-serif"><defs><marker id="'+marker+'" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path fill="#7792ae" d="M0 0L6 3L0 6Z"/></marker></defs>'+content+'</svg>';
}
function box(x,y,w,h,role,txt,size=14){
 const [fill,ink]=colors[role],lines=txt.split('\n');
 return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7" fill="'+fill+'"/>'+lines.map((s,i)=>'<text x="'+(x+w/2)+'" y="'+(y+h/2+size*.35+(i-(lines.length-1)/2)*(size+5))+'" font-size="'+size+'" text-anchor="middle" fill="'+ink+'">'+s+'</text>').join('');
}
function path(d,w){return '<path d="'+d+'" fill="none" stroke="#7792ae" stroke-width="1.5" marker-end="url(#tip'+w+')"/>'}
function overview(wide){
 const w=wide?1050:316;
 let y=0,out='';
 if(wide){roles.forEach((r,i)=>out+=box(i*352,0,346,40,i,r,17));y=50}
 story.forEach(([title,...cells],n)=>{
 const tag=cells[3];
 if([2,3,8].includes(n)){out+=box((w-56)/2,y,56,24,3,'或',13);y+=24}
 else if(n){out+=path('M'+(w/2)+' '+y+'v15',w);y+=19}
 out+=box(0,y,w,32,n===6?3:n===9?4:0,title,14);
 if(tag)out+='<g class="change">'+box(w-46,y+4,41,24,tag==='新增'?4:3,tag,12)+'</g>';
 y+=37;
 cells.slice(0,3).forEach((t,i)=>{
 const max=wide?20:16,lines=[];
 while(t.length>max){let k=max;for(let j=max;j>=Math.max(max*.55,t.length-max*2);j--)if('，。、→'.includes(t[j-1])){k=j;break}
 lines.push(t.slice(0,k));t=t.slice(k)}
 lines.push(t);
 if(wide){out+=box(i*352,y,346,74,i,lines.join('\n'),15)}
 else{let h=lines.length*19+14;out+=box(0,y,70,h,i,['大中台','Hub','H5'][i])+box(74,y,242,h,i,lines.join('\n'));y+=h+4}
 });
 if(wide)y+=74;
 });
 return svg(w,y,'三端收费与交付流程',out)
}
function settlement(id,fields){
 const start=id==='free-h5'?'核验机构活动与报告资格':'核验服务权限与已有权益';
 const rect=(y,t,k=2)=>box(18,y,284,34,k,t,14);
 const pair=(y,left,right,k,j)=>box(1,y,154,41,k,left,13)+box(165,y,154,41,j,right,13);
 const fork=y=>path('M160 '+y+'v9H78v12',320)+path('M160 '+(y+9)+'H242v12',320);
 const join=y=>path('M78 '+y+'v9H160v12',320)+path('M242 '+y+'v9H160v12',320);
 let out=rect(0,'H5 · 查看报告和免费摘要')+path('M160 34v14',320)+rect(49,start,3)+fork(83)
 +pair(106,'已有权益\n查看或继续生成','新服务\n复核报价和额度',4,3)
 +path('M242 147v14',320)+box(165,163,154,43,2,'限免确认领零元单\n常规收费确认支付',13)
 +path('M242 206v10H160v12',320)+path('M78 147V216H160v12',320)
 +rect(230,'H5 · 未交付项生成成功？',3)+fork(264)+pair(287,'是 · 每项仅扣一次','否 · 不扣分，可重试',4,5)
 +path('M319 308V247H304',320)+path('M78 328v11h82v12',320)
 +rect(353,'订单由谁承担积分？',3)+fork(387)
 +pair(410,'客户模式 · 扣客户池','维塑模式 · 扣平台额',1,0)+join(451)
 +rect(474,'大中台与 Hub 按权限查单',4);
 return svg(320,510,fields[0]+'与按项扣分',out);
}
function moduleFlow(id,fields){
 if(['free-h5','h5-cpay-report'].includes(id))return settlement(id,fields);
 let [a,b,c,d,e]=fields,[r,first,m,next,l,last]=handoff[id];
 const own=id.startsWith('h5-')||id==='free-h5'?2:id.startsWith('client-')||['free-store','module-1','module-4','module-5','module-6'].includes(id)?1:0;
 const line=(y,k,t)=>box(0,y,73,38,k,['大中台','Hub','H5'][k])+box(77,y,243,38,k,t,13);
 const retry=/修正|完善|先续费|修复|编辑再提交|修改重叠|补齐/.test(d);
 const blocked=/隐藏或暂停|排除/.test(d);
 let out=line(0,r,first)+line(52,own,a)+box(44,106,232,35,3,b)+box(0,176,149,38,4,c,13)+box(160,176,148,38,retry||blocked?5:own,d,13)+line(242,own,e)+line(296,m,next)+line(350,l,last);
 for(const y of [38,90,280,334])out+=path('M160 '+y+'v13',320);
 out+=path('M160 141v10H74v23',320)+path('M160 151h74v23',320)+'<text x="48" y="168" font-size="13">是</text><text x="246" y="168" font-size="13">否</text>';
 out+=path('M74 214v13h86v13',320);
 if(retry)out+=path('M308 195h9v-72h-39',320);
 else if(!blocked)out+=path('M234 214v13h-74v13',320);
 return svg(320,390,fields.slice(0,5).join('，'),out);
}
return {overview,moduleFlow,changes,badge};
})();
