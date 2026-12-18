(()=>{
 const url=new URL(location.href),p=url.searchParams,m=p.get('module'),s=p.get('scene');
 if(!m)return;
 const cfg={fixtureScene:'today-current',source:'both',view:'training',motion:'many',reports:'many'};
 const target={'kuafu-week-two':'阶段核对','kuafu-week-four':'四周回顾',history:'训练历史统计','loop-report':'训练报告',library:'动作库',schedule:'训练日历',recommended:'训练目录 · 推荐计划',confirm:'计划详情',prep:'开始前确认',free:'力量训练',device:'设备连接',settle:'训练结果',profiledata:'运动记录',calendar:'训练日历',plan:'我的计划',plans:'我的计划',templates:'我的模板',editor:'训练编辑器',exercises:'动作选择','training-start':'开始前确认',discomfort:'运动后不适示例'}[m];
 const v=Number(p.get('v')||0);
 const variant={free:['力量训练','普拉提训练','有氧训练'],library:['动作库','动作库','收藏的动作','动作详情','AI 动作训练'],templates:['我的模板','模板详情','训练日历'],plans:['我的计划','计划详情','计划详情'],schedule:['训练日历','当日安排'],settle:['结束与保存','训练结果'],confirm:['计划详情','模板详情','计划详情'],follow:['模板详情','动作详情','训练编辑器'],device:['开始前确认','设备连接','设备连接'],recommended:['训练目录 · 推荐计划','计划详情','计划详情','我的计划'],'loop-load':['休息','休息']}[m]?.[v];
 if(variant||target)cfg.reviewTarget=variant||target;
 if(m==='home'&&v===3)cfg.view='today';
 if(m==='discomfort')cfg.state='training-discomfort';
 if(m==='kuafu-week-two'||m==='kuafu-week-four')cfg.source='both';
 if(m==='kuafu-week-two'||m==='kuafu-week-four')Object.assign(cfg,{state:m.endsWith('two')?'week2':'week4',view:'today'});
 if(s?.startsWith('report'))cfg.reviewTarget='训练报告';
 if(s==='reportAssessment')Object.assign(cfg,{state:'enrollment-motion',motion:'1',source:'motion'});
 if(s==='discomfort')cfg.state='training-discomfort';
 if(s?.startsWith('enrollment')){
   if(['enrollmentNoAssessment','enrollmentBodyOnlyVenue','enrollmentMotionOnlyVenue','enrollmentNoDevices','enrollmentFlow'].includes(s))cfg.reviewTarget='评估选择';
   cfg.view=s==='enrollmentProfile'?'me':s==='enrollmentPlans'?'training':'today';
   cfg.state=({enrollmentCoach:'enrollment-request',enrollmentBody:'enrollment-body',enrollmentReady:'enrollment-ready',enrollmentWaiting:'enrollment-pending',enrollmentIssued:'enrollment-approved',enrollmentMotionFirst:'enrollment-motion'})[s]||'enrollment-start';
   cfg.motion=s==='enrollmentMotionFirst'||s==='enrollmentReady'||p.get('basis')==='both'||p.get('member')==='member-2076'?'1':'0';
   if(s==='enrollmentMotionFirst'||s==='enrollmentMotionOnlyVenue'||p.get('member')==='member-2076')cfg.source='motion';
   if(s==='enrollmentBodyOnlyVenue')cfg.source='report';
   if(s==='enrollmentNoAssessment'||s==='enrollmentMotionOnlyVenue'||s==='enrollmentBodyOnlyVenue')cfg.reports='0';
 }
 for(const [key,val] of Object.entries(cfg))p.set(key,val);
 history.replaceState(null,'',url);
})();