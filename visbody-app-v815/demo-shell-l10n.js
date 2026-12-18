// English for the preview shell. The shell is plain DOM, so it translates
// text nodes and a few attributes after the fact and follows the app's
// language preference (device pref `language`, shared through localStorage).
const EN = {
  '免费预览':'Free preview','限时免费':'Limited-time offer','付费预览':'Paid preview','生成中':'Generating','生成失败':'Generation failed','待教练审核':'Coach review pending',
  '入会评估与下发': 'Onboarding assessment and plan delivery',
  '训练记录与报告': 'Workout history and reports',
  '训练反馈': 'Workout feedback',
  '体测已完成': 'Body scan complete',
  '首次动作评估已完成': 'Initial movement assessment complete',
  '两项评估完成 · 生成计划': 'Both assessments complete · Generate plan',
  '计划待教练确认': 'Plan awaiting coach approval',
  '教练已确认 · 计划下发': 'Coach approved · Plan delivered',
  '暂定计划已下发 · 待补评估': 'Provisional plan delivered · Assessment pending',
  '评估已补齐 · 调整待教练确认': 'Assessment complete · Update awaiting coach approval',
  '训练报告 · 有 AI 评分': 'Workout report · With AI scores',
  '训练报告 · 无 AI 评分': 'Workout report · Without AI scores',
  '运动后不适 · 恢复核对': 'Post-workout discomfort · Recovery review',
  '，缩放': ', scale', '返回': 'Back',
  '演示场景': 'Demo scene', '设备尺寸': 'Device size', '手机预览': 'Phone preview', '返回正常使用': 'Back to normal use',
  '演示工具栏': 'Demo toolbar', '演示端': 'Demo target', '演示分组': 'Demo group',
  '用户场景': 'User scene', '演示预览': 'Demo preview',
  '本次报告的 AI 解读': 'AI interpretation for this report', '本店训练大纲': 'Training outline at this location',
  '已生成，可直接查看': 'Generated · view now', '未生成，可直接生成': 'Generate now', '未生成，需付费生成': 'Purchase to generate',
  '正常使用': 'Normal use', '演示模式': 'Demo mode',
  '用户端': 'Member app', '专业端': 'Pro', '安装引导': 'Install guide',
  '专业端登录': 'Pro sign-in', '专业端 · 健身房': 'Pro · Gym', '专业端 · 康复中心': 'Pro · Rehab center',
  '专业端 · 待确认': 'Pro · To confirm', '专业端总览': 'Pro overview', '专业端看一个人': 'Pro · one member',
  '看一个人 · 医院': 'One member · Hospital', '专业端确认 · 训练大纲': 'Pro confirm · Training outline',
  '确认 · 训练大纲': 'Confirm · Training outline', '专业端确认 · 计划调整': 'Pro confirm · Plan adjustment',
  '确认 · 计划调整': 'Confirm · Plan adjustment', '回复会员': 'Reply to member',
  '未安装 · 扫体测码': 'Not installed · scan body test code', '未安装 · 扫 Motion 码': 'Not installed · scan Motion code',
  '今天': 'Today', '身体': 'Body', '训练': 'Training', '我的': 'Me',
  '按所选用户展示': 'Follow selected user', '首次打开': 'First open', '首份体测后': 'After first body test',
  '多次体测后': 'After several body tests', '日常': 'Regular', '第 2 周核对': 'Week 2 check',
  '复测到期': 'Retest due', '首练测评后': 'After first-session assessment', '第 4 周回顾': 'Week 4 review',
  '完整身体年表': 'Full body timeline', '总览': 'Overview', '外形': 'Shape', '脂肪': 'Fat', '肌肉': 'Muscle',
  '体态': 'Posture', '平衡': 'Balance', '功能': 'Function', '健康': 'Health', '仅测肩颈': 'Neck & shoulders only',
  'T55 功能测量': 'T55 functional measurement', '海外版': 'Overseas edition',
  '跟随窗口': 'Follow window', '直板竖屏': 'Bar portrait', '旗舰竖屏': 'Flagship portrait',
  '折叠外屏': 'Fold cover', '翻盖外屏': 'Flip cover', 'Fold8 外屏': 'Fold8 cover', 'Fold8 Ultra 外屏': 'Fold8 Ultra cover',
  '折叠内屏': 'Fold inner', '国行内屏': 'CN inner', 'Mate X8 内屏(估)': 'Mate X8 inner (est.)',
  '内屏横置': 'Inner landscape', '双屏展开': 'Dual-screen open', '直板横屏': 'Bar landscape',
  'iPhone 横屏': 'iPhone landscape', '大屏横屏': 'Large landscape', '窗口实际尺寸': 'Actual window size',
  '暂无数据': 'No data', '仅体测': 'Body test only', '仅 Motion 数据': 'Motion data only', '仅 Motion': 'Motion only',
  '体测＋Motion': 'Body test + Motion', '再次打开': 'Open again',
  '首次打开（已有报告）': 'First open (has report)', '首次打开（已有训练）': 'First open (has workouts)',
  '首次打开（已有记录）': 'First open (has records)', '首次训练后': 'After first workout',
  '多次训练后': 'After several workouts', '首测＋多练': 'First test + many workouts',
  '首测＋首练': 'First test + first workout', '多测＋首练': 'Many tests + first workout',
  '多测＋多练': 'Many tests + many workouts',
  '复制场景链接': 'Copy scene link', '复制链接': 'Copy link', '已复制': 'Copied',
  '解读价': 'Insight price', '大纲价': 'Outline price', '组合价': 'Bundle price',
  '币种': 'Currency', '价格': 'Price',
  '正在打开 Visbody…': 'Opening Visbody…', 'Visbody 身体与训练': 'Visbody body & training',
};
const ORDER = Object.keys(EN).sort((a, b) => b.length - a.length);
const cjk = /[\u3400-\u9fff\uff01-\uff5e\u3001-\u303f]/;
const ATTRS = ['aria-label', 'title', 'placeholder', 'content', 'label'];
const seen = new WeakMap();

