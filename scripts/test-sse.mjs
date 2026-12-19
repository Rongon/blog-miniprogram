/**
 * 流式 AI 解码的纯函数测试（不联网、不依赖小程序运行时）。
 * 运行：node scripts/test-sse.mjs
 * 覆盖：UTF-8 多字节跨 chunk、非法/截断字节、SSE 注释/多行 data/CRLF/分片/[DONE]、
 *       以及“逐字节喂给解码器+解析器”的端到端重组（中文与 emoji 的 JSON 数据被任意拆分）。
 */
import assert from 'node:assert/strict';
import { Utf8StreamDecoder, SseParser, toUint8 } from '../src/utils/sse.ts';

const encoder = new TextEncoder();
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

/** 复制出恰好长度的 ArrayBuffer，避免 Node Buffer 底层池化导致字节越界。 */
function sliceBuffer(bytes, start = 0, end = bytes.length) {
  return bytes.buffer.slice(bytes.byteOffset + start, bytes.byteOffset + end);
}

function bytesOf(text) {
  return encoder.encode(text);
}

function collectEvents(chunks, finish = true) {
  const events = [];
  const parser = new SseParser((event) => events.push(event));
  for (const chunk of chunks) parser.feed(chunk);
  if (finish) parser.finish();
  return events;
}

/* ---------------- UTF-8 ---------------- */

test('UTF-8：整段解码中文、emoji、日文、拉丁重音与数学符号', () => {
  const text = '你好，世界！Rongon 的博客 🚀✨ — café · 日本語 · ∑∞';
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(bytesOf(text)), text);
  assert.equal(decoder.flush(), '');
});

test('UTF-8：整段字节逐字节喂入仍能还原（中文/emoji 跨 2/3/4 字节边界）', () => {
  const text = '中文测试🙂🚀👨‍👩‍👧‍👦结束';
  const bytes = bytesOf(text);
  const decoder = new Utf8StreamDecoder();
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += decoder.decode(sliceBuffer(bytes, i, i + 1));
  out += decoder.flush();
  assert.equal(out, text);
});

test('UTF-8：任意切分点两段解码都正确', () => {
  const text = '开头—𠮷野家（4 字节汉字）与 emoji 🧪，结尾 ASCII ok.';
  const bytes = bytesOf(text);
  for (let cut = 1; cut < bytes.length; cut++) {
    const decoder = new Utf8StreamDecoder();
    const first = decoder.decode(sliceBuffer(bytes, 0, cut));
    const second = decoder.decode(sliceBuffer(bytes, cut));
    assert.equal(first + second + decoder.flush(), text, `cut=${cut}`);
  }
});

test('UTF-8：空 chunk 不产生内容也不破坏待定字节', () => {
  const bytes = bytesOf('你好');
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(new Uint8Array(0)), '');
  assert.equal(decoder.decode(sliceBuffer(bytes, 0, 2)), '');
  assert.equal(decoder.decode(new ArrayBuffer(0)), '');
  assert.equal(decoder.decode(new Uint8Array(0)), '');
  let out = '';
  out += decoder.decode(sliceBuffer(bytes, 2));
  out += decoder.flush();
  assert.equal(out, '你好');
});

test('UTF-8：接受带 byteOffset 的 Uint8Array 视图', () => {
  const raw = bytesOf('prefix-中文-data');
  const view = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  const inner = view.subarray(7, raw.length - 5);
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(inner), '中文');
  assert.equal(toUint8(inner).byteOffset, inner.byteOffset);
  assert.equal(toUint8(inner).byteLength, 6);
});

test('UTF-8：孤立续字节与非法首字节替换为 U+FFFD 并继续解码', () => {
  const decoder = new Utf8StreamDecoder();
  const garbage = new Uint8Array([0x80, 0x41, 0xff, 0x42]);
  assert.equal(decoder.decode(garbage), '\ufffdA\ufffdB');
});

test('UTF-8：过长编码、代理区码点与超范围码点被拒绝', () => {
  // C0 AF = 过长编码的 "/"；ED A0 80 = UTF-16 代理项；F4 90 80 80 = 超出 U+10FFFF
  const bad = new Uint8Array([0xc0, 0xaf, 0x41, 0xed, 0xa0, 0x80, 0x42, 0xf4, 0x90, 0x80, 0x80, 0x43]);
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(bad), '\ufffdA\ufffdB\ufffdC');
});

