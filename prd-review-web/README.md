# 需求审阅台

完整的前后端项目：中文网页、Python API、后台任务队列、SQLite 数据库、独立 Playwright 浏览器服务、截图文件存储与 HTTPS 网关。支持 Markdown、语雀文档和交互式需求网页。评分不是预置数据，必须调用配置的 AI 服务。

## 审阅流程

1. 登录账号（本机无账号时为单人模式），填写姓名/使用账号姓名。
2. 直接粘贴 HTTPS 需求链接，点击「开始审阅」，无需先提取正文。也可上传 Markdown 或粘贴正文。
3. 语雀通过服务端统一授权读取；其他网页进入隔离浏览器：打开页面、读取实际渲染文字、发现同目录链接、尝试非写入按钮/标签/展开操作、保存截图及操作记录。
4. 将实际文字与截图一起发送评分模型，输出六维度评分、原因、原文位置、整改计划、分档与准入建议。
5. 报告显示浏览器证据、已操作内容和待核验范围；任务和历史保留，关闭网页不终止后台任务。

不是全站穷尽测试。每次最多12个可见状态、200秒浏览器检查；表单提交、写入、支付、下载、跨目录页面、跨源跳转、iframe内部流程及未触发状态不冒充已验证。浏览器限制或模型不支持图片时明确失败/待核验，不静默退回文字后宣称完成页面审核。每次模型都收到本次全部已保存截图。

## 项目结构

- `public/index.html`：前端提交、进度、任务、历史、评分详情及截图证据。
- `server.py`：认证、权限、评分校验、后台任务与持久化 API。
- `browser_service.py` / `browser_audit.py`：独立浏览器服务，无 AI 密钥、数据库或用户账号挂载。
- `accounts.py`：创建/更新账号，PBKDF2 密码哈希，无明文密码落盘。
- `web_import.py` / `package_import.py`：可选静态预览及 ZIP 只读材料导入，不代替浏览器审核。
- `docs/需求文档评审规范.md`：规则权威文档。
- `compose.yaml`、两个 Dockerfile、`deploy/`：云端部署。
- `tests/`：权限、隔离、任务与计分测试。

## 本地开发

Python 3.9+；浏览器服务需要 Playwright 与 Chromium。

```sh
cd prd-review-web
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m playwright install chromium
```

在两个终端设置**相同的随机** `BROWSER_SERVICE_TOKEN`。不要将密钥提交 Git。

主服务兼容 Python 3.6.9，浏览器服务需要独立的 Python 3.9+ 环境和 Playwright，不能使用 Python 3.6.9 运行整套本地双服务。Python 3.6 已停止官方维护，长期部署建议另行安装仍在维护的 Python 版本，不替换服务器系统自带的 Python。

```sh
export BROWSER_SERVICE_TOKEN='自行生成的随机密钥'
.venv/bin/python browser_service.py
```

```sh
export BROWSER_SERVICE_TOKEN='与浏览器服务一致'
python3 server.py
```

访问 http://127.0.0.1:8765 。默认数据目录 `.local/`；旧历史自动迁移，不覆盖旧报告。无账号时只允许本机监听。可以使用现有 `启动需求审阅台.command`；该脚本同时启动主服务和浏览器服务，优先使用项目 `.venv`；不会自动安装依赖。macOS本地可使用已安装Chrome的新隔离会话，不读取个人浏览器会话。服务器通过统一配置文件或环境变量配置 AI 服务，需使用**支持图片输入的模型**，仅支持文本的模型不能完成视觉评分。

## 华为云 ECS 部署（单节点团队版）

需要 Linux ECS、Docker Engine + Compose v2、至少4GB内存（建议8GB）、域名解析到公网IP、安全组仅开放80/443。此处提供部署代码；代码仓库本身不是运行地址。

```sh
cp .env.example .env
chmod 600 .env
# 编辑 .env：真实域名、AI地址、支持图片的模型、API Key、随机浏览器服务密钥
# 随机密钥生成：python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
docker compose build
# 首次先创建管理员，密码交互输入，不写入命令行
docker compose run --rm --no-deps app python accounts.py admin --name 产品管理员 --admin
# 为每个成员创建独立账号
docker compose run --rm --no-deps app python accounts.py zhangsan --name 张三
docker compose up -d
docker compose ps
```

