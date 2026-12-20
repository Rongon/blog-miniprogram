/**
 * 文章卡片外观的静态回归检查（不依赖微信运行时）。
 * 运行：node scripts/test-article-card.mjs
 * 防止首页或文章列表重新引入透明的扁平行样式。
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

test('ArticleCard 使用全局卡片外观且不再有 flat 变体', () => {
  const card = read('src/components/ArticleCard.vue');
  assert.doesNotMatch(card, /\bflat\b/i);
  assert.match(card, /class="article-card card"/);
  assert.match(card, /\.article-card\s*\{[^}]*overflow:\s*hidden/);
  assert.doesNotMatch(card, /background-color:\s*transparent/);
  assert.match(card, /class="article-thumb"/, '文章缩略图应保留在右侧');
  assert.match(card, /post\.tags\.join\('  ·  '\)/, '标签用间隔点排成一行');
});

test('首页和文章列表的 ArticleCard 调用都不传 flat', () => {
  const pages = [
    'src/pages/index/index.vue',
    'src/pages/articles/articles.vue',
  ];
  for (const page of pages) {
    const source = read(page);
    assert.match(source, /<ArticleCard\b/, `${page} 应渲染 ArticleCard`);
    assert.doesNotMatch(source, /\bflat\b/i, `${page} 不应再使用扁平文章样式`);
  }
});

test('详情页改为封面、正文、评论的纵向层级，不再保留相关文章', () => {
  const detail = read('src/pages/article/detail.vue');
  assert.doesNotMatch(detail, /<ArticleCard\b|relatedPosts|related-list/);
  assert.match(detail, /class="cover-wrap"/);
  assert.match(detail, /class="detail-title serif"/);
  assert.match(detail, /class="article-body"/);
  assert.match(detail, /class="comments-section"/);
});

test('统一卡片沿用全局卡片 token（surface / line-soft / 28rpx 圆角）', () => {
  const app = read('src/App.vue');
  const cardRule = app.match(/\.card\s*\{([^}]*)\}/s);
  assert.ok(cardRule, 'App.vue 应定义全局 .card');
  assert.match(cardRule[1], /background-color:\s*var\(--surface\)/);
  assert.match(cardRule[1], /border:\s*2rpx solid var\(--line-soft\)/);
  assert.match(cardRule[1], /border-radius:\s*28rpx/);
});

test('关于页由数据驱动的统一卡片和 SectionHeader 组成', () => {
  const about = read('src/pages/about/about.vue');
  const site = read('src/data/site.ts');
  assert.match(about, /import SectionHeader from '@\/components\/SectionHeader\.vue'/);
  assert.match(about, /v-for="section in aboutSections"[^>]*class="about-card card"/);
  assert.match(about, /<SectionHeader :title="section\.title" \/>/);
  assert.match(about, /v-for="paragraph in section\.paragraphs"/);
  assert.match(about, /v-for="bullet in section\.bullets \|\| \[\]"/);
  assert.match(site, /export const aboutSections\b/);
  assert.doesNotMatch(about, /about-dashboard|paper-card|skill-card|timeline/);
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
