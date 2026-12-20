import type { GalleryPhoto } from './types';

/**
 * 展示层文案与 Flutter 端对齐；仅把平台与技术栈名词换成小程序的实际实现。
 * 文章、照片等原始内容不在这里改写。
 */
export const siteSubtitle = 'UNI-APP · VUE 3 · EXPRESS · POSTGRESQL';
export const aboutSubtitle = '大前端 · 中后台系统 · 性能实验';

export interface AboutSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface ProjectEntry {
  title: string;
  meta: string;
  description: string;
  highlights: string[];
  stack: string[];
}

export const site = {
  name: 'Rongon',
  owner: '曾泽龙',
  heroTitle: '我做大前端，也在做 AI 相关的东西。',
  heroSubtitle: '这个站点本身就是一个可测量的实验品——同一份内容，优化前和优化后各部署一版，数字都摆在明面上。',
  heroCaption: '题图 · 海岸线，下午四点',
  heroImage: '/static/media/photos/coast-10.jpg',
  gallery: [
    { src: '/static/media/photos/coast-02.jpg', alt: '浪与沙滩' },
    { src: '/static/media/photos/coast-03.jpg', alt: '正午的海面' },
    { src: '/static/media/photos/coast-04.jpg', alt: '回程路上' },
    { src: '/static/media/photos/coast-05.jpg', alt: '浪打礁石' },
    { src: '/static/media/photos/coast-06.jpg', alt: '远处的海岸线' },
    { src: '/static/media/photos/coast-07.jpg', alt: '清早的海雾' },
    { src: '/static/media/photos/coast-08.jpg', alt: '海边的树' },
    { src: '/static/media/photos/coast-09.jpg', alt: '拍岸的浪' },
    { src: '/static/media/photos/coast-11.jpg', alt: '礁石与浪花' },
  ] as GalleryPhoto[],
};

export const blogProject: ProjectEntry = {
  title: 'Blog · 技术博客与性能实验',
  meta: '独立开发 · 2026.10 – 至今',
  description: '本站。同一份内容，优化前后各部署一版，数字公开展示对比。',
  highlights: [
    '构建时把 Markdown 编译成 HTML，浏览器不做渲染转换',
    '站内提供优化前 / 优化后两个入口，同一份源码构建两次，数字可对照',
  ],
  stack: ['Vue 3', 'TypeScript', 'Vite', 'Pinia', 'Markdown-it', 'Shiki'],
};

export const aboutSections: AboutSection[] = [
  {
    title: '我在做什么',
    paragraphs: [
      '这几年主要做中后台系统：表单、表格、详情、权限这些东西。重复的部分抽成可复用的配置和组件，让新页面尽量靠拼装完成。',
      '业余时间在做这个站点，一半是为了写东西，一半是为了把「怎么验证一件事真的变快了」当成一个正经问题来对待。',
    ],
  },
  {
    title: '我平时用什么',
    paragraphs: [],
    bullets: [
      '语言：JavaScript / TypeScript / HTML / CSS / SCSS',
      '框架：Vue 3 / React / uni-app',
      '工程化：Vite / Webpack / pnpm / ESLint / Prettier / Git',
      '常用库：Vue Router / Pinia / Element Plus / Axios',
    ],
  },
  {
    title: '经历',
    paragraphs: [],
    bullets: ['2023 – 至今　前端开发 · 中后台系统', '2019 – 2023　江苏科技大学 · 物联网工程 · 本科'],
  },
  {
    title: '这个站是怎么做的',
    paragraphs: [],
    bullets: [
      '文章是 Markdown，放在仓库里，构建的时候编译成 HTML，浏览器不做这一步',
      '登录走微信登录，评论存在自己的 PostgreSQL 里，uni-app 与 Web 共用一套 /api 接口',
      '性能优化是逐项实测的，站内保留了两个版本，随时可以对照',
    ],
  },
];
