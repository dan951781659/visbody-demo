# hudandan

## Visbody APP 需求评审台

下载或克隆本仓库的 `Visbody-APP-v2.0.0` 分支并完整解压。进入 [Visbody-APP-V8.7-需求与评审台](Visbody-APP-V8.7-需求与评审台/README.md)，Windows 双击 **启动评审台.cmd**，macOS 或 Linux 在此目录运行 `python3 start_review.py`。需 Python 3.6.9 或更高版本。

浏览器会自动打开本机评审台。保留运行窗口。进入「训练」后可在 APP、后台管理和教练端之间切换。CodeHub 文件页显示 HTML 源码。完整交互需要通过启动脚本或 HTTP 静态站点打开。原型使用 Mock 数据，已附带 Flutter Web 预览。

## 需求审阅服务

[prd-review-web](prd-review-web/README.md) 为独立的需求审阅服务，原有服务代码与 dist 交付包保持独立。仅查看 Visbody APP 评审台无需启动该服务。
