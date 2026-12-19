/**
 * 小程序 Markdown → 节点解析器测试 + 真实文章语料回归。
 * 运行：node scripts/test-markdown.mjs
 * 说明：解析器不产生 HTML / 不依赖 DOM；这里只验证数据结构与安全过滤，最终显示仍需在微信开发者工具/真机确认。
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  markdownToPlainText,
  parseInline,
  parseMarkdown,
  sanitizeHref,
  sanitizeImageSrc,
} from '../src/utils/markdown.ts';
import { posts } from '../src/data/posts.generated.ts';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

const BLOCK_TYPES = new Set(['heading', 'paragraph', 'code', 'list', 'quote', 'table', 'hr', 'image']);
const SAFE_HREF = /^(https?:\/\/|mailto:|#|\/(?!\/))/i;
const SAFE_IMAGE = /^(\/static\/|https:\/\/)/i;

function textOf(tokens) {
  return tokens.map((token) => token.text).join('');
}

function* allInlineTokenGroups(blocks) {
  for (const block of blocks) {
    if (block.type === 'heading' || block.type === 'paragraph') yield block.tokens;
    else if (block.type === 'list') for (const item of block.items) yield item;
    else if (block.type === 'quote') for (const paragraph of block.paragraphs) yield paragraph;
    else if (block.type === 'table') {
      for (const cell of block.header) yield cell;
      for (const row of block.rows) for (const cell of row) yield cell;
    }
  }
}

/* ---------------- 合成 Markdown：全部块级/行内语法 ---------------- */

test('块级语法：标题、段落、列表、引用、代码块、表格、分隔线、图片各归其位', () => {
  const source = [
    '# 一级标题',
    '',
    '段落含 **加粗**、*斜体*、~~删除~~、`inline code` 与 [链接](https://example.com/a_(b))。',
    '',
    '- 项目一 **重点**',
    '- 项目二 `code`',
    '',
    '1. 第一',
    '2. 第二',
    '',
    '> 引用第一行',
    '> **引用加粗**',
    '',
    '```ts',
    'const x = 1 < 2 && 3 > 2;',
    '```',
    '',
    '| 列一 | 列二 |',
    '| :--- | ---: |',
    '| A | **B** |',
    '| C | D |',
    '',
    '---',
    '',
    '![山间清晨](/static/media/covers/mountains.jpg)',
  ].join('\n');
  const blocks = parseMarkdown(source);
  assert.deepEqual(
    blocks.map((block) => block.type),
    ['heading', 'paragraph', 'list', 'list', 'quote', 'code', 'table', 'hr', 'image'],
  );

  assert.equal(blocks[0].level, 1);
  assert.equal(textOf(blocks[0].tokens), '一级标题');

  const para = blocks[1].tokens;
  assert.equal(textOf(para), '段落含 加粗、斜体、删除、inline code 与 链接。');
  assert.ok(para.some((t) => t.text === '加粗' && t.bold));
  assert.ok(para.some((t) => t.text === '斜体' && t.italic));
  assert.ok(para.some((t) => t.text === '删除' && t.strike));
  assert.ok(para.some((t) => t.text === 'inline code' && t.type === 'code'));
  const link = para.find((t) => t.text === '链接');
  assert.ok(link);
  assert.equal(link.href, 'https://example.com/a_(b)');

  assert.equal(blocks[2].ordered, false);
  assert.equal(blocks[2].items.length, 2);
  assert.ok(blocks[2].items[0].some((t) => t.text === '重点' && t.bold));
  assert.ok(blocks[2].items[1].some((t) => t.text === 'code' && t.type === 'code'));

  assert.equal(blocks[3].ordered, true);
  assert.equal(blocks[3].start, 1);
  assert.equal(blocks[3].items.length, 2);

  assert.equal(blocks[4].type, 'quote');
  assert.ok(blocks[4].paragraphs.length >= 1);
  assert.ok(blocks[4].paragraphs.some((p) => p.some((t) => t.text === '引用加粗' && t.bold)));

  assert.equal(blocks[5].lang, 'ts');
  assert.equal(blocks[5].code, 'const x = 1 < 2 && 3 > 2;');

  const table = blocks[6];
  assert.deepEqual(table.align, ['left', 'right']);
  assert.equal(textOf(table.header[0]), '列一');
  assert.equal(table.rows.length, 2);
  assert.ok(table.rows[0][1].some((t) => t.text === 'B' && t.bold));
  assert.equal(textOf(table.rows[1][1]), 'D');

  assert.deepEqual(blocks[8], { type: 'image', src: '/static/media/covers/mountains.jpg', alt: '山间清晨' });
});

