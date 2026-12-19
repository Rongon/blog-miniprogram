import type { GalleryPhoto } from './types';

export interface SkillGroup {
  label: string;
  items: string[];
}

export interface TimelineItem {
  period: string;
  title: string;
  description: string;
}

export const site = {
  name: 'Rongon',
  owner: '曾泽龙',
  role: '前端工程师',
  positioning: '大前端 · 中后台系统 · 性能实验',
  heroTitle: '我做大前端，也在做 AI 相关的东西。',
  heroLede:
    '这个站点本身就是一个可测量的实验品——同一份内容，优化前和优化后各部署一版，数字都摆在明面上。',
  intro:
    '这里是曾泽龙的技术博客。写前端与性能实验，记录做过的事和验证过程，也收藏一些生活里的照片。',
  heroCaption: '题图 · 海岸线，下午四点',
  heroImage: '/static/media/photos/coast-10.jpg',
  aiTitle: '有技术问题？问问 AI 助手',
  aiDescription: '匿名可用，支持连续追问。回答由 AI 生成，涉及事实请自行核对。',
  coastlineSlug: 'coastline',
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

export const skillGroups: SkillGroup[] = [
  { label: '语言', items: ['JavaScript', 'TypeScript', 'HTML', 'CSS', 'SCSS'] },
  { label: '框架', items: ['Vue 3', 'React', 'uni-app'] },
  { label: '工程化', items: ['Vite', 'Webpack', 'pnpm', 'ESLint', 'Prettier', 'Git'] },
  { label: '常用库', items: ['Vue Router', 'Pinia', 'Element Plus', 'Axios'] },
];

export const timeline: TimelineItem[] = [
  {
    period: '2023 – 至今',
    title: '前端开发',
    description: '做中后台系统，参与团队页面搭建与可复用物料组件的建设。',
  },
  {
    period: '2019 – 2023',
    title: '江苏科技大学 · 物联网工程 · 本科',
    description: '主修计算机网络、数据结构与算法、操作系统、数据库系统概论等课程。',
  },
];

export const aboutNow = [
  '我的日常是做中后台系统。表单、表格、详情和权限的重复度很高，所以我一直在琢磨怎么把它们抽成可复用的配置和组件，让新页面不用每次从头写一遍。',
  '业余时间做这个站点，把它当成一个可以反复验证的地方：一个小改动到底有没有让页面更快？怎么测才不会骗自己？这些问题比结论本身更有意思。',
];

export const aboutStack = [
  { label: 'Web 端', value: 'Vue 3 · TypeScript · Vite · Pinia' },
  { label: '内容与接口', value: 'Express · PostgreSQL · 现有线上 API' },
  { label: '小程序', value: 'uni-app · Vue 3 · TypeScript · 原生微信能力' },
  { label: '内容维护', value: 'Markdown 文章 · 构建时生成数据' },
];

/** Web 关于页公开展示的联系方式；小程序仅提供复制，不调用不可用的 mailto。 */
export const contactEmail = '13035813904@163.com';
