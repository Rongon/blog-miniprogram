# Rongon 博客 · 微信小程序

用 **uni-app（Vue 3 + TypeScript + Vite 5）** 实现的原生微信小程序，是 [Rongon 博客](https://www.nognor.com) 的多端之一。2026-12-20 以本地 Flutter 端 `D:\FrontEnd\Program\flutter\app\lib` 为唯一界面基线，完成了严格对齐：页面结构、配色 tokens、字体层级、间距、组件形态、文案与交互均照 Flutter 版移植；只替换语言、框架与平台能力，不再保留自创的卡片、标语、按钮或页面模块。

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

- `pnpm build:mp-weixin` 输出 `dist/build/mp-weixin`（发布构建）；`pnpm dev:mp-weixin` 输出 `dist/dev/mp-weixin` 并监听。微信开发者工具导入目录时不要混用 dev/build。
- 依赖固定为 `@dcloudio/* 3.0.0-5030920261208003`、Vue `3.4.21`、Vite `5.2.8`。
- 本地联调可在构建前设 `VITE_API_BASE`；默认 `https://www.nognor.com`。
- 仓库 `project.config.json` 的 `urlCheck:false` 只适用于开发者工具联调；真机需在微信公众平台把 `https://www.nognor.com` 加入 request 合法域名。本仓库无法核实公众平台配置。

## 与 Flutter 对齐的范围（2026-12-20）

参考源：`D:\FrontEnd\Program\flutter\app\lib\`（`ui/theme.dart`、`ui/shell.dart`、`ui/widgets/`、`ui/pages/`、`content/site.dart`、`state/ai_chat_controller.dart`、`data/ai_chat_service.dart` 等）。页面文案逐项取自 Flutter 端；仅保留微信平台必须的实现差异。

| 模块 | 当前实现 |
| --- | --- |
| 主题 | `src/stores/theme.ts` + `src/App.vue`：颜色 token 取自 `theme.dart`（浅色纸面 `#f6f2e9/#ede8dc`、深色 `#15161a/#1f2027`、墨色 `#1a1a1a/#e9e5da`、强调色 `#1f3a5f/#9db9da` 等）。主题三态按 Flutter 循环：跟随系统 → 浅色 → 深色 → 跟随系统；仅把系统偏好/外观设置留在本机，并同步原生导航栏、tabBar、背景色。 |
| 导航与外壳 | `src/App.vue` 提供各页共用的外壳背景；`src/components/AppNavBar.vue` 对应 Flutter 的自绘返回/标题导航；`src/components/FloatingAi.vue` 按 `ai_assistant_button.dart` 实现全局纸色圆形 AI 悬浮按钮，除 AI 页外的 7 个页面各挂载一次，按 tab 页面/普通页面调整底部偏移；首页旧 AI 卡片已删除。原生 tabBar 为首页、文章、项目、关于、我的。 |
| 首页 | `src/pages/index/index.vue`：站点主张、题图与 caption、最近文章（`ArticleCard` 两栏：左文右 120×80 图）、做过项目、风景九宫格；文案与顺序照 `home_page.dart`。 |
| 文章列表 | `src/pages/articles/articles.vue`：`技术博客` 标题与英文副标、搜索、分类与标签 chips、数量、文章列表；搜索逻辑支持标题/摘要/标签；空态与清除沿用 Flutter 用语。 |
| 文章详情 | `src/pages/article/detail.vue`：全宽封面、分类/日期/时长、标题、摘要、标签、Markdown 正文、文末评论；不再有上下篇或相关文章。评论的后端读写、乐观更新、幂等、草稿恢复与登录归属仍保留（微信登录为本平台必需）。 |
| Markdown | `src/components/MarkdownView.vue`、`MarkdownInline.vue`：按 `article_markdown.dart` 的字体、行高、标题细线、列表、引用、表格、代码块与复制按钮、链接和内联代码样式；深浅色变量由根节点 `themeClass` 切换。解析器沿用 `src/utils/markdown.ts`，无 `v-html`、无 DOM。 |
| 项目 | `src/pages/projects/projects.vue`、`src/pages/project/detail.vue`：照 Flutter `projects_page.dart` / `project_detail_page.dart` 的标题、说明、`做了什么` 要点、`技术栈` chips 和底部技术说明；不再保留自创项目封面大卡等。 |
| 关于 | `src/pages/about/about.vue` + `src/data/site.ts`：照 `about_page.dart` 的纯文字小节（我在做什么 / 我平时用什么 / 经历 / 这个站是怎么做的），无自创照片墙、联系按钮、时间线卡片。 |
| 我的与登录 | `src/pages/mine/mine.vue`：照 `mine_page.dart` 的账户区、外观、服务端、关于区排版；只把 Flutter 的 GitHub 登录替换为微信端实际需要的 `wx.login` 登录/退出，并保留站内昵称维护弹层（不读取微信头像或昵称）。未登录显示 `未登录`、`登录后可评论`、`用微信登录`；登录后显示 `已登录 · 可以评论`、`退出`。 |
| AI 问答 | `src/pages/ai/chat.vue`、`src/stores/aiChat.ts`：以 `ai_chat_page.dart` / `ai_chat_controller.dart` 为准，自绘顶部返回 + `AI 助手`，无 tabBar、无悬浮球；按状态展示空态引导、消息、生成中、停止、错误；清空终止请求并复位。会话与 Flutter 一样**只在内存中**（provider/store 级共享），不再写入本机存储；页脚的说明和输入长度等文案照 Flutter。请求层仍为 `src/services/ai.ts`（`uni.request({enableChunked:true})` 真实流式 SSE）。 |
| 其他 | `scripts/test-article-card.mjs`、`test-ai-fab.mjs`、`test-ai-history.mjs` 更新为上述 Flutter 对齐契约；旧的自创 UI 相关静态组件未再挂载。 |

## 数据与真实素材

- `node scripts/extract-content.mjs` 从主仓库 `Program2026/content/posts/*.md` 提取文章到 `src/data/posts.generated.ts`；当前 **9 篇**、正文 **24,880 字符**（段落 195、表格 10、图片 23、标题 63、列表 19、代码 24）。文章正文没有被重写。
- `scripts/prepare-assets.cjs` 整理资源；构建不依赖主仓库 `node_modules`。
- 后端评论接口、登录接口、AI 接口与生产域名见主仓库 `Program2026/docs/wechat-miniprogram.md`。评论字段中使用 `authorId`，小程序内部映射为 `userId`；删除仅本人；昵称更新用 `PUT`。评论区的微信登录卡片是微信端接入所需，不属于额外视觉模块。

## 最终验证（2026-12-20，Windows）

```text
pnpm run type-check         通过（vue-tsc --noEmit）
pnpm test                   63/63 通过
  test-article-card          5/5
  test-ai-fab                5/5
  test-ai-history            6/6   （已改为内存 store 契约）
  test-sse                  23/23
  test-ai                   18/18
  test-markdown              6/6   （含 9 篇真实语料）
pnpm run build:mp-weixin    通过，输出 dist/build/mp-weixin
```

微信开发者工具（桌面模拟器）最终构建运行检查：

- 逐页核对首页、文章列表、文章详情、项目列表、项目详情、关于、我的、AI 助手：主题浅色/深色、标题、正文、按钮、页面结构和关键文案均按 Flutter 对齐版本渲染。
- 首页搜索链路之外，文章页输入 `TypeScript` 后出现筛选结果与清除按钮，清空后恢复全部文章；详情页正文、表格、代码块、评论区块正常渲染。
- 主题三态切换：浅色 → 深色 → 跟随系统/浅色；已确认首页、我的、文章详情、AI 空白页在深色下 root 带有 `theme-dark`，并修复了 Markdown 在深色下正文颜色被局部变量覆盖的问题。验证结束已恢复 `跟随系统`（当前系统为浅色）。
- 真实线上 AI：在最终构建上从首页点击全局 AI 悬浮按钮进入 `pages/ai/chat`，发送消息后观察到停止按钮/等待态，最终收到真实回答（`收到`）并渲染；清空后恢复空态引导。此前同一桌面模拟器还验证了返回首页后再次进入对话仍在。会话只在内存中，不写入本机持久化存储。
- 最终构建上重新验证了真实微信登录：点击 `用微信登录` 后显示 `已登录 · 可以评论` 与 `退出`，点击账户名可打开 `修改昵称` 弹层（当前昵称 `Rongon的小程序读者`），取消可正常关闭。尚未用本轮最终构建再次发布线上评论；评论 API、乐观发布/幂等/删除逻辑在前一轮真实构建验证通过，本轮只改了展示行为与错误兜底文案并用单测覆盖。公开评论保持既有内容，临时测试评论早前已清理。
- 自动化脚本与仅本地检查用截图位于忽略目录 `.tmp-mp-verify/`，不属于交付物；`docs/verification/` 是早期版本的历史归档，不代表当前 Flutter 严格对齐版；本轮按用户要求不生成截图摘要或录屏。

### 尚未验证 / 边界

1. 未重新生成微信真机预览二维码、未上传体验版/正式版。此前扫码验证的预览属于旧版；当前严格对齐版仅完成开发者工具运行验收，真机安全区、字体回退、滚动手感、键盘与系统深色跟随仍需真机确认。
2. 真实 SSE 回答已显示并观察到等待态；逐 chunk 增量渲染、停止按钮和弱网分支主要由单元测试覆盖，未逐一手工模拟。
3. 评论原生确认弹层、剪贴板、图片预览、表格横向滚动等原生手势未在真机逐一验收。
4. 包体体积与微信上传代码质量检查未在本轮最终复核。
5. 文档不宣称上线或提审完成；部署、体验版、正式版为所有者侧操作。