test('UTF-8：序列中间遇到非法续字节时只替换首字节并继续', () => {
  const decoder = new Utf8StreamDecoder();
  // E4 41 42：E4 期待两个续字节，但 41 是 ASCII → 替换 E4，然后正常输出 AB
  assert.equal(decoder.decode(new Uint8Array([0xe4, 0x41, 0x42])), '\ufffdAB');
});

test('UTF-8：流结束 flush 对残缺序列输出一个替换字符，之后可继续使用', () => {
  const ni = bytesOf('你'); // 3 字节
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(sliceBuffer(ni, 0, 2)), '');
  assert.equal(decoder.flush(), '\ufffd');
  assert.equal(decoder.flush(), '');
  assert.equal(decoder.decode(bytesOf('ok')), 'ok');
});

test('UTF-8：首字节合法但续字节未到齐时先挂起，下次补齐', () => {
  const rocket = bytesOf('🚀'); // 4 字节
  const decoder = new Utf8StreamDecoder();
  assert.equal(decoder.decode(sliceBuffer(rocket, 0, 1)), '');
  assert.equal(decoder.decode(sliceBuffer(rocket, 1, 3)), '');
  assert.equal(decoder.decode(sliceBuffer(rocket, 3, 4)), '🚀');
  assert.equal(decoder.flush(), '');
});

/* ---------------- SSE ---------------- */

test('SSE：标准 OpenAI 事件序列与 [DONE]', () => {
  const events = collectEvents([
    'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
    'data: [DONE]\n\n',
  ]);
  assert.equal(events.length, 3);
  assert.equal(JSON.parse(events[0].data).choices[0].delta.content, '你');
  assert.equal(JSON.parse(events[1].data).choices[0].delta.content, '好');
  assert.equal(events[2].data, '[DONE]');
});

test('SSE：一条事件被拆到多个 feed 调用仍然能解析', () => {
  const events = collectEvents(['data: {"choices":[{"del', 'ta":{"content":"跨块"}}]}', '\n\n']);
  assert.equal(events.length, 1);
  assert.equal(JSON.parse(events[0].data).choices[0].delta.content, '跨块');
});

test('SSE：多个 data 行用换行拼接，只去掉冒号后的一个空格', () => {
  const events = collectEvents(['data: line1\ndata: line2\ndata:  two-spaces\ndata:line4\n\n']);
  assert.equal(events.length, 1);
  assert.equal(events[0].data, 'line1\nline2\n two-spaces\nline4');
});

test('SSE：注释、id、retry、未知字段被忽略，空行不派发空事件', () => {
  const events = collectEvents([
    ': keep-alive comment\n\n',
    'id: 42\nretry: 3000\nfoo: bar\ndata: payload\n\n\n\n',
    ': another\n\n',
  ]);
  assert.deepEqual(events, [{ data: 'payload' }]);
});

test('SSE：event 字段随事件输出，并在派发后复位；event-only 块不延续', () => {
  const events = collectEvents(['event: error\ndata: boom\n\nevent: custom\ndata: next\n\nevent: ignored\n\ndata: plain\n\n']);
  assert.deepEqual(events, [
    { data: 'boom', event: 'error' },
    { data: 'next', event: 'custom' },
    { data: 'plain' },
  ]);
});

test('SSE：LF、CRLF、CR 三种换行都支持', () => {
  const lf = collectEvents(['data: a\n\n']);
  const crlf = collectEvents(['data: a\r\n\r\n']);
  const cr = collectEvents(['data: a\r\r']);
  assert.deepEqual(lf, [{ data: 'a' }]);
  assert.deepEqual(crlf, [{ data: 'a' }]);
  assert.deepEqual(cr, [{ data: 'a' }]);
});

test('SSE：\\r 位于 chunk 末尾时等待下一块，避免把 CRLF 误判成两个换行', () => {
  const events = [];
  const parser = new SseParser((event) => events.push(event));
  parser.feed('data: hello\r');
  assert.equal(events.length, 0, '末尾 CR 可能只是 CRLF 的前半截，不能立刻当成空行派发');
  parser.feed('\n\r');
  assert.equal(events.length, 0, '第二个 CR 也可能只是空行 CRLF 的前半截');
  parser.feed('\n');
  assert.deepEqual(events, [{ data: 'hello' }]);
});

