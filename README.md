# Rongon 博客 · 微信小程序

用 **uni-app（Vue 3 + TypeScript + Vite 5）** 实现的原生微信小程序，是 [Rongon 博客](https://www.nognor.com) 的多端之一。2026-12-20 按用户指定，以本机 React Native 端的**卡片式展示**作为界面基线完成改版；只调整展示层与对应回归测试，文章正文、分类标签、评论区、登录/昵称、搜索筛选、AI 问答等业务文案与逻辑沿用现有实现，不新增宣传语、模块或自创内容。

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
- 仓库 `project.config.json` 的 `urlCheck:false` 只适用于开发者工具联调；真机需在微信公众平台把 `https://www.nognor.com` 加入 request 合法域名。本仓库无法核实公众平台配置。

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
| 我的与登录 | `src/pages/mine/mine.vue`：RN 式账号卡（头像字标、昵称、状态、微信登录/退出）与外观、服务端、关于这个站三组圆角卡；深浅色原有逻辑保留，仅改展示与类名。昵称编辑弹层、登录校验与状态仍生效；不读取或展示微信头像/昵称。 |
| AI 问答 | `src/pages/ai/chat.vue`、`src/stores/aiChat.ts` 沿用 RN 式极简卡片/边框输入与没有 tabBar 的独立页面；全局 AI 入口不挂在该页。会话只存内存 store，清空会终止请求并复位；请求层为 `src/services/ai.ts` 的 `uni.request({enableChunked:true})` 流式 SSE。 |
| 回归测试 | `scripts/test-article-card.mjs` 与 `scripts/test-ai-fab.mjs` 已改为 RN 卡片基线断言；其余逻辑测试保留，当前共 63 项全部通过。 |

## 数据与真实素材

- `node scripts/extract-content.mjs` 从主仓库 `Program2026/content/posts/*.md` 提取文章到 `src/data/posts.generated.ts`；当前 **9 篇**、正文 **24,880 字符**（段落 195、表格 10、图片 23、标题 63、列表 19、代码 24）。文章正文没有被重写。
- `scripts/prepare-assets.cjs` 整理资源；构建不依赖主仓库 `node_modules`。
- 后端评论接口、登录接口、AI 接口与生产域名见主仓库 `Program2026/docs/wechat-miniprogram.md`。评论字段中使用 `authorId`，小程序内部映射为 `userId`；删除仅本人；昵称更新用 `PUT`。

## 本轮验证（2026-12-20，Windows）

```text
pnpm run type-check         通过（vue-tsc --noEmit）
pnpm test                   63/63 通过
  test-article-card          6/6   （RN 整卡/主题/详情/关于/项目/我的/评论区回归）
  test-ai-fab                5/5   （96rpx RN 悬浮入口、7 页挂载等）
  test-ai-history            6/6
  test-sse                  23/23
  test-ai                   18/18
  test-markdown              6/6   （含 9 篇真实语料）
pnpm run build:mp-weixin    通过，唯一输出 dist/dev/mp-weixin
```

2026-12-20 19:49 复核：`dist/build` 已删除，`dist/` 下只保留 `dev/mp-weixin` 这一个编译目录；新的 `pnpm dev:mp-weixin` 与 `pnpm build:mp-weixin` 都写这一目录，后者验证通过（`app.wxss` 3807 bytes），随后已恢复开发监听。

微信开发者工具（桌面模拟器）在**本轮最终构建**上的核对：

- 浅色下已实际加载并核对首页、文章列表、文章详情、项目列表、项目详情、关于、我的；深色下已实际加载首页、文章列表、文章详情、关于、我的。看到的是 RN 卡片式布局、圆角和语义色，文章/项目/关于原文仍在。
- 主题切换：从“我的”切到深色时 root 为 `theme-dark`，切回“跟随系统”后在本机浅色设置下为 `theme-light`；状态验证位于 `.tmp-mp-verify/rn-final/` 下的最新核对截图（仅本地过程证据，不是交付物）。
- 最终构建上，首页、“我的”均显示全局 AI 悬浮按钮；从首页点击可进入 `pages/ai/chat`。登录状态回显为 `Rongon的小程序读者`、`已登录 · 可以评论`，退出按钮可见。
- 本轮换皮没有改文章数据、搜索逻辑、评论/登录/AI 请求脚本；评论、昵称编辑、真实 AI 回答等交互此前已在开发者工具验证，并仍有对应单测。本轮最终构建只复测了卡片版页面显隐、主题、登录态回显和 AI 入口跳转，没有重新逐项走完评论发布/删除、昵称保存和真实 AI 回答。
- 临时自动化脚本和截图放在仓库外的 `.tmp-mp-verify/` 核对目录，不提交。`docs/verification/` 是更早轮次的历史归档，不代表当前 React Native 卡片版；对外不交付截图摘要或录屏，不复活旧入口/旧版式。

### 尚未验证 / 边界

1. 本轮仅做桌面开发者工具验收，未用真机检查安全区、系统字体回退、滚动手感、键盘弹起与真实微信主题跟随。
2. 文章详情样式的此前旧样式仍留在 scoped 样式块内（当前有效规则在文件末尾）；不影响本轮最终构建样式和测试，但后续可单独清理死 CSS、压缩产物体积。
3. 微信上传体验版/正式版需要所有者侧操作；本仓库不宣称已提审或上线。公众平台合法域名也无法在本仓库验证。
