import { API_BASE, extractApiError } from '@/services/http';
import { SseParser, Utf8StreamDecoder, type SseEvent } from '@/utils/sse';

export type AiRole = 'user' | 'assistant';

export interface AiMessage {
  role: AiRole;
  content: string;
}

export interface AiChatError {
  code: string;
  message: string;
}

export interface AiChatHandlers {
  onDelta(text: string): void;
  onDone(): void;
  onError(error: AiChatError): void;
}

export interface AiChatHandle {
  abort(): void;
}

/** 与 Flutter `models/ai_chat.dart` 一致：每次最多携带最近 10 条消息，输入上限 2000。 */
export const AI_MAX_HISTORY = 10;
export const AI_MAX_MESSAGE_LENGTH = 2000;

export function aiErrorMessage(code: string, serverMessage?: string): string {
  if (serverMessage && serverMessage.length > 0) return serverMessage;
  switch (code) {
    case 'ABORTED':
      return '已停止生成。';
    case 'NETWORK':
      return '网络开小差了，稍后再试。';
    case 'UPSTREAM':
      return '连接中断了，稍后再试。';
    case 'EMPTY_RESPONSE':
      return 'AI 没有给出回答，稍后再试。';
    case 'TOO_LONG':
      return `单条消息最多 ${AI_MAX_MESSAGE_LENGTH} 个字。`;
    default:
      return '出了点问题，稍后再试。';
  }
}

function statusError(status: number, payload: unknown): AiChatError {
  const info = extractApiError(payload);
  let code = info && info.code ? info.code : 'UPSTREAM';
  if (status === 429 && (!info || code === 'UNKNOWN')) code = 'RATE_LIMITED';
  const message = info && info.message.length > 0 ? info.message : '请求失败了，稍后重试。';
  return { code, message };
}

function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** 从 OpenAI 兼容的流式 chunk 中取增量文本；额外兼容少量非流式 message.content 形状。 */
export function extractDeltaContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return '';
  let out = '';
  for (const choice of choices) {
    if (!choice || typeof choice !== 'object') continue;
    const record = choice as { delta?: unknown; message?: unknown };
    const delta = record.delta;
    if (delta && typeof delta === 'object') {
      const content = (delta as { content?: unknown }).content;
      if (typeof content === 'string') out += content;
      continue;
    }
    const message = record.message;
    if (message && typeof message === 'object') {
      const content = (message as { content?: unknown }).content;
      if (typeof content === 'string') out += content;
    }
  }
  return out;
}

function prepareMessages(messages: AiMessage[]): { ok: true; messages: AiMessage[] } | { ok: false; error: AiChatError } {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { ok: false, error: { code: 'EMPTY', message: '出了点问题，稍后再试。' } };
  }
  // Flutter controller 已在入列前过滤空消息并拼入本轮问题；这里只负责发送最近 10 条。
  return {
    ok: true,
    messages: messages.slice(-AI_MAX_HISTORY).map((message) => ({ role: message.role, content: message.content })),
  };
}

function scheduleError(handlers: AiChatHandlers, error: AiChatError): AiChatHandle {
  Promise.resolve().then(() => handlers.onError(error));
  return { abort() { /* 请求尚未发出，无需取消 */ } };
}

/**
 * 调用现有匿名 AI 接口并流式回调。
 * 使用 wx.request({ enableChunked: true }) + onChunkReceived(ArrayBuffer)，自己做 UTF-8 与 SSE 增量解析。
 * 不依赖 fetch/XHR/DOM；不携带登录 token。
 */