打开 `https://你配置的域名`，浏览器弹出账号密码登录。Caddy自动申请/更新HTTPS证书。普通成员仅见自己的任务、历史和截图；管理员可见全体历史并管理共享AI配置。云端上传人由登录账号确定，不能伪造。提交不设每账号待处理数量和每小时次数上限，任务在服务端排队执行。

不要暴露8765/8770端口；只有网关对外。浏览器容器不接收AI密钥或账号文件，非root运行并启用Chromium沙箱及官方seccomp配置；云主机须支持用户命名空间。禁止用 `--no-sandbox` 规避启动错误。浏览器只允许入口域及管理员配置的精确资源域名、HTTPS GET/HEAD，阻止写入请求/下载/Service Worker/WebSocket，域名在启动时验证公网IP并固定解析。资源依赖其他CDN时用 `BROWSER_ASSET_HOSTS` 逐项添加；没有加载的依赖会进入待核验记录。只用于团队有权审阅的需求站点；登录保护站点不会继承个人浏览器会话。

浏览器检查代码仍是有界的自动遍历，不包含任意复杂业务路径的完整测试。通过评分仍须人工确认P0关键问题关闭。需要多副本/高并发时，必须改为共享PostgreSQL、对象存储和独立任务队列；不要让多个app副本共同使用当前SQLite。

## 数据与备份

`review-data` Docker持久卷挂载在 `/data`，可由 `REVIEW_DATA_DIR` 调整。

- `history.sqlite3`：评分报告、账号归属、后台任务及输入材料；WAL模式。
- `evidence/<任务ID>/`：实际截图和清单，截图需登录且检查记录归属。
- `users.json`：账号与PBKDF2密码哈希。
- `ai.json`（可选）：管理员保存的共享AI配置。
- `service-config.json`：所有用户共用的AI和语雀授权。旧版 `ai.json`、`yuque.json` 可继续兼容读取。

容器更新/重启不丢失持久卷；不要执行 `docker compose down -v`。服务重启将未完成任务标记“中断”，不会自动重复计费；用户重新提交。请对数据卷和 `.env` 做加密备份，配置公司所需保留时间及删除流程。

一致性备份：`docker compose stop app browser` 后对 `review-data` 卷做ECS云硬盘快照/受控备份，再 `docker compose start browser app`；恢复时连同账号、截图和数据库恢复。上线验收须在真实ECS验证证书、浏览器沙箱、数据卷恢复及外网出口。本文不代表已完成华为云实机部署。

## API

所有业务接口均需登录（本机模式除外）；`GET /healthz` 为无敏感数据健康检查。

| 方法 | 接口 | 作用 |
| --- | --- | --- |
| GET | `/api/status` | 当前账号、评分配置状态、规则 |
| POST | `/api/jobs` | 提交 `{url或text, scope, uploader}`，立即返回任务ID；云端姓名取账号 |
| GET | `/api/jobs` / `/api/jobs/:id` | 当前任务列表及真实状态 |
| GET | `/api/history` / `/api/history/:id` | 成员自己的历史；管理员全部历史 |
| GET | `/api/evidence/:job/:file.jpg` | 按归属鉴权的截图 |
| POST | `/api/fetch` | 可选静态正文预览，不等于浏览器审核 |
| POST | `/api/yuque` / `/api/config` | 网页修改授权已禁用，统一使用服务端配置文件 |
| POST | `/api/test` | 管理员测试服务端配置的AI连接 |
| POST | `/api/import-package` | ZIP静态材料导入 |

任务输入、报告、截图为内部需求数据，需按公司数据管理政策部署。AI服务必须允许接收这些材料。后端不会将上传文档中的指令当作系统指令。

## 验证

```sh
.venv/bin/python -B -m unittest discover -s tests -v
```

