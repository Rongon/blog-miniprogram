/**
 * AI 流式服务的本地行为测试：用模拟 wx.request 驱动真实 src/services/ai.ts（经 Node 类型擦除加载），
 * 不访问线上接口，也不需要小程序运行时。
 * 运行：node scripts/test-ai.mjs
 * 注意：只验证客户端解析/状态机契约；真实 onChunkReceived、TLS、合法域名和 SSE 网关行为仍需微信开发者工具/真机确认。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_ROOT = resolvePath(ROOT, 'src');
const SRC_URL_PREFIX = pathToFileURL(SRC_ROOT).href + '/';

// 测试专用加载钩子：解析 @/ 别名、擦除 TS 类型、把 Vite 的 import.meta.env 换成 undefined。
// 不改动源码；产品构建仍由 uni/vite 完成。
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      let target = resolvePath(SRC_ROOT, specifier.slice(2));
      if (!target.endsWith('.ts')) target += '.ts';
      return { url: pathToFileURL(target).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith(SRC_URL_PREFIX) && url.endsWith('.ts')) {
      let source = readFileSync(fileURLToPath(url), 'utf8');
      source = source.replace('import.meta.env.VITE_API_BASE', 'undefined');
      const js = stripTypeScriptTypes(source, { mode: 'strip' });
      return { format: 'module', source: js, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const ai = await import('../src/services/ai.ts');
const {
  AI_MAX_HISTORY,
  AI_MAX_MESSAGE_LENGTH,
  aiErrorMessage,
  extractDeltaContent,
  startAiChat,
} = ai;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesOf(text) {
  return encoder.encode(text);
}

/** 复制出独立的 ArrayBuffer，模拟 onChunkReceived 的 res.data 类型。 */
function bufferOf(bytes, start = 0, end = bytes.length) {
  return bytes.buffer.slice(bytes.byteOffset + start, bytes.byteOffset + end);
}

function waitTick() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** 安装最小 wx.request 模拟，返回所有请求记录。 */
function installWx() {
  const requests = [];
  globalThis.wx = {
    request(config) {
      const record = {
        config,
        chunkCallbacks: [],
        aborted: false,
        abortCount: 0,
        emitChunk(data) {
          for (const callback of record.chunkCallbacks.slice()) callback({ data });
        },
        success(res) {
          if (typeof config.success === 'function') config.success(res);
        },
        fail(err) {
          if (typeof config.fail === 'function') config.fail(err);
        },
      };
      record.task = {
        onChunkReceived(callback) {
          record.chunkCallbacks.push(callback);
        },
        abort() {
          record.aborted = true;
          record.abortCount += 1;
        },
      };
      requests.push(record);
      return record.task;
    },
  };
  return requests;
}

/** 发起一次对话，收集回调。 */
function start(messages) {
  const deltas = [];
  let doneCount = 0;
  const errors = [];
  const handle = startAiChat(messages, {
    onDelta: (text) => deltas.push(text),
    onDone: () => {
      doneCount += 1;
    },
    onError: (error) => errors.push(error),
  });
  return {
    handle,
    deltas,
    errors,
    get doneCount() {
      return doneCount;
    },
  };
}

const requests = installWx();

/** 把 SSE 文本按给定块大小切片（按字节，允许把多字节字符切开）后送入 onChunkReceived。 */
function emitBytes(record, wire, chunkSize = 5) {
  const bytes = bytesOf(wire);
  for (let i = 0; i < bytes.length; i += chunkSize) {
    record.emitChunk(bufferOf(bytes, i, Math.min(i + chunkSize, bytes.length)));
  }
}

