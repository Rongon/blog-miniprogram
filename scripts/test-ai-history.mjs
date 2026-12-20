/**
 * AI 对话生命周期静态回归检查（对齐 Flutter state/ai_chat_controller）。
 * 运行：node scripts/test-ai-history.mjs
 * 对话只保留在内存里、反复进出复用同一份；不在本机落盘，不再恢复已终止的回复。
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => readFileSync(join(root, relativePath), 'utf8');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

test('会话状态在模块级内存 store 中共享，不读写本机存储', () => {
  const store = read('src/stores/aiChat.ts');
  assert.match(store, /const state = reactive<AiChatState>\(\{/);
  assert.match(store, /messages: \[\],[\s\S]*streaming: false,[\s\S]*error: null/);
  assert.match(store, /export function useAiChat\(\)/);
  assert.match(store, /return \{ state, send, stop, clear \};/);
  assert.doesNotMatch(store, /getStorageSync|setStorageSync|removeStorageSync|aiChatStorage/);
});

test('发送把用户问题与空助手占位入列，并通过 generation 忽略已中止请求的迟到回调', () => {
  const store = read('src/stores/aiChat.ts');
  assert.match(store, /state\.error = null;[\s\S]*state\.messages\.push\(\{ role: 'user', content: text \}\);[\s\S]*state\.messages\.push\(\{ role: 'assistant', content: '' \}\);[\s\S]*state\.streaming = true;/);
  assert.match(store, /const token = \+\+generation;/);
  assert.match(store, /if \(token !== generation\) return;/);
  assert.match(store, /activeHandle = startAiChat\(buildHistory\(\), \{/);
  assert.match(store, /if \(last && last\.role === 'assistant'\) last\.content \+= delta;/);
});

test('完成时清理占位，停止和清空都会中止底层请求，清空复位错误与流式标记', () => {
  const store = read('src/stores/aiChat.ts');
  assert.match(store, /onDone\(\): void \{[\s\S]*?activeHandle = null;[\s\S]*?state\.streaming = false;[\s\S]*?state\.messages\.pop\(\);/);
  assert.match(store, /function stop\(\): void \{[\s\S]*?generation \+= 1;[\s\S]*?activeHandle\?\.abort\(\);[\s\S]*?state\.streaming = false;/);
  assert.match(store, /function clear\(\): void \{[\s\S]*?generation \+= 1;[\s\S]*?activeHandle\?\.abort\(\);[\s\S]*?state\.messages = \[\];[\s\S]*?state\.streaming = false;[\s\S]*?state\.error = null;/);
});

test('问答页复用内存 store，不再接入旧的本机持久化函数', () => {
  const page = read('src/pages/ai/chat.vue');
  assert.match(page, /import \{ useAiChat \} from '@\/stores\/aiChat';/);
  assert.match(page, /const \{ state, send, stop, clear \} = useAiChat\(\);/);
  assert.doesNotMatch(page, /aiChatStorage|loadAiChatState|saveAiChatState|clearAiChatState|persistConversation|onUnload/);
  assert.doesNotMatch(page, /没有给昵称|开始新对话|试试这样问/);
});

test('空的 AI 页与输入区文案对齐 Flutter ai_chat_page.dart', () => {
  const page = read('src/pages/ai/chat.vue');
  assert.match(page, />随便问点什么，都会由这个网站背后的模型直接回答。</);
  assert.match(page, />内容由 AI 生成，仅供参考。</);
  assert.match(page, /placeholder="说点什么…"/);
  assert.match(page, />内容由 AI 生成，仅供参考</);
  assert.match(page, /@tap="stopGenerating"/);
  assert.match(page, /@tap="clearConversation"/);
  assert.doesNotMatch(page, /你好，我是|猜你想问|欢迎回来|试试这样问/);
});

test('遗留的本机聊天存储实现已退出页面依赖（文件可删但不得被重新引用）', () => {
  const page = read('src/pages/ai/chat.vue');
  assert.doesNotMatch(page, /utils\/aiChatStorage/);
  if (existsSync(join(root, 'src/utils/aiChatStorage.ts'))) {
    // old module remains unused; ensure nobody else imports it
    const users = ['src/App.vue', 'src/pages/ai/chat.vue'].map(read).join('\n');
    assert.doesNotMatch(users, /aiChatStorage/);
  }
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
console.log(`${passed}/${tests.length} passed (test-ai-history)`);
