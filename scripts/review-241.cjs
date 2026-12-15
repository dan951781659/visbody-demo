const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
process.chdir(path.join(__dirname,'../PMokr'));
const read=f=>fs.readFileSync(f,'utf8'),page=read('付费模式-完整需求文档.html');
const ids=[...page.matchAll(/<section id="([^"]+)"/g)].map(m=>m[1]);
const specs=vm.runInNewContext(read('review241.js').split('const {overview')[0]+'return specs;})()');
const api=vm.runInNewContext(read('payment-flows.js')+';FeeFlows');
assert.equal(new Set(ids).size,25);
assert.equal(Object.keys(specs).length,25);
assert.equal(ids.filter(id=>api.badge(id)==='新增').length,5);
assert.equal(ids.filter(id=>api.badge(id)==='修改').length,9);
const dir='payment-241-assets';
fs.mkdirSync(dir,{recursive:true});
function write(id,svg){
 assert(!/undefined|NaN/.test(svg));
 fs.writeFileSync(dir+'/'+id+'.svg',svg);
}
for(const id of ids){
 assert(page.includes('href="#'+id+'"'));
 const fields=specs[id].split('|');
 assert.equal(fields.length,10,id);
 write(id,api.moduleFlow(id,fields));
}
write('overview',api.overview(true));
const intro='## 本次变更与三端业务流程\n\n**新增**　大中台限免活动、新建限免活动、限免记录、总门店限时免费设置及 H5 免费解锁。\n\n**修改**　常规价格与积分规则支持限免，三端订单同步记录优惠与交付，客户积分流水按成功项核对。对比基线为 v2.3.0，本次 v2.4.1 更新评审展示，沿用 v2.4.0 的收费规则。\n\nA、B、C 是三种互斥模式。B 和 C 在会员端汇合。符合条件的用户走 D 免费解锁，其余走 E 确认支付。点击图可查看原尺寸。\n\n[![三端收费与交付泳道图](./payment-241-assets/overview.svg)](./payment-241-assets/overview.svg)\n\n';
for(const name of ['积分计费机制-产品需求文档','WellnessHub-C端按次服务收费-PRD']){
 const old=name+'-v2.4.0',dest=name+'-v2.4.1';
 const version=s=>s.replaceAll('v2.4.0','v2.4.1').replace(/payment-240-assets\/([a-z0-9-]+\.svg)/g,'payment-241-assets/$1');
 fs.writeFileSync(dest+'.md',version(read(old+'.md')).replace('## ',intro+'## '));
 const formatted=intro.trim().split('\n\n').slice(1,-1).map(t=>'<p>'+t.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')+'</p>').join('');
 let s=version(read(old+'.html')).replace('<aside>','<aside><a href="#overview">本次变更与三端业务流程</a>').replace('<h2 ', '<h2 id="overview">本次变更与三端业务流程</h2>'+formatted+'<a href="./payment-241-assets/overview.svg" target="_blank" rel="noopener"><img alt="三端收费与交付泳道图" style="max-height:none;max-width:100%;padding:0;cursor:zoom-in" src="./payment-241-assets/overview.svg"></a><h2 ');
 for(const m of s.matchAll(/(?:src|href)="\.\/([^"#]+)/g))assert(fs.existsSync(m[1])||m[1].endsWith('2.4.1.html'),m[1]);
 fs.writeFileSync(dest+'.html',s);
}
console.log('25 modules, 5 new, 9 updated, 2 documents');
