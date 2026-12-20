/**
 * 个人项目只保留一份小程序产物：dist/dev/mp-weixin。
 * 开发监听与生产构建都写这里；版本由 Git 管理，是否发布由是否执行上传决定。
 * 用法：node scripts/run-uni.mjs [dev|build]
 */
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] === 'build' ? 'build' : 'dev';
const outDir = resolve(root, 'dist', 'dev', 'mp-weixin');
const uniBin = resolve(root, 'node_modules', '@dcloudio', 'vite-plugin-uni', 'bin', 'uni.js');
const args = [
  uniBin,
  ...(mode === 'build' ? ['build'] : []),
  '-p',
  'mp-weixin',
];

const child = spawn(process.execPath, args, {
  cwd: root,
  env: { ...process.env, UNI_OUTPUT_DIR: outDir },
  stdio: 'inherit',
});

child.on('error', (error) => {
  console.error(`无法启动 uni CLI：${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
