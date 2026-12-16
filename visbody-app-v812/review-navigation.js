// Only trusted, predeclared navigation steps are activated by the reviewer.
const catalog = fetch('review-targets.json').then(response => response.json());
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function roots(doc) {
  const view = doc.querySelector('flutter-view');
  return [doc,view?.shadowRoot,doc.querySelector('flt-glass-pane')?.shadowRoot].filter(Boolean);
}
function visibleNode(doc, label) {
  const nodes = roots(doc).flatMap(root => [...root.querySelectorAll('flt-semantics, input, textarea')]);
  const matches = nodes.map(node => [node, [node.getAttribute('aria-label'),node.getAttribute('aria-valuetext'),node.placeholder,...(node.getAttribute('aria-labelledby')||'').split(' ').map(id=>doc.getElementById(id)?.textContent),...[...node.childNodes].filter(n=>n.nodeType===3||(n.nodeType===1&&!n.matches('flt-semantics')&&!n.querySelector('flt-semantics'))).map(n=>n.textContent)].filter(Boolean).join(' ').replace(/\s+/g,' ').trim()])
    .filter(([node,text]) => node.getBoundingClientRect().height && text.includes(label))
    .sort((a,b) => a[1].length-b[1].length);
  return matches[0]?.[0];
}
export async function locate(frame, target, notify) {
  const scene=new URL(frame.src).searchParams.get('scene');
  let rule=scene==='empty' && target==='专业工作台'?{steps:[],marker:'今天没有待确认事项'}:(await catalog)[target];
  const params=new URL(frame.src).searchParams;
  const insight=['AI 报告解读','免费预览','限时免费','付费预览','生成进度','生成失败重试','支付结果'].includes(target);
  const outline=['大纲预览','训练大纲','待教练审核'].includes(target);
  if(insight || outline){
    const state=params.get(insight?'insightState':'outlineState');
    const marker=({merchant:insight?'读懂身体变化':'从身体现状',limited:'限时免费',buy:insight?'解锁，USD':'从身体现状',generating:insight?'正在解读这份报告':'正在生成训练大纲',failed:'免费重试',pending:'待教练审核',ready:insight?'本次测量解读':'和门店同一份数据'})[state];
    if(marker)rule={steps:[],marker};
  }
  if (!rule) return notify('failed','没有对应的页面定位规则');
  let i=0, limit=Date.now()+60000;
  let ready=false;
  const labels=[...rule.steps,rule.marker];
  let misses=0;
  while (frame.isConnected && Date.now()<limit) {
    if(frame.dataset.visibleTitle && !rule.steps.length){
      notify('arrived',frame.dataset.visibleTitle);return;
    }
    const doc=frame.contentDocument;
    if(!ready && doc?.querySelector('flt-semantics')){
      ready=true;
      limit=Date.now()+14000;
    }
    if(doc) {
      for(const root of roots(doc)) root.querySelector('flt-semantics-placeholder')?.click();
      const node=visibleNode(doc,labels[i]);
      if(node) {
        node.scrollIntoView({block:'nearest'});
        if(i===labels.length-1) {notify('arrived',labels[i]);return;}
        (node.closest('[role=button]') || node).click();
        misses=0;
        i++;
        await sleep(350);
        continue;
      }
    }
    if(doc?.querySelector('flutter-view') && ++misses%7===0){
      const x=frame.clientWidth*.6,y=frame.clientHeight*.72;
      const view=doc.querySelector('flutter-view');
      view.dispatchEvent(new WheelEvent('wheel',{bubbles:true,clientX:x,clientY:y,deltaY:misses%70===0?-5000:420}));
    }
    await sleep(180);
  }
  if(frame.isConnected)notify('failed',labels[i]);
}