export const isEnglish = () => {
  try {
    const prefs = JSON.parse(localStorage.getItem('visbody.member.devicePrefs.v1') || '{}');
    return prefs.language === 'English';
  } catch { return false; }
};
const translate = (zh) => {
  if (!cjk.test(zh)) return zh;
  let out = zh;
  for (const k of ORDER) if (out.includes(k)) out = out.split(k).join(EN[k]);
  return out;
};
const sync = (store, key, current, english) => {
  const rec = store[key];
  const zh = rec && rec.shown === current ? rec.zh : current;
  const shown = english ? translate(zh) : zh;
  store[key] = { zh, shown };
  return shown;
};
function node(n, english) {
  if (n.nodeType === 3) {
    const box = seen.get(n) || {};
    const shown = sync(box, 't', n.nodeValue, english);
    seen.set(n, box);
    if (shown !== n.nodeValue) n.nodeValue = shown;
    return;
  }
  if (n.nodeType !== 1) return;
  if (n.tagName === 'OPTION' && !n.hasAttribute('value')) n.setAttribute('value', n.textContent);
  const box = seen.get(n) || {};
  for (const a of ATTRS) {
    if (!n.hasAttribute(a)) continue;
    if (a === 'content' && n.tagName !== 'META') continue;
    const shown = sync(box, a, n.getAttribute(a), english);
    seen.set(n, box);
    if (shown !== n.getAttribute(a)) n.setAttribute(a, shown);
  }
  for (const c of n.childNodes) node(c, english);
}
let busy = false;
export function applyLanguage() {
  if (busy) return;
  busy = true;
  const english = isEnglish();
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  node(document.head, english);
  node(document.body, english);
  busy = false;
}
export function followLanguage() {
  applyLanguage();
  new MutationObserver(() => applyLanguage()).observe(document.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ATTRS,
  });
  window.addEventListener('storage', applyLanguage);
  window.addEventListener('focus', applyLanguage);
  setInterval(applyLanguage, 1500);
}