export function startAiChat(messages: AiMessage[], handlers: AiChatHandlers): AiChatHandle {
  const prepared = prepareMessages(messages);
  if (!prepared.ok) return scheduleError(handlers, prepared.error);

  let task: WxChunkRequestTask | null = null;
  let settled = false;
  let chunkCount = 0;
  let receivedDelta = false;
  let rawText = '';
  const decoder = new Utf8StreamDecoder();

  const parser = new SseParser(handleEvent);

  function finishError(error: AiChatError): void {
    if (settled) return;
    settled = true;
    handlers.onError(error);
  }

  function finishDone(): void {
    if (settled) return;
    settled = true;
    handlers.onDone();
  }

  function abortRequest(): void {
    try {
      if (task) task.abort();
    } catch {
      // 请求可能已经结束
    }
  }

  function handleEvent(event: SseEvent): void {
    if (settled) return;
    const data = event.data;
    if (!data) return;
    if (data === '[DONE]') {
      finishDone();
      abortRequest();
      return;
    }
    const payload = safeJsonParse(data);
    if (payload === null) return; // 忽略无法解析的心跳/非 JSON 事件
    // 有些后端会在 HTTP 200 的 SSE 流里发送 error 事件或 {"error":{code,message}}
    const info = extractApiError(payload);
    if (event.event === 'error' || info) {
      finishError({
        code: 'UPSTREAM',
        message: info && info.message.length > 0 ? info.message : 'AI 回答出错了，稍后再试。',
      });
      abortRequest();
      return;
    }
    const delta = extractDeltaContent(payload);
    if (delta) {
      receivedDelta = true;
      handlers.onDelta(delta);
    }
  }

  function feedText(text: string): void {
    if (!text || settled) return;
    rawText += text;
    parser.feed(text);
  }

  function consumeBytes(data: ArrayBuffer | ArrayBufferView): void {
    if (settled) return;
    chunkCount++;
    let text = '';
    try {
      text = decoder.decode(data);
    } catch {
      finishError({ code: 'UPSTREAM', message: '连接中断了，稍后再试。' });
      abortRequest();
      return;
    }
    feedText(text);
  }

  function handleSuccess(res: WxChunkRequestSuccess): void {
    if (settled) return;
    // 兼容：少数环境/基础库版本下 onChunkReceived 不触发，完整响应会从 success 的 res.data 返回。
    if (chunkCount === 0 && res.data !== undefined && res.data !== null) {
      if (typeof res.data === 'string') {
        feedText(res.data);
      } else if (typeof ArrayBuffer !== 'undefined' && (res.data instanceof ArrayBuffer || ArrayBuffer.isView(res.data))) {
        consumeBytes(res.data as ArrayBuffer);
      } else if (typeof res.data === 'object') {
        const info = extractApiError(res.data);
        if (info) {
          finishError({
            code: 'UPSTREAM',
            message: info.message.length > 0 ? info.message : 'AI 回答出错了，稍后再试。',
          });
          return;
        }
        if (!settled) {
          const delta = extractDeltaContent(res.data);
          if (delta) {
            receivedDelta = true;
            handlers.onDelta(delta);
          }
        }
      }
    }
    if (settled) return;

    // 冲掉不完整的多字节尾字节与末尾没有空行的事件
    const tail = decoder.flush();
    if (tail) feedText(tail);
    parser.finish();
    if (settled) return;

    const status = res.statusCode;
    if (status < 200 || status >= 300) {
      const payload = extractApiError(res.data) ? res.data : safeJsonParse(rawText);
      finishError(statusError(status, payload));
      return;
    }
    if (!receivedDelta) {
      const info = extractApiError(safeJsonParse(rawText));
      if (info) {
        finishError({
          code: 'UPSTREAM',
          message: info.message.length > 0 ? info.message : 'AI 回答出错了，稍后再试。',
        });
        return;
      }
      finishDone();
      return;
    }
    finishDone();
  }

  function handleFail(err: WxChunkRequestFail): void {
    if (settled) return;
    const errMsg = (err && err.errMsg) || '';
    if (/url not in domain list|domain list/i.test(errMsg)) {
      finishError({ code: 'DOMAIN_NOT_ALLOWED', message: 'AI 接口域名未加入小程序合法域名，请在微信公众平台配置 https://www.nognor.com 后再试。' });
    } else {
      finishError({ code: 'NETWORK', message: aiErrorMessage('NETWORK') });
    }
  }

  try {
    task = wx.request({
      url: `${API_BASE}/api/ai/chat`,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      data: { messages: prepared.messages },
      enableChunked: true,
      timeout: 60000,
      dataType: 'text',
      responseType: 'text',
      success: handleSuccess,
      fail: handleFail,
    });
    task.onChunkReceived((res) => {
      if (settled) return;
      if (!res || !res.data) return;
      consumeBytes(res.data);
    });
  } catch {
    finishError({ code: 'NETWORK', message: aiErrorMessage('NETWORK') });
  }

  return {
    abort(): void {
      if (settled) return;
      settled = true;
      abortRequest();
    },
  };
}
