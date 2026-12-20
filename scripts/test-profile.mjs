/**
 * 个人资料闭环的静态回归：官方头像/昵称组件、上传契约、完整资料才可评论、评论头像展示。
 * 运行：node scripts/test-profile.mjs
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

test('我的页只用官方 chooseAvatar 与 type=nickname 收集资料，不调用已回收的头像昵称 API', () => {
  const mine = read('src/pages/mine/mine.vue');
  const all = ['src/pages/mine/mine.vue', 'src/pages/article/detail.vue', 'src/stores/auth.ts'].map(read).join('\n');
  assert.match(mine, /<button[^>]*open-type="chooseAvatar"[^>]*@chooseavatar="onChooseAvatar"/s);
  assert.match(mine, /<input[\s\S]*?type="nickname"[\s\S]*?placeholder="填写 1–24 个字符的昵称"/);
  assert.match(mine, /<image v-if="isLoggedIn && authState\.user\?\.avatarUrl" class="account-avatar-img" :src="authState\.user\.avatarUrl" mode="aspectFill" \/>/);
  assert.match(mine, /<image v-if="profileAvatarPreview" class="profile-avatar-img" :src="profileAvatarPreview" mode="aspectFill" \/>/);
  assert.doesNotMatch(all, /getUserProfile|getUserInfo|open-type="getUserInfo"/);
});

test('新用户登录后必须补齐头像和昵称；已有完整资料才允许取消', () => {
  const mine = read('src/pages/mine/mine.vue');
  assert.match(mine, /const profileComplete = computed\(\s*\(\) => isLoggedIn\.value && Boolean\(authState\.user\?\.avatarUrl\) && validateNickname\(authState\.user\?\.name \|\| ''\)\.valid,\s*\);/);
  assert.match(mine, /if \(!validateNickname\(user\.name \|\| ''\)\.valid \|\| !user\.avatarUrl\) \{\s*openProfileEditor\(\);/);
  assert.match(mine, /const canCloseProfileEditor = computed\(\(\) => profileComplete\.value\);/);
  assert.match(mine, /function closeProfileEditor\(\): void \{\s*if \(savingProfile\.value \|\| !canCloseProfileEditor\.value\) return;/);
  assert.match(mine, /if \(!checked\.valid \|\| !profileAvatarPreview\.value\) return;/);
  assert.match(mine, /if \(isLoggedIn\.value && !profileComplete\.value && !editingProfile\.value\) openProfileEditor\(\);/);
  assert.match(mine, /<text v-if="canCloseProfileEditor" class="dialog-action"/);
});

test('保存资料先上传临时头像，再保存昵称；失败留在资料弹层并显示错误', () => {
  const mine = read('src/pages/mine/mine.vue');
  assert.match(mine, /if \(nextAvatar\) \{[\s\S]*?await updateAvatar\(nextAvatar\);[\s\S]*?avatarDraft\.value = '';[\s\S]*?avatarError\.value = messageOf\(error, '头像保存失败，请稍后重试。'\);/);
  assert.match(mine, /if \(changedNickname\) \{[\s\S]*?await updateNickname\(checked\.value\);[\s\S]*?nicknameError\.value = messageOf\(error, '昵称保存失败，请稍后重试。'\);/);
  assert.match(mine, /uni\.showToast\(\{ title: '资料已保存', icon: 'success' \}\);/);
  assert.match(mine, /class="profile-field-hint">点击选择微信头像或相册图片<\/text>/);
});

test('头像上传使用 multipart 字段 avatar，携带登录 token，只在服务端确认后更新本地资料', () => {
  const auth = read('src/stores/auth.ts');
  assert.match(auth, /uni\.uploadFile\(\{[\s\S]*?url: `\$\{API_BASE\}\/api\/auth\/me\/avatar`,[\s\S]*?filePath,[\s\S]*?name: 'avatar',[\s\S]*?Authorization: `Bearer \$\{usedToken\}`/);
  assert.match(auth, /const user = normalizeUser\(result && result\.user\);/);
  assert.match(auth, /if \(!result \|\| typeof result\.token !== 'string' \|\| !result\.token \|\| !user \|\| !user\.avatarUrl\) \{\s*reject\(new ApiError\('服务器没有返回有效的头像信息，请稍后重试。', 'BAD_RESPONSE', status\)\);\s*return;\s*\}/);
  assert.match(auth, /authState\.token = result\.token;\s*authState\.user = user;\s*persistAuth\(\);\s*resolve\(user\);/);
  assert.match(auth, /if \(status === 401 \|\| info\?\.code === 'UNAUTHORIZED'\) \{\s*if \(authState\.token === usedToken\) clearAuthState\(\);/);
  assert.match(auth, /const needsProfile = computed\(\s*\(\) => isLoggedIn\.value && \(!validateNickname\(authState\.user\?\.name \|\| ''\)\.valid \|\| !authState\.user\?\.avatarUrl\),\s*\);/);
});

test('评论区仅完整资料的登录用户可发表，显示真实头像并在无头像时回退首字', () => {
  const detail = read('src/pages/article/detail.vue');
  assert.match(detail, /const hasCompleteProfile = computed\(\(\) => isLoggedIn\.value && hasNickname\.value && Boolean\(myAvatarUrl\.value\)\);/);
  assert.match(detail, /<template v-if="isLoggedIn && hasCompleteProfile">/);
  assert.match(detail, /<view v-else-if="isLoggedIn" class="fd-login-box">[\s\S]*?去设置/);
  assert.match(detail, /if \(!hasCompleteProfile\.value\) \{\s*submitError\.value = '请先到“我的”页面设置头像和昵称，再发表评论。';/);
  assert.match(detail, /authorAvatarUrl: myAvatarUrl\.value,/);
  assert.match(detail, /<view v-if="commentAvatarUrl\(comment\)" class="fd-comment-avatar">\s*<image class="fd-comment-avatar-img" :src="commentAvatarUrl\(comment\)" mode="aspectFill" \/>/);
  assert.match(detail, /<view v-else class="fd-comment-avatar">\s*<text class="fd-comment-avatar-fallback-text serif">\{\{ commentInitial\(comment\) \}\}<\/text>/);
  assert.match(detail, /\.fd-comment-avatar\s*\{[^}]*border-radius:\s*50%/);
});

test('评论服务与本地规整保留作者头像，兼容旧评论没有头像', () => {
  const service = read('src/services/comments.ts');
  const local = read('src/services/localComments.ts');
  assert.match(service, /authorAvatarUrl\?: string \| null;/);
  assert.match(service, /export function commentAvatarUrl\(comment: CommentItem\): string \{[\s\S]*?comment\.authorAvatarUrl \|\| comment\.user\?\.avatarUrl \|\| comment\.user\?\.avatar_url \|\| ''/);
  assert.match(local, /authorAvatarUrl:\s*typeof item\.authorAvatarUrl === 'string'/);
  assert.match(local, /typeof nestedUser\?\.avatarUrl === 'string'/);
  assert.match(service, /if \(name\) return name;\s*return '匿名';/);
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
console.log(`${passed}/${tests.length} passed (test-profile)`);
