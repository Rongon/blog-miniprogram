import { ApiError, request } from '@/services/http';
import { checkBannedWords } from '@/data/bannedWords';

/** 对应线上 /api/comments 表结构；只假定展示所需字段，其余字段原样忽略。 */
export interface CommentItem {
  id: string | number;
  postSlug: string;
  userId?: string | number | null;
  /** `/api/comments` 的线上字段名；规整时映射为 userId，供本人评论与删除权限判断。 */
  authorId?: string | number | null;
  authorName?: string | null;
  authorAvatarUrl?: string | null;
  body?: string | null;
  content?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  /** 兼容后端可能返回的嵌套用户对象。 */
  user?: { id?: string | number; login?: string; name?: string | null; avatarUrl?: string | null; avatar_url?: string | null } | null;
}

export interface CreateCommentInput {
  postSlug: string;
  body: string;
  clientId: string;
}

export interface CommentListResponse {
  comments?: CommentItem[];
}

export interface CreateCommentResponse {
  comment?: CommentItem;
}

export function fetchComments(slug: string): Promise<CommentItem[]> {
  return request<CommentListResponse>(`/api/comments?post=${encodeURIComponent(slug)}`).then((res) => {
    const list = res && Array.isArray(res.comments) ? res.comments : [];
    return list.filter((item): item is CommentItem => Boolean(item && typeof item === 'object'));
  });
}

export function createComment(input: CreateCommentInput, token: string): Promise<CommentItem | null> {
  return request<CreateCommentResponse>('/api/comments', {
    method: 'POST',
    data: { postSlug: input.postSlug, body: input.body, clientId: input.clientId },
    token,
    timeout: 15000,
  }).then((res) => (res && res.comment ? res.comment : null));
}

export function deleteComment(id: string | number, token: string): Promise<void> {
  return request<void>(`/api/comments/${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    token,
    timeout: 15000,
  });
}

/**
 * 评论正文 1–1000 字；按 Unicode 字符数计算。禁止词使用与 Web / 服务端相同的
 * 空白归一规则做提交前提示；服务端仍是最终边界，绕过前端也过不去。
 */
export function validateCommentBody(raw: string): { valid: boolean; value: string; message: string } {
  const value = raw.trim();
  if (!value) return { valid: false, value, message: '评论内容不能为空。' };
  if (Array.from(value).length > 1000) return { valid: false, value, message: '评论最多 1000 字，请精简后再发。' };
  const banned = checkBannedWords(value);
  if (!banned.ok) {
    return { valid: false, value, message: `评论里有不允许出现的词（${banned.word}），改一下再发。` };
  }
  return { valid: true, value, message: '' };
}

/**
 * 评论错误码精确映射：
 * RATE_LIMITED / BANNED / TOO_LONG / UNAUTHORIZED / FORBIDDEN。
 * 前端只是提前提示；禁止词、限流、权限的最终判定仍以服务端为准。
 */
export function commentErrorCode(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code) return error.code;
    if (error.status === 429) return 'RATE_LIMITED';
    if (error.status === 401) return 'UNAUTHORIZED';
    if (error.status === 403) return 'FORBIDDEN';
  }
  return 'UNKNOWN';
}

export function commentErrorMessage(error: unknown): string {
  const code = commentErrorCode(error);
  switch (code) {
    case 'RATE_LIMITED':
      return '评论太频繁了，30 秒内只能发送一条，请稍后再试。';
    case 'BANNED':
      return '评论中包含不允许发布的内容，请修改后再试。';
    case 'TOO_LONG':
      return '评论最多 1000 字，请精简后再发。';
    case 'UNAUTHORIZED':
      return '登录状态已失效，请重新登录后再评论。';
    case 'FORBIDDEN':
      return '没有权限执行这个操作。';
    case 'EMPTY':
      return '评论内容不能为空。';
    default:
      if (error instanceof ApiError && error.message && error.message.length <= 160) return error.message;
      return '评论操作失败，请稍后重试。';
  }
}

/** 判断某条评论是否属于当前用户；仅自己可见的删除按钮依赖它。 */
export function isOwnComment(comment: CommentItem, userId: string): boolean {
  if (!userId) return false;
  if (comment.userId !== null && comment.userId !== undefined) return String(comment.userId) === String(userId);
  if (comment.user && comment.user.id !== null && comment.user.id !== undefined) return String(comment.user.id) === String(userId);
  return false;
}

export function commentDisplayName(comment: CommentItem): string {
  const nested = comment.user && typeof comment.user.name === 'string' ? comment.user.name : '';
  const name = (comment.authorName || nested || '').trim();
  if (name) return name;
  return '匿名';
}

export function commentBody(comment: CommentItem): string {
  return typeof comment.body === 'string' ? comment.body : typeof comment.content === 'string' ? comment.content : '';
}

export function commentInitial(comment: CommentItem): string {
  const name = commentDisplayName(comment).trim();
  return Array.from(name)[0] || '匿';
}

export function commentAvatarUrl(comment: CommentItem): string {
  const value = comment.authorAvatarUrl || comment.user?.avatarUrl || comment.user?.avatar_url || '';
  return typeof value === 'string' ? value.trim() : '';
}

/** 与 Flutter / Web 同一套相对时间规则；缺失或非法时间返回空字符串。 */
export function formatCommentTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