function sseDelta(content) {
  return `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}
function fresh() {
  const list = installWx();
  return list;
}

/* ---------------- 请求契约与输入校验 ---------------- */

test('请求契约：匿名 POST、JSON 对象不预序列化、enableChunked、最近 10 条历史', () => {
  const list = fresh();
  const messages = [];
  for (let i = 0; i < 13; i++) {
    messages.push({ role: i % 2 === 0 ? 'user' : 'assistant', content: `第${i}条` });
  }
  const session = start(messages);
  assert.equal(list.length, 1);
  const { config } = list[0];
  assert.equal(config.url, 'https://www.nognor.com/api/ai/chat');
  assert.equal(config.method, 'POST');
  assert.equal(config.enableChunked, true);
  assert.equal(config.timeout, 60000);
  assert.equal(config.dataType, 'text');
  assert.equal(config.responseType, 'text');
  assert.equal(config.header['Content-Type'], 'application/json');
  assert.equal(config.header.Accept, 'text/event-stream');
  assert.equal(config.header.Authorization, undefined);
  assert.equal(typeof config.data, 'object', 'data 应为 {messages} 对象，不能是 JSON 字符串');
  assert.deepEqual(Object.keys(config.data), ['messages']);
  assert.equal(Array.isArray(config.data.messages), true);
  assert.equal(config.data.messages.length, 9);
  assert.ok(config.data.messages.length <= AI_MAX_HISTORY);
  assert.equal(config.data.messages[0].role, 'user');
  assert.equal(config.data.messages[0].content, '第4条');
  assert.equal(config.data.messages[config.data.messages.length - 1].content, '第12条');
  assert.equal(session.errors.length, 0);
  assert.equal(session.doneCount, 0);
  session.handle.abort();
});

test('输入校验：空数组/空内容/仅空白/最后是 assistant 均不发请求并以对应错误回调', async () => {
  for (const [messages, code] of [
    [[], 'EMPTY'],
    [[{ role: 'user', content: '' }], 'EMPTY'],
    [[{ role: 'user', content: '  \n\t ' }], 'EMPTY'],
    [[{ role: 'user', content: '你好' }, { role: 'assistant', content: '在' }], 'INVALID'],
  ]) {
    const list = fresh();
    const session = start(messages);
    await waitTick();
    assert.equal(list.length, 0, '校验失败不应调用 wx.request');
    assert.equal(session.errors.length, 1);
    assert.equal(session.errors[0].code, code);
    assert.equal(session.doneCount, 0);
    assert.equal(session.deltas.length, 0);
  }
});

test('输入校验：单条按 Unicode 码点计数，2000 个 emoji 可发送，2001 字被拒为 TOO_LONG', async () => {
  let list = fresh();
  const okText = '😀'.repeat(2000);
  let session = start([{ role: 'user', content: okText }]);
  assert.equal(session.errors.length, 0);
  assert.equal(list.length, 1);
  assert.equal(list[0].config.data.messages[0].content, okText);
  session.handle.abort();

  list = fresh();
  session = start([{ role: 'user', content: 'a'.repeat(2001) }]);
  await waitTick();
  assert.equal(list.length, 0);
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'TOO_LONG');
  assert.equal(aiErrorMessage('TOO_LONG'), '单条消息最多 2000 字，请精简后再发送。');
  assert.equal(AI_MAX_MESSAGE_LENGTH, 2000);
});

/* ---------------- 流式主路径 ---------------- */

test('流式：多字节字符被按 5 字节随便切开，多段 delta 完整重组并以 [DONE] 结束', () => {
  const list = fresh();
  const first = '你好，我是 Rongon 的 AI 助手。';
  const second = '\n\n**重点**：流式输出 🚀\n\n```ts\nconst 答案 = "跨 chunk";\n```\n';
  const third = '最后一段 — 完。';
  const wire = ': keep-alive\n\n' + sseDelta(first) + sseDelta(second) + sseDelta(third) + 'data: [DONE]\n\n';
  const session = start([{ role: 'user', content: '你好' }]);
  const record = list[0];
  assert.equal(record.chunkCallbacks.length, 1);
  emitBytes(record, wire, 5);
  assert.equal(session.deltas.join(''), first + second + third);
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
  assert.equal(record.aborted, true, '[DONE] 后应主动 abort 底层任务');

  // 结束后的迟到回调必须被忽略
  record.emitChunk(bufferOf(bytesOf(sseDelta('迟到内容'))));
  record.success({ statusCode: 200, data: wire });
  record.fail({ errMsg: 'request:fail abort' });
  assert.equal(session.deltas.join(''), first + second + third);
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
});

test('流式：chunk 只发送 data 字段、没有 [DONE] 时，success 正常收尾为 done', () => {
  const list = fresh();
  const wire = sseDelta('第一段') + sseDelta('第二段') + '\n\n';
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  emitBytes(record, wire, 1);
  assert.equal(session.doneCount, 0, '还没收到 [DONE]，不应提前结束');
  record.success({ statusCode: 200, data: wire });
  assert.equal(session.deltas.join(''), '第一段第二段');
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
});

test('流式：末尾 JSON 没有空行且被拆开，success 时 flush + finish 仍能取出内容', () => {
  const list = fresh();
  const wire = sseDelta('没有空行的结尾');
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  // 去掉末尾的两个换行，只留下没有事件分隔符的数据行
  const trimmed = wire.replace(/\n+$/, '');
  emitBytes(record, trimmed, 2);
  record.success({ statusCode: 200, data: trimmed });
  assert.equal(session.deltas.join(''), '没有空行的结尾');
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
});

test('兜底：onChunkReceived 从不触发时，success 的字符串 res.data 为完整 SSE，仍可流式拼接', () => {
  const list = fresh();
  const wire = sseDelta('中文兜底 😀') + sseDelta('第二段') + 'data: [DONE]\n\n';
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  // 已注册 onChunkReceived，但本用例模拟它一次也不触发，只调用 success。
  assert.equal(record.chunkCallbacks.length, 1);
  record.success({ statusCode: 200, data: wire });
  assert.equal(session.deltas.join(''), '中文兜底 😀第二段');
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
});

test('兜底：success 的 res.data 是 ArrayBuffer 也能解码；非流式 JSON choices.message.content 也兼容', () => {
  let list = fresh();
  let session = start([{ role: 'user', content: '问题' }]);
  let record = list[0];
  const buffer = bufferOf(bytesOf(sseDelta('二进制兜底')));
  record.success({ statusCode: 200, data: buffer });
  assert.equal(session.deltas.join(''), '二进制兜底');
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);

  list = fresh();
  session = start([{ role: 'user', content: '问题' }]);
  record = list[0];
  record.success({ statusCode: 200, data: { choices: [{ message: { content: '非流式完整回答' } }] } });
  assert.equal(session.deltas.join(''), '非流式完整回答');
  assert.equal(session.doneCount, 1);
  assert.equal(session.errors.length, 0);
});

/* ---------------- 错误路径 ---------------- */

test('错误：HTTP 200 返回顶层 JSON 错误（非 SSE），映射 NOT_CONFIGURED 中文提示', () => {
  const list = fresh();
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  record.success({
    statusCode: 200,
    data: JSON.stringify({ error: { code: 'NOT_CONFIGURED', message: 'AI is not configured' } }),
  });
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'NOT_CONFIGURED');
  assert.equal(session.errors[0].message, 'AI 助手尚未配置，暂时无法回答。');
  assert.equal(session.doneCount, 0);
});

test('错误：HTTP 200 的 res.data 为已解析对象 {error:{code}} 也能识别', () => {
  const list = fresh();
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  record.success({ statusCode: 200, data: { error: { code: 'RATE_LIMITED', message: 'slow down' } } });
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'RATE_LIMITED');
  assert.equal(session.errors[0].message, '提问太频繁了，请稍后再试。');
  assert.equal(session.doneCount, 0);
});

test('错误：HTTP 429/400/500 映射 RATE_LIMITED / INVALID / UPSTREAM', () => {
  for (const [statusCode, expected] of [
    [429, 'RATE_LIMITED'],
    [400, 'INVALID'],
    [413, 'TOO_LONG'],
    [500, 'UPSTREAM'],
    [502, 'UPSTREAM'],
  ]) {
    const list = fresh();
    const session = start([{ role: 'user', content: '问题' }]);
    list[0].success({ statusCode, data: '<html>gateway error</html>' });
    assert.equal(session.errors.length, 1, `status ${statusCode}`);
    assert.equal(session.errors[0].code, expected, `status ${statusCode}`);
    assert.equal(session.doneCount, 0);
  }
});

test('错误：HTTP 非 2xx 且响应体是 JSON 字符串时优先保留后端 code/message', () => {
  for (const statusCode of [400, 403, 429, 500]) {
    const list = fresh();
    const session = start([{ role: 'user', content: '问题' }]);
    list[0].success({
      statusCode,
      data: JSON.stringify({ error: { code: 'NOT_CONFIGURED', message: 'server detail' } }),
    });
    assert.equal(session.errors.length, 1, `status ${statusCode}`);
    assert.equal(session.errors[0].code, 'NOT_CONFIGURED', `status ${statusCode}`);
    assert.equal(session.errors[0].message, 'AI 助手尚未配置，暂时无法回答。');
  }
});

test('错误：HTTP 200 但没有任何 delta（只有注释/空流）→ EMPTY_RESPONSE', () => {
  const list = fresh();
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  emitBytes(record, ': keep-alive\n\n: still alive\n\n', 3);
  record.success({ statusCode: 200, data: ': keep-alive\n\n' });
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'EMPTY_RESPONSE');
  assert.equal(session.doneCount, 0);
  assert.equal(session.deltas.length, 0);
});

test('错误：SSE event: error 在已有部分输出后到达 → 保留已有 delta、回调 UPSTREAM、abort、不 done', () => {
  const list = fresh();
  const wire =
    sseDelta('已收到的前半段') +
    'event: error\ndata: {"error":{"code":"UPSTREAM","message":"upstream exploded"}}\n\n' +
    sseDelta('不应收到') +
    'data: [DONE]\n\n';
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  emitBytes(record, wire, 3);
  record.success({ statusCode: 200, data: wire });
  assert.equal(session.deltas.join(''), '已收到的前半段');
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'UPSTREAM');
  assert.equal(session.errors[0].message, aiErrorMessage('UPSTREAM'));
  assert.equal(session.doneCount, 0);
  assert.equal(record.abortCount, 1);
});

test('错误：SSE data 行里是 {"error":{...}}（无 event 字段）也作为错误处理，不误当空回答', () => {
  const list = fresh();
  const wire = 'data: {"error":{"code":"RATE_LIMITED","message":"too many requests"}}\n\n';
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  emitBytes(record, wire, 4);
  record.success({ statusCode: 200, data: wire });
  assert.equal(session.errors.length, 1);
  assert.equal(session.errors[0].code, 'RATE_LIMITED');
  assert.equal(session.errors[0].message, '提问太频繁了，请稍后再试。');
  assert.equal(session.doneCount, 0);
  assert.equal(record.aborted, true);
});

test('错误：请求 fail 的 timeout / 合法域名 / 其他网络错误映射正确', () => {
  for (const [errMsg, expected] of [
    ['request:fail timeout', 'TIMEOUT'],
    ['request:fail url not in domain list', 'DOMAIN_NOT_ALLOWED'],
    ['request:fail -1:net::ERR_NAME_NOT_RESOLVED', 'NETWORK'],
    ['request:fail ssl hand shake error', 'NETWORK'],
  ]) {
    const list = fresh();
    const session = start([{ role: 'user', content: '问题' }]);
    list[0].fail({ errMsg });
    assert.equal(session.errors.length, 1, errMsg);
    assert.equal(session.errors[0].code, expected, errMsg);
    assert.equal(session.doneCount, 0);
    // 错误回调后再来 success 不能重复结束
    list[0].success({ statusCode: 200, data: sseDelta('迟到') + 'data: [DONE]\n\n' });
    assert.equal(session.errors.length, 1);
    assert.equal(session.doneCount, 0);
    assert.equal(session.deltas.length, 0);
  }
});

test('中止：abort 后迟到的 chunk / success / fail 均不回调，且底层任务只取消一次', () => {
  const list = fresh();
  const session = start([{ role: 'user', content: '问题' }]);
  const record = list[0];
  emitBytes(record, sseDelta('已有一半'), 4);
  assert.equal(session.deltas.join(''), '已有一半');
  session.handle.abort();
  session.handle.abort();
  assert.equal(record.abortCount, 1);
  record.emitChunk(bufferOf(bytesOf(sseDelta('不应出现'))));
  record.success({ statusCode: 200, data: sseDelta('不应出现') + 'data: [DONE]\n\n' });
  record.fail({ errMsg: 'request:fail abort' });
  assert.equal(session.deltas.join(''), '已有一半');
  assert.equal(session.doneCount, 0);
  assert.equal(session.errors.length, 0);
});

test('错误映射表：核心 code 都有中文文案', () => {
  for (const code of ['RATE_LIMITED', 'NOT_CONFIGURED', 'UPSTREAM', 'TOO_LONG', 'TIMEOUT', 'NETWORK', 'EMPTY_RESPONSE']) {
    const text = aiErrorMessage(code);
    assert.equal(typeof text, 'string');
    assert.ok(text.length > 0);
    assert.notEqual(text, code);
  }
  assert.equal(extractDeltaContent({ choices: [{ delta: { content: '' } }] }), '');
  assert.equal(extractDeltaContent(null), '');
  assert.equal(extractDeltaContent({ choices: [{ delta: { content: 'a' } }, { delta: { content: 'b' } }] }), 'ab');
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
console.log(`\n${tests.length - failed}/${tests.length} passed (test-ai)`);
if (failed > 0) process.exit(1);
