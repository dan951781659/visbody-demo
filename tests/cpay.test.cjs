const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function env(){const map=new Map();const w={localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},Event:class{},dispatchEvent(){}};w.window=w;vm.runInNewContext(fs.readFileSync('shared/cpay.js','utf8'),w);return w.CPay;}
function setup(c,patch={}){c.save({...c.state(),mode:'customer',enabled:true,merchant:true,...patch});}
test('customer: pay, fail, retry, duplicate callbacks, shared B points',()=>{const c=env();setup(c);let o=c.create('ai','r1');assert.equal(c.balance('customer'),420);c.pay(o.id);c.generate(o.id,'ai',false);assert.equal(c.balance('customer'),420);c.generate(o.id,'ai');c.generate(o.id,'ai');c.pay(o.id);assert.equal(c.balance('customer'),410);assert.equal(c.create('ai','r1').id,o.id);});
test('bundle is one payment and independent service fulfilment',()=>{const c=env();setup(c,{customer:{sale:'bundle',currency:'USD',ai:3,training:8,bundle:10}});const o=c.create('training','r1');c.pay(o.id);c.generate(o.id,'training');assert.equal(c.create('ai','r1').id,o.id);assert.equal(c.balance('customer'),350);c.generate(o.id,'ai');assert.equal(c.balance('customer'),340);assert.equal(c.state().orders.length,1);});
test('platform: no B Pro, separate mock pool, no automatic split',()=>{const c=env();setup(c,{mode:'platform',pro:false,platformReady:true});const o=c.create('ai','r1');c.pay(o.id);c.generate(o.id,'ai');assert.equal(c.balance('customer'),420);assert.equal(c.balance('platform'),1990);assert.equal(o.merchant,'维塑');});
test('blocks expired, disconnected, unconfigured and insufficient before payment',()=>{for(const patch of [{pro:false},{merchant:false},{mode:'platform',platformReady:false},{mode:'platform',platformReady:true,platformBudget:0}]){const c=env();setup(c,patch);assert.throws(()=>c.create('training','r1'));assert.equal(c.state().orders.length,0);}});
test('configuration changes close pending, expiration pauses paid rights',()=>{const c=env();setup(c);let o=c.create('ai','r1');c.update({mode:'off'},'test');assert.throws(()=>c.pay(o.id));setup(c);o=c.create('ai','r2');c.pay(o.id);c.update({mode:'off',pro:false},'test');assert.throws(()=>c.generate(o.id,'ai'));c.update({pro:true},'renew');c.generate(o.id,'ai');assert.equal(c.balance('customer'),410);});
test('unfulfilled refund releases quota, delivered refund requires manual handling',()=>{const c=env();setup(c);const o=c.create('training','r1');c.pay(o.id);c.refund(o.id);assert.equal(c.reserved('customer'),0);assert.throws(()=>c.generate(o.id,'training'));const n=c.create('ai','r2');c.pay(n.id);c.generate(n.id,'ai');assert.throws(()=>c.refund(n.id));});
test('single service does not unlock other, shared configured costs apply',()=>{const c=env();setup(c);const o=c.create('ai','r1');c.pay(o.id);assert.equal(c.find('r1','training'),undefined);assert.throws(()=>c.generate(o.id,'training'));});
test('duplicate pending order reuses reservation even if remainder cannot fund another',()=>{const c=env();setup(c,{mode:'platform',platformReady:true,platformBudget:70});const o=c.create('training','r1');assert.equal(c.create('training','r1').id,o.id);assert.equal(c.state().orders.length,1);});
test('valid fractional price saves without floating point rejection',()=>{const c=env();c.update({platform:{sale:'single',currency:'USD',ai:2.99,training:9.99,bundle:11.99}},'test');assert.equal(c.state().platform.ai,2.99);});