test('行内语法：嵌套强调、转义、自动链接与链接内括号', () => {
  assert.equal(textOf(parseInline('普通 **粗体里有 `代码` 和 *斜体*** 结尾')), '普通 粗体里有 代码 和 斜体 结尾');
  const nested = parseInline('***又粗又斜***');
  assert.ok(nested.every((t) => t.bold && t.italic));
  const escaped = parseInline('\\*不是斜体\\* 与 \\[不是链接\\]');
  assert.equal(textOf(escaped), '*不是斜体* 与 [不是链接]');
  assert.ok(escaped.every((t) => !t.italic && !t.href));
  // 支持尖括号自动链接（`<https://...>`）；正文里的裸 URL 按普通文字显示。
  const auto = parseInline('访问 <https://example.com/path?a=1&b=2> 看看');
  const autoLink = auto.find((t) => t.href);
  assert.ok(autoLink);
  assert.equal(autoLink.href, 'https://example.com/path?a=1&b=2');
  assert.equal(textOf(parseInline('访问 https://example.com/path 看看')), '访问 https://example.com/path 看看');
  const parens = parseInline('[维基](https://zh.wikipedia.org/wiki/Foo_(bar))');
  assert.equal(parens.find((t) => t.text === '维基')?.href, 'https://zh.wikipedia.org/wiki/Foo_(bar)');
});

test('安全过滤：javascript/data/协议相对 URL 不进入 href；危险图片不生成 image 块', () => {
  for (const raw of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<script>', '//evil.example/x', 'vbscript:msgbox', '']) {
    assert.equal(sanitizeHref(raw), '', raw);
    assert.equal(sanitizeImageSrc(raw), '', raw);
  }
  assert.equal(sanitizeHref('https://www.nognor.com/'), 'https://www.nognor.com/');
  assert.equal(sanitizeHref('mailto:hi@example.com'), 'mailto:hi@example.com');
  assert.equal(sanitizeHref('www.example.com/a'), 'https://www.example.com/a');
  assert.equal(sanitizeHref('/Blog/naive/'), '/Blog/naive/');
  assert.equal(sanitizeHref('#comments'), '#comments');
  assert.equal(sanitizeImageSrc('/static/media/covers/mountains.jpg'), '/static/media/covers/mountains.jpg');
  assert.equal(sanitizeImageSrc('/static/../secret.txt'), '');
  assert.equal(sanitizeImageSrc('/static/a b.jpg'), '');
  assert.equal(sanitizeImageSrc('http://example.com/a.jpg'), '');
  assert.equal(sanitizeImageSrc('https://example.com/a.webp'), 'https://example.com/a.webp');

  const dangerLink = parseInline('[点我](javascript:alert(1))');
  // 实现选择：危险链接不生成可点击 href，按普通文字展示原始 Markdown（不隐藏用户输入，也不执行）。
  assert.ok(textOf(dangerLink).includes('点我'));
  assert.ok(dangerLink.every((t) => !t.href), '危险链接不保留 href');
  const dangerImage = parseInline('![x](javascript:alert(1))');
  assert.ok(dangerImage.every((t) => t.type !== 'code' && !t.href && !t.src));
  for (const source of ['![x](javascript:alert(1))', '![x](http://example.com/a.jpg)', '![x](/static/../secret.jpg)']) {
    const blocks = parseMarkdown(source);
    assert.ok(blocks.every((b) => b.type !== 'image'), source);
  }
});

test('原始 HTML 按普通文字保留，不生成 HTML 块，也不会执行脚本', () => {
  const source = '<script>alert("x")</script>\n\n段落里的 <b>标签</b> 和 <img src=x onerror=alert(1)> 都是文字。';
  const blocks = parseMarkdown(source);
  assert.ok(blocks.length >= 2);
  for (const block of blocks) assert.ok(BLOCK_TYPES.has(block.type));
  const plain = markdownToPlainText(source);
  assert.ok(plain.includes('<script>alert("x")</script>'));
  assert.ok(plain.includes('<b>标签</b>'));
  assert.ok(plain.includes('<img src=x onerror=alert(1)>'));
});