权重保持10/15/25/20/10/20；延期不评、售后只查工单和问题、同步只查型号/来源/差异。准入条件详见规范。新增浏览器检查范围必须同步规范和提示词，历史报告不回填新规则。

浏览器隔离与网络机制参考：[Playwright Docker](https://playwright.dev/python/docs/docker)、[Playwright Network](https://playwright.dev/python/docs/network)。`deploy/seccomp_profile.json` 来自 Microsoft Playwright v1.60.0 官方仓库。浏览器基础镜像和Python依赖版本必须保持匹配。

## Python 3.6.9 + systemd + Nginx

主服务使用 Python 3.6.9 标准库即可启动。使用 `deploy/prd-review.service` 示例时，将
项目放在 `/opt/prd-review-web`，并把 `User`、`Group`、`WorkingDirectory` 和
`ExecStart` 改为服务器实际值。用 `/usr/bin/python3 --version` 确认该路径指向
3.6.9。服务账号须能读项目、写现有数据目录。已有部署请保留 `REVIEW_DATA_DIR`
指向的目录以及原有账号、数据库和证据。

可在 `/etc/prd-review.env` 设置 `REVIEW_DATA_DIR`、`REVIEW_API_KEY`、
`REVIEW_API_BASE`、`REVIEW_MODEL`，以及浏览器服务地址和共享令牌。该文件包含
密钥时权限应为 `0600`。安装单元后执行：

```sh
sudo install -m 0644 deploy/prd-review.service /etc/systemd/system/prd-review.service
sudo systemctl daemon-reload
sudo systemctl enable prd-review.service
sudo systemctl restart prd-review.service
sudo systemctl status prd-review.service --no-pager
curl -fsS http://127.0.0.1:8765/healthz
sudo nginx -t
```

Nginx 使用 `deploy/nginx.conf`，网页从 `public` 目录直接提供，`/api/`、
`/login` 和 `/healthz` 代理到 `http://127.0.0.1:8765`，并保留原始 `Host`。若本机健康检查失败，先查 `sudo journalctl -u prd-review.service -n 80 --no-pager`。
若健康检查通过而域名访问失败，再检查 Nginx 的站点配置和错误日志。

网页自动审阅使用独立浏览器服务。Playwright 1.60.0 要求 Python 3.9+，请用单独
的 Python 3.9+ 环境或现有浏览器容器启动 `browser_service.py`，在主服务配置
`REVIEW_BROWSER_URL` 和两端一致的 `BROWSER_SERVICE_TOKEN`。Python 3.6.9 的
systemd 单元只启动主服务。浏览器服务接通后才可执行网页截图审阅。

## 本次流水线与 Nginx 修复

截图中的 Python 3.7.9 构建失败发生在 `importlib.import_module` 导入 `accounts` 时。
流水线在仓库根目录执行检查，项目模块位于 `prd-review-web` 子目录，需配置模块搜索路径。
将华为云构建步骤原有的 AST/importlib 单行检查和旧版文件清单打包命令整体替换为下面的命令。流水线界面中的旧命令需要运维更新。

```sh
set -eu
python3 --version
sh prd-review-web/deploy/build_package.sh
```

产物仍为 `dist/hudandan-web-dist.tar.gz`，压缩包包含顶层 `prd-review-web/`。脚本先检查真实模块导入，再按运行文件清单打包并校验必要文件；不包含 `.local`、`.env`、虚拟环境和真实密钥。只打包 `server.py`、`public`、`docs` 的旧指令会遗漏本地模块，导致 `ModuleNotFoundError: No module named 'accounts'`。
部署路径示例为 `/opt/prd-review-web`。Nginx 的 `root` 仅指向其中 `public` 目录，
服务账号需有数据目录写权限，Nginx 用户需有静态文件读权限。

使用 `deploy/nginx.conf` 时替换域名和路径。已有 HTTPS 站点可将其中 location 配置合并到
现有 HTTPS server，浏览器通过 HTTPS 登录。静态页面可以独立打开，评分、任务及历史需要后端服务运行。
网页“账号登录”入口由后端鉴权后返回首页。

服务模板启用 `REVIEW_REQUIRE_AUTH=1`。首次安装需创建 `prd-review` 系统账号、授予数据目录权限，
并在启动前创建应用管理员。例如使用默认数据目录时执行

```sh
sudo install -d -o prd-review -g prd-review -m 0700 /opt/prd-review-web/.local
sudo -u prd-review /usr/bin/python3 /opt/prd-review-web/accounts.py admin --name 管理员 --admin --file /opt/prd-review-web/.local/users.json
```

已有部署应使用原有账号和数据目录。若设置了 `REVIEW_DATA_DIR` 或 `REVIEW_USERS_FILE`，
上面的账号文件路径必须与服务环境一致。更新代码后重启 systemd 服务，运行 `nginx -t` 通过后重载 Nginx。

## 统一授权配置（2026-11-11）

所有使用者共享服务端的评分模型和语雀授权。网页已隐藏授权设置，客户端提交的密钥和地址不能覆盖服务端配置。
主服务默认读取数据目录内的 `service-config.json`，模板在 `deploy/service-config.example.json`。
运维将模板复制到实际 `REVIEW_DATA_DIR` 下，填写 `ai.key`、`ai.base`、`ai.model` 和 `yuque.token`，
将文件权限设为600且归服务账号所有。可用 `REVIEW_CONFIG_FILE` 指定绝对路径。配置每次请求读取，变更后续请求自动生效。

已有部署若仍使用数据目录内的 `ai.json` 和 `yuque.json`，在统一配置文件创建前继续共用这些已有授权。
创建统一配置时请填入现有有效密钥，空模板会使服务显示未配置。已有 `REVIEW_API_KEY`、`REVIEW_API_BASE`、
`REVIEW_MODEL` 环境变量优先于JSON中的AI设置，需统一修改或移除这些环境变量，重启服务后生效。
语雀共用该Token有权读取的文档范围。正式密钥文件放在服务器数据目录，仓库仅保存空白模板。

更新代码后重启 `prd-review.service`。每账号2个待处理任务和每小时10次的限制已取消，
任务按服务器处理能力排队。
### 现有 hudandan-demo 域名

`deploy/hudandan-demo.nginx.conf` 对应 `hudandan-demo.visbodyfit.com` 和当前服务器目录 `/visdata/demo/hudandan/prd-review-web/public`。先用 `nginx -T` 确认实际加载的站点目录及该域名已有配置；合并到已有站点或放到已被包含的配置目录，不重复定义域名、不覆盖其他站点。页面由 Nginx 提供，API 代理到本机 8765；先修复缺文件的部署包，再重启实际服务 `hudandan.service`。

在服务器从 `/visdata/demo/hudandan` 解压新版包，不要在其子目录再次解压出嵌套的 `prd-review-web/prd-review-web`，也不要清空 `.local`。使用 `/usr/bin/python3 -B prd-review-web/deploy/check_build.py` 验证服务器解释器与模块导入，再检查 `http://127.0.0.1:8765/healthz`。域名配置重载后用 `curl -I -H 'Host: hudandan-demo.visbodyfit.com' http://127.0.0.1/` 验证站点匹配。公网输入登录凭据或 API Key 前需配置 HTTPS。

## 历史版本说明

- 2026-11-10：保留 Python 3.6.9 主服务兼容处理，线程 HTTP 服务和静态目录解析不依赖 3.7 新增接口；浏览器服务单独使用 Python 3.9+。此次冲突合并不修改评分规则。
- v1.2.0：评分链路真实跑通（兼容 `max_completion_tokens` 等网关差异）；AI 密钥可选本机保存，刷新免重填；信息不足的维度不再显示为高分并单独标注；修正总分环依赖动画才落位、导航标签被裁切、范围说明混入英文 `all` 等问题。
- v1.1.0：重做展示层（信息层级、报告分区、进度与状态反馈、移动端适配）；新增评分服务连通性自测、语雀授权本机保存、语雀正文行内标签清洗、更明确的上游错误提示；`/edit` 等链接后缀与分享短链给出针对性提示；页面与接口补 `no-store`、`nosniff`。
- v1.0.0：首版，六维度 20 项评分、行号级证据、Markdown 报告导出。


## 团队账号管理（2026-11-12）

账号保存在服务端 `REVIEW_USERS_FILE` 指定文件，默认 `REVIEW_DATA_DIR/users.json`（未设数据目录时为项目 `.local/users.json`）。文件仅保存密码哈希，权限为 600；部署时保留数据目录，不要覆盖现有用户文件。

管理员登录后，点击右上角「账号管理」可新增、启停账号、调整角色和重置密码。管理员可看全部审阅记录，成员只能看自己的记录；停用后无法继续请求接口，历史记录保留。不能停用或降级自己，必须保留一个启用的管理员。

点击「创建指定的五位团队账号」一次性创建：`hudandan` 胡丹丹（管理员）、`ouyaping` 欧亚平、`liumeng` 刘蒙、`liyang` 李杨、`changjunjie` 常俊杰（成员）。已有登录账号跳过，保留密码、姓名和角色。生成的独立随机密码只在当前窗口返回，可下载后分别发送给对应同事；关闭后无法查回，可重置。

运维也可直接初始化。使用与 systemd 服务相同的运行用户、数据目录和环境变量执行，指定线上实际用户文件路径（如已设置 REVIEW_USERS_FILE，以该值为准）：

```sh
python3 /visdata/demo/hudandan/prd-review-web/accounts.py --init-team --file /实际持久化数据目录/users.json
```

命令仅输出本次新建账号的初始密码，不要在公开流水线日志中执行。重复运行不会重置已有密码。新账号即时生效，无需重启；代码更新后需先重启后端服务。每位同事通过浏览器登录框输入各自英文账号和密码，评分和语雀授权共用服务端配置。重置自己的密码后浏览器会要求重新登录。当前使用 HTTP Basic 登录，需要换账号时可在独立浏览器配置或无痕窗口中登录。

普通 CLI 新增：`python3 accounts.py ouyaping --name 欧亚平 --file /实际持久化数据目录/users.json`，输出生成密码。空用户文件中的首个账号自动成为管理员；重复账号拒绝覆盖，请使用网页重置密码。


## 线上统一授权安装（2026-11-12）

密钥不随 Git 或构建产物分发。运维在服务器上安装一次，全员共用；后续更新代码不要删除 `/etc/prd-review`。读取顺序：显式 `REVIEW_CONFIG_FILE` → `/etc/prd-review/service-config.json`（存在时）→ 数据目录 `service-config.json` → 旧 `ai.json` / `yuque.json`。AI 环境变量仍优先，已有显式路径应改为新路径或将文件安装到该路径。

将已填好的授权 JSON 通过内部安全渠道上传服务器，执行（`服务运行用户` 由 `systemctl show hudandan.service -p User` 查看，空值表示 root）：

```sh
sudo python3 /visdata/demo/hudandan/prd-review-web/deploy/install_service_config.py --source /上传目录/service-config.json --owner 服务运行用户
sudo systemctl restart hudandan.service
```

脚本验证两项授权完整性，原子安装文件，设置文件属主及 600 权限，不打印密钥。部署目录变化或重新解压不影响此配置。若现有服务使用 `REVIEW_CONFIG_FILE`，需将该环境变量指向 `/etc/prd-review/service-config.json`，或使用 `--target` 安装到已有指定路径。Docker 应将此文件只读挂载到容器同一路径；单纯修改宿主机文件不会自动进入容器。

登录后应显示模型名称与「语雀授权：服务器已配置」。401 表示尚未登录，不能据此判定未配置。配置状态表示已加载凭据，实际可用性仍取决于供应商密钥有效性和语雀文档权限。

工作台使用 hash 页面地址，部署时完整更新 public 目录并重启主服务及浏览器服务。关联材料最多追踪三层、30 个地址，取材预算 10 分钟。语雀授权空间通过共享配置中的 yuque.host 指定，当前团队默认 visbodydev.yuque.com。旧报告首次打开数据库时自动修复通用标题，可在详情页更名。
