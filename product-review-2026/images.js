(() => {
  const deck = document.querySelector('main.deck');
  const sources = {
    report: ['demos/report/index.html',1080,650,'long-report.png'],
    app: ['demos/app/index.html?app',400,844,'long-app.png'],
    h5: ['demos/h5/index.html#/home',450,900,'long-h5.png'],
    case: ['demos/case.html',720,485,'long-case.png']
  };
  const presenter = new URLSearchParams(location.search).has('presenter');
  const cover = deck.querySelector('.openApp');
  const coverDemo = deck.querySelector('.pg1 .live');
  coverDemo.classList.add('coverDemo');
  deck.querySelector('.pg1').append(coverDemo);
  let expanded;
  const players = new Map();
  const size = panel => {
    const screen = panel.querySelector('.screen');
    const frame = screen.querySelector('iframe');
    if (!frame) return;
    const [,width,height] = sources[panel.dataset.demo];
    const scale = Math.min(screen.clientWidth / width,screen.clientHeight / height);
    frame.style.transform = 'scale('+scale+')';
  };
  const resize = new ResizeObserver(entries => entries.forEach(entry=>size(entry.target.parentElement)));
  function start(panel) {
    const screen = panel.querySelector('.screen');
    const [url,width,height,fallback] = sources[panel.dataset.demo];
    const old = players.get(panel);
    clearTimeout(old?.timer);
    old?.frame.remove();
    screen.querySelectorAll('.extra').forEach(el=>el.remove());
    screen.scrollTop=0;
    screen.classList.remove('ready','fallback');
    const frame = document.createElement('iframe');
    frame.title = panel.querySelector('strong').textContent;
    frame.width = width;
    frame.height = height;
    frame.src = url;
    screen.append(frame);
    const player = {frame};
    players.set(panel,player);
    resize.observe(screen);
    size(panel);
    player.timer = setTimeout(()=>{
      screen.querySelector('img').src = 'assets/'+fallback;
      if(panel.dataset.demo==='app'){
        for(const src of ['train-tab.png','train-detail.png']){
          const img=new Image();
          img.className='extra';
          img.alt=src==='train-tab.png'?'训练计划':'计划详情';
          img.src='assets/'+src;
          screen.append(img);
        }
      }
      screen.classList.add('fallback');
    },10000);
  }
  function enlarge(panel) {
    if (expanded) {
      const prev=expanded;
      expanded=null;
      prev.classList.remove('expanded');
      prev.querySelector('[data-act=expand]').textContent='放大';
      prev.closest('.slide').classList.remove('demonstrating');
      window.focus();
      return;
    }
    expanded=panel;
    panel.closest('.slide').classList.add('demonstrating');
    panel.classList.add('expanded');
    panel.querySelector('[data-act=expand]').textContent='收起';
    if (!players.has(panel)) start(panel);
  }
  cover.onclick=()=>enlarge(coverDemo);
  deck.querySelectorAll('.live').forEach(panel=>{
    panel.querySelector('[data-act=expand]').onclick=()=>enlarge(panel);
    panel.querySelector('[data-act=reset]').onclick=()=>start(panel);
  });
  function update() {
    if (presenter) return;
    const active=deck.querySelector('.slide.active');
    if (expanded && !active?.contains(expanded)) enlarge(expanded);
    const panel=active?.querySelector('.live:not(.coverDemo)');
    if(panel && !players.has(panel)) start(panel);
  }
  const changes=new MutationObserver(update);
  deck.querySelectorAll('.slide').forEach(s=>changes.observe(s,{attributes:true,attributeFilter:['class']}));
  window.__deckClone=slide=>{
    slide.querySelectorAll('iframe').forEach(f=>f.remove());
    slide.querySelectorAll('.ready,.expanded,.demonstrating').forEach(e=>e.classList.remove('ready','expanded','demonstrating'));
    slide.classList.remove('demonstrating');
  };
  addEventListener('message',e=>{
    const key=e.data?.deckKey;
    if (!key) return;
    for(const [panel,player] of players){
      if(player.frame.contentWindow!==e.source)continue;
      if(key==='ready'){
        clearTimeout(player.timer);
        const screen=panel.querySelector('.screen');
        screen.querySelectorAll('.extra').forEach(el=>el.remove());
        screen.classList.remove('fallback');
        screen.classList.add('ready');
      }else if(panel.closest('.slide').classList.contains('active')){
        window.focus();
        window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
      }
    }
  });
  const dialog=document.createElement('dialog');
  dialog.className='inspection no-nav';
  dialog.innerHTML='<div class="tools"><strong></strong><button aria-label="缩小">−</button><button aria-label="放大">＋</button><button>重置</button><button>关闭</button></div><div class="pan"><img draggable="false" alt=""></div>';
  document.body.append(dialog);
  const pan=dialog.querySelector('.pan'),image=pan.querySelector('img');
  let zoom=1,x=0,y=0,drag;
  function draw(){
    const dx=Math.max(0,(image.clientWidth*zoom-pan.clientWidth)/2);
    const dy=Math.max(0,(image.clientHeight*zoom-pan.clientHeight)/2);
    x=Math.min(dx,Math.max(-dx,x));y=Math.min(dy,Math.max(-dy,y));
    image.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')';
  }
  function reset(){zoom=1;x=y=0;draw()}
  function magnify(factor){zoom=Math.min(8,Math.max(1,zoom*factor));draw()}
  const buttons=dialog.querySelectorAll('button');
  buttons[0].onclick=()=>magnify(0.8);
  buttons[1].onclick=()=>magnify(1.25);
  buttons[2].onclick=reset;
  buttons[3].onclick=()=>dialog.close();
  pan.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.002))};
  pan.onpointerdown=e=>{drag=[e.clientX-x,e.clientY-y];pan.setPointerCapture(e.pointerId)};
  pan.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];draw()}};
  pan.onlostpointercapture=()=>{drag=null};
  deck.querySelectorAll('.pg5 figure img,.pg8 figure img,.department figure img,.projectshot img').forEach(img=>{
    const button=document.createElement('button');
    button.className='zoomPhoto no-nav';
    img.replaceWith(button);button.append(img);
    button.onclick=()=>{
      image.src=img.src;image.alt=img.alt;
      dialog.querySelector('strong').textContent=img.alt;
      dialog.showModal();reset();
    };
  });
  for(const event of ['touchstart','touchend'])document.addEventListener(event,e=>{
    if(e.target.closest('.no-nav'))e.stopPropagation();
  });
  addEventListener('keydown',e=>{
    if(dialog.open||expanded){
      e.stopImmediatePropagation();
      if(e.key==='Escape'){e.preventDefault();dialog.open?dialog.close():enlarge(expanded)}
    }else if(e.target.closest?.('button.no-nav,.tools button')&&['Enter',' '].includes(e.key))e.stopImmediatePropagation();
  },true);
  update();
})();
