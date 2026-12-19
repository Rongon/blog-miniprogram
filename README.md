# Rongon 博客 · 微信小程序

把 [Rongon 博客](https://www.nognor.com) 的内容用 **uni-app（Vue 3 + TypeScript + Vite 5）** 做成原生微信小程序。内容、项目资料和站点介绍都取自仓库里已有的真实材料；没有编造文章、项目或评论。

- 小程序 AppID：`wx58a6562315d85284`
- 生产 API：`https://www.nognor.com`
- 前端目录：`D:\FrontEnd\Program\blog-miniprogram`（Windows PowerShell 5.1、Node 24、pnpm 11）
- 本仓库**不包含**任何 AppSecret、数据库密码、API Key 或 token。AppSecret 只能留在后端环境中。

## 快速开始

```powershell
Set-Location D:\FrontEnd\Program\blog-miniprogram
pnpm install
pnpm test
pnpm type-check
pnpm build:mp-weixin
pnpm dev:mp-weixin
```

- `pnpm dev:mp-weixin` 是持续监听构建，输出到 `dist/dev/mp-weixin`。仓库根目录的 `project.config.json` 把 `miniprogramRoot` 指向这里，所以微信开发者工具应导入**仓库根目录** `D:\FrontEnd\Program\blog-miniprogram`，而不是 `src`。
- `pnpm build:mp-weixin` 输出 `dist/build/mp-weixin`。如果要单独导入构建产物，请导入该目录（构建器会在产物里生成带 AppID 的 `project.config.json`）。不要同时把根目录的 dev 输出和它混在一起。
- 如果刚克隆还没运行过 dev，根目录配置指向的 `dist/dev/mp-weixin` 暂时不存在；先运行 `pnpm dev:mp-weixin`，或重新构建。不要因此手动创建空目录假装已构建。
- 官方模板的依赖版本保留不变（`@dcloudio/*` 为 `3.0.0-5030920261208003`、Vue `3.4.21`、Vite `5.2.8`）。`pnpm-workspace.yaml` 只做了 pnpm 11 的构建脚本声明与 Vue 编译器版本对齐，重复安装应保持一致。

### 开发者工具里要打开的项目设置

1. 导入根目录后确认 AppID 为 `wx58a6562315d85284`。
2. 微信公众平台 → 开发管理 → 开发设置 → 服务器域名 → **request 合法域名** 加入 `https://www.nognor.com`。AI 流式回复用的是 `wx.request`，不需要额外加 socket 域名。后台是否已配置、是否已备案/证书有效，需要在微信公众平台现场确认。
3. 仓库里的 `project.config.json` 和 `src/manifest.json` 目前带 `urlCheck: false`，目的只是让开发者工具可以先在“不校验合法域名”状态下联调。**真机预览/体验版/正式版仍然受合法域名限制**，不能把 `urlCheck: false` 当成绕过办法；发布前请配置合法域名，并在工具中启用域名校验做一次完整回归。
4. 想改 API 地址用于本地联调，在构建前设置环境变量 `VITE_API_BASE`（例如指向本机 API）。默认不设置时永远走 `https://www.nognor.com`。真机不能访问电脑上的 `localhost`，且非 HTTPS/未登记域名会被拒绝；本地联调只适合工具里临时验证。

## 已实现内容

| 模块 | 实现与数据来源 | 当前验证口径 |
| --- | --- | --- |
| 原生五栏 tabBar | 首页、文章、项目、关于、我的；图标在 `src/static/tabbar`，由脚本从内联 SVG 生成 | `type-check` 与构建通过，`dist` 的 `app.json` 与图标文件静态检查；尚未在微信工具里点按目测 |
| 首页 | 真实站点介绍、欢迎语、最近文章、AI 助手入口 | 编译通过；运行态 UI 未验证 |
| 文章列表与筛选 | 按标签和关键词筛选，保留真实文章元数据；空筛选结果给提示 | 编译通过；筛选交互未在工具里运行验证 |
| 文章详情 | 元数据、封面、正文、上下篇、相关文章；评论为独立区 | 编译通过；页面运行态未验证 |
| Markdown 渲染 | 自写解析器输出纯 `<view>/<text>` 组件：标题、段落、加粗、斜体、删除线、行内代码、引用、有序/无序列表、代码块、表格、图片、分隔线。代码块等宽并带复制按钮；外链点击复制后在浏览器打开，不假装能直开网页；危险协议被过滤；原始 HTML 按文字展示。**不使用 `v-html`、DOM 或 `document`** | 解析单测与 9 篇真实语料测试通过；WXML 渲染效果待工具/真机确认 |
| 主题 | 暖米白纸感与深色主题，在“我的”页用开关切换并持久化；同步原生导航栏、窗口背景与 tabBar 样式（`uni.setNavigationBarColor` / `setBackgroundColor` / `setTabBarStyle`） | 编译通过；原生栏颜色与对比度待实机确认 |
| 项目 | 真实项目列表与详情；内容取自 Web 的 `data/projects.ts`（当前真实数据为 1 个项目，未凑数）。外链复制到剪贴板并提示，不直接 `navigateTo` 外部网页 | 编译通过；复制与外链未真机验证 |
| 关于 / 我的 | 关于页展示真实技术栈、技能、时间线与个人定位；我的页有登录态、昵称设置/修改、主题开关、退出登录；本地待同步评论草稿的恢复/放弃在文章详情评论区；**没有头像上传或头像展示** | 编译通过；运行态未验证 |
| 微信登录与昵称 | 仅用户点击“微信登录”时调用 `uni.login({ provider: 'weixin' })`；`POST /api/auth/wechat/login` body `{ code }`（一次性 code）→ `{ token, user }`。token 存 uni storage，后续带 `Authorization: Bearer <token>`；启动时若本地有 token 用 `GET /api/auth/me` 校验，401 清登录态。昵称用官方 `<input type="nickname">`，由用户自填确认，**不调用 getUserProfile 冒充获取真实昵称/头像**。`PUT /api/auth/me` body `{ name }` → 新 `{ token, user }` 并替换旧 token。前端校验对齐后端：trim → NFC → 1–24 个 Unicode 码点 → 拒绝控制字符 → 8 个禁止词。 | 类型/构建通过，已查编译产物 `pages/mine/mine.wxml` 的 `type="nickname"`（最终产物含绑定的 input/confirm/blur）；真实 code 登录、后台域名与昵称快捷填入未在真机验证 |
| 评论 | `GET /api/comments?post=slug` 加载，空态/加载中/错误重试；未登录显示登录入口；已登录但无有效昵称先引导去“我的”设置；1–1000 字，前端用与 Web/服务端同一份 8 词禁止词表做空白归一预检；30 秒限流由服务端判定并映射提示。发布时保留 `clientId`：相同用户、相同正文重试复用，改内容或换账号才换键；先乐观显示，失败移除回滚并保留本机待同步草稿供重试/放弃，不伪造成功评论；200 幂等返回按 id 去重。只对属于自己的评论显示删除并经确认，调用 `DELETE /api/comments/:id`。错误映射 `RATE_LIMITED/BANNED/TOO_LONG/UNAUTHORIZED/FORBIDDEN` 等。 | 编译通过；真实评论接口、乐观回滚、幂等、删除授权未在工具/真机运行验证；无预置/伪造评论 |
| AI 助手 | `POST /api/ai/chat`，匿名 JSON `{ messages }`；只带最近 10 条历史（5 轮）且单条最多 2000 字；`uni.request`/`wx.request` `enableChunked: true` + `onChunkReceived` 接收 ArrayBuffer，自写增量 UTF-8 解码与 SSE 事件解析，处理多字节字符/CRLF 跨 chunk、`data: [DONE]`、`choices[].delta.content`；支持停止生成（abort）、清空会话、错误中文提示（`RATE_LIMITED`/`NOT_CONFIGURED`/`UPSTREAM` 等）与 Markdown 展示。对 `onChunkReceived` 不触发的环境，用 `success` 返回的完整字符串/ArrayBuffer 或非流式 `choices.message.content` 兜底；空回答报错。 | SSE 解码/协议单测 23/23、AI 服务模拟请求单测 18/18 通过；真实 SSE 在微信工具/真机上的分块行为未验证 |
| 网络层 | `src/services/http.ts` 用 `uni.request` 统一封装，`data` 传对象由适配器序列化，不双重 JSON；默认生产 base；处理 401、超时、网络失败、非 JSON 响应与中文错误；不依赖浏览器 fetch/XHR 或 CORS | 类型/构建通过；真实请求未做端到端验证 |
| 加载/空/错误 | 评论、AI 对话、无效项目/文章参数等路径有状态提示或重试；本地文章/项目数据不经过网络，因此不是每次进页面都显示“加载中” | 编译通过；各分支未逐一真机目测 |

### 评论接口与幂等说明

- 列表：`GET https://www.nognor.com/api/comments?post=<slug>` → `{ comments }`。
- 新建：`POST /api/comments`，带 Bearer，JSON `{ postSlug, body, clientId }` → 201 或幂等 200 `{ comment }`。`clientId` 由本机生成；网络结果不明时同一份草稿重试会复用同一 key，直到服务端确认成功或用户修改/放弃。
- 删除：`DELETE /api/comments/:id`，带 Bearer → 204。
- 本机“待同步”只在 uni storage（`nognor:pending-comments:v1`）中保存还没拿到服务端确认的草稿，用于失败后恢复；不是公开评论数据。公开评论列表始终来自 `GET /api/comments`。
- 禁止词是提交前提示，**不是安全边界**。客户端可被绕过，最终必须由服务端拦截；小程序端词表与 `Program2026/src/data/bannedWords.ts`、`Program2026/cloud-functions/api/lib/validation.js` 保持一致。若以后改词，需要三处一起改。

### 为什么昵称用 `PUT /api/auth/me`

前端统一只封了 GET/POST/PUT/DELETE，避免使用 PATCH：微信小程序的 `wx.request` 对 `PATCH` 的支持并不可靠/不在官方支持的方法列表里。后端已提供 `PUT /api/auth/me` 与 `PATCH /api/auth/me` 同一 handler，所以小程序用 `PUT`，成功返回的新 token 会立即替换本地旧 token。README 与 `src/stores/auth.ts`、`src/services/http.ts` 的注释应同步维护。

## 数据与资源提取

- 运行 `node scripts/extract-content.mjs` 生成 `src/data/posts.generated.ts`。脚本只读 `Program2026/content/posts/*.md` 的 frontmatter 和正文（真实来源，不依赖 Web 构建结果或手写假文章），替换成本地海报/照片路径并按日期倒序写入。
- 当前共 **9 篇**文章：`first-screen-30mb-to-1mb`、`preload-ab-test`、`one-deploy-two-sites`、`lighthouse-50-reports`、`types-saved-me-four-times`、`vite-plugin-markdown`、`optimistic-comment-update`、`coastline`、`dark-mode-is-not-inverting`。解析语料统计正文合计 24,880 字符，包含标题/段落/代码块/列表/表格/图片等真实结构。
- `scripts/prepare-assets.cjs` 从只读 Web 项目的 `node_modules/sharp` 把原 WebP 转成小程序更稳的 JPG 并放到 `src/static/media`：封面 6 张、照片 15 张、技术图 7 张，共 28 张；另有 10 张 tabBar PNG 图标。没有复制 STSong 大字库或未使用的 hero 大图。正文引用统一改为 `/static/media/...` 绝对路径。
- 生成后的文章数据与静态资源已提交/随源码保存，正常构建不需要再次读 Web 项目；只有重新提取内容或准备素材时才需要同级的 `Program2026`。
- `src/data/site.ts` 是站点介绍/技术栈/时间线等真实文案，`src/data/projects.ts` 是真实项目资料（1 个）。文章正文中的站内 Markdown 链接若指向 `/pages/...` 会在小程序内跳转；其它外链复制，锚点目前只提示手动滚动查找（未做锚点跳转）。

## 验证记录（2026-12-19，本机 Windows）

以下均为在本目录实际运行并通过的结果：

```text
pnpm test
  PASS … 23/23 passed (test-sse)        — 自写 UTF-8 增量解码与 SSE 解析（Node 单测）
  PASS … 18/18 passed (test-ai)         — AI 请求契约、校验、流式/兜底/错误/中止（模拟 wx.request）
  PASS … 6/6 passed (test-markdown)     — Markdown 解析、安全过滤、9 篇真实语料
pnpm type-check                          — 退出码 0，无诊断
pnpm build:mp-weixin                     — Compiler version: 5.39（vue3）；DONE Build complete.
                                          输出 dist/build/mp-weixin
```

`pnpm test` 中 Node 直接加载 `.ts` 会打印 `MODULE_TYPELESS_PACKAGE_JSON` / `ExperimentalWarning`，是测试运行方式的警告，不是失败。三套测试是 Node 级逻辑单测（AI 的 `wx.request` 为模拟），**不等于微信运行时集成测试**。构建后的静态检查会核对页面清单、tabBar 图标、图片、产物中的 `type="nickname"`/`bindblur`、`enableChunked` 以及无 `v-html` 等，但这些也只是构建产物检查。

### 尚未验证、需要接手者在微信开发者工具/真机确认的风险

1. **真实接口端到端**：开发工具里用真实微信账号点击登录，确认 `wx.login` 的 code 到 `/api/auth/wechat/login` 成功、token 恢复/过期清理、保存昵称后 `PUT /api/auth/me` 返回的新 token 生效；这些依赖线上 API 与合法域名配置，未在本次纯前端环境里跑过。
2. **AI SSE 实际分块**：`wx.request({ enableChunked: true })` 与 `onChunkReceived` 在开发者工具、不同基础库版本、iOS/Android 真机上的触发频率/是否触发可能不同；代码已做 ArrayBuffer 自解码和完整响应兜底，但仍需现场看是否逐字流出、是否重复/丢字、停止生成是否真正 abort、`[DONE]` 后是否正确收尾、429/UPSTREAM 错误是否显示中文。
3. **`<input type="nickname">`**：编译产物确认是官方昵称输入类型，且同时监听 input/confirm/blur 兜底；但微信开发者工具与真机上“键盘上方昵称快捷填入”是否触发 `input`、字数限制 `maxlength="-1"` 是否合适、控制字符/emoji 计数与后端一致，需要实测。当前校验按 Unicode 码点计 emoji 字数，后端仍为准。
4. **原生 tabBar 与主题**：5 个图标、未选中/选中颜色、深色模式下 `uni.setTabBarStyle`/导航栏颜色和安全区在不同机型上的表现未真机目测；页面顶部/底部安全区用 CSS `env(safe-area-inset-*)`，没有条件测试刘海/手势条设备。
5. **Markdown 组件的 WXML 样式**：自写组件已在逻辑和真实语料层测试，但嵌套 `<text>` 富文本、表格横向滚动、长代码块横向滚动、图片 `mode="widthFix"`/预览、大段文字截断、深色主题颜色对比需工具/真机目测。未使用 `rich-text` 或 `v-html`。
6. **评论交互**：真实发送/取消/删除、网络超时后乐观条目回滚、本机待同步草稿恢复/放弃、同一个 `clientId` 重试返回 200 时是否去重、只对自己评论显示删除，需工具里用测试账号实测。若在工具中误发真实评论，会真的落库，请自行清理；本次没有发送任何评论。
7. **静态资源**：28 张 JPG 与 10 张 tabBar PNG 已复制并随构建；图片在真机上的加载与包体（当前构建约 1.5 MB 级）需在工具“代码依赖分析”确认，尤其后续若新增图片。
8. **域名/发布设置**：`urlCheck: false` 只用于工具联调。上线前必须配置 `https://www.nognor.com` request 合法域名并验证真机；微信后台隐私协议、小程序类目等平台侧配置不在仓库代码内。

### 明确没做的边界

- 没有头像上传/头像显示，也没有用 `getUserProfile` 拿匿名头像昵称冒充真实资料。
- 没有“我的评论”列表页；我的页面提供的是登录态、昵称设置/修改与退出，本地未同步评论草稿只在文章详情评论区恢复或放弃。用户要求的“我的评论或退出”按退出与登录态交付。
- 没有 web-view 或直接打开外链的能力；外链复制到剪贴板后由用户自行在浏览器打开，锚点跳转未实现。
- 没有服务端代码、数据库、微信公众平台后台配置或 Git 提交变更；前端不持有任何密钥。后端接口约定以本次对接的精确契约和后端现网为准。
- 没有做分享卡片、订阅消息、支付、上传图片、音频/视频、离线全文缓存、完整搜索分词等；文章与项目为本地真实数据，离线也能读，但评论/AI 需要网络。
