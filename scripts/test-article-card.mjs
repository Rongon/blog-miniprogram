/**
 * 文章卡片与 Flutter 版式对齐的静态回归检查（不依赖微信运行时）。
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

test('ArticleCard 是 Flutter PostCard 的透明两栏布局：左侧文字、右侧 120×80 图', () => {
  const card = read('src/components/ArticleCard.vue');
  assert.doesNotMatch(card, /\bflat\b/i);
  assert.match(card, /class="article-card"/);
  assert.match(card, /\.article-card\s*\{[^}]*padding:\s*32rpx 0/);
  assert.match(card, /\.article-title\s*\{[^}]*font-size:\s*44rpx[^}]*line-height:\s*1\.25/);
  assert.match(card, /\.article-summary\s*\{[^}]*font-size:\s*24rpx[^}]*line-height:\s*1\.6/);
  assert.match(card, /\.article-thumb\s*\{[^}]*width:\s*240rpx[^}]*height:\s*160rpx/);
  assert.match(card, /\.article-thumb\s*\{[^}]*border-radius:\s*0/);
  assert.match(card, /post\.tags\.join\('  ·  '\)/);
  assert.doesNotMatch(card, /border-radius:\s*28rpx|box-shadow/);
});

test('首页和文章列表都用同一张 ArticleCard，不再传旧变体', () => {
  for (const page of ['src/pages/index/index.vue', 'src/pages/articles/articles.vue']) {
    const source = read(page);
    assert.match(source, /<ArticleCard\b/, `${page} 应渲染 ArticleCard`);
    assert.doesNotMatch(source, /\bflat\b/i, `${page} 不应使用旧卡片变体`);
  }
});

test('详情页改为 Flutter 的题图、纸面正文、评论层级，不再保留相关文章', () => {
  const detail = read('src/pages/article/detail.vue');
  assert.doesNotMatch(detail, /<ArticleCard\b|relatedPosts|related-list/);
  assert.match(detail, /<AppNavBar title="文章" \/>/);
  assert.match(detail, /class="fd-cover"/);
  assert.match(detail, /class="fd-title serif"/);
  assert.match(detail, /class="fd-body"/);
  assert.match(detail, /class="fd-comments"/);
  assert.match(detail, /content: '删掉这条评论？删了就找不回来了。'/);
  assert.doesNotMatch(detail, /related|继续阅读|KEEP READING/i);
});

test('全局主题回到 Flutter 的纸色、墨色与细线，没有旧渐变和阴影', () => {
  const app = read('src/App.vue');
  assert.match(app, /\.theme-light\s*\{[^}]*--paper:\s*#f6f2e9[^}]*--ink:\s*#1a1a1a/s);
  assert.match(app, /\.theme-dark\s*\{[^}]*--paper:\s*#15161a[^}]*--ink:\s*#e9e5da/s);
  assert.match(app, /--shadow:\s*none/);
  assert.doesNotMatch(app, /linear-gradient|radial-gradient/);
  assert.doesNotMatch(app, /\.card\s*\{/);
});

test('关于页采用 Flutter 的纯文字小节，不再有自创卡片和按钮', () => {
  const about = read('src/pages/about/about.vue');
  const site = read('src/data/site.ts');
  assert.match(about, /import SectionHeader from '@\/components\/SectionHeader\.vue'/);
  assert.match(about, /v-for="section in aboutSections"/);
  assert.match(about, /<SectionHeader :title="section\.title" \/>/);
  assert.match(site, /export const aboutSections\b/);
  assert.doesNotMatch(about, /about-dashboard|paper-card|skill-card|timeline|<button/);
  assert.match(about, /<FloatingAi id="global-ai-fab" tab \/>/);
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
