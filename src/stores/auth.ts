import { computed, reactive } from 'vue';
import { API_BASE, ApiError, extractApiError, request } from '@/services/http';
import { checkBannedWords } from '@/data/bannedWords';

export interface AuthUser {
  id: string;
  login: string;
  name: string;
  avatarUrl: string;
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface MeResponse {
  user: AuthUser;
}

interface AuthState {
  token: string;
  user: AuthUser | null;
  /** 是否已经尝试从本地恢复登录态。 */
  ready: boolean;
  /** 仅用于界面禁用按钮，不参与持久化。 */
  busy: boolean;
}

const STORAGE_KEY = 'nognor:auth:v1';
const NICKNAME_MAX = 24;

const authState = reactive<AuthState>({
  token: '',
  user: null,
  ready: false,
  busy: false,
});

let loginPromise: Promise<AuthUser> | null = null;
let refreshPromise: Promise<AuthUser | null> | null = null;

function normalizeUser(raw: unknown): AuthUser | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  if (source.id === null || source.id === undefined) return null;
  return {
    id: String(source.id),
    login: typeof source.login === 'string' ? source.login : '',
    name: typeof source.name === 'string' ? source.name : '',
    avatarUrl: typeof source.avatarUrl === 'string' ? source.avatarUrl : '',
  };
}

function persistAuth(): void {
  try {
    if (authState.token && authState.user) {
      uni.setStorageSync(STORAGE_KEY, { token: authState.token, user: authState.user });
    } else {
      uni.removeStorageSync(STORAGE_KEY);
    }
  } catch {
    // 本地存储失败只影响下次冷启动的免登录恢复，不阻断当前登录态。
  }
}

export function hydrateAuth(): void {
  if (authState.ready) return;
  try {
    const stored = uni.getStorageSync(STORAGE_KEY) as unknown;
    let parsed: unknown = stored;
    if (typeof stored === 'string' && stored) parsed = JSON.parse(stored);
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const user = normalizeUser(record.user);
      if (user && typeof record.token === 'string' && record.token) {
        authState.token = record.token;
        authState.user = user;
      }
    }
  } catch {
    // 损坏或旧版本的缓存直接丢弃，不保留半截登录态。
    authState.token = '';
    authState.user = null;
  }
  authState.ready = true;
}

/** 清空本地登录态。不会发起网络请求。 */
export function clearAuthState(): void {
  authState.token = '';
  authState.user = null;
  persistAuth();
}

export function logout(): void {
  clearAuthState();
}

export interface NicknameValidation {
  valid: boolean;
  value: string;
  message: string;
}

/**
 * 与后端 normalizeNickname 对齐：trim → NFC → 1–24 个 Unicode 码点 →
 * 拒绝控制字符（U+0000–U+001F、U+007F）→ 复用的禁止词表。
 * 服务端仍是最终边界。
 */
export function validateNickname(raw: unknown): NicknameValidation {
  const value = typeof raw === 'string' ? raw.trim().normalize('NFC') : '';
  if (!value) return { valid: false, value, message: '昵称不能为空，请先填写昵称。' };
  const length = Array.from(value).length;
  if (length > NICKNAME_MAX) return { valid: false, value, message: `昵称最多 ${NICKNAME_MAX} 个字符，当前 ${length} 个。` };
  if (/[\u0000-\u001f\u007f]/.test(value)) return { valid: false, value, message: '昵称不能包含换行等控制字符。' };
  const banned = checkBannedWords(value);
  if (!banned.ok) return { valid: false, value, message: `昵称里有不允许出现的词（${banned.word}），改一下再保存。` };
  return { valid: true, value, message: '' };
}

export function unicodeLength(value: string): number {
  return Array.from(value).length;
}

function readLoginCode(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: (res) => {
        const code = (res as { code?: string }).code;
        if (code) {
          resolve(code);
        } else {
          reject(new ApiError('微信登录未返回有效凭证，请重试。', 'WECHAT_LOGIN_FAILED', 0));
        }
      },
      fail: () => {
        reject(new ApiError('微信登录失败，请重试；如果使用游客模式，请切换到微信开发者工具的真实 AppID 环境。', 'WECHAT_LOGIN_FAILED', 0));
      },
    });
  });
}

async function performWechatLogin(): Promise<AuthUser> {
  const code = await readLoginCode();
  // 只有用户主动点“微信登录”才会走到这里；wx.login 的 code 一次性且只在本次请求中使用。
  const result = await request<AuthResponse>('/api/auth/wechat/login', {
    method: 'POST',
    data: { code },
    timeout: 20000,
  });
  const user = normalizeUser(result && result.user);
  if (!result || typeof result.token !== 'string' || !result.token || !user) {
    throw new ApiError('登录响应异常，请稍后重试。', 'BAD_RESPONSE', 0);
  }
  authState.token = result.token;
  authState.user = user;
  persistAuth();
  return user;
}

/** 主动微信登录：wx.login 换 token，保存到本地。只应由“微信登录”按钮触发。 */
export function loginWithWechat(): Promise<AuthUser> {
  if (loginPromise) return loginPromise;
  authState.busy = true;
  loginPromise = performWechatLogin().finally(() => {
    authState.busy = false;
    loginPromise = null;
  });
  return loginPromise;
}

/**
 * GET /api/auth/me 校验并刷新用户资料；401 时清空登录态。
 * 网络错误不会误清本地登录态。
 */
