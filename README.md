# Rongon 博客 · 微信小程序

用 **uni-app（Vue 3 + TypeScript + Vite 5）** 实现的原生微信小程序，是 [Rongon 博客](https://www.nognor.com) 的多端之一。2026-12-20 按用户指定，以本机 React Native 端的**卡片式展示**作为界面基线完成改版；文章正文、分类标签、搜索筛选、AI 问答等文案与逻辑沿用现有实现，不新增宣传语、模块或自创内容。随后接入微信官方 `chooseAvatar` 与 `input type="nickname"`：用户可明确选择微信头像、使用昵称键盘提示，资料存到本站并展示在评论中。

- 小程序 AppID：`wx58a6562315d85284`
- 生产 API：`https://www.nognor.com`
- 后端继续复用主仓库 `Program2026` 的 Express + PostgreSQL；本仓库不包含 AppSecret、数据库密码、API Key、JWT 或登录 token。
- 远端：`git@github.com:Rongon/blog-miniprogram.git`。

## 快速开始

```powershell
Set-Location D:\FrontEnd\Program\blog-miniprogram
pnpm install
pnpm type-check
pnpm test
pnpm build:mp-weixin
pnpm dev:mp-weixin
```

- 小程序只有一份产物 `dist/dev/mp-weixin`：日常用 `pnpm dev:mp-weixin` 持续编译并监听；要冻结发布包时停掉 watcher、跑 `pnpm build:mp-weixin`，仍然写同一个目录。**不再生成 `dist/build` 或第二份产物**，历史版本交给 Git，发布与否看是否上传。
- 依赖固定为 `@dcloudio/* 3.0.0-5030920261208003`、Vue `3.4.21`、Vite `5.2.8`。
- 本地联调可在构建前设 `VITE_API_BASE`；默认 `https://www.nognor.com`。
- 仓库 `project.config.json` 的 `urlCheck:false` 只适用于开发者工具联调；真机需在微信公众平台把 `https://www.nognor.com` 加入 request、uploadFile、downloadFile 合法域名（分别用于接口、头像上传、头像加载）。本仓库无法核实公众平台配置。

## React Native 卡片式界面（2026-12-20）

参考源：`D:\FrontEnd\Program\rn-blog\src\theme\tokens.ts`、`src/components/ui.tsx`、`src/components/post-card.tsx`、`src/components/ai-assistant-button.tsx` 及 `src/app/` 下对应页面。这里对齐的是 RN 端的卡片式信息层级、语义色、圆角、描边、轻阴影与标签样式；小程序原有功能文案不因换皮被改写。

| 模块 | 当前实现 |
| --- | --- |
| 主题 | `src/stores/theme.ts` + `src/App.vue`：保留纸墨底色和原有系统/浅色/深色切换及原生导航栏同步，新增 RN 卡片语义色 `--card / --card-soft / --card-border / --accent-warm / --tag-bg / --tag-ink / --card-shadow`。浅色卡面 `#fffdf8`、边 `#e7ddcc`、暖强调 `#9e4a30`；深色卡面 `#22232b`、边 `#343640`、暖强调 `#e6a886`。 |
| 导航与悬浮入口 | `src/components/AppNavBar.vue` 采用较小的标题、圆形返回按钮和卡片色；`src/components/FloatingAi.vue` 为 RN 的 96rpx 纸色圆形 AI 按钮（墨色描边、轻阴影、AI 字标），除问答页外的 7 个页面各挂载一次，按是否有原生 tabBar 调整底部位置。原生 tabBar 为首页、文章、项目、关于、我的。 |
| 通用组件 | `src/components/ArticleCard.vue`：整卡上图下文，封面 1.9:1、圆角裁切；正文区分类小胶囊 + 日期时长、标题、摘要、标签行。`src/components/SectionHeader.vue`：暖色竖条 + 标题 + 右侧文字入口。 |
| 首页 | `src/pages/index/index.vue`：白卡首屏（主张、说明、题图与图注）、最近文章卡片列表、项目卡片、风景九宫格卡；仍为原有文案、顺序与入口。 |
| 文章列表 | `src/pages/articles/articles.vue`：技术博客标题区、搜索框、分类与标签胶囊、篇数、整卡文章列表、空态与分页；搜索和筛选逻辑未改。 |
| 文章详情 | `src/pages/article/detail.vue`：封面信息卡（3:2 封面、分类/日期/时长、标题、摘要、标签）+ Markdown 正文卡 + 评论卡；不再有相关文章或上下篇。评论后端读写、乐观更新、幂等、草稿恢复、登录归属、删除二次确认保留。 |
| Markdown | `src/components/MarkdownView.vue`、`MarkdownInline.vue` 及解析器沿用现有实现，文章正文未改；正文在白色/深色圆角卡内渲染，主题变量由根节点 `themeClass` 切换。 |
| 项目 | `src/pages/projects/projects.vue`：标题 + 单张圆角项目卡（元信息胶囊、标题、介绍、技术标签、看细节）。`src/pages/project/detail.vue`：项目信息卡、做了什么/技术栈卡、底部说明卡。原文 `做了什么`、`技术栈`、说明均保留。 |
| 关于 | `src/pages/about/about.vue` + `src/data/site.ts`：在原有“我在做什么 / 我平时用什么 / 经历 / 这个站是怎么做的”等原文基础上，每节改为 SectionHeader + 独立圆角卡，底部说明单独成卡；没有新增照片、时间线或联系模块，也没有恢复更早的自创版内容。 |
| 我的与登录 | `src/pages/mine/mine.vue`：RN 式账号卡（头像字标或上传头像、昵称、资料状态、微信登录/退出、编辑资料）与外观、服务端、关于这个站三组圆角卡；深浅色原有逻辑保留。首次登录或资料不完整会自动打开弹窗：头像用微信官方 `button open-type="chooseAvatar"`，昵称用 `input type="nickname"`。保存时先真实上传头像，再保存昵称；两项不齐时弹窗不关闭、不能发表评论。不调用 `getUserProfile`，不索取手机号，不读取 `session_key`。 |
| AI 问答 | `src/pages/ai/chat.vue`、`src/stores/aiChat.ts` 沿用 RN 式极简卡片/边框输入与没有 tabBar 的独立页面；全局 AI 入口不挂在该页。会话只存内存 store，清空会终止请求并复位；请求层为 `src/services/ai.ts` 的 `uni.request({enableChunked:true})` 流式 SSE。 |
| 回归测试 | `scripts/test-article-card.mjs`、`test-ai-fab.mjs` 为 RN 卡片基线断言；`scripts/test-profile.mjs` 覆盖官方头像/昵称控件与上传契约、首次资料完整性、先头像后昵称保存及失败留层、评论头像展示/回退与旧评论兼容；当前共 69 项全部通过。 |

## 数据与真实素材

- `node scripts/extract-content.mjs` 从主仓库 `Program2026/content/posts/*.md` 提取文章到 `src/data/posts.generated.ts`；当前 **9 篇**、正文 **24,880 字符**（段落 195、表格 10、图片 23、标题 63、列表 19、代码 24）。文章正文没有被重写。
- `scripts/prepare-assets.cjs` 整理资源；构建不依赖主仓库 `node_modules`。
- 后端评论接口、登录接口、头像接口、AI 接口与生产域名见主仓库 `Program2026/docs/wechat-miniprogram.md`。评论字段中使用 `authorId`，小程序内部映射为 `userId`；删除仅本人；昵称更新用 `PUT`。

## 微信官方头像与昵称（2026-12-20）

- `src/stores/auth.ts` 保留原有昵称校验（1–24 个 Unicode 码点、trim/NFC、控制字符/违禁词）与 JWT 更新；新增 `updateAvatar(filePath)`：用带 Bearer 的 `uni.uploadFile` 向 `POST /api/auth/me/avatar` 发送 multipart 字段 `avatar`，捕获上传失败/超时，只有响应带新 token 与有效 `user.avatarUrl` 才替换本地登录态并持久化。文件格式与大小由服务端按真实内容签名校验（客户端没有预检大小或格式）。
- `src/pages/mine/mine.vue` 的 `saveProfile` **先** `updateAvatar` 再 `updateNickname`；任何一步失败都保留弹窗和草稿、显示对应字段错误。登录用户缺头像或缺昵称时进入资料补全；我的页 `profileComplete` 与文章详情 `hasCompleteProfile` 都要求已登录、昵称有效且头像存在。退出登录会清理本地资料预览与错误状态。
- `src/pages/article/detail.vue` 评论区逐条显示 `authorAvatarUrl`（无头像或图片失败时退回默认字形头像），发表、幂等、乐观更新、草稿恢复、归属与删除确认逻辑保持不变；本地乐观评论也记录当前头像，刷新后由后端按用户表实时关联。
- 后端：`POST /api/auth/me/avatar` 返回新 token 与 `avatarUrl`；`DELETE /api/auth/me/avatar` 清空头像并删站内文件（当前用于资料移除与联调清理，弹窗没有单独的删除按钮）；资料文件存 EdgeOne Pages Blob，公开读取响应 `Cache-Control: no-store, max-age=0`。服务端校验真实图片签名并裁成 256×256 JPEG，不信任文件名和浏览器 MIME。
- 隐私边界：头像是用户自行在系统控件里选择后上传的公开资料，不是静默读取微信头像；开发工具不能完全模拟微信键盘的昵称提示与真机相册/微信头像选择器，发布前仍需所有者在公众平台配置隐私保护指引和合法域名，并用真机核对。

## 本轮验证（2026-12-20，Windows）

```text
pnpm run type-check         通过（vue-tsc --noEmit）
pnpm test                   69/69 通过
  test-article-card          6/6   （RN 整卡/主题/详情/关于/项目/我的/评论区回归）
  test-ai-fab                5/5   （96rpx RN 悬浮入口、7 页挂载等）
  test-ai-history            6/6
  test-sse                  23/23
  test-ai                   18/18
  test-markdown              6/6   （含 9 篇真实语料）
  test-profile               6/6   （官方控件/上传契约、保存顺序与失败留层、资料完整性、评论头像兼容）
pnpm run build:mp-weixin    通过，唯一输出 dist/dev/mp-weixin
```

2026-12-20 19:49 复核：`dist/build` 已删除，`dist/` 下只保留 `dev/mp-weixin` 这一个编译目录；新的 `pnpm dev:mp-weixin` 与 `pnpm build:mp-weixin` 都写这一目录，后者验证通过（`app.wxss` 3807 bytes），随后已恢复开发监听。

微信开发者工具（桌面模拟器）在**本轮最终构建**上的核对：

- 浅色下已实际加载并核对首页、文章列表、文章详情、项目列表、项目详情、关于、我的；深色下已实际加载首页、文章列表、文章详情、关于、我的。看到的是 RN 卡片式布局、圆角和语义色，文章/项目/关于原文仍在。
- 主题切换：从“我的”切到深色时 root 为 `theme-dark`，切回“跟随系统”后在本机浅色设置下为 `theme-light`；状态验证位于 `.tmp-mp-verify/rn-final/` 下的最新核对截图（仅本地过程证据，不是交付物）。
- 最终构建上，首页、“我的”均显示全局 AI 悬浮按钮；从首页点击可进入 `pages/ai/chat`。登录状态回显为 `Rongon的小程序读者`、`已登录 · 可以评论`，退出按钮可见。
- RN 卡片换皮当轮没有改文章数据、搜索逻辑、评论/登录/AI 请求脚本；随后接入头像昵称时，又在最终构建上验证了真实生产接口。
- 临时自动化脚本和截图放在仓库外的 `.tmp-mp-verify/` 核对目录，不提交。`docs/verification/` 是更早轮次的历史归档，不代表当前 React Native 卡片版；对外不交付截图摘要或录屏，不复活旧入口/旧版式。

### 头像昵称：2026-12-20 生产联调

- **自动化**：`pnpm type-check` 通过，`pnpm test` 69/69，`pnpm build:mp-weixin` 通过。主仓库 `pnpm test:api` 14/14、`pnpm typecheck` 通过。
- **工具内真实保存**：在微信开发者工具里打开「我的」→「编辑资料」，由工具代替用户把一张本地临时测试 PNG（3,789 字节）交给官方 `chooseavatar` 事件，同时把昵称输入框改为临时测试名。点击保存后页面真实请求生产 `POST /api/auth/me/avatar` 成功，再调用 `PUT /api/auth/me`；弹窗关闭，头像与昵称同时更新，重新 `wx.login` 查 `/api/auth/me` 与页面一致。头像公开 GET 为 200 `image/png`、3,789 字节、头为 `no-store, max-age=0`；重载后仍显示。
- **评论头像**：真实生产发评论后 `authorAvatarUrl` 与资料一致，评论区显示上传头像；随后真实删除评论并还原测试账号为 `Rongon的小程序读者`、头像为空（默认字母头像）；测试头像站内链接已 404。
- **未覆盖**：工具代替了系统头像选择器的点选，测试图是脚本生成的色块，不是真实微信头像；未在手机上验证微信头像候选、昵称键盘提示、拒选、弱网或平台审核。老版本曾给旧测试头像设长缓存，CDN 上可能还留有带随机文件名的旧测试图副本，数据库已不引用；新版本已改 `no-store` 并实测删除即时生效。

### 尚未验证 / 边界

1. 本轮仅做桌面开发者工具验收，未用真机检查安全区、系统字体回退、滚动手感、键盘弹起与真实微信主题跟随。
2. 文章详情样式的此前旧样式仍留在 scoped 样式块内（当前有效规则在文件末尾）；不影响本轮最终构建样式和测试，但后续可单独清理死 CSS、压缩产物体积。
3. 微信上传体验版/正式版需要所有者侧操作；本仓库不宣称已提审或上线。公众平台 request、uploadFile、downloadFile 合法域名、隐私保护指引与真机头像/昵称选择器仍需所有者确认。
