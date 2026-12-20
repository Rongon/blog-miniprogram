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

## 已实现内容与当前验证口径（2026-12-20，Flutter 风格重设计后）

> **当前状态（2026-12-20）**：按用户最终确认，参考本地 Flutter 版的**布局骨架与配色**重做整个小程序的界面，而不是逐像素照抄：暖米白纸面/深炭色夜读、宋体大标题、衬线正文层级、细线 SectionHeader、圆角纸面卡片、墨色主按钮、留白更多的编辑式排版。`src/App.vue` 更新整套主题 token，新增 `SectionHeader.vue`，并重写首页、文章列表、文章详情、项目列表/详情、关于、我的、AI 助手及文章卡片的模板与样式；既有 API、登录、评论、AI 流式、本机对话恢复和主题切换逻辑保留。**首页旧 AI 卡片已删除，只留全局右下角悬浮按钮**；文章详情去掉上下篇和相关文章，只保留正文、标签和评论；关于页去掉旧时间线/相册/联系功能，改为数据驱动的简洁介绍卡。下表替换为重设计后的当前口径；此前几轮卡片/关于/AI 入口修复记录见 Git 历史，`docs/verification/` 的截图与视频是重设计前的历史归档，按用户要求本轮不再制作截图摘要或录屏。

| 模块 | 实现与来源 | 现状、证据与未覆盖项 |
| --- | --- | --- |
| 统一视觉系统 | `App.vue`：`--bg #f6f1e7` / `--surface #fffdf8` 与暗色 `#15161a` / `#202228`，宋体大标题、墨色按钮、柔线纸卡；`SectionHeader.vue` 提供竖墨条+标题+横线+更多链接；`MarkdownView.vue` 强化正文/行内代码/表格/代码块/引用对比度 | `pnpm type-check`、`pnpm build:mp-weixin` 通过；开发者工具最终构建中浅色与深色页面逐页目视通过。局部小屏下 FAB 会覆盖当前视口右下少量内容，是固定悬浮按钮的正常表现；滚到页尾可避开 |
| 首页 | 重写为 Flutter 结构：整块纸面 hero 卡（大号宋体站点主张+全宽题图+caption）、最近文章、做过项目、风景九宫格；使用 `ArticleCard` 的横排缩略图 | 开发者工具最终构建浅/深色从顶部滚到底：hero、8 篇文章卡、项目卡、3×3 图集均正常；旧 AI 卡片/首屏按钮已删除 |
| 文章列表与筛选 | 新标题「技术博客」+英文小副标；搜索框、分类/标签 chips、结果计数；统一 `ArticleCard` 右侧缩略图 | 最终构建输入 `TypeScript` 显示“共 1 篇”，输入不存在的词显示空态，点“清除全部筛选”恢复“共 9 篇”；浅/深色正常。各标签组合未逐一点击 |
| 文章详情 | 重排为全宽封面、分类/日期/时长、大宋体标题、摘要、标签、细线正文、独立评论区；不再展示上下篇/相关文章 | 最终构建对首篇文章浅/深色逐段滚动：正文、表格、代码块、引用、评论区正常且正文对比度已提高；其余文章本轮未逐篇复开 |
| Markdown 渲染 | 未改解析逻辑；自写解析输出 `<view>/<text>`，覆盖标题、段落、强调、行内代码、引用、列表、代码块、表格、图片、分隔线、安全链接；危险协议过滤；**无 `v-html`、`document`** | Node 单测 + 9 篇真实语料 **6/6** 通过；最终构建首篇正文/表格/代码块显示正常。复制代码、表格横向滚动、图片预览未逐一验收 |
| 项目列表 / 详情 | 重写成编辑式项目目录与纸面详情卡：项目简介、已做内容、技术栈 chips、项目说明；数据仍来自真实项目资料（当前 1 个项目） | 开发者工具最终构建打开 `/pages/projects/projects` 和 `/pages/project/detail?slug=blog`，浅/深色渲染正常。原外链复制等历史边界以代码为准，本轮未逐一点击 |
| 关于 | 重写成数据驱动介绍：大标题 + 4 张纸面卡（我在做什么 / 技术栈 / 经历 / 这个站怎么做的）；字体/边框/留白统一，已删除旧时间线、照片墙、联系卡与重复 AI CTA | 最终构建从关于页顶部滚到底，浅/深色显示正常，无旧内容残留 |
| 我的、主题与微信登录 | 重写「我的」为极简账户卡 + SectionHeader 的外观/服务端/关于卡片；保留原生开关与 `nognor:auth:v1`；用户点击才 `uni.login`，真实 code 换本站 Bearer JWT；仍不读取/展示微信头像 | 最终构建深/浅色切换并持久化通过；真实登录通过：本机无 token → 点微信登录 → 存储得到 token 且 `user.name='Rongon的小程序读者'`、无头像字段 → 账户卡显示已登录与“退出/修改昵称”。退出登录、过期/网络失败分支本轮未人工复测 |
| 昵称（无头像） | 保留官方 `<input type="nickname">` 自填/确认与 `PUT /api/auth/me`；1–24 码点、trim/NFC、控制字符与禁词校验；本轮只重排界面 | 最终构建点“修改昵称”可打开预填的昵称面板、保存/取消控件存在、点收起可关闭。昵称保存的完整真实请求在此前版本已通过；重设计后未重新改昵称，避免无意义修改账户数据 |
| 评论 | 保留 `GET ?post=slug`、`POST {postSlug,body,clientId}`、`DELETE /:id`、乐观显示/失败回滚、幂等与限流；页面重排为纸面登录提示、纸面评论列表、无头像，“我”和删除按钮用小字墨色/暖色强调 | 最终构建真登录后：原有 3 条历史公开评论正常显示；输入测试内容“重设计回归：评论提交后删除 123”提交→UI 乐观显示→服务端确认后显示「我」「删除」与完成 toast→删除按钮走 mock 的原生确认（返回 confirm）→真实 DELETE 成功→UI 与已公开列表恢复原来的 3 条，测试评论已清理。原生确认弹窗的真实手指点按、弱网/限流 UI 未人工复测 |
| 全局 AI 悬浮入口 | `FloatingAi.vue` 改为细墨圈 + 纸面底 + 宋体 AI 的圆形按钮；除问答页外 7 个页面各挂一次，首页旧 AI 卡片已移除；本机问答存储与流式逻辑保留 | `test-ai-fab` 源码断言通过；最终构建逐页浅/深色截图确认 7 个非问答页均可见、问答页自身无按钮、旧入口消失；入口组件逻辑未改，此前真实点击跳转已验证。最终构建本轮直接路由进入问答页做重设计验证，未重复手指点按 |
| AI 助手 | 重排为安静纸面欢迎页 + 深墨用户气泡/纸面 AI 气泡/衬线回答，去掉旧蓝色欢迎卡与示例问题；保留本机 `nognor:ai-chat:v1` 恢复、停止、清空与真实 `/api/ai/chat` 流式请求 | 最终构建清空本机对话后进入欢迎页；输入问题发送，观察到三点“正在思考…”“正在生成”/“停止”等待态，随后真实线上返回并渲染 Markdown 回答；再次 `reLaunch` 进入仍恢复原对话；浅/深色渲染正常。后端回答内容是否认识站点属于服务端提示词现状，本轮未改；真实停止/限流 UI 未手工复测 |
| 网络层 | `src/services/http.ts` 用 `uni.request` 封装 GET/POST/PUT/DELETE，统一超时/网络错误/401/非 JSON 处理，不依赖浏览器 DOM/fetch；本轮未改请求层 | type-check、构建与单测通过；最终构建中微信登录、评论提交/删除、AI 请求均发出真实 HTTPS 请求。其它异常分支主要靠既有单测/历史验证 |
| 加载/空/错误 | 文章筛选空态、评论/聊天加载和错误重试、无效文章/项目参数提示 | 文章搜索空态/清除在最终构建复验；其余分支未逐一人手验收 |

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
  PASS 5/5 test-article-card 新版 ArticleCard 外观、首页/列表调用、详情无相关文章、关于页数据驱动卡片与 SectionHeader
  PASS 5/5 test-ai-fab     全局悬浮入口、7 个非问答页各挂一次、问答页自排除、旧静态入口移除、新版首页结构
  PASS 8/8 test-ai-history 本机保存/恢复、非法数据过滤、条数与字符上限、失败态关联、清空与异常兜底
  PASS 23/23 test-sse      自写 UTF-8 增量解码、SSE 分片/换行/[DONE]/错误/中止
  PASS 18/18 test-ai       AI 请求契约、校验、流式/兜底/错误（wx.request 为模拟）
  PASS 6/6 test-markdown   Markdown 解析、安全过滤、9 篇真实语料