export function fetchMe(): Promise<AuthUser | null> {
  hydrateAuth();
  if (!authState.token) return Promise.resolve(null);
  if (refreshPromise) return refreshPromise;
  const usedToken = authState.token;
  refreshPromise = (async () => {
    try {
      const result = await request<MeResponse>('/api/auth/me', { token: usedToken });
      const user = normalizeUser(result && result.user);
      if (!user) throw new ApiError('用户信息响应异常。', 'BAD_RESPONSE', 0);
      // 请求期间可能已经退出或换了账号，只把结果应用到同一个登录态上。
      if (authState.token === usedToken) {
        authState.user = user;
        persistAuth();
      }
      return user;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.code === 'UNAUTHORIZED')) {
        if (authState.token === usedToken) clearAuthState();
        return null;
      }
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/**
 * 保存昵称：PUT /api/auth/me {name} → {token,user}。
 * 小程序侧用 PUT，因为微信官方 wx.request 不支持 PATCH；后端两个方法由同一 handler 处理。
 * 成功后用返回的新 token 替换旧 token。
 */
export async function updateNickname(raw: string): Promise<AuthUser> {
  const checked = validateNickname(raw);
  if (!checked.valid) throw new ApiError(checked.message, 'INVALID_NICKNAME', 0);
  if (!authState.token) throw new ApiError('请先登录。', 'UNAUTHORIZED', 401);
  const usedToken = authState.token;
  try {
    const result = await request<AuthResponse>('/api/auth/me', {
      method: 'PUT',
      data: { name: checked.value },
      token: usedToken,
      timeout: 15000,
    });
    const user = normalizeUser(result && result.user);
    if (!result || typeof result.token !== 'string' || !result.token || !user) {
      throw new ApiError('保存成功但响应异常，请重新进入“我的”核对昵称。', 'BAD_RESPONSE', 0);
    }
    // 即便请求期间有别的刷新，昵称接口返回的新 token 是服务端认可的最新凭证，应替换旧 token。
    authState.token = result.token;
    authState.user = user;
    persistAuth();
    return user;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'UNAUTHORIZED')) {
      if (authState.token === usedToken) clearAuthState();
    }
    throw error;
  }
}

/**
 * 保存头像：把 chooseAvatar 给的临时文件以 multipart 字段 avatar 上传到后端。
 * 后端校验、持久化后返回新的 {token,user}；这里只在响应验证通过后更新本地登录态。
 */
export function updateAvatar(filePath: string): Promise<AuthUser> {
  hydrateAuth();
  if (!filePath) return Promise.reject(new ApiError('请先选择一张头像。', 'INVALID_AVATAR', 0));
  if (!authState.token) return Promise.reject(new ApiError('请先登录。', 'UNAUTHORIZED', 401));
  const usedToken = authState.token;
  return new Promise<AuthUser>((resolve, reject) => {
    uni.uploadFile({
      url: `${API_BASE}/api/auth/me/avatar`,
      filePath,
      name: 'avatar',
      header: { Authorization: `Bearer ${usedToken}`, Accept: 'application/json' },
      timeout: 30000,
      success: (response) => {
        let payload: unknown = response.data;
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload);
          } catch {
            reject(new ApiError('服务器返回了无法识别的内容，请稍后重试。', 'BAD_RESPONSE', response.statusCode));
            return;
          }
        }
        const status = response.statusCode;
        if (status < 200 || status >= 300) {
          const info = extractApiError(payload);
          if (status === 401 || info?.code === 'UNAUTHORIZED') {
            if (authState.token === usedToken) clearAuthState();
          }
          reject(new ApiError(info?.message || '头像上传失败，请稍后重试。', info?.code || `HTTP_${status}`, status));
          return;
        }
        const result = payload as Partial<AuthResponse> | null;
        const user = normalizeUser(result && result.user);
        if (!result || typeof result.token !== 'string' || !result.token || !user || !user.avatarUrl) {
          reject(new ApiError('服务器没有返回有效的头像信息，请稍后重试。', 'BAD_RESPONSE', status));
          return;
        }
        authState.token = result.token;
        authState.user = user;
        persistAuth();
        resolve(user);
      },
      fail: (error) => {
        const detail = error.errMsg || '';
        const message = /timeout/i.test(detail)
          ? '头像上传超时，请检查网络后重试。'
          : '头像上传失败，请检查网络后重试。';
        reject(new ApiError(message, /timeout/i.test(detail) ? 'TIMEOUT' : 'NETWORK', 0));
      },
    });
  });
}

/** 用当前 token 执行已登录请求；遇到 401 时清掉同一个登录态。 */
export async function withAuth<T>(task: (token: string) => Promise<T>): Promise<T> {
  hydrateAuth();
  const token = authState.token;
  if (!token) throw new ApiError('请先登录。', 'UNAUTHORIZED', 401);
  try {
    return await task(token);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'UNAUTHORIZED')) {
      if (authState.token === token) clearAuthState();
    }
    throw error;
  }
}

const isLoggedIn = computed(() => Boolean(authState.token && authState.user));
const needsNickname = computed(() => isLoggedIn.value && !validateNickname(authState.user?.name || '').valid);
const needsProfile = computed(
  () => isLoggedIn.value && (!validateNickname(authState.user?.name || '').valid || !authState.user?.avatarUrl),
);

export function useAuth() {
  hydrateAuth();
  return {
    state: authState,
    isLoggedIn,
    needsNickname,
    needsProfile,
    loginWithWechat,
    fetchMe,
    updateNickname,
    updateAvatar,
    logout,
    clearAuthState,
    validateNickname,
    withAuth,
  };
}
