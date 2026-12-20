# 真实验证证据（2026-12-19 晚；历史归档）

环境：Windows、微信开发者工具 **2.02.2612010 Stable**、AppID `wx58a6562315d85284`、生产 API `https://www.nognor.com`。

这些图片来自开发者工具自动化的真实运行；登录、昵称、评论和 AI 都请求了线上服务，不是静态页面或设计稿。早期页面截图来自修复评论归属前的同一界面，评论归属修复后的运行证据单独标注。

> **2026-12-20 更新**：本目录记录的是卡片样式统一修复之前的状态。旧图中文章列表从第 2 篇起、首页后两条最近文章以及详情页相关文章仍是透明扁平行，**不代表最终 UI**。2026-12-20 已统一 `ArticleCard` 的卡片外观并完成开发者工具复验，见主 README 的“文章卡片统一”和验证记录；按用户要求，本轮不再重做截图摘要或录屏，因此没有替换本目录的历史文件。

| 文件 | 内容 |
| --- | --- |
| `home.png`、`articles.png`、`article.png` | 首页、文章列表 9 篇、真实文章详情 |
| `articles-search.png` | 输入 `TypeScript` 后显示找到 1 篇和 1 张卡片 |
| `ai-live.png` | 真实请求线上 AI，返回内容显示在对话气泡；**只证明完整回复到达，不证明逐字增量** |
| `projects.png`、`project.png`、`about.png` | 真实项目列表（1 个）、项目详情、关于页 |
| `mine.png`、`mine-dark.png`、`articles-dark.png` | 未登录我的页，深色切换与离开我的页后保持 |
| `login-result.png` | 真实微信登录成功后的已登录界面；无头像 |
| `nickname-too-long.png`、`nickname-saved.png`、`nickname-updated.png` | 25 字被前端拦截；保存合法昵称并替换本地资料；再次修改后的最终昵称“Rongon的小程序读者” |
| `comment-posted.png` | 发表评论成功，toast“评论已发布”；此时公开 API 已可查到这条真实测试数据 |
| `delete-modal-open.png` | 本人评论的删除原生确认弹窗（保留/删除） |
| `comment-own-after-fix.png` | 修复 `2124e73` 并重新载入最终构建后，重进文章页仍识别本人评论；自动断言 `.comment-me` 1 个、`.comment-delete` 1 个。该实例窗口截图较小，只作修复回归证据 |
| `comment-deleted-9421.png` | 走确认分支后真实 DELETE 成功，toast“评论已删除”；公开 API 回到原有 1 条 `Rongon:123`，测试评论已清理。截图较小，只作回归证据 |

## 自动化实测摘要

- 真实微信登录：存储中出现 token，`user.login = "微信用户"`、`name=""`、无头像；随后昵称保存、修改与 `GET /api/auth/me` 一致。
- 评论发布：用真实 token `POST /api/comments` 成功，公开 GET 返回 2 条；测试正文为“ 小程序端到端验证：真实登录、昵称、发表和删除评论（测试后将删除）”。公开 API 中作者名显示最终昵称 `Rongon的小程序读者`。
- 发现并修复：重新加载后，前端 `normalizeServerComment` 未把服务端 `authorId` 映射为内部 `userId`，导致“我”和删除入口消失。修复后工具日志：`delete 1 me 1 items 2`（重载状态）；随后 `own UI entries: 1 me badges: 1`。
- 删除：真实原生弹窗展示已截图；DevTools 自动化协议无法定位并点击弹窗内的“删除”，因此用 mock 让 `uni.showModal` 返回 `confirm: true` 走到真实删除分支。日志：`removed from UI: true items now: 1 delete links now: 0`、`after delete API: 1 still contains test body: false`、`remaining public comments: Rongon:123`。未冒称由自动化真实点击了原生按钮。
- AI：真实 HTTP 请求返回并在界面展示完整回复；工具中未确认每个 SSE chunk 的增量渲染，真机弱网/停止/限流仍需验收。
- 最终复跑：小程序 `pnpm test` 23/23 + 18/18 + 6/6，`pnpm type-check`、`pnpm build:mp-weixin` 通过；后端 `pnpm test:api` 9/9、`pnpm typecheck` 通过。

## 演示视频说明

`demo.mp4`（H.264、828×1792、约 43.6 秒）是**由上面真实运行截图按操作顺序合成的功能演示视频，不是连续屏幕录制**，没有配音、没有展示手指点击，也没有真机画面。它展示的是 2026-12-19 修复卡片统一之前的界面和已经实测的功能结果；最终卡片视觉以主 README 的 2026-12-20 复验记录为准，未另制视频。真实删除的原生弹窗按钮动作没有视频，只有截图与自动化日志。真机预览/体验版需所有者按主文档步骤操作。