pnpm type-check            通过（vue-tsc --noEmit）
pnpm build:mp-weixin       通过，输出 dist/build/mp-weixin
```

2026-12-20 卡片统一复验：`pnpm test` **52/52**、`pnpm type-check`、`pnpm build:mp-weixin` 通过；在微信开发者工具中加载最终构建，复核浅色/深色下首页、文章列表、文章详情的多张卡片，搜索结果/空态/清除与主题切换仍正常，逐篇打开全部 9 篇文章无运行时异常。追加关于页修复后重新滚动复核该页浅色/深色的整页内容，并另外一次性输出 `dist/dev/mp-weixin`（后台监听仍保持停止，不自动重启）。新增测试是源码契约检查，不是视觉快照；视觉结论来自最终构建的开发者工具运行态，未新增归档截图或视频。

2026-12-20 全局 AI 悬浮入口与问答本机保存复验：`pnpm test` **65/65**、`pnpm type-check`、`pnpm build:mp-weixin` 通过，并重新一次性构建 `dist/dev/mp-weixin`。在微信开发者工具最终构建中逐页检查除问答页外的 7 个页面浅色/深色均有悬浮按钮并确认旧静态入口已删除；真实线上问答、生成中状态、完整回答、返回保留筛选和滚动位置、重新进入恢复对话、清空后移除本机记录均已走通。按用户要求，本轮不新增归档截图或视频；这些结论来自最终构建的运行态内部核验，不等于真机验收。

2026-12-20 Flutter 风格重设计复验：`pnpm test` **65/65**（5+5+8+23+18+6）、`pnpm type-check` 通过、`pnpm build:mp-weixin` 通过，并加载新构建到微信开发者工具。逐页截取并目视浅色/深色下 7 个路由的顶部、滚动内容与底部（首页、文章列表、文章详情、项目列表/详情、关于、我的、AI 助手）；实际验证了主题切换、真实微信登录（存储 token）、昵称面板打开/收起、线上 AI 提问与生成中状态/恢复、文章搜索命中/空态/清除，以及登录后的真实评论提交和删除清理。自动化日志 `console warns/errors: 0`。本轮截图只写在已忽略的本地临时目录内供内部目视，不提交、不新增 `docs/verification/` 归档或录屏；重设计后的真机验收仍未进行。

后端最终复跑：`pnpm test:api` **9 项通过 / 0 失败**（本机 mock 微信/数据库，不同于真微信）；`pnpm typecheck` 通过。真实生产端到端以本 README 上表为准；`docs/verification/` 截图与录屏是重设计前的历史归档。Node 直接跑 `.ts` 的 `ExperimentalWarning`/`MODULE_TYPELESS_PACKAGE_JSON` 是运行方式警告，不是失败。

### 尚未验证 / 真机前必须确认

1. **真机与平台**：用户在 2026-12-20 用微信扫码打开过旧版预览并反馈过视觉问题；本次 Flutter 风格重设计后只在微信开发者工具（桌面模拟器）复核，没有重新生成真机预览，也没有体验版/正式版上传审核；重设计版的排版、宋体字体回退、安全区、登录/评论/AI 全链路与对话恢复仍需真机确认。工具 `urlCheck:false` 不代表真机全部通过。
2. **AI 增量流**：真实线上 AI 完整回答已显示，最终构建也观察到生成中状态；但开发者工具自动化中未能证明每个 chunk 触发 `onChunkReceived`，逐字、停止、移动网络/弱网需真机看。SSE 单测只验证解析和请求逻辑。
3. **原生交互细节**：昵称键盘的微信昵称快捷填入、长昵称换行、真实手指确认“删除”、代码复制/图片预览/表格滚动、剪贴板外链提示在真机上的体验未逐一验收。删除确认 UI 已显示截图，确认回调分支通过 mock 布尔结果 + 真实 DELETE 验证。
4. **原生外观**：深色切换/持久化/工具截图已过；不同 iOS/Android 的安全区、字体、系统深色跟随、原生 tabBar 颜色仍需真机确认。
5. **错误与弱网**：后端 30 秒限流和幂等逻辑有后端/前端单测；本机工具未模拟弱网超时恢复、真实限流 429 的 UI、JWT 过期的清除流程。工具测试中发表评论、删除评论都真实落库，重设计验证后已删除本次测试评论，原有 3 条历史公开评论未动。
6. **构建资源体积**：`dist/build/mp-weixin` 包体与主包/图片压缩未在真机“代码依赖分析”最终复核；上表只证明当前 dev 工具运行成功。

### 明确没做的边界

- 不做头像上传、展示或读取微信头像/昵称；只用用户自填昵称。无独立“我的评论”列表页，提供登录态/退出、昵称、主题与本人评论删除。
- 不做 web-view、支付、订阅消息、图片/音视频上传、离线全文缓存、分享卡片、完整搜索分词；文章与项目本地可读，评论/AI 需网络。
- 真机预览/体验版/正式版发布是所有者侧操作，未在本轮冒称完成；本机不需要 AppSecret 或 token 写进仓库。
