/**
 * 从只读的 Program2026/content/posts/*.md 提取真实文章到 src/data/posts.generated.ts。
 * 图片引用会从 Web 的 /images/...webp 映射到小程序 /static/media/...jpg。
 * 运行：node scripts/extract-content.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SOURCE_DIR = path.resolve(ROOT, '../Program2026/content/posts');
const TARGET = path.join(ROOT, 'src/data/posts.generated.ts');
const STATIC_DIR = path.join(ROOT, 'src/static');

function parseScalar(value) {
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parsePost(raw, filename) {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(normalized);
  if (!match) throw new Error(`${filename}: 缺少 frontmatter`);
  const fields = {};
  for (const line of match[1].split('\n')) {
    if (!line.trim()) continue;
    const index = line.indexOf(':');
    if (index === -1) throw new Error(`${filename}: 无法解析 frontmatter 行 ${line}`);
    fields[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }
  const tags = parseScalar(fields.tags).replace(/^\[|\]$/g, '').split(',').map((tag) => parseScalar(tag)).filter(Boolean);
  const readingMinutes = Number(fields.readingMinutes);
  if (!Number.isFinite(readingMinutes) || !fields.title || !fields.date) {
    throw new Error(`${filename}: frontmatter 缺少 title/date/readingMinutes`);
  }
  return {
    slug: filename.replace(/\.md$/, ''),
    title: parseScalar(fields.title),
    summary: parseScalar(fields.summary),
    category: parseScalar(fields.category),
    tags,
    date: parseScalar(fields.date),
    readingMinutes,
    cover: parseScalar(fields.cover),
    body: match[2].trim(),
  };
}

function toLocalImage(reference) {
  let match = /^\/images\/covers\/([a-z0-9-]+)\.webp$/.exec(reference);
  if (match) return `/static/media/covers/${match[1]}.jpg`;
  match = /^\/images\/photos\/(coast-\d{2})(?:-\d+)?\.webp$/.exec(reference);
  if (match) return `/static/media/photos/${match[1]}.jpg`;
  match = /^\/images\/tech\/([a-z0-9-]+)\.webp$/.exec(reference);
  if (match) return `/static/media/tech/${match[1]}.jpg`;
  throw new Error(`未映射的图片路径: ${reference}`);
}

function localizePost(post) {
  const cover = toLocalImage(post.cover);
  const assertAsset = (localPath) => {
    if (!fs.existsSync(path.join(STATIC_DIR, localPath.replace(/^\/static\//, '')))) {
      throw new Error(`文章 ${post.slug} 引用了不存在的静态资源 ${localPath}`);
    }
  };
  assertAsset(cover);
  const body = post.body.replace(/!\[([^\]]*)\]\((\/images\/[^)\s]+)\)/g, (_, alt, reference) => {
    const localPath = toLocalImage(reference);
    assertAsset(localPath);
    return `![${alt}](${localPath})`;
  });
  if (/\]\(\/images\//.test(body)) throw new Error(`文章 ${post.slug} 仍含未映射的 Web 图片引用`);
  return { ...post, cover, body };
}

const files = fs.readdirSync(SOURCE_DIR).filter((name) => name.endsWith('.md')).sort();
const posts = files
  .map((name) => localizePost(parsePost(fs.readFileSync(path.join(SOURCE_DIR, name), 'utf8'), name)))
  .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));

const header = [
  '/* eslint-disable */',
  '// 此文件由 scripts/extract-content.mjs 从 Program2026/content/posts/*.md 生成。',
  '// 请修改源文章后重新运行脚本，不要直接手改正文。',
  "import type { Post } from './types';",
  '',
  `export const posts: Post[] = ${JSON.stringify(posts, null, 2)};`,
  '',
].join('\n');

fs.mkdirSync(path.dirname(TARGET), { recursive: true });
fs.writeFileSync(TARGET, header, 'utf8');
console.log(`Extracted ${posts.length} posts from ${path.relative(ROOT, SOURCE_DIR)} -> ${path.relative(ROOT, TARGET)}`);
for (const post of posts) {
  const images = (post.body.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
  console.log(`  ${post.date} ${post.slug} | ${post.category} | ${post.tags.join('、')} | ${post.body.length} chars | ${images} inline images`);
}
