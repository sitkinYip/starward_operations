# 赴星之约 · Starward

玩家可以使用 [正式站](https://starward.sitkin.top/) 或 [.cn 入口](https://starward.sitkin.cn/)。两个域名提供同一份静态内容，保留访问时的域名。[玩家网页版](https://sitkin.top/questions/) 独立运行。

## 本地开发与验证

使用 Node.js 24 和 pnpm 10.28.2。在仓库根目录运行下面的命令。

```sh
pnpm install --frozen-lockfile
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
| `/.well-known/applinking.json` | `public/.well-known/applinking.json`。鸿蒙域名关联文件 |
| `src/theme.css`、`public/brand/` | 共享主题与 Starward 正式品牌素材 |
| `.github/workflows/deploy.yml`、`deploy/` | 自动发布、1Panel 站点规则、受限 SSH 发布端 |

### 接入华为应用市场

取得正式应用详情地址后，在仓库 **Settings → Secrets and variables → Actions → Variables** 添加 `VITE_APPGALLERY_URL`，再执行 **Actions → Build and deploy Starward → Run workflow → main**。本地可复制 `.env.example` 为 `.env.local` 后填写。构建只接受华为应用市场域名的 HTTPS 详情地址。留空时，首页和邀请页都显示“鸿蒙版 · 邀请测试中”。玩家网页版可照常使用。

把 `public/.well-known/applinking.json` 内的 `REPLACE_WITH_REAL_HARMONYOS_APP_ID` 替换为开发者后台的真实 **APP ID**。`com.sitkin.starward` 是包名。原生应用还须按正式签名配置声明相应域名和邀请路径，两个域名分别做真机关联与碰卡验收。[华为 App Linking 指南](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/app-linking-startupapp)

### 邀请页隐私验收

在本地预览打开 `/nfc/invite?v=1&account=demo&initialPassword=secret`。浏览器网络面板应只出现该 HTML 文档，响应为 200，无跳转。界面只展示邀请指引。生产邀请页没有 JavaScript、外部子资源、登录接口或存储写入。配置应用市场地址后，只有主动点击按钮才访问构建时的固定地址，链接同时设置 `noreferrer` 与 `no-referrer`。测试使用样例参数。初始导航的 URL 会随请求到达站点，邀请路径在 OpenResty 关闭访问日志。

## GitHub Actions 与服务器

推送到 `main` 或手动选择 `main` 会依次运行锁文件安装、类型检查、构建、三项产物校验和 SCP 发布。工作流递归传输整个 `dist` 目录并剥去首层目录，包含隐藏目录 `.well-known`。发布后，`pnpm check:live` 从 GitHub 运行器校验两个公网域名的 TLS、响应头以及响应正文与本次构建逐字节一致。仓库 Actions Secrets 如下。

| Secret | 作用 |
| --- | --- |
| `HOST` | 接收发布的 ECS 主机 |
| `USERNAME` | 新站专用 SSH 用户 `starward_deploy` |
| `SSH_KEY` | 仅供本仓库 Actions 使用的专用 Ed25519 私钥 |
| `SERVER_PATH` | `/opt/1panel/apps/openresty/openresty/www/sites/starward.sitkin.top/publish/current` |

SSH 主机指纹固定在工作流中，更换 ECS 主机密钥时从阿里云控制台核对新指纹，再更新工作流。发布账户只接受固定路径及锁定版本 scp-action 的上传操作。它把文件解入新目录，检查三个入口后原子切换 `current`。每次保留当前与上一版，清理更早版本。缺少入口或解包失败时，原版本继续服务。上一版带哈希的 CSS 等资源也有回退路径。两站共用发布目录。常规回滚可在 GitHub 对应用变更执行 revert 并推送到 `main`。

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
