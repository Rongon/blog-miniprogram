import type { Project } from './types';

/**
 * 项目资料取自 Program2026/src/data/projects.ts（只读参考）。
 * 「已知的不足」按小程序当前真实架构改写：Web 原站评论区早期依赖托管云服务，
 * 当前 Web 与小程序均接入 nognor.com 的 Express + PostgreSQL API；离线时评论不可用。
 */
export const projects: Project[] = [
  {
    slug: 'blog',
    name: 'Blog · 技术博客与性能实验',
    tagline: '本站。同一份内容，优化前和优化后各部署一版，数字公开展示对比。',
    summary:
      '一个前端的技术博客：Markdown 在构建时编译成页面，评论区用乐观更新保证即时反馈，图片、缓存与分包策略都做过实测对照。',
    role: '独立开发',
    period: '2026.10 – 至今',
    stack: ['Vue 3', 'TypeScript', 'Vite', 'Pinia', 'Markdown-it', 'Shiki'],
    thumb: '/static/media/covers/forest-sun.jpg',
    highlights: [
      '构建时把 Markdown 编译成 HTML，客户端不下载任何解析器',
      '站内提供「优化前 / 优化后」两个入口，可现场对照首屏指标',
    ],
    links: [
      {
        label: 'GitHub 源码仓库',
        url: 'https://github.com/Rongon/Blog',
      },
    ],
    sections: [
      {
        heading: '这个站想解决什么问题',
        paragraphs: [
          '我想有一个自己的地方，把做过的东西完整写下来：为什么这么选、当时怎么验证、哪里还没做好。比起只放结论，更希望每篇文章都能看到过程。',
          '另一个目的是把「性能优化」变成能被检验的事。说某个改动更快很容易，难的是在上线之后仍能拿出可重复的测量记录，所以我干脆把优化前后都保留下来。',
        ],
      },
      {
        heading: '几个主要的技术决定',
        bullets: [
          '**文章在构建时渲染**：写了一个 Vite 插件，用 markdown-it 解析、Shiki 高亮代码块，产物里是普通 HTML，不再给浏览器塞一个 Markdown 解析器。',
          '**URL 是筛选状态的唯一数据源**：分类、标签、关键词都放在查询参数里，刷新、复制链接或后退时，看到的内容保持一致。',
          '**评论采用乐观更新**：提交后先用临时 id 上屏，成功后用服务端评论替换，失败则回滚并保留草稿；同一个 clientId 重试，避免重复提交。',
        ],
      },
      {
        heading: '性能优化这一块是怎么做的',
        paragraphs: [
          '先冻结一个未经优化的基线版本，再给每一项改动单独留证据：预期是什么、测出来是什么、有没有被测量误差骗到。只公布站内可复现的实验室数据，不把托管平台自带的能力算成自己的成绩。',
        ],
        bullets: [
          '优化前与优化后的两个版本都真实部署，站内提供入口，可以现场对照首屏指标。',
          '每一项改动都记录预期与实测；没带来收益甚至变慢的方案也保留在文章里。',
          '引用到的数字来自 Lighthouse JSON 报告，口径与复现方法写在文章中。',
        ],
      },
      {
        heading: '已知的不足',
        bullets: [
          '托管层提供的 CDN、HTTP/2 与压缩没有做过单变量对照，因此不作为优化成绩。',
          '主要测量环境是桌面实验室条件，移动真机网络与低端设备的结论仍需单独验证。',
          '评论与登录依赖线上 API，离线或服务不可用时无法发表评论、同步昵称。',
        ],
      },
    ],
  },
];

export function getProjectBySlug(slug: string): Project | undefined {
  return projects.find((project) => project.slug === slug);
}
