# Rongon 博客 · 微信小程序

把 [Rongon 博客](https://www.nognor.com) 的内容用 **uni-app（Vue 3 + TypeScript + Vite 5）** 做成原生微信小程序。内容、项目资料和站点介绍取自主仓库已有的真实材料；没有编造文章、项目或评论。后端继续复用主仓库 `Program2026` 的 Express + PostgreSQL，不另起服务。

- 小程序 AppID：`wx58a6562315d85284`
- 生产 API：`https://www.nognor.com`
- 前端目录：`D:\FrontEnd\Program\blog-miniprogram`（Windows PowerShell 5.1、Node 24.14.1、pnpm 11.9.0、微信开发者工具 2.02.2612010 Stable）
- 首版 `26c7219`，评论归属修复 `2124e73`。远端：`git@github.com:Rongon/blog-miniprogram.git`。
- 本仓库**不包含** AppSecret、数据库密码、API Key、JWT 或登录 token。AppSecret 只留在后端 EdgeOne 环境变量。

## 快速开始

```powershell
Set-Location D:\FrontEnd\Program\blog-miniprogram
pnpm install
pnpm type-check
pnpm test
pnpm build:mp-weixin
pnpm dev:mp-weixin
```

- `pnpm dev:mp-weixin` 持续监听并输出到 `dist/dev/mp-weixin`。仓库根目录 `project.config.json` 把 `miniprogramRoot` 指向它；在微信开发者工具导入**仓库根目录** `D:\FrontEnd\Program\blog-miniprogram`。验证时运行的是 `dist/dev/mp-weixin`。
- `pnpm build:mp-weixin` 输出 `dist/build/mp-weixin`，这是发布构建；导入或上传时不要与 dev 输出混用。还没运行过 dev 的全新克隆没有 `dist/dev/mp-weixin`，先构建或改导入 `dist/build/mp-weixin`。
- 依赖沿用官方 Vue 3 + TS 模板的固定版本：`@dcloudio/* 3.0.0-5030920261208003`、Vue `3.4.21`、Vite `5.2.8`。不盲目取 npm 的 `latest`（当前是 Vue 2 线）或 `vue3` 的 alpha 标签；`.dcloudio` 的该组版本是模板实际使用的构建线。
- 改 API 基地址用于临时联调时，在构建前设 `VITE_API_BASE`；不设则走 `https://www.nognor.com`。本地非 HTTPS/localhost 只可能在开发者工具勾选“不校验合法域名”下用，真机不可依赖这个开关。

### 微信开发者工具与平台配置

1. 导入项目根目录，AppID 为 `wx58a6562315d85284`；仓库的 `project.config.json` / `src/manifest.json` 带 `urlCheck:false` 仅用于本机联调。
2. 真机预览、体验版、正式版前，在微信公众平台 → 开发管理 → 开发设置 → 服务器域名，把 `https://www.nognor.com` 加入 **request 合法域名**，再在合法域名开启状态下完整回归。AI 回复用 `wx.request({enableChunked:true})`/`onChunkReceived`，不依赖 WebSocket 域名。**本仓库无法验证微信公众平台上的该配置当前是否已填，也未做真机验收。**
3. 后端变量 `WECHAT_APPID`、`WECHAT_APP_SECRET` 和数据库迁移由主仓库 `Program2026` 管理，说明见 `Program2026/docs/wechat-miniprogram.md`。AppSecret 不写入任何前端文件或聊天内容。

## 已实现内容与当前验证口径（2026-12-20）

> **2026-12-20 更新**：用户用微信扫码打开 2026-12-19 构建的预览版后，发现文章列表只有首篇带封面卡片有背景/边框，其余文章是透明扁平行。已统一 `ArticleCard` 的卡片外观（首页、文章列表、文章详情的相关文章共用全局 `.card`），并修复详情页外层重复套卡片。随后用户复核又发现关于页“工作与学习”仍是裸时间线：已把该页统计、说明、技术栈和时间线一起接入全局 `.card`，同步更新 `dist/build` 与默认加载的 `dist/dev` 产物。修复版两次都用微信开发者工具最终构建复核，详情见下表“文章卡片统一”和“关于页卡片统一”两行。`docs/verification/` 的截图与视频是这些修复前的历史归档，仅证明当时的功能；按用户要求，本轮不再重做截图摘要或录屏。

| 模块 | 实现与来源 | 现状、证据与未覆盖项 |
| --- | --- | --- |
| 文章卡片统一（2026-12-20） | `ArticleCard` 固定使用全局 `.card`（surface / border / 圆角 / 轻阴影），删除 `flat` 分支和三处调用参数；详情页 `.related-list` 只负责布局，不再重复套卡片；新增 `scripts/test-article-card.mjs` | **开发者工具最终构建复核通过**：首页 3 篇、文章列表 9 篇、详情相关文章 3 篇全部统一；深浅色多卡片正常，相关文章无卡套卡；9 篇文章逐篇可打开、0 运行异常。`pnpm test` 52/52、`pnpm type-check`、`pnpm build:mp-weixin` 通过。修复版未重新生成真机预览/体验版，也未再做截图或录屏归档 |
| 关于页卡片统一（2026-12-20 追加） | 关于页统计 `.about-dashboard`、两块说明 `.paper-card`、常用技术栈 `.skill-card`、工作与学习 `.timeline` 全部使用全局 `.card`，删除各局部类重复定义的底色/边框/圆角/阴影；时间线补内边距，圆点边框改贴合卡片底色 `--surface`，最后一项去掉多余底部间距；`scripts/test-article-card.mjs` 新增源码回归断言 | **开发者工具最终构建复核通过**：浅色和深色都从关于页顶部滚到底部，统计、现在在做什么、常用技术栈、工作与学习时间线、关于本站、相册、联系与 AI 入口均完整可见；时间线现为与上下区域同圆角、同底色、同边框的卡片。`pnpm test` **52/52**、`pnpm type-check`、`pnpm build:mp-weixin` 通过。视觉结论来自最终构建运行态，按用户要求只内部核验，不新增归档截图/视频；未做修复版真机回归 |
| 五栏 tabBar | 微信原生 tabBar：首页、文章、项目、关于、我的；图标在 `src/static/tabbar` | **开发者工具运行态通过**：5 个 tab 与项目详情/文章详情/登录页/聊天页共 8 个页面打开并截图（归档于 `docs/verification/`：`home.png`、`articles.png`、`articles-search.png`、`project.png`、`about.png`、`mine.png`、`article.png`、`ai-live.png` 等，均为卡片统一修复前）。真机仅由用户扫码预览过，未做逐页真机回归 |
| 首页 | 真实站点介绍、最近文章、AI 助手入口 | **工具目测通过**：`home.png`（414×896）。数据为真实 9 篇文章、1 个项目 |
| 文章列表与筛选 | 标题/摘要/标签搜索、技术/旅行分类与标签 chips、结果计数、空态、清除筛选 | **工具实测通过**：文章页显示 9 篇；输入 `TypeScript` 显示“找到 1 篇匹配…的文章”和 1 张卡片（`articles-search.png`）；空结果和清除恢复在自动化脚本中走通。各标签组合未逐一点击 |
| 文章详情 | 元数据、封面、正文、上下篇、相关文章，评论为独立区 | **工具运行态通过**：`article.png` 首屏正确；正文/代码块/表格等深层样式未全部人工逐屏核对 |
| Markdown 渲染 | 自写解析输出 `<view>/<text>`，覆盖标题、段落、强调、删除线、行内代码、引用、列表、代码块、表格、图片、分隔线、安全链接；危险协议过滤，原始 HTML 按文字；**无 `v-html`、`document`** | Node 单测 + 9 篇真实语料 **6/6** 通过；文章详情首屏在工具中显示正确。复制代码、表格横向滚动、图片预览未逐一交互验收 |
| 主题与“我的” | 暖米白/深色，主题开关，持久化；同步原生导航栏、窗口背景、tabBar | **工具实测通过**：`mine.png` → 切深色 `mine-dark.png` → 进文章页 `articles-dark.png` 深色及 tabBar/导航栏保持；切回浅色恢复。iOS/Android 真机与系统自动模式未验收 |
| 项目 / 关于 | 真实项目列表和详情（当前 1 个项目），关于页真实技术栈、技能、时间线；外链只复制后由用户打开 | **工具目测通过**：`projects.png`、`project.png`、`about.png`。外链复制/剪贴板反馈未逐一真机验收 |
| 微信登录 | 用户点击才调 `uni.login({provider:'weixin'})`；`code` → `POST /api/auth/wechat/login` → 本站 Bearer JWT，存 `nognor:auth:v1`；启动 `GET /api/auth/me` 校验；401 清态 | **工具真实登录通过**：AppID `wx58a6562315d85284`；后台已部署 `e9b8a7a`；真实微信 code 换 token 成功，`login.mjs` 验证存储有 token 且 `user.login='微信用户'`、`avatarUrl=''`。过期、网络失败与退出登录的真实后台交互未全部覆盖 |
| 昵称（无头像） | 仅登录后显示昵称面板；官方 `<input type="nickname">` 由用户手填/确认，`PUT /api/auth/me {name}` 返回新 token+user 并替换；1–24 码点、trim/NFC、控制字符与禁词校验前后端一致；不调用 `getUserProfile`、不 `chooseAvatar`、不展示/上传头像 | **工具实测通过**：25 字被拦（`nickname-too-long.png`）；保存“Rongon读者”和最终“Rongon的小程序读者”成功（`nickname-saved.png`、`nickname-updated.png`），重进后保留。手机键盘快捷填入未验收 |
| 评论 | `GET ?post=slug`、`POST {postSlug,body,clientId}`、`DELETE /:id`；乐观显示、失败回滚并保留本机待同步草稿；200 幂等去重；1–1000 字、8 词禁词预检、服务端 30 秒限流；自己评论显示“我/删除”，先确认再删 | **工具真实端到端通过**：公开页原有 1 条 `Rongon:123`；真登录→昵称→发表一条32字测试评论→公开 API 变2条→重进文章页仍显示“我”和删除（`comment-own-after-fix.png`）→点删除弹原生确认（`delete-modal-open.png`）→确认分支真实 DELETE→UI 剩1条，公开 API 回到仅 `Rongon:123`，测试评论已清理。**修复了重新进入后 `authorId` 未映射导致删除入口消失的 bug（`2124e73`）**。原生弹窗按钮无法由 DevTools 自动化直接点，测试通过 mock `showModal` 返回 confirm 后执行真实 DELETE；真人手指点按与弱网/超时/限流UI未在工具全部重现 |
| AI 助手 | `/api/ai/chat` 匿名 `{messages}`，仅最近10条/单条≤2000字；`uni.request enableChunked` + `onChunkReceived`，自写 UTF-8 增量解码与 SSE；停止、清空、错误中文提示、Markdown 显示；不能分块时用完整响应/非流式兜底 | **真实线上请求通过，逐字流未确认**：点击建议问题后线上返回并显示完整回答（`ai-live.png`）；SSE 23/23、AI 服务模拟 18/18 通过。工具未确认 `onChunkReceived` 实际逐字增量；停止/限流错误 UI 待真机核验 |
| 网络层 | `src/services/http.ts` 用 `uni.request` 封装 GET/POST/PUT/DELETE，统一超时/网络错误/401/非 JSON 处理，不依赖浏览器 DOM/fetch | type-check、构建通过；登录、昵称、评论、AI 已发出真实 HTTPS 请求。其它异常分支部分仅单测 |
| 加载/空/错误 | 文章筛选空态、评论/聊天加载和错误重试、无效文章/项目参数提示 | 筛选空态与清除在工具走通；其余分支未逐一人手验收 |

### 评论接口、归属与幂等说明

- `GET /api/comments?post=<slug>` → `{ comments }`，每条字段 `id`、`postSlug`、`authorId`、`authorName`、`body`、`createdAt`、`clientId`。后端字段是 **`authorId`**；`src/services/localComments.ts` 的 `normalizeServerComment` 将其映射为内部 `userId` 供 `isOwnComment` 判断。
- 新建 `POST /api/comments`，Bearer，JSON `{ postSlug, body, clientId }` → 201 或幂等 200 `{ comment }`。`clientId` 由本机生成；同用户同正文重试复用同键，改内容/账号才换键。结果未知时只把 pending 放 `nognor:pending-comments:v1` 供恢复/放弃，不伪装成公开评论。
- 删除 `DELETE /api/comments/:id`，Bearer → 204；仅作者本人。原 Web 评论仍显示、可读。
- 禁词是前端预检，不是安全边界。小程序词表必须与 `Program2026/src/data/bannedWords.ts`、`Program2026/cloud-functions/api/lib/validation.js` 保持一致；服务端最终拦截。
- 昵称改动用 `PUT` 而非 `PATCH`，因为微信 `wx.request` 的可靠方法集合不含 `PATCH`；Express 同 handler 同时保留 PUT/PATCH 给其它前端。

## 数据与真实素材

- `node scripts/extract-content.mjs` 从主仓库 `Program2026/content/posts/*.md` 提取 frontmatter 与正文到 `src/data/posts.generated.ts`；当前 **9 篇**，正文 **24,880 字符**（解析统计：段落195、表格10、图片23、标题63、列表19、代码24）。内容与图片路径是真实数据，不手写假文章。
- `scripts/prepare-assets.cjs` 从 Web 项目已有依赖/素材准备小程序更稳的 JPG：封面6、照片15、技术图7，共28张 JPG，另10张 tabBar PNG。生成产物随源码提交；正常构建不依赖 Web 的 `node_modules`，仅重新提取时需要同级 `Program2026`。
- `src/data/site.ts`、`src/data/projects.ts` 取自 Web 的真实站点/项目材料（1 个项目）。文章内站内链接可跳小程序页面，外链与锚点走复制/说明，不强行导航外站或打开 web-view。

## 验证记录（2026-12-19 至 2026-12-20，Windows）

```text
pnpm test
  PASS 5/5 test-article-card 统一卡片 class、页面不传 flat、相关文章外层不重复套卡片、关于页各内容区使用全局 card（2026-12-20 新增并追加）
  PASS 23/23 test-sse      自写 UTF-8 增量解码、SSE 分片/换行/[DONE]/错误/中止
  PASS 18/18 test-ai       AI 请求契约、校验、流式/兜底/错误（wx.request 为模拟）
  PASS 6/6 test-markdown   Markdown 解析、安全过滤、9 篇真实语料
pnpm type-check            通过（vue-tsc --noEmit）
pnpm build:mp-weixin       通过，输出 dist/build/mp-weixin
```

2026-12-20 卡片统一复验：`pnpm test` **52/52**、`pnpm type-check`、`pnpm build:mp-weixin` 通过；在微信开发者工具中加载最终构建，复核浅色/深色下首页、文章列表、文章详情的多张卡片，搜索结果/空态/清除与主题切换仍正常，逐篇打开全部 9 篇文章无运行时异常。追加关于页修复后重新滚动复核该页浅色/深色的整页内容，并另外一次性输出 `dist/dev/mp-weixin`（后台监听仍保持停止，不自动重启）。新增测试是源码契约检查，不是视觉快照；视觉结论来自最终构建的开发者工具运行态，未新增归档截图或视频。

后端最终复跑：`pnpm test:api` **9 项通过 / 0 失败**（本机 mock 微信/数据库，不同于真微信）；`pnpm typecheck` 通过。真实生产端到端以本 README 上表与截图为准。Node 直接跑 `.ts` 的 `ExperimentalWarning`/`MODULE_TYPELESS_PACKAGE_JSON` 是运行方式警告，不是失败。

### 尚未验证 / 真机前必须确认

1. **真机与平台**：用户在 2026-12-20 用微信扫码打开过预览版并看到了真机文章页（当时构建仍存在卡片外观不一致）。本次修复后只在开发者工具复核，没有重新生成真机预览，也没有体验版/正式版上传审核；修复版的真机卡片、登录/评论/AI 全链路与平台合规项仍需所有者复核。工具 `urlCheck:false` 不代表真机全部通过。
2. **AI 增量流**：真实线上 AI 完整回答已显示，但开发者工具自动化中未能证明每个 chunk 触发 `onChunkReceived`；逐字、停止、移动网络/弱网需真机看。SSE 单测只验证解析和请求逻辑。
3. **原生交互细节**：昵称键盘的微信昵称快捷填入、长昵称换行、真实手指确认“删除”、代码复制/图片预览/表格滚动、剪贴板外链提示在真机上的体验未逐一验收。删除确认 UI 已显示截图，确认回调分支通过 mock 布尔结果 + 真实 DELETE 验证。
4. **原生外观**：深色切换/持久化/工具截图已过；不同 iOS/Android 的安全区、字体、系统深色跟随、原生 tabBar 颜色仍需真机确认。
5. **错误与弱网**：后端 30 秒限流和幂等逻辑有后端/前端单测；本机工具未模拟弱网超时恢复、真实限流 429 的 UI、JWT 过期的清除流程。工具测试中发表评论、删除评论都真实落库，测试后已删除本次测试数据，原有 `Rongon:123` 未动。
6. **构建资源体积**：`dist/build/mp-weixin` 包体与主包/图片压缩未在真机“代码依赖分析”最终复核；上表只证明当前 dev 工具运行成功。

### 明确没做的边界

- 不做头像上传、展示或读取微信头像/昵称；只用用户自填昵称。无独立“我的评论”列表页，提供登录态/退出、昵称、主题与本人评论删除。
- 不做 web-view、支付、订阅消息、图片/音视频上传、离线全文缓存、分享卡片、完整搜索分词；文章与项目本地可读，评论/AI 需网络。
- 真机预览/体验版/正式版发布是所有者侧操作，未在本轮冒称完成；本机不需要 AppSecret 或 token 写进仓库。
