/**
 * AI 对话本机持久化回归测试。
 * 运行：node scripts/test-ai-history.mjs
 * 覆盖保存/恢复、离开时的流式中断整理、坏数据回退、清空、容量与存储异常。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AI_CHAT_MAX_MESSAGES,
  AI_CHAT_STORAGE_KEY,
  clearAiChatState,
  loadAiChatState,
  parseAiChatState,
  saveAiChatState,
  toPersistedChatMessages,
} from '../src/utils/aiChatStorage.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

class MemoryStorage {
  constructor(initial = {}) { this.items = new Map(Object.entries(initial)); }
  getStorageSync(key) { return this.items.get(key); }
  setStorageSync(key, value) { this.items.set(key, value); }
  removeStorageSync(key) { this.items.delete(key); }
}

const user = (id, content, status = 'done') => ({ id, role: 'user', content, status });
const ai = (id, content, status = 'done') => ({ id, role: 'assistant', content, status });

test('完成的对话和失败卡片可以保存并在重新进入时原样恢复', () => {
  const storage = new MemoryStorage();
  const messages = [
    user('u1', '这个博客主要写了什么？'),
    ai('a1', '**前端性能**与工程实践。'),
    user('u2', '再试一次', 'failed'),
    ai('a2', '只收到一半', 'error'),
  ];
  const failure = { message: '上游暂时不可用', code: 'UPSTREAM', question: '再试一次', userMessageId: 'u2', kind: 'error' };
  assert.equal(saveAiChatState(messages, failure, storage), true);
  assert.ok(storage.getStorageSync(AI_CHAT_STORAGE_KEY));
  assert.deepEqual(loadAiChatState(storage), {
    version: 1,
    messages: [
      { id: 'u1', role: 'user', content: '这个博客主要写了什么？', status: 'done' },
      { id: 'a1', role: 'assistant', content: '**前端性能**与工程实践。', status: 'done' },
      { id: 'u2', role: 'user', content: '再试一次', status: 'failed' },
      { id: 'a2', role: 'assistant', content: '只收到一半', status: 'error' },
    ],
    lastFailed: failure,
  });
});

test('也接受已经序列化成 JSON 字符串的旧存储值', () => {
  const raw = JSON.stringify({ version: 1, messages: [ai('a1', '只有回答')], lastFailed: null });
  const parsed = parseAiChatState(raw);
  assert.ok(parsed);
  assert.equal(parsed.messages[0].content, '只有回答');
  assert.equal(parsed.lastFailed, null);
});

test('生成中离开：已收到的部分标为 interrupted，空占位对应的提问标为未完成', () => {
  assert.deepEqual(toPersistedChatMessages([
    user('u1', '上一轮'),
    ai('a1', '上一轮回答'),
    user('u2', '正在问'),
    ai('a2', '这是已经收到的片段', 'streaming'),
  ]), [
    user('u1', '上一轮'),
    ai('a1', '上一轮回答'),
    user('u2', '正在问'),
    ai('a2', '这是已经收到的片段', 'stopped'),
  ]);
  assert.deepEqual(toPersistedChatMessages([
    user('u1', '还在等待'),
    ai('a2', '', 'streaming'),
  ]), [user('u1', '还在等待', 'failed')]);
});

test('存储值经过白名单校验：非法结构和未知状态不进入页面', () => {
  assert.equal(parseAiChatState(null), null);
  assert.equal(parseAiChatState('not json'), null);
  assert.equal(parseAiChatState({ version: 2, messages: [] }), null);
  assert.equal(parseAiChatState({ version: 1, messages: 'oops' }), null);
  const parsed = parseAiChatState({
    version: 1,
    messages: [
      user('u1', '合法'),
      ai('a1', '合法回答'),
      ai('a2', '还在 stream', 'streaming'),
      ai('a3', '', 'done'),
      user('u2', '错误状态', 'error'),
      { id: 123, role: 'user', content: 'x', status: 'done' },
      { id: 'x', role: 'system', content: 'x', status: 'done' },
      null,
    ],
    lastFailed: { message: '无效关联', code: '', question: 'x', userMessageId: '不存在', kind: 'error' },
  });
  assert.ok(parsed);
  assert.deepEqual(parsed.messages.map((m) => m.id), ['u1', 'a1']);
  assert.equal(parsed.lastFailed, null);
});

test('清空会移除存储；没有可保存内容时也不会留下空壳', () => {
  const storage = new MemoryStorage();
  saveAiChatState([user('u1', '问题'), ai('a1', '回答')], null, storage);
  assert.ok(storage.getStorageSync(AI_CHAT_STORAGE_KEY));
  clearAiChatState(storage);
  assert.equal(storage.getStorageSync(AI_CHAT_STORAGE_KEY), undefined);
  assert.equal(loadAiChatState(storage), null);
  saveAiChatState([user('u1', '问题'), ai('a1', '回答')], null, storage);
  saveAiChatState([], null, storage);
  assert.equal(storage.getStorageSync(AI_CHAT_STORAGE_KEY), undefined);
});

test('本机存储抛错时聊天仍可运行，不会向界面抛异常', () => {
  const broken = {
    getStorageSync() { throw new Error('storage disabled'); },
    setStorageSync() { throw new Error('quota exceeded'); },
    removeStorageSync() { throw new Error('storage disabled'); },
  };
  assert.equal(loadAiChatState(broken), null);
  assert.equal(saveAiChatState([user('u1', '问题'), ai('a1', '回答')], null, broken), false);
  assert.doesNotThrow(() => clearAiChatState(broken));
});

test('长对话只保留最近的预算，最新消息不会丢', () => {
  const many = [];
  for (let i = 0; i < AI_CHAT_MAX_MESSAGES + 20; i += 1) {
    many.push(i % 2 === 0 ? user(`u${i}`, `问题 ${i}`) : ai(`a${i}`, `回答 ${i}`));
  }
  const kept = toPersistedChatMessages(many);
  assert.equal(kept.length, AI_CHAT_MAX_MESSAGES);
  assert.equal(kept[0].id, 'u20');
  assert.equal(kept[kept.length - 1].id, `a${AI_CHAT_MAX_MESSAGES + 19}`);
  const state = parseAiChatState({ version: 1, messages: kept, lastFailed: null });
  assert.equal(state.messages.length, AI_CHAT_MAX_MESSAGES);
});

test('问答页已接入加载、完成后保存、清空和离开时保存', () => {
  const page = readFileSync(join(root, 'src/pages/ai/chat.vue'), 'utf8');
  assert.match(page, /import \{ clearAiChatState, loadAiChatState, saveAiChatState \} from '@\/utils\/aiChatStorage';/);
  assert.match(page, /const restoredChat = loadAiChatState\(\);/);
  assert.match(page, /function persistConversation\(\): void \{[\s\S]*?saveAiChatState\(messages\.value, lastFailed\.value\);/);
  assert.match(page, /onUnload\(\(\) => \{[\s\S]*?persistConversation\(\);[\s\S]*?\}\);/);
  assert.match(page, /clearAiChatState\(\)/);
  assert.doesNotMatch(page, /对话只保留在当前页面/);
  assert.match(page, /匿名可用 · 不需要登录 · 对话仅保存在本机，可随时清空/);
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
