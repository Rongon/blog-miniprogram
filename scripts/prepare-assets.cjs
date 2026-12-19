/**
 * 从只读的 Program2026/public/images 生成小程序用的压缩图片与原生 tabBar 图标。
 * 这是离线准备脚本，不参与日常构建；已生成的静态资源保存在 src/static 下。
 * 运行：node scripts/prepare-assets.cjs
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.resolve(ROOT, '../Program2026');
const sharp = require(path.join(SOURCE, 'node_modules/sharp'));

const OUT = path.join(ROOT, 'src/static');
const MEDIA = path.join(OUT, 'media');

async function convert(source, target, { width, quality }) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await sharp(source)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:2:0' })
    .toFile(target);
}

async function prepareImages() {
  const jobs = [];
  // 卡片封面：文章卡片会在 aspectFill 下裁切，宽度 720 足够。
  for (const name of ['lake', 'mountains', 'waterfall', 'forest-fog', 'night-sky', 'forest-sun']) {
    jobs.push(convert(
      path.join(SOURCE, 'public/images/covers', `${name}.webp`),
      path.join(MEDIA, 'covers', `${name}.jpg`),
      { width: 720, quality: 66 },
    ));
  }
  // 文章内页实拍与首页题图共用同一批海岸照片，避免重复打包。
  for (let index = 1; index <= 15; index += 1) {
    const name = `coast-${String(index).padStart(2, '0')}`;
    jobs.push(convert(
      path.join(SOURCE, 'public/images/photos', `${name}.webp`),
      path.join(MEDIA, 'photos', `${name}.jpg`),
      { width: index === 10 ? 900 : 720, quality: index === 10 ? 70 : 64 },
    ));
  }
  // 技术配图里有文字与图表，保留更大的宽度与稍高的质量。
  for (const name of [
    'transfer-slow-vs-fast',
    'transfer-by-step',
    'perf-score-runs',
    'lcp-preload-ab',
    'optimistic-flow',
    'types-three-layers',
    'markdown-pipeline',
  ]) {
    jobs.push(convert(
      path.join(SOURCE, 'public/images/tech', `${name}.webp`),
      path.join(MEDIA, 'tech', `${name}.jpg`),
      { width: 900, quality: 78 },
    ));
  }
  await Promise.all(jobs);
  console.log(`Converted ${jobs.length} images -> ${path.relative(ROOT, MEDIA)}`);
}

const ICONS = {
  home: [
    '<path d="M13 40 L40.5 16 L68 40" />',
    '<path d="M22 35 V65 H59 V35" />',
    '<path d="M34 65 V49 H47 V65" />',
  ],
  articles: [
    '<path d="M23 13 H50 L62 25 V68 H23 Z" />',
    '<path d="M50 13 V26 H62" />',
    '<path d="M33 39 H52 M33 49 H52 M33 59 H44" />',
  ],
  projects: [
    '<path d="M12 23 H34 L42 32 H69 V65 H12 Z" />',
    '<path d="M20 43 H60 M20 53 H47" />',
  ],
  about: [
    '<circle cx="40.5" cy="40.5" r="26" />',
    '<path d="M40.5 37 V55" />',
    '<circle cx="40.5" cy="27" r="2.8" fill="currentColor" stroke="none" />',
  ],
  mine: [
    '<circle cx="40.5" cy="27" r="11" />',
    '<path d="M18 66 C18 51 28 45 40.5 45 C53 45 63 51 63 66" />',
  ],
};

function iconSvg(name, color, selected) {
  const fill = selected ? `<rect x="10" y="10" width="61" height="61" rx="16" fill="${color}" opacity="0.12"/>` : '';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="81" height="81" viewBox="0 0 81 81" fill="none" color="' + color + '">',
    fill,
    `<g stroke="${color}" stroke-width="${selected ? 4.6 : 4}" stroke-linecap="round" stroke-linejoin="round">`,
    ...ICONS[name],
    '</g></svg>',
  ].join('');
}

async function prepareTabBar() {
  const target = path.join(OUT, 'tabbar');
  fs.mkdirSync(target, { recursive: true });
  const jobs = [];
  for (const name of Object.keys(ICONS)) {
    jobs.push(sharp(Buffer.from(iconSvg(name, '#7C776D', false))).png().toFile(path.join(target, `${name}.png`)));
    jobs.push(sharp(Buffer.from(iconSvg(name, '#456F93', true))).png().toFile(path.join(target, `${name}-active.png`)));
  }
  await Promise.all(jobs);
  console.log(`Generated ${jobs.length} tabBar icons -> ${path.relative(ROOT, target)}`);
}

(async () => {
  await prepareImages();
  await prepareTabBar();
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
