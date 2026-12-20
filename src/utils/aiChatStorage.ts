/**
 * AI 对话的本机持久化。
 *
 * 悬浮入口可以从任意页面进入问答页，退出后页面实例会被销毁。这里只保存已经结束的
 * 对话消息到微信本机存储，让重新进入还能接着问；不存草稿、不存登录凭证，也不上传历史。
 * 所有读入数据都可能是用户篡改或旧版本留下的，按白名单逐项校验；存储异常不影响聊天。
 */
export const AI_CHAT_STORAGE_KEY = 'nognor:ai-chat:v1';

export type PersistedChatRole = 'user' | 'assistant';
export type PersistedMessageStatus = 'done' | 'failed' | 'stopped' | 'error';

export interface PersistedChatMessage {
  id: string;
  role: PersistedChatRole;
  content: string;
  status: PersistedMessageStatus;
}

export interface PersistedChatFailure {
  message: string;
  code: string;
  question: string;
  userMessageId: string;
  kind: 'error' | 'stopped';
}

export interface PersistedChatState {
  version: 1;
  messages: PersistedChatMessage[];
  lastFailed: PersistedChatFailure | null;
}

export interface ChatStorageLike {
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: unknown): void;
  removeStorageSync(key: string): void;
}

/** 输入给存储层的一条消息可以带临时状态（streaming）。 */
export interface ChatMessageLike {
  id: string;
  role: string;
  content: string;
  status: string;
}

/** 单条记录大小远低于微信单 key 1 MB 限制；限制历史长度避免长期积累撑爆存储。 */
export const AI_CHAT_MAX_MESSAGES = 100;
export const AI_CHAT_MAX_CHARS = 120_000;

const ID_MAX_LENGTH = 160;
const META_STRING_MAX_LENGTH = 2_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validRole(value: unknown): value is PersistedChatRole {
  return value === 'user' || value === 'assistant';
}

function validStatus(role: PersistedChatRole, value: unknown): value is PersistedMessageStatus {
  if (role === 'user') return value === 'done' || value === 'failed';
  return value === 'done' || value === 'stopped' || value === 'error';
}

function capMessages(messages: PersistedChatMessage[]): PersistedChatMessage[] {
  let chars = 0;
  const kept: PersistedChatMessage[] = [];
  for (let i = messages.length - 1; i >= 0 && kept.length < AI_CHAT_MAX_MESSAGES; i -= 1) {
    const message = messages[i]!;
    const cost = message.content.length + message.id.length + 32;
    if (chars + cost > AI_CHAT_MAX_CHARS) {
      if (kept.length === 0 && message.role === 'assistant') {
        // 极端情况下最新一条回复本身就超预算：保留尾部而不是整条丢掉，并明确标记中断。
        const room = Math.max(0, AI_CHAT_MAX_CHARS - message.id.length - 48);
        kept.unshift({ ...message, content: message.content.slice(-room), status: 'stopped' });
        // 前面紧跟的用户问题也要保留，方便用户知道这条回复对应什么。
        const previous = messages[i - 1];
        if (previous && previous.role === 'user' && previous.content.length + previous.id.length + 32 <= AI_CHAT_MAX_CHARS) {
          kept.unshift(previous);
        }
      }
      break;
    }
    kept.unshift(message);
    chars += cost;
  }
  return kept;
}

/**
 * 将运行中的消息整理为可持久化的形态。
 * - 正在生成的 AI 气泡：有正文就标成 stopped（已收到的部分），空占位直接丢弃；
 * - 对应的用户消息失去回答时标成 failed，避免重进后显示一条“已回答”的孤立提问；
 * - 已结束的消息原样保留；无效项丢弃。
 */
