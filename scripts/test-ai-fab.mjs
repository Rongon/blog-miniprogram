/**
 * 全局 AI 悬浮入口的静态回归检查（与 React Native ai-assistant-button.tsx 对齐）。
 * 运行：node scripts/test-ai-fab.mjs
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

const pageEntries = JSON.parse(read('src/pages.json')).pages;
const chatPage = 'pages/ai/chat';
const sourceOf = (path) => `src/${path}.vue`;

test('悬浮入口是带无障碍名称的按钮，有按压态并锁住重复跳转', () => {
  const fab = read('src/components/FloatingAi.vue');
  assert.match(fab, /<button\b[^>]*hover-class="ai-fab-pressed"[^>]*aria-label="打开 AI 助手"[^>]*@tap="openChat"/s);
  assert.match(fab, /:hover-start-time="0"/);
  assert.match(fab, /:hover-stay-time="120"/);
  assert.match(fab, /<text class="ai-fab-text">AI<\/text>/);
  assert.match(fab, /if \(opening\.value\) return;/);
  assert.match(fab, /opening\.value = true;/);
  assert.match(fab, /url: '\/pages\/ai\/chat'/);
  assert.match(fab, /complete:\s*\(\)\s*=>\s*\{[\s\S]*?opening\.value = false;/);
});

test('每个非问答页只挂载一次全局入口；问答页自身不挂载', () => {
  assert.equal(pageEntries.length, 8);
  for (const entry of pageEntries) {
    const source = read(sourceOf(entry.path));
    const imports = source.match(/^import FloatingAi from '@\/components\/FloatingAi\.vue';$/gm) ?? [];
    const usages = source.match(/<FloatingAi\b[^>]*\/>/g) ?? [];
    if (entry.path === chatPage) {
      assert.equal(imports.length + usages.length, 0, '问答页自身不应出现悬浮入口');
      continue;
    }
    assert.equal(imports.length, 1, `${entry.path} 应只导入一次 FloatingAi`);
    assert.equal(usages.length, 1, `${entry.path} 应只挂载一次 FloatingAi`);
    assert.match(usages[0], /id="global-ai-fab"/, `${entry.path} 应保留稳定的组件标识`);
  }
});

test('五个原生 tabBar 页面传 tab；两个普通详情页不传 tab', () => {
  const tabPages = JSON.parse(read('src/pages.json')).tabBar.list.map((item) => item.pagePath);
  assert.equal(tabPages.length, 5);
  for (const entry of pageEntries) {
    if (entry.path === chatPage) continue;
    const source = read(sourceOf(entry.path));
    const usage = source.match(/<FloatingAi\b[^>]*\/>/)?.[0] ?? '';
    assert.equal(/\btab\b/.test(usage), tabPages.includes(entry.path), `${entry.path} 的 tab 标记不符合页面类型`);
  }
});

test('入口按 React Native 悬浮按钮的 96rpx 纸色圆、墨色描边与轻阴影实现，并按 tab 调整位置', () => {
  const fab = read('src/components/FloatingAi.vue');
  const style = fab.slice(fab.indexOf('<style scoped>'));
  const rule = style.match(/\.ai-fab\s*\{([^}]*)\}/s)?.[1] ?? '';
  assert.match(rule, /position:\s*fixed/);
  assert.match(rule, /right:\s*32rpx/);
  assert.match(rule, /bottom:\s*calc\(32rpx \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(rule, /z-index:\s*40/);
  assert.match(rule, /width:\s*96rpx/);
  assert.match(rule, /height:\s*96rpx/);
  assert.match(rule, /border-radius:\s*50%/);
  assert.match(rule, /border:\s*2rpx solid var\(--ink\)/);
  assert.match(rule, /background-color:\s*var\(--paper\)/);
  assert.match(rule, /box-shadow:\s*0 2rpx 4rpx rgba\(0, 0, 0, 0\.25\)/);
  assert.match(style, /\.ai-fab-tab\s*\{[^}]*bottom:\s*32rpx/s);
  assert.match(style, /\.ai-fab-pressed\s*\{[^}]*opacity:\s*0\.9/s);
  assert.match(style, /\.ai-fab-text\s*\{[^}]*font-size:\s*27rpx/s);
  assert.match(style, /\.ai-fab-text\s*\{[^}]*line-height:\s*36rpx/s);
  assert.doesNotMatch(fab, /ai-fab-spacer|ai-fab-layer/);
});

test('首页采用 React Native 的卡片式首屏、文章、项目与图集；旧 AI 入口已移除', () => {
  const index = read(sourceOf('pages/index/index'));
  const about = read(sourceOf('pages/about/about'));
  const mine = read(sourceOf('pages/mine/mine'));
  const site = read('src/data/site.ts');

  for (const [name, source] of [['首页', index], ['关于页', about], ['我的', mine]]) {
    assert.doesNotMatch(source, /goAi\b/, `${name}不应再保留旧的 AI 跳转函数`);
    assert.doesNotMatch(source, /\/pages\/ai\/chat/, `${name}只能通过 FloatingAi 打开问答页`);
  }
  assert.doesNotMatch(index, /问 AI 助手/);
  assert.doesNotMatch(index, /class="ai-entry|ai-entry-hover|hero-btn-ghost/);
  assert.doesNotMatch(index, /开始阅读|class="hero-card/);
  assert.match(index, /<view class="hero">/);
  assert.match(index, /class="hero-title serif"/);
  assert.match(index, /<SectionHeader title="最近写的" trailing="全部文章 →" @trailing="goArticles" \/>/);
  assert.match(index, /<SectionHeader title="做过的项目" trailing="全部项目 →" @trailing="goProjects" \/>/);
  assert.match(index, /<SectionHeader title="风景图片" \/>/);
  assert.match(index, /posts\.slice\(0, 8\)/, '首页展示最近 8 篇文章');
  assert.doesNotMatch(about, /class="ai-cta|ai-cta-/);
  assert.doesNotMatch(mine, /博客 AI 助手/);
  assert.doesNotMatch(site, /\baiTitle\b|\baiDescription\b/);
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
console.log(`${passed}/${tests.length} passed (test-ai-fab)`);
