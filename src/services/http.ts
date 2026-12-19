/**
 * 基于 uni.request 的轻量请求封装：只依赖小程序运行时，不假设 fetch / XMLHttpRequest / DOM 存在。
 * 注意：wx.request 官方不支持 PATCH；昵称接口由后端同时接受 PUT 与 PATCH，小程序使用 PUT。
 */
const configuredBase = import.meta.env.VITE_API_BASE;
export const API_BASE = (configuredBase && configuredBase.trim() ? configuredBase.trim() : 'https://www.nognor.com').replace(/\/+$/, '');

export interface ApiErrorPayload {
  code: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(message: string, code = 'UNKNOWN', status = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  /** 传对象即可，uni.request 会按 Content-Type: application/json 正确序列化。 */
  data?: Record<string, unknown>;
  /** 仅登录态接口传入；值为不含 Bearer 前缀的原始 token。 */
  token?: string;
  timeout?: number;
}

function defaultMessageForStatus(status: number): string {
  if (status === 400) return '请求有误，请检查后重试。';
  if (status === 401) return '登录状态已失效，请重新登录。';
  if (status === 403) return '没有权限执行这个操作。';
  if (status === 404) return '请求的内容不存在。';
  if (status === 408) return '请求超时，请稍后重试。';
  if (status === 413) return '提交的内容太大了。';
  if (status === 429) return '操作太频繁了，请稍后再试。';
  if (status >= 500) return '服务暂时不可用，请稍后重试。';
  return '请求失败，请稍后重试。';
}

/** 同时兼容 {error:{code,message}}、{error:"..."} 与顶层 {code,message}。 */
export function extractApiError(payload: unknown): ApiErrorPayload | null {
  if (typeof payload === 'string') {
    try {
      return extractApiError(JSON.parse(payload));
    } catch {
      return null;
    }
  }
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const nested = root.error;
  if (nested && typeof nested === 'object') {
    const error = nested as Record<string, unknown>;
    const code = typeof error.code === 'string' && error.code ? error.code : 'UNKNOWN';
    const message = typeof error.message === 'string' ? error.message : '';
    return { code, message };
  }
  if (typeof nested === 'string') {
    return { code: typeof root.code === 'string' ? root.code : 'UNKNOWN', message: typeof root.message === 'string' ? root.message : nested };
  }
  if (typeof root.code === 'string' && typeof root.message === 'string') {
    return { code: root.code, message: root.message };
  }
  return null;
}

function networkMessage(errMsg: string): { message: string; code: string } {
  if (/timeout/i.test(errMsg)) return { message: '请求超时，请稍后重试。', code: 'TIMEOUT' };
  if (/url not in domain list|domain list/i.test(errMsg)) {
    return { message: '当前请求域名未加入小程序合法域名，请在微信公众平台配置后再试。', code: 'DOMAIN_NOT_ALLOWED' };
  }
  if (/abort/i.test(errMsg)) return { message: '请求已取消。', code: 'ABORTED' };
  if (/ssl|certificate/i.test(errMsg)) return { message: '安全连接失败，请检查网络或稍后重试。', code: 'NETWORK' };
  return { message: '网络连接失败，请检查网络后重试。', code: 'NETWORK' };
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const method = options.method ?? 'GET';
    const header: Record<string, string> = { Accept: 'application/json' };
    if (options.data !== undefined) header['Content-Type'] = 'application/json';
    if (options.token) header.Authorization = `Bearer ${options.token}`;

    uni.request({
      url: `${API_BASE}${path}`,
      method,
      data: options.data,
      header,
      timeout: options.timeout ?? 15000,
      dataType: 'json',
      success: (res) => {
        const status = res.statusCode;
        let payload: unknown = res.data;
        if (status >= 200 && status < 300) {
          if (status === 204 || payload === undefined || payload === null || payload === '') {
            resolve(undefined as unknown as T);
            return;
          }
          if (typeof payload === 'string') {
            try {
              payload = JSON.parse(payload);
            } catch {
              reject(new ApiError('服务器返回了无法识别的内容，请稍后重试。', 'BAD_RESPONSE', status));
              return;
            }
          }
          resolve(payload as T);
          return;
        }
        const info = extractApiError(payload);
        reject(new ApiError(info?.message || defaultMessageForStatus(status), info?.code || `HTTP_${status}`, status));
      },
      fail: (err) => {
        const detail = networkMessage(err.errMsg || '');
        reject(new ApiError(detail.message, detail.code, 0));
      },
    });
  });
}

/** 面向用户的错误文案；具体业务可再按 code 覆盖。 */
export function generalErrorMessage(error: unknown, fallback = '操作失败，请稍后重试。'): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' || error.status === 429) return '操作太频繁了，请稍后再试。';
    if (error.status === 401 || error.code === 'UNAUTHORIZED') return '登录状态已失效，请重新登录。';
    if (error.status === 403 || error.code === 'FORBIDDEN') return '没有权限执行这个操作。';
    if (error.code === 'TIMEOUT' || error.code === 'NETWORK' || error.code === 'DOMAIN_NOT_ALLOWED' || error.code === 'BAD_RESPONSE') {
      return error.message;
    }
    // 后端中文业务错误通常比通用提示更有用，但限制长度避免把内部栈暴露到界面。
    if (error.message && error.message.length <= 160) return error.message;
  }
  if (error instanceof Error && error.message && error.message.length <= 160) return error.message;
  return fallback;
}