test('容错：空输入、CRLF、未闭合代码围栏、无语言围栏、松散列表', () => {
  assert.deepEqual(parseMarkdown(''), []);
  assert.deepEqual(parseMarkdown('   \n\n'), []);
  assert.deepEqual(parseMarkdown(undefined), []);
  const unclosed = parseMarkdown('```\nconst a = 1;\nconst b = 2;');
  assert.equal(unclosed.length, 1);
  assert.equal(unclosed[0].type, 'code');
  assert.equal(unclosed[0].lang, '');
  assert.equal(unclosed[0].code, 'const a = 1;\nconst b = 2;');
  const loose = parseMarkdown('- 第一项\n\n- 第二项\n\n1. 另一个列表');
  assert.equal(loose[0].type, 'list');
  assert.equal(loose[0].items.length, 2);
  assert.equal(loose[1].type, 'list');
  assert.equal(loose[1].ordered, true);
  const crlf = parseMarkdown('# 标题\r\n\r\n正文\r\n\r\n```js\r\nlet a = 1;\r\n```\r\n');
  assert.equal(crlf[0].type, 'heading');
  assert.equal(crlf[1].type, 'paragraph');
  assert.equal(crlf[2].type, 'code');
  assert.equal(crlf[2].code, 'let a = 1;');
});

/* ---------------- 真实文章语料回归 ---------------- */

test('真实语料：全部文章正文都能解析，类型合法、正文充实、无丢失图片或危险链接', () => {
  assert.ok(Array.isArray(posts));
  assert.ok(posts.length > 0);
  const slugs = new Set(posts.map((post) => post.slug));
  assert.equal(slugs.size, posts.length, 'slug 必须唯一');
  const totals = {};
  let localImages = 0;
  let remoteImages = 0;
  let totalChars = 0;
  const missingImages = [];
  for (const post of posts) {
    assert.ok(post.slug && post.title && post.summary, `${post.slug}: 元数据完整`);
    assert.equal(typeof post.body, 'string');
    assert.ok(post.body.length > 300, `${post.slug}: 正文应包含真实文章内容而不是空壳`);
    totalChars += post.body.length;
    const blocks = parseMarkdown(post.body);
    assert.ok(blocks.length > 0, `${post.slug}: 应解析出块`);
    const counts = {};
    for (const block of blocks) {
      counts[block.type] = (counts[block.type] || 0) + 1;
      assert.ok(BLOCK_TYPES.has(block.type), `${post.slug}: 未知块类型 ${block.type}`);
      if (block.type === 'image') {
        assert.match(block.src, SAFE_IMAGE, `${post.slug}: 图片协议应受控`);
        if (block.src.startsWith('/static/')) {
          localImages++;
          assert.equal(block.src.includes('..'), false);
          const filePath = resolvePath(ROOT, 'src', block.src.slice(1));
          if (!existsSync(filePath)) missingImages.push(`${post.slug}: ${block.src}`);
        } else {
          remoteImages++;
        }
      }
      if (block.type === 'code') assert.equal(typeof block.code, 'string');
      if (block.type === 'list') {
        assert.ok(block.items.length > 0);
        for (const item of block.items) assert.ok(Array.isArray(item));
      }
      if (block.type === 'table') {
        assert.equal(block.header.length, block.align.length, `${post.slug}: 表头与对齐列数一致`);
        for (const row of block.rows) assert.equal(row.length, block.header.length, `${post.slug}: 每行列数一致`);
      }
    }
    for (const tokens of allInlineTokenGroups(blocks)) {
      for (const token of tokens) {
        assert.ok(token.type === 'text' || token.type === 'code');
        assert.equal(typeof token.text, 'string');
        if (token.href) assert.match(token.href, SAFE_HREF, `${post.slug}: 危险链接 ${token.href}`);
        if (token.src) {
          assert.match(token.src, SAFE_IMAGE, `${post.slug}: 危险行内图片 ${token.src}`);
        }
      }
    }
    const plain = markdownToPlainText(post.body);
    assert.ok(plain.length > 200, `${post.slug}: 纯文本提取应有实际内容`);
    assert.equal(markdownToPlainText(post.body, 20).length <= 21, true);
    for (const type of Object.keys(counts)) totals[type] = (totals[type] || 0) + counts[type];
  }
  assert.deepEqual(missingImages, [], '文章引用的本地图片必须都位于 src/static 下');
  console.log(`语料统计：${posts.length} 篇文章，正文合计 ${totalChars} 字符；块类型分布 ${JSON.stringify(totals)}；文章内图片 本地 ${localImages} / 远程 ${remoteImages}`);
  console.log(`文章与正文长度：${posts.map((post) => `${post.slug}(${post.body.length})`).join('、')}`);
  // 真实文章应覆盖这里列出的关键块类型；quote 由合成用例覆盖（当前 9 篇真实文章没有引用语法）。
  // 如果未来文章调整导致某类消失，这里会提醒同步检查。
  for (const type of ['heading', 'paragraph', 'code', 'list', 'table', 'image']) {
    assert.ok(totals[type] > 0, `真实语料中应至少出现一个 ${type} 块`);
  }
});

/* ---------------- 运行 ---------------- */

let failed = 0;
for (const { name, fn } of tests) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed (test-markdown)`);
if (failed > 0) process.exit(1);
