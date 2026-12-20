/**
 * 文章卡片外观的静态回归检查（不依赖微信运行时）。
 * 运行：node scripts/test-article-card.mjs
 * 防止首页、文章列表或文章详情重新引入透明的扁平行样式。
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
  assert.match(card, /:class="\['article-card',\s*'card',/);
  assert.match(card, /\.article-card\s*\{[^}]*overflow:\s*hidden/);
  assert.doesNotMatch(card, /background-color:\s*transparent/);
});

test('首页、文章列表和文章详情的所有 ArticleCard 调用都不传 flat', () => {
  const pages = [
    'src/pages/index/index.vue',
    'src/pages/articles/articles.vue',
    'src/pages/article/detail.vue',
  ];
  for (const page of pages) {
    const source = read(page);
    assert.match(source, /<ArticleCard\b/, `${page} 应渲染 ArticleCard`);
    assert.doesNotMatch(source, /\bflat\b/i, `${page} 不应再使用扁平文章样式`);
  }
});

test('详情页相关文章外层只负责布局，不再包第二层卡片', () => {
  const detail = read('src/pages/article/detail.vue');
  const style = detail.slice(detail.indexOf('<style'));
  const relatedRule = style.match(/\.related-list\s*\{[^}]*\}/s);
  assert.equal(relatedRule, null, '相关文章应直接由 ArticleCard 提供卡片外观');
});

test('统一卡片沿用全局卡片 token（surface / line-soft / 28rpx 圆角）', () => {
  const app = read('src/App.vue');
  const cardRule = app.match(/\.card\s*\{([^}]*)\}/s);
  assert.ok(cardRule, 'App.vue 应定义全局 .card');
  assert.match(cardRule[1], /background-color:\s*var\(--surface\)/);
  assert.match(cardRule[1], /border:\s*2rpx solid var\(--line-soft\)/);
  assert.match(cardRule[1], /border-radius:\s*28rpx/);
});

test('关于页的统计、说明、技术栈和工作与学习时间线统一使用全局 card', () => {
  const about = read('src/pages/about/about.vue');
  for (const className of ['about-dashboard card', 'skill-card card', 'timeline card']) {
    assert.ok(about.includes(`class="${className}"`), `关于页缺少统一卡片：${className}`);
  }
  assert.equal((about.match(/class="paper-card card"/g) ?? []).length, 2, '两块说明内容都应使用全局卡片');

  const style = about.slice(about.indexOf('<style'));
  for (const selector of ['about-dashboard', 'paper-card', 'skill-card', 'timeline']) {
    const rule = style.match(new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`, 's'));
    assert.ok(rule, `关于页应保留 .${selector} 的布局样式`);
    assert.doesNotMatch(rule[1], /background-color|border-radius|box-shadow|(^|;)\s*border:/s,
      `.${selector} 不应重复定义全局卡片外观`);
  }
  const timelineRule = style.match(/\.timeline\s*\{([^}]*)\}/s);
  assert.match(timelineRule[1], /padding:/, '时间线卡片应有内边距');
  assert.match(style, /\.timeline-dot\s*\{[^}]*border:\s*4rpx solid var\(--surface\)/s,
    '时间线圆点应贴合卡片底色');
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
