# 赴星之约 · Starward

玩家可以使用 [正式站](https://starward.sitkin.top/) 或 [.cn 入口](https://starward.sitkin.cn/)。两个域名提供同一份静态内容，保留访问时的域名。[玩家网页版](https://sitkin.top/questions/) 独立运行。

## 本地开发与验证

使用 Node.js 24 和 pnpm 10.28.2。在仓库根目录运行下面的命令。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
pnpm check:dist
pnpm preview
```

预览默认位于 `http://127.0.0.1:4173`。编辑页面时可用 `pnpm dev`。首页与 NFC 页均由 Vite 在构建时将 React 组件渲染为 HTML。上线只需 OpenResty，无需运行 Node 服务。页面使用本地品牌资源、系统字体、极光玻璃 v2 的深浅色与圆角，并遵循系统减少动画设置。

| 路径 | 源文件和用途 |
| --- | --- |
| `/` | `index.html`、`src/pages.tsx`、`src/home.css`。品牌简介、鸿蒙应用与玩家 Web 入口 |
| `/nfc/invite`、`/nfc/invite/` | `nfc/invite/index.html`、`src/pages.tsx`、`src/invite.css`。独立邀请文档，样式与星标内嵌 |
| `/invite`、`/invite/` | `invite/index.html`、`src/cards/`。本地打包的 React 客户端按邀请参数绘制定制邀请函 |
| `/.well-known/applinking.json` | `public/.well-known/applinking.json`。鸿蒙域名关联文件 |
| `src/theme.css`、`public/brand/` | 共享主题与 Starward 正式品牌素材 |
| `.github/workflows/deploy.yml`、`deploy/` | 自动发布、1Panel 站点规则、受限 SSH 发布端 |

### 接入华为应用市场

线上下载地址在仓库 **Settings → Secrets and variables → Actions → Variables** 设置。修改后，通过 **Actions → Build and deploy Starward → Run workflow → main** 重新构建并发布。

本地第一次配置时，将 `.env.example` 复制为 `.env.local`，在副本中填写地址。`.env.example` 仅列出配置示例。编辑 `.env.local` 后，开发模式重启 `pnpm dev`，预览模式先运行 `pnpm build`。

| 配置 | 首页与 NFC 页的鸿蒙按钮 |
| --- | --- |
| 两个变量均留空 | 显示“鸿蒙版 · 邀请测试中”，玩家网页版照常开放 |
| 仅设置 `VITE_INVITE_TEST_URL` | 显示“参加鸿蒙邀请测试”，打开开发者中心生成、适合对外分享的 AppGallery 邀请链接。测试资格和有效期由华为管理 |
| 设置 `VITE_APPGALLERY_URL` | 显示“安装或打开鸿蒙 App”，优先使用正式应用详情地址 |

两个地址均接受华为应用市场域名的 HTTPS 链接。按钮只打开配置好的地址，包括华为为该链接生成的固定参数。[华为邀请测试说明](https://developer.huawei.com/consumer/cn/doc/App/agc-help-appgallery-invite-testuser-0000002292624413/)

### 定制邀请函

三款主题均跟随系统深浅色与减少动态效果设置。邀请函底部的安装入口与首页、NFC 页共用下载地址。仅填写邀请测试链接时，玩家可从任一主题参加华为邀请测试。两个地址均留空时显示「鸿蒙版 · 邀请测试中」。

短链使用 `/invite?id=demo_01`。`id` 须匹配 `^[A-Za-z0-9_-]{6,32}$`，合规短码通过 `GET /api/questions/v1/invitations/<code>` 读取邀请。主题、文案、账号及任务 ID 取自 API 响应。页面 URL 中的 `initialPassword` 只参与本地主按钮链接的拼接，须通过下表的 v1 校验，且响应须包含有效账号。读取请求省略 Cookie 等凭据和来源地址，并禁用浏览器缓存。

API 默认使用 `https://api.sitkin.top`。在 `.env.local` 或构建环境中设置 `VITE_API_ORIGIN` 可覆盖。构建接受使用域名或 IPv4 地址的 HTTPS origin，端口和末尾的 `/` 可省略。CSP 将邀请函的生产数据连接限制在该 origin。跨源读取需由 API 的 CORS 策略允许邀请页来源。

URL 省略 `id` 时，页面直接使用下表参数，零 API 请求。本地示例为 `/invite?theme=letter&to=林晚星&meta=赴星之约%20·%202026.12.24`。

| 可选参数 | 含义与缺省行为 |
| --- | --- |
| `theme` | `aurora` 星穹极光（默认）、`letter` 星笺信封、`frost` 晨雾冰晶。未知值回退到极光 |
| `to` | 称呼，最多 32 个字符。省略时隐藏 |
| `title` | 主标题，最多 40 个字符。省略时使用主题标题 |
| `note` | 寄语，最多 160 个字符。用 `%0A` 分段，省略时使用主题寄语 |
| `meta` | 时间、地点或落款，最多 48 个字符。省略时隐藏，星笺主题靠右落款 |
| `cta` | 主按钮文案，最多 18 个字符。省略时使用主题文案 |
| `account` | v1 登录账号。先检查控制字符，再去除首尾空白并转小写，结果须匹配 `^[a-z0-9][a-z0-9._-]{2,31}$` |
| `initialPassword` | 仅随有效账号传递。10～71 个 UTF-16 代码单元且 UTF-8 最多 72 字节，拒绝 C0、DEL、C1 和孤立代理项 |
| `assignmentId` | 区分大小写的任务 ID，须匹配 `^[A-Za-z0-9_-]{1,100}$` |

展示字段按 Unicode 码点截断，由 React 渲染为纯文本。控制字符（寄语换行除外）、双向文本控制符、错误编码或重复参数使对应字段回退。含传入账号或临时密码的自定义文案同样回退。主按钮指向当前域名的 `/nfc/invite?v=1`，仅附加有效的 NFC 字段。生成邀请链接时，对每个 NFC 参数值使用一次 `encodeURIComponent`，空格为 `%20`，加号为 `%2B`。

添加主题时，在 `src/cards/themes/` 编写组件、日夜样式及默认文案，再将主题加入 `src/cards/registry.ts`。解析器与页面入口通过同一注册表选择主题。

### 鸿蒙 App Linking

`com.sitkin.starward` 的正式 APP ID 为 `6917622040781575732`，来自正式发行签名 Profile。两站共用 `public/.well-known/applinking.json`。NFC 卡写入 `https://starward.sitkin.top/nfc/invite` 或 `https://starward.sitkin.cn/nfc/invite`，与应用声明的精确路径一致。带末尾斜杠的网页入口也能显示安装说明。

在华为开发者中心选择「赴星之约」，进入「推广运营 → 增长运营 → App Linking → 应用链接」，分别发布两个 HTTPS 域名并查看关联应用。真机验收需安装包含这两条域名声明的应用版本，通过系统 NFC 碰卡分别验证。[华为 App Linking 指南](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/app-linking-startupapp)

### 邀请页隐私验收

在本地预览打开 `/nfc/invite?v=1`。网络面板应只出现该 HTML 文档，响应为 200，无跳转。首页与 NFC 页的构建产物均为零 JavaScript。定制邀请函从同源加载脚本和样式，只在短链模式向配置的 API origin 读取邀请。通过浏览器拦截模拟短链响应时，可在请求 URL、标头和正文中核对没有临时密码。临时密码仅用于主按钮的目标地址。应用市场链接使用固定地址、`noreferrer` 与 `no-referrer`。两个邀请入口均关闭 OpenResty 访问日志，响应使用 `no-referrer`、`no-store` 与 `noindex, nofollow`。

`pnpm check:dist` 在回环地址临时启动生产预览，核对本地产物、响应正文、响应头和两种邀请路径。公网校验 `pnpm check:live` 由 CI 发布后运行，本地仅在明确需要时执行。

保持 `pnpm preview` 运行，用装有 Playwright、Chromium 和 Pillow 的 Python 环境执行 `python3 tests/capture-invites.py artifacts/validation/custom-invite-20261203`，可复验四种视口的布局、文字对比度与隐私行为，并重拍 12 张手机及桌面截图。

## GitHub Actions 与服务器

推送到 `main` 或手动选择 `main` 会依次运行锁文件安装、邀请函单测、类型检查、构建、产物校验和 SCP 发布。工作流递归传输整个 `dist` 目录并剥去首层目录，包含隐藏目录 `.well-known`。发布后，`pnpm check:live` 从 GitHub 运行器校验两个公网域名的 TLS、邀请隐私头、明文定制邀请 403，以及响应正文与本次构建逐字节一致。仓库 Actions Secrets 如下。

| Secret | 作用 |
| --- | --- |
| `HOST` | 接收发布的 ECS 主机 |
| `USERNAME` | 新站专用 SSH 用户 `starward_deploy` |
| `SSH_KEY` | 仅供本仓库 Actions 使用的专用 Ed25519 私钥 |
| `SERVER_PATH` | `/opt/1panel/apps/openresty/openresty/www/sites/starward.sitkin.top/publish/current` |

SSH 主机指纹固定在工作流中，更换 ECS 主机密钥时从阿里云控制台核对新指纹，再更新工作流。发布账户只接受固定路径及锁定版本 scp-action 的上传操作。它把文件解入新目录，检查首页、两种邀请页与关联 JSON 后原子切换 `current`。每次保留当前与上一版，清理更早版本。缺少入口或解包失败时，原版本继续服务。上一版带哈希的 CSS 等资源也有回退路径。两站共用发布目录。常规回滚可在 GitHub 对应用变更执行 revert 并推送到 `main`。

首次上线定制邀请函前，由服务器管理员同步两站使用的 `deploy/openresty-starward.conf` 和受限发布程序 `deploy/publish.py`，执行 `openresty -t` 通过后重载 OpenResty。常规静态产物发布仅更新 `dist`。

### 在 1Panel 重建

1. 建立 `starward.sitkin.top` 和 `starward.sitkin.cn` 两个静态网站，代号分别用完整域名。确认两个 DNS 名称都解析到该 ECS，`.cn` 可用指向 `starward.sitkin.top` 的独立 CNAME。
2. 两个站各自启用 HTTPS，分别绑定 `*.sitkin.top` 和 `*.sitkin.cn` 的自动续签证书。HTTP 选项选择“HTTP可直接访问”，由站点规则将普通网页升级到 HTTPS，明文邀请请求直接返回 403。
3. ECS 管理员在服务器上准备本仓库的 `deploy/` 和新生成的**公钥**，运行 `bash deploy/provision.sh /path/to/publishkey.pub`。脚本只配置这两个站点和专用账户，先备份站点配置，静态规则经 `openresty -t` 校验后重载。备份路径在命令输出中。部署身份不需要 root、sudo 或面板凭据。
4. 手工维护配置时，将 `deploy/openresty-starward.conf` 作为两个站点各自的 `server {}` 片段，替换原站点根目录及已有的 `location /`。保留面板的证书与 ACME challenge 配置，移除默认 `error_page 404 /404.html` 和携带 `$request_uri` 的 497 重定向。安装脚本已执行这些步骤。
5. 在 GitHub 写入四项 Secrets 后运行工作流。分别检查两域名的首页、邀请页与关联 JSON。邀请页应有 `Referrer-Policy: no-referrer`、`Cache-Control: no-store`、`X-Robots-Tag: noindex, nofollow`。域名关联文件应直返 200 和 `application/json`。

```sh
curl -I https://starward.sitkin.top/nfc/invite
curl -I https://starward.sitkin.cn/nfc/invite/
curl -i https://starward.sitkin.top/.well-known/applinking.json
curl -i https://starward.sitkin.cn/.well-known/applinking.json
```
