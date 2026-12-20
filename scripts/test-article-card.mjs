/**
 * React Native 卡片式版式的静态回归检查（不依赖微信运行时）。
 * 运行：node scripts/test-article-card.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => readFileSync(join(root, relativePath), 'utf8');
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test('ArticleCard 是 React Native 的整卡：上图下文、圆角、描边与轻阴影', () => {
  const card = read('src/components/ArticleCard.vue');
  assert.match(card, /class="article-card"/);
  assert.match(card, /class="article-cover-wrap"/);
  assert.match(card, /class="article-cover"/);
  assert.match(card, /\.article-card\s*\{[^}]*border:\s*2rpx solid var\(--card-border\)/);
  assert.match(card, /\.article-card\s*\{[^}]*border-radius:\s*44rpx/);
  assert.match(card, /\.article-card\s*\{[^}]*background-color:\s*var\(--card\)/);
  assert.match(card, /\.article-card\s*\{[^}]*box-shadow:\s*var\(--card-shadow\)/);
  assert.match(card, /\.article-cover-wrap\s*\{[^}]*aspect-ratio:\s*1\.9/);
  assert.match(card, /\.article-body\s*\{[^}]*padding:\s*32rpx 36rpx 36rpx/);
  assert.match(card, /\.article-title\s*\{[^}]*font-size:\s*42rpx[^}]*line-height:\s*56rpx/);
  assert.match(card, /\.article-summary\s*\{[^}]*font-size:\s*27rpx[^}]*line-height:\s*1\.6/);
  assert.match(card, /post\.tags\.join\('  ·  '\)/);
  assert.doesNotMatch(card, /article-thumb/);
});

test('首页和文章列表都用同一张 ArticleCard，不再传旧变体', () => {
  for (const page of ['src/pages/index/index.vue', 'src/pages/articles/articles.vue']) {
    const source = read(page);
    assert.match(source, /<ArticleCard\b/, `${page} 应渲染 ArticleCard`);
    assert.doesNotMatch(source, /\bflat\b/i, `${page} 不应使用旧卡片变体`);
  }
});

test('详情页为 React Native 的封面信息卡、正文卡、评论卡，不再保留相关文章', () => {
  const detail = read('src/pages/article/detail.vue');
  const template = detail.match(/<template>([\s\S]*?)<\/template>/)?.[1] ?? '';
  assert.doesNotMatch(detail, /<ArticleCard\b|relatedPosts|related-list/);
  assert.match(detail, /<AppNavBar title="文章" \/>/);
  assert.match(detail, /class="detail-card head-card"/);
  assert.match(detail, /class="detail-cover-wrap"/);
  assert.match(detail, /class="detail-card article-card"/);
  assert.match(detail, /class="fd-body"/);
  assert.match(detail, /class="detail-card comments-card"/);
  assert.match(detail, /class="fd-comments"/);
  assert.match(detail, /\.detail-cover-wrap\s*\{[^}]*aspect-ratio:\s*3 \/ 2/);
  assert.match(detail, /content: '删掉这条评论？删了就找不回来了。'/);
  assert.doesNotMatch(template, /related|继续阅读|KEEP READING|fd-rule-thick/i);
});

test('全局主题保留纸墨色并增加 React Native 卡片语义色与轻阴影', () => {
  const app = read('src/App.vue');
  assert.match(app, /\.theme-light\s*\{[^}]*--paper:\s*#f6f2e9[^}]*--ink:\s*#1a1a1a/s);
  assert.match(app, /\.theme-dark\s*\{[^}]*--paper:\s*#15161a[^}]*--ink:\s*#e9e5da/s);
  assert.match(app, /--card:\s*#fffdf8/i);
  assert.match(app, /--card-border:\s*#e7ddcc/i);
  assert.match(app, /--tag-ink:\s*#2c4a62/i);
  assert.match(app, /--card-shadow:\s*0 10rpx 28rpx rgba\(74, 52, 32, 0\.08\)/);
  assert.match(app, /--card:\s*#22232b/i);
  assert.match(app, /--card-border:\s*#343640/i);
  assert.match(app, /--tag-ink:\s*#b7cee2/i);
  assert.doesNotMatch(app, /linear-gradient|radial-gradient/);
});

test('关于页用独立卡片承载原文小节，不恢复旧版自创内容', () => {
  const about = read('src/pages/about/about.vue');
  const site = read('src/data/site.ts');
  assert.match(about, /import SectionHeader from '@\/components\/SectionHeader\.vue'/);
  assert.match(about, /v-for="section in aboutSections"/);
  assert.match(about, /<SectionHeader :title="section\.title" \/>/);
  assert.match(about, /class="about-section"/);
  assert.match(about, /class="foot-card"/);
  assert.match(site, /export const aboutSections\b/);
  assert.doesNotMatch(about, /about-dashboard|paper-card|skill-card|timeline|<button/);
  assert.match(about, /<FloatingAi id="global-ai-fab" tab \/>/);
});

test('项目、项目详情、我的与评论区都使用 React Native 卡片容器', () => {
  const projects = read('src/pages/projects/projects.vue');
  const projectDetail = read('src/pages/project/detail.vue');
  const mine = read('src/pages/mine/mine.vue');
  const detail = read('src/pages/article/detail.vue');
  assert.match(projects, /class="project"/);
  assert.match(projects, /\.project\s*\{[^}]*margin-top:\s*36rpx[^}]*border-radius:\s*44rpx/s);
  assert.match(projectDetail, /class="detail-card hero-card"/);
  assert.match(projectDetail, /class="detail-card content-card"/);
  assert.match(projectDetail, /class="detail-card note-card"/);
  assert.match(mine, /class="account-card"/);
  assert.match(mine, /class="group-card"/);
  assert.match(mine, /class="group-card about-card"/);
  assert.match(detail, /class="fd-login-box"/);
  assert.match(detail, /class="fd-comment-item"/);
  assert.match(detail, /\.fd-comment-item\s*\{[^}]*border-radius:\s*32rpx[^}]*background-color:\s*var\(--card-soft\)/s);
});

let passed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}
console.log(`${passed}/${tests.length} passed (test-article-card)`);