test('subject must be complete only when enabling; disable keeps saved subject',()=>{const c=env();setup(c,{enabled:false});assert.throws(()=>c.update({enabled:true,subject:{name:'x'}},'test'));c.update({enabled:true,subject:{name:'Demo','country':'US',address:'Example street',email:'demo@example.test',taxId:''}},'test');c.update({enabled:false},'test');assert.equal(c.state().subject.name,'Demo');});
test('expired paid services cannot generate, existing results remain; renewal restores',()=>{const c=env();setup(c);const a=c.create('ai','r1');c.pay(a.id);c.generate(a.id,'ai');const b=c.create('training','r2');c.pay(b.id);c.update({pro:false},'expired');assert.equal(c.create('ai','r1').id,a.id);assert.throws(()=>c.create('training','r2'));assert.throws(()=>c.generate(b.id,'training'));c.update({pro:true},'renew');c.generate(b.id,'training');});
test('refund request preserves delivered bundle item, manual amount for remainder',()=>{const c=env();setup(c,{customer:{sale:'bundle',currency:'USD',ai:3,training:8,bundle:10}});const o=c.create('ai','r1');c.pay(o.id);c.generate(o.id,'ai');c.requestRefund(o.id);assert.equal(c.state().orders[0].refundRequest.amount,null);assert.throws(()=>c.generate(o.id,'training'));assert.equal(c.create('ai','r1').id,o.id);});
test('examples initialize once and scoped lists exclude another customer/user',()=>{const c=env();c.seedExamples();const n=c.state().orders.length,b=c.balance('customer');c.seedExamples();assert.equal(c.state().orders.length,n);assert.equal(c.balance('customer'),b);assert.ok(c.orders('admin').length>c.orders('customer').length);assert.ok(c.orders('user').every(o=>o.customer==='10086'&&o.user==='review-user'));});
test('example reset preserves user created orders and recreates identical ledger',()=>{const c=env();setup(c);const o=c.create('ai','mine');c.pay(o.id);c.generate(o.id,'ai');c.seedExamples();const b=c.balance('customer');c.resetExamples();assert.ok(c.state().orders.some(x=>x.id===o.id));assert.equal(c.balance('customer'),b);});
test('failed payment retry pays original order without duplicate purchase',()=>{const c=env();setup(c);const o=c.create('ai','r1');c.pay(o.id,'failed');c.pay(o.id);c.pay(o.id);assert.equal(c.state().orders.length,1);assert.equal(c.state().orders[0].status,'paid');});
const reportInput=(id='r1',value='72 kg',healthVersion='1')=>({id,date:'2026-11-12',device:'M60',locale:'zh',healthVersion,modules:[{id:'composition',title:'身体成分',status:'attention',finding:'报告中的关注项目',metrics:[{label:'体重',value}]},{id:'posture',title:'体态',status:'good',finding:'本次体态测量',metrics:[]}]});
test('free preview is cached, report specific, no paid body, points or orders',()=>{const c=env();setup(c);const a=c.getSummary(reportInput(),'ai'),b=c.getSummary(reportInput('r2','75 kg'),'ai');assert.notEqual(a.key,b.key);assert.notEqual(a.chapters[0].metrics[0].value,b.chapters[0].metrics[0].value);assert.equal(a.createdAt,c.getSummary(reportInput(),'ai').createdAt);assert.ok(a.locked.every(x=>!x.body));assert.equal(c.balance('customer'),420);assert.equal(c.state().orders.length,0);assert.equal(c.state().results,undefined);});
test('full access needs payment and successful generation; retry preserves preview and charges once',()=>{const c=env();setup(c);const i=reportInput(),s=c.getSummary(i,'ai'),o=c.createFromSummary(s.key,c.getQuote(i,'ai'));assert.throws(()=>c.readFull(o.id,'ai'));assert.throws(()=>c.generateFull(o.id,'ai'));c.pay(o.id);c.generateFull(o.id,'ai',false);assert.equal(c.balance('customer'),420);assert.throws(()=>c.readFull(o.id,'ai'));const f=c.generateFull(o.id,'ai');assert.equal(f.chapters.length,6);assert.equal(JSON.stringify(f.chapters.slice(0,3)),JSON.stringify(s.chapters));c.generateFull(o.id,'ai');assert.equal(c.balance('customer'),410);});
test('health version creates new preview but paid input stays immutable',()=>{const c=env();setup(c);const i=reportInput(),a=c.getSummary(i,'training'),o=c.createFromSummary(a.key,c.getQuote(i,'training'));c.pay(o.id);const b=c.getSummary(reportInput('r1','73 kg','2'),'training');assert.notEqual(a.key,b.key);assert.equal(c.generateFull(o.id,'training').chapters[0].metrics[0].value,'72 kg');});
test('stale quote, missing health and inaccessible report block purchase',()=>{const c=env();setup(c);const i=reportInput(),a=c.getSummary(i,'ai'),q=c.getQuote(i,'ai');c.update({customer:{...c.state().customer,ai:5}},'test');assert.throws(()=>c.createFromSummary(a.key,q),/priceChanged/);assert.equal(c.state().orders.length,0);assert.throws(()=>c.getSummary({...i,authorized:false},'ai'),/unavailable/);setup(c,{healthReady:false});assert.throws(()=>c.getSummary(i,'training'),/health/);});
test('bundle second service shares order and independently completes',()=>{const c=env();setup(c,{customer:{sale:'bundle',currency:'USD',ai:3,training:8,bundle:10}});const i=reportInput(),a=c.getSummary(i,'ai'),o=c.createFromSummary(a.key,c.getQuote(i,'ai'));c.pay(o.id);c.generateFull(o.id,'ai');assert.equal(c.orderSummary(o.id,'training').type,'training');c.generateFull(o.id,'training');assert.equal(c.state().orders.length,1);assert.equal(c.balance('customer'),340);});
test('capacity lost before payment and expired new preview are blocked',()=>{const c=env();setup(c,{mode:'platform',platformReady:true});const o=c.create('ai','r1');c.save({...c.state(),platformBudget:0});assert.throws(()=>c.pay(o.id));assert.equal(c.state().orders[0].status,'pending');setup(c,{mode:'customer',pro:false});assert.throws(()=>c.getSummary(reportInput(),'ai'),/expired/);});
test('bundle does not sell an already purchased other service again',()=>{const c=env();setup(c);const o=c.create('ai','r1');c.pay(o.id);c.generate(o.id,'ai');c.update({customer:{sale:'bundle',currency:'USD',ai:3,training:8,bundle:10}},'test');assert.throws(()=>c.create('training','r1'),/bundleConflict/);assert.equal(c.state().orders.length,1);});
test('completed training remains readable when profile is missing and Pro expired',()=>{const c=env();setup(c);const i=reportInput(),p=c.getSummary(i,'training'),o=c.createFromSummary(p.key,c.getQuote(i,'training'));c.pay(o.id);c.generateFull(o.id,'training');setup(c,{pro:false,healthReady:false,previewOutcome:'failed'});assert.equal(c.readFull(o.id,'training').chapters.length,6);assert.equal(c.orderSummary(o.id,'training').key,p.key);assert.throws(()=>c.getSummary(reportInput('new'),'training'));});
test('a pending order quote uses its immutable amount, not today display price',()=>{const c=env();setup(c);c.seedExamples();const o=c.state().orders.find(o=>o.id==='EX22-0');assert.equal(c.getQuote(o.inputSnapshot,'ai').amount,o.amount);});
test('all four locales have matching UI keys',()=>{const c=env();const keys=Object.keys(c.publicCopy('zh')).sort();for(const l of ['en','de','ar'])assert.equal(JSON.stringify(Object.keys(c.publicCopy(l)).sort()),JSON.stringify(keys));});
function prepare(c,id,type='ai'){
 const i=reportInput(id),p=c.getSummary(i,type),q=c.getQuote(i,type);
 return {q,claim:()=>c.createFromSummary(p.key,q)};
}
for(const mode of ['customer','platform'])test(mode+' free preview, double click, retry and single debit',()=>{
 const c=env();c.scene(mode);const before=c.balance(mode),a=prepare(c,'r');
 assert.equal(a.q.free,true);assert.equal(c.reserved(mode),0);
 const o=a.claim();assert.equal(o.id,a.claim().id);assert.equal(o.amount,0);assert.equal(o.discount,a.q.original);
 assert.equal(c.reserved(mode),10);assert.equal(prepare(c,'another').q.reason,'used');
 c.generateFull(o.id,'ai',false);assert.equal(c.balance(mode),before);
 c.activity(c.state().activities[0],'stop');c.generateFull(o.id,'ai');c.generateFull(o.id,'ai');
 assert.equal(c.balance(mode),before-10);assert.equal(c.reserved(mode),0);
 c.resetExamples();assert.ok(c.queryPayment(o.id));assert.equal(c.state().orders.filter(o=>o.activityId==='EX24').length,1);
});
test('last token, stale quote, original price requires new confirmation',()=>{
 const c=env();c.scene('platform');const s=c.state();s.activities[0].limit=1;c.save(s);
 const x=prepare(c,'one'),y=prepare(c,'two');x.claim();assert.throws(y.claim,/priceChanged/);
 const z=prepare(c,'two');assert.equal(z.q.reason,'soldOut');assert.equal(z.claim().status,'pending');
});
test('customer free bundle reserves both, delivers separately even after campaign stop',()=>{
 const c=env();c.scene('customer');const s=c.state();s.customer.sale=s.activities[0].product='bundle';c.save(s);
 const o=prepare(c,'r').claim();assert.equal(c.reserved('customer'),80);c.generateFull(o.id,'ai');
 assert.equal(c.reserved('customer'),70);c.activity(s.activities[0],'stop');assert.equal(prepare(c,'r','training').q.orderId,o.id);
 c.generateFull(o.id,'training');assert.equal(c.balance('customer'),340);
});
test('review, overlap, measurement window and stop',()=>{
 const c=env();c.scene('platform');c.clearScene();
 const a={name:'Test',mode:'platform',orgs:['10086','10089'],product:'ai',start:c.localMinute('10086'),end:'2099-11-12T00:00',limit:10,per:1,scope:'new'};
 const v=c.activity(a);assert.equal(c.phase(v),'待审核');assert.throws(()=>c.activity(a),/重叠/);
 c.activity(v,'approve');assert.equal(prepare(c,'old').q.reason,'report');
 const i={...reportInput('current'),date:a.start};const p=c.getSummary(i,'ai'),q=c.getQuote(i,'ai');assert.ok(q.free);
 c.activity(v,'stop');assert.throws(()=>c.createFromSummary(p.key,q),/priceChanged/);
});
test('inactive and exhausted scenarios never silently unlock',()=>{
 const c=env();for(const kind of ['ended','soldOut','used']){c.scene(kind);assert.ok(prepare(c,'x').q.amount>0)}
 for(const kind of ['quota','expired']){c.scene(kind);assert.throws(()=>prepare(c,'y'))}
 c.scene('partial');const o=c.orders('user')[0];c.generateFull(o.id,'training');assert.equal(c.balance('platform'),1920);
});
test('manual activity replaces fixture, survives reset and owns new reports',()=>{
 const c=env();c.scene('customer');
 const a=c.activity({name:'手动活动',mode:'customer',orgs:['10086'],product:'ai',scope:'all',start:c.localMinute('10086'),end:'2099-12-31T23:59',per:1,limit:2});
 const x=prepare(c,'manual');assert.equal(x.q.activityId,a.id);const o=x.claim();
 c.resetExamples();assert.ok(c.state().activities.some(t=>t.id===a.id));assert.equal(c.queryPayment(o.id).amount,0);
});
