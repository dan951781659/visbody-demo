"""Bounded browser inspection. Runs in the isolated browser service, without AI keys."""
import hashlib,ipaddress,socket,time,urllib.parse,os

MAX_STATES=12

def public_hosts(url,extra=''):
    p=urllib.parse.urlsplit(url)
    if p.scheme!='https' or not p.hostname or p.username or p.password or p.port not in (443,None):raise ValueError('仅允许HTTPS公网需求页面')
    hosts={p.hostname.lower()}|{x.strip().lower() for x in extra.split(',') if x.strip()}
    pins={}
    for host in hosts:
        if not host or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789.-' for c in host):raise ValueError('浏览器域名配置无效')
        ips=[a[4][0] for a in socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)]
        if not ips or any(not ipaddress.ip_address(a).is_global for a in ips):raise ValueError('禁止浏览器访问内网或本机地址')
        pins[host]=next((x for x in ips if ':' not in x),ips[0])
    return pins

def inspect(url,directory,extra_hosts='',progress=lambda s:None):
    from playwright.sync_api import sync_playwright
    pins=public_hosts(url,extra_hosts)
    root=urllib.parse.urlsplit(url);prefix=root.path.rsplit('/',1)[0]+'/'
    pending=[]
    captures=[];operations=[];blocks=[];errors=[];seen=set();started=time.monotonic()
    directory.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        rules=', '.join('MAP '+h+' '+('['+v+']' if ':' in v else v) for h,v in pins.items())+', MAP * ~NOTFOUND'
        browser=pw.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE') or None,headless=True,chromium_sandbox=True,args=['--no-proxy-server','--host-resolver-rules='+rules,'--disable-quic','--disable-background-networking'])
        context=browser.new_context(viewport={'width':1280,'height':900},device_scale_factor=1,accept_downloads=False,service_workers='block')
        requests=[0]
        def route(r):
            q=r.request;p=urllib.parse.urlsplit(q.url);requests[0]+=1
            if p.scheme!='https' or p.hostname not in pins or p.port not in (None,443) or p.username or p.password or q.method not in ('GET','HEAD') or requests[0]>450 or q.resource_type in ('media','websocket'):
                if len(blocks)<50:blocks.append(q.method+' '+q.url[:300])
                r.abort();return
            r.continue_()
        context.route('**/*',route)
        context.route_web_socket('**/*',lambda ws:ws.close())
        page=context.new_page();page.set_default_timeout(1800)
        def close_popup(p):
            pending.append('新窗口页面未遍历，需人工检查');p.close()
        context.on('page',close_popup)
        page.on('dialog',lambda d:d.dismiss())
        page.on('pageerror',lambda e:errors.append(str(e)[:300]) if len(errors)<10 else None)
        def allowed(target):
            p=urllib.parse.urlsplit(target)
            path=urllib.parse.unquote(p.path+'?'+p.query).lower()
            return p.scheme=='https' and p.netloc==root.netloc and p.path.startswith(prefix) and not any(x in path for x in ('logout','delete','remove','purchase','payment','submit','删除','支付','登出'))
        def settle():
            try:page.wait_for_load_state('networkidle',timeout=1800)
            except Exception:pass
            page.wait_for_timeout(250)
        def capture(label):
            if len(captures)>=MAX_STATES or time.monotonic()-started>200:return False
            text=page.locator('body').inner_text(timeout=5000)
            if len(page.frames)>1:pending.append(page.url+' iframe内部交互未遍历')
            if page.locator('input,select,textarea').count():pending.append(page.url+' 表单输入与校验分支未完整遍历')
            fields=page.locator('input:not([type=password]),select,textarea').evaluate_all('(els)=>els.filter(e=>e.getClientRects().length).map(e=>({label:e.getAttribute("aria-label")||e.name||e.placeholder||e.tagName,value:(e.value||"").slice(0,100)}))')
            if fields:text+='\n当前可见控件状态（自动输入值仅为测试样本，不是需求规则）：'+str(fields)
            signature=hashlib.sha256((page.url+text).encode()).hexdigest()
            if signature in seen:return False
            seen.add(signature);n=len(captures)+1;name=f'{n:02d}.jpg'
            page.screenshot(path=str(directory/name),type='jpeg',quality=65,animations='disabled',timeout=8000)
            links=page.locator('main a[href],article a[href],body a[href],iframe[src]').evaluate_all("""els=>els.filter(e=>!e.closest('nav,header,footer') && e.getClientRects().length).slice(0,100).map(e=>({url:e.href||e.src,label:(e.innerText||e.title||'嵌入页面').slice(0,150),context:(e.closest('li,p,tr')?.innerText||'').slice(0,250)}))""")
            captures.append({'title':page.locator('h1').first.inner_text() if page.locator('h1').count() else page.title(),'links':links,'id':n,'url':page.url,'action':label,'file':name,'text':text[:6500]})
            if len(text)>6500:pending.append(f'证据{n}页面文字超长，仅提取前6500字')
            progress('已检查 '+str(n)+' 个页面/交互状态')
            return True
        try:
            response=page.goto(url,wait_until='domcontentloaded',timeout=30000);settle()
            if response and response.status>=400:raise ValueError('浏览器打开需求页面失败：HTTP '+str(response.status)+'；请确认站点允许审阅服务器访问，系统不会绕过登录或安全验证')
            if not allowed(page.url):raise ValueError('页面跳转到登录或范围外地址，无法检查需求')
            if page.locator('input[type=password]').count() or page.title().lower().startswith(('just a moment','attention required')):raise ValueError('当前页面要求登录或安全验证，未取得需求页面')
            capture('打开入口页面')
            queue=[url];visited=set()
            while queue and len(captures)<MAX_STATES and time.monotonic()-started<200:
                target=queue.pop(0)
                if target in visited:continue
                visited.add(target)
                if page.url!=target:
                    try:page.goto(target,wait_until='domcontentloaded',timeout=15000);settle();capture('打开关联页面')
                    except Exception:pending.append(target+' 页面读取失败');continue
                # Discover real links, not source-file guesses.
                for href in page.locator('a[href]').evaluate_all('(els)=>els.map(e=>e.href)'):
                    if allowed(href) and href not in visited and href not in queue and not urllib.parse.urlsplit(href).path.endswith(('.zip','.pdf','.js','.css','.png','.jpg')):queue.append(href)
                for selector in ('select','input[type=search]'):
                    controls=page.locator(selector)
                    for ci in range(min(controls.count(),2)):
                        if len(captures)>=MAX_STATES:break
                        try:
                            page.goto(target,wait_until='domcontentloaded',timeout=15000);settle()
                            control=page.locator(selector).nth(ci)
                            if not control.is_visible() or not control.is_enabled():continue
                            if selector=='select':
                                options=control.locator('option:not([disabled])')
                                if options.count()<2:continue
                                control.select_option(value=options.nth(1).get_attribute('value') or options.nth(1).inner_text())
                                label='切换下拉选项（样本操作）'
                            else:control.fill('测试');label='输入搜索样本「测试」'
                            settle();capture(label);operations.append({'page':target,'action':label,'result':'已操作并记录状态，测试样本不代表需求规则'})
                        except Exception:pending.append('表单样本操作未完成：'+selector)
                page.goto(target,wait_until='domcontentloaded',timeout=15000);settle()
                candidates=page.locator('button,[role="tab"],summary,[role="button"]')
                actions=[]
                for i in range(min(candidates.count(),60)):
                    c=candidates.nth(i)
                    try:
                        label=(c.inner_text() or c.get_attribute('aria-label') or '').strip()[:100]
                        if label and c.is_visible() and c.is_enabled():actions.append((i,label))
                    except Exception:pass
                for i,label in actions:
                    if len(captures)>=MAX_STATES or time.monotonic()-started>200:break
                    # Only UI exploration. Mutating requests are also blocked at the network boundary.
                    if any(x in label.lower() for x in ('删除','保存','提交','支付','购买','发送','发布','清空','重置','退出登录','上传','下载','delete','save','submit','purchase','send','publish','logout')):
                        pending.append('未执行可能写入/外发的操作：'+label);continue
                    try:
                        page.goto(target,wait_until='domcontentloaded',timeout=15000);settle()
                        c=page.locator('button,[role="tab"],summary,[role="button"]').nth(i)
                        if (c.inner_text() or c.get_attribute('aria-label') or '').strip()[:100]!=label:continue
                        c.click();settle()
                        if not allowed(page.url):pending.append('操作跳转到范围外：'+label);continue
                        changed=capture('点击「'+label+'」')
                        operations.append({'page':target,'action':label,'result':'可见内容变化，已留证' if changed else '未记录新的可见状态，不能据此认定按钮无效'})
                        if changed:
                            for step in range(2):
                                if len(captures)>=MAX_STATES:break
                                next_button=page.get_by_role('button',name=__import__('re').compile(r'^(下一步|继续|查看详情|返回列表)$')).first
                                if not next_button.count() or not next_button.is_visible():break
                                next_label=next_button.inner_text().strip();next_button.click();settle()
                                if not allowed(page.url):pending.append('后续流程跳转到范围外');break
                                capture('后续步骤：'+next_label)
                                operations.append({'page':target,'action':label+' → '+next_label,'result':'已尝试后续流程并留存可见状态'})
                    except Exception:pending.append('操作未完成：'+label)
                # Read lower viewport; never claim one screenshot covers a long page.
                if len(captures)<MAX_STATES:
                    try:
                        page.goto(target,wait_until='domcontentloaded',timeout=15000);settle()
                        height=page.locator('body').evaluate('(e)=>e.scrollHeight')
                        if height>1000:
                            page.evaluate('window.scrollTo(0, document.body.scrollHeight)')
                            # Same text, a distinct visual evidence.
                            seen.discard(hashlib.sha256((page.url+page.locator('body').inner_text()).encode()).hexdigest())
                            capture('滚动查看页面底部')
                            if height>1800:pending.append(target+' 长页面中间区域未逐屏截图')
                    except Exception:pass
            if queue or len(captures)>=MAX_STATES:pending.append('达到本次12个状态/200秒检查上限；剩余页面或操作未穷尽，不代表全部覆盖')
            if blocks:pending.append('部分网络请求因域名/写入限制被阻止，相关依赖状态待核验')
            if page.frames and len(page.frames)>1:pending.append('嵌入iframe内部交互未遍历')
            if not captures:raise ValueError('未取得可用页面证据，拒绝评分')
            return {'entry':url,'captures':captures,'operations':operations,'pending':list(dict.fromkeys(pending)),'blocked':blocks,'errors':errors,'limits':{'states':MAX_STATES,'seconds':200},'elapsed':round(time.monotonic()-started,1)}
        finally:context.close();browser.close()