export function toPersistedChatMessages(messages: readonly ChatMessageLike[]): PersistedChatMessage[] {
  const result: PersistedChatMessage[] = [];
  for (const message of messages) {
    if (!isRecord(message) || typeof message.id !== 'string' || message.id.length === 0 || message.id.length > ID_MAX_LENGTH) continue;
    if (!validRole(message.role) || typeof message.content !== 'string') continue;
    if (message.role === 'assistant') {
      if (message.content.trim().length === 0) continue;
      if (message.status === 'streaming' || validStatus('assistant', message.status)) {
        const status = message.status === 'streaming' ? 'stopped' : message.status;
        result.push({ id: message.id, role: 'assistant', content: message.content, status: status as PersistedMessageStatus });
      }
      continue;
    }
    if (message.status !== 'done' && message.status !== 'failed') continue;
    result.push({ id: message.id, role: 'user', content: message.content, status: message.status });
  }

  // 生成中离开：最后一条用户消息还在等待一个已被丢弃的空 AI 占位。
  const last = result[result.length - 1];
  if (last && last.role === 'user' && last.status === 'done') {
    const rawLast = messages[messages.length - 1];
    if (rawLast && rawLast.role === 'assistant' && rawLast.status === 'streaming' && rawLast.content.trim().length === 0) {
      last.status = 'failed';
    }
  }
  return capMessages(result);
}

function sanitizeFailure(value: unknown, messages: PersistedChatMessage[]): PersistedChatFailure | null {
  if (!isRecord(value)) return null;
  if (value.kind !== 'error' && value.kind !== 'stopped') return null;
  if (
    typeof value.message !== 'string' || value.message.length === 0 || value.message.length > META_STRING_MAX_LENGTH ||
    typeof value.code !== 'string' || value.code.length > META_STRING_MAX_LENGTH ||
    typeof value.question !== 'string' || value.question.length === 0 || value.question.length > META_STRING_MAX_LENGTH ||
    typeof value.userMessageId !== 'string' || value.userMessageId.length === 0 || value.userMessageId.length > ID_MAX_LENGTH
  ) return null;
  const linked = messages.some((message) => message.id === value.userMessageId && message.role === 'user' && message.status === 'failed');
  if (!linked) return null;
  return {
    message: value.message,
    code: value.code,
    question: value.question,
    userMessageId: value.userMessageId,
    kind: value.kind,
  };
}

/** 解析并校验存储里的一份对话；任何不合法的输入都安全地当作没有历史。 */
export function parseAiChatState(raw: unknown): PersistedChatState | null {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  }
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.messages)) return null;
  const messages: PersistedChatMessage[] = [];
  for (const item of value.messages) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || item.id.length === 0 || item.id.length > ID_MAX_LENGTH) continue;
    if (!validRole(item.role) || typeof item.content !== 'string' || !validStatus(item.role, item.status)) continue;
    if (item.role === 'assistant' && item.content.trim().length === 0) continue;
    messages.push({ id: item.id, role: item.role, content: item.content, status: item.status });
  }
  const capped = capMessages(messages);
  const lastFailed = sanitizeFailure(value.lastFailed, capped);
  if (capped.length === 0 && !lastFailed) return null;
  return { version: 1, messages: capped, lastFailed };
}

export function loadAiChatState(storage: ChatStorageLike = uni): PersistedChatState | null {
  try {
    return parseAiChatState(storage.getStorageSync(AI_CHAT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** 保存已整理的对话；返回是否写入成功。没有可保留内容时移除存储项。 */
export function saveAiChatState(
  messages: readonly ChatMessageLike[],
  lastFailed: PersistedChatFailure | null,
  storage: ChatStorageLike = uni,
): boolean {
  try {
    const persisted = toPersistedChatMessages(messages);
    const failure = sanitizeFailure(lastFailed, persisted);
    if (persisted.length === 0) {
      storage.removeStorageSync(AI_CHAT_STORAGE_KEY);
      return true;
    }
    const state: PersistedChatState = { version: 1, messages: persisted, lastFailed: failure };
    storage.setStorageSync(AI_CHAT_STORAGE_KEY, state);
    return true;
  } catch {
    return false;
  }
}

export function clearAiChatState(storage: ChatStorageLike = uni): void {
  try {
    storage.removeStorageSync(AI_CHAT_STORAGE_KEY);
  } catch {
    // 本机存储不可用或已被清除：内存对话照常清空，不把异常抛给界面。
  }
}