test('SSE：CRLF 的两半分属两个 chunk 时正确拼接', () => {
  // 拼接后应为 "data: one\r\n\r\ndata: two\r\n\r\n"：CRLF 与行尾空行 CRLF 都被拆到相邻两块
  const events = collectEvents(['data: one\r', '\n\r', '\ndata: two\r', '\n\r', '\n']);
  assert.deepEqual(events, [{ data: 'one' }, { data: 'two' }]);
});

test('SSE：finish 能处理末尾没有空行/没有换行的残留事件', () => {
  assert.deepEqual(collectEvents(['data: tail']), [{ data: 'tail' }]);
  assert.deepEqual(collectEvents(['data: tail\n']), [{ data: 'tail' }]);
  assert.deepEqual(collectEvents(['data: tail\r\n']), [{ data: 'tail' }]);
  assert.deepEqual(collectEvents(['data: tail\r']), [{ data: 'tail' }]);
  assert.deepEqual(collectEvents(['data: tail\n\n']), [{ data: 'tail' }]);
});

test('SSE：finish 不重复派发已经由空行结束的事件', () => {
  assert.deepEqual(collectEvents(['data: done\n\n'], true), [{ data: 'done' }]);
});

test('SSE：字段没有冒号时值为空；[DONE] 前后的空白不会被擅自改写', () => {
  const events = collectEvents(['data\n\n', 'data:  [DONE]\n\n', 'data: [DONE]\n\n']);
  assert.deepEqual(events, [{ data: '' }, { data: ' [DONE]' }, { data: '[DONE]' }]);
});

test('SSE：超大/分段 JSON 属性名跨很多块也能重组', () => {
  const payload = {
    choices: [{ delta: { content: '段落一\n\n```ts\nconst n = 1;\n```\n\n段落二 🚀' } }],
  };
  const raw = `data: ${JSON.stringify(payload)}\n\n`;
  const chunks = [];
  for (let i = 0; i < raw.length; i += 3) chunks.push(raw.slice(i, i + 3));
  const events = collectEvents(chunks);
  assert.equal(events.length, 1);
  assert.equal(JSON.parse(events[0].data).choices[0].delta.content, payload.choices[0].delta.content);
});

/* ---------------- 解码 + 解析 + JSON 的端到端重组 ---------------- */

test('端到端：SSE 字节流按 1 字节分片，中文/emoji 的 JSON 完整还原', () => {
  const first = '你好！这是**流式**回答 🚀';
  const second = '\n\n```ts\nconst 名称 = "小程序";\n```\n\n emoji 家族 👨‍👩‍👧‍👦 结束。';
  const wire =
    ': keep-alive\r\n\r\n' +
    `data: ${JSON.stringify({ choices: [{ delta: { content: first } }] })}\r\n\r\n` +
    `data: ${JSON.stringify({ choices: [{ delta: { content: second } }] })}\r\n\r\n` +
    'data: [DONE]\r\n\r\n';
  const all = bytesOf(wire);
  const decoder = new Utf8StreamDecoder();
  let text = '';
  let done = false;
  const deltas = [];
  const parser = new SseParser((event) => {
    if (event.data === '[DONE]') {
      done = true;
      return;
    }
    if (!event.data) return;
    const payload = JSON.parse(event.data);
    const piece = payload.choices?.[0]?.delta?.content;
    if (typeof piece === 'string') deltas.push(piece);
  });

  for (let i = 0; i < all.length; i++) {
    const piece = decoder.decode(sliceBuffer(all, i, i + 1));
    if (piece) {
      text += piece;
      parser.feed(piece);
    }
  }
  const tail = decoder.flush();
  if (tail) {
    text += tail;
    parser.feed(tail);
  }
  parser.finish();
  assert.equal(text, wire);
  assert.equal(done, true);
  assert.equal(deltas.join(''), first + second);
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
console.log(`\n${tests.length - failed}/${tests.length} passed (test-sse)`);
if (failed > 0) process.exit(1);
