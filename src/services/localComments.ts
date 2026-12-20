import type { CommentItem } from '@/services/comments';

/**
 * 本地待同步评论：只在本机存储，不代表服务端已接受，更不会伪造成“已发布评论”。
 * 用途：弱网/超时导致结果未知时，保留同一个 clientId，用户重试时服务端可做幂等去重。
 */
export interface PendingComment {
  clientId: string;
  postSlug: string;
  body: string;
  createdAt: number;
  /** 创建这条待同步评论的用户，防止换账号后恢复成别人的草稿。 */
  userId?: string;
}

const STORAGE_KEY = 'nognor:pending-comments:v1';

export function loadPendingComments(): PendingComment[] {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY) as unknown;
    if (!raw) return [];
    const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingComment =>
        Boolean(item) && typeof item === 'object' && typeof (item as PendingComment).clientId === 'string' && typeof (item as PendingComment).postSlug === 'string' && typeof (item as PendingComment).body === 'string',
    );
  } catch {
    return [];
  }
}

function savePending(list: PendingComment[]): void {
  try {
    if (list.length) uni.setStorageSync(STORAGE_KEY, list);
    else uni.removeStorageSync(STORAGE_KEY);
  } catch {
    // 存储不可用时，至少在本次页面会话里仍保留同一个 clientId。
  }
}

export function upsertPendingComment(item: PendingComment): void {
  const list = loadPendingComments();
  const index = list.findIndex((entry) => entry.clientId === item.clientId);
  if (index >= 0) list[index] = item;
  else list.unshift(item);
  savePending(list.slice(0, 30));
}

export function removePendingComment(clientId: string): void {
  savePending(loadPendingComments().filter((entry) => entry.clientId !== clientId));
}

export function pendingForPost(slug: string): PendingComment[] {
  return loadPendingComments()
    .filter((entry) => entry.postSlug === slug)
    .sort((a, b) => a.createdAt - b.createdAt);
}

/** 生成幂等键：同一份待发内容始终复用同一个值；微信基础库支持 crypto 时用随机 UUID，否则退化为时间戳+随机数。 */
export function createClientId(): string {
  try {
    const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
    if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  } catch {
    // 忽略，使用降级实现
  }
  const random = Math.random().toString(36).slice(2, 12);
  return `c-${Date.now().toString(36)}-${random}`;
}

/** 把服务端返回的原始评论规整成稳定结构，防止个别字段缺失导致模板报错。 */
export function normalizeServerComment(raw: unknown): CommentItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (item.id === null || item.id === undefined) return null;
  const nestedUser = item.user && typeof item.user === 'object' ? (item.user as Record<string, unknown>) : null;
  const userId = item.userId ?? item.authorId ?? item.author_id ?? nestedUser?.id ?? null;
  return {
    ...(item as unknown as CommentItem),
    id: item.id as string | number,
    postSlug: typeof item.postSlug === 'string' ? item.postSlug : '',
    userId: userId as string | number | null,
    authorName:
      typeof item.authorName === 'string'
        ? item.authorName
        : typeof item.author_name === 'string'
          ? (item.author_name as string)
          : typeof nestedUser?.name === 'string'
            ? (nestedUser.name as string)
            : null,
    authorAvatarUrl:
      typeof item.authorAvatarUrl === 'string'
        ? item.authorAvatarUrl
        : typeof item.author_avatar_url === 'string'
          ? (item.author_avatar_url as string)
          : typeof nestedUser?.avatarUrl === 'string'
            ? (nestedUser.avatarUrl as string)
            : typeof nestedUser?.avatar_url === 'string'
              ? (nestedUser.avatar_url as string)
              : null,
    body: typeof item.body === 'string' ? item.body : typeof item.content === 'string' ? item.content : '',
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : typeof item.created_at === 'string' ? (item.created_at as string) : null,
    user: nestedUser ? (nestedUser as CommentItem['user']) : null,
  };
}
