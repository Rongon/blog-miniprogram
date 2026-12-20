<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import MarkdownView from '@/components/MarkdownView.vue';
import StateNotice from '@/components/StateNotice.vue';
import { posts } from '@/data/posts.generated';
import type { Post } from '@/data/types';
import { ApiError } from '@/services/http';
import {
  commentBody,
  commentDisplayName,
  commentErrorMessage,
  createComment,
  deleteComment,
  fetchComments,
  formatCommentTime,
  isOwnComment,
  validateCommentBody,
  type CommentItem,
} from '@/services/comments';
import {
  createClientId,
  normalizeServerComment,
  pendingForPost,
  removePendingComment,
  upsertPendingComment,
  type PendingComment,
} from '@/services/localComments';
import { unicodeLength, useAuth, validateNickname } from '@/stores/auth';
import { applyNativeTheme, useTheme } from '@/stores/theme';

interface UiComment extends CommentItem {
  optimistic?: boolean;
  clientId?: string;
}

interface PendingRetry {
  clientId: string;
  body: string;
  userId: string;
}

const { themeClass } = useTheme();
const { state: authState, isLoggedIn, loginWithWechat, withAuth } = useAuth();

const slug = ref('');
const ready = ref(false);

const post = computed<Post | undefined>(() => posts.find((item) => item.slug === slug.value));
const tagLine = computed(() => (post.value?.tags ?? []).map((tag) => `# ${tag}`).join('  ·  '));

const currentUserId = computed(() => {
  const id = authState.user?.id;
  return id === null || id === undefined ? '' : String(id);
});
const myDisplayName = computed(() => validateNickname(authState.user?.name || '').value);
const hasNickname = computed(() => isLoggedIn.value && validateNickname(authState.user?.name || '').valid);

/* ---------------- 评论列表 ---------------- */
const comments = ref<UiComment[]>([]);
const commentsLoading = ref(false);
const commentsLoaded = ref(false);
const commentsError = ref('');

const publishedCount = computed(() => comments.value.filter((item) => !item.optimistic).length);
const hasOptimistic = computed(() => comments.value.some((item) => item.optimistic));

function timestampOf(comment: UiComment): number {
  if (!comment.createdAt) return Number.MAX_SAFE_INTEGER;
  const value = new Date(comment.createdAt).getTime();
  return Number.isNaN(value) ? Number.MAX_SAFE_INTEGER : value;
}

function sortComments(): void {
  comments.value = comments.value.slice().sort((a, b) => {
    // 正在发送的临时评论永远排在已知评论之后，发送成功后再按服务端时间归位。
    if (Boolean(a.optimistic) !== Boolean(b.optimistic)) return a.optimistic ? 1 : -1;
    return timestampOf(a) - timestampOf(b);
  });
}

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

async function loadComments(): Promise<void> {
  const activeSlug = slug.value;
  if (!activeSlug || commentsLoading.value || submitting.value || deletingId.value) return;
  commentsLoading.value = true;
  commentsError.value = '';
  try {
    const raw = await fetchComments(activeSlug);
    if (slug.value !== activeSlug) return;
    const list: UiComment[] = raw
      .map((item) => normalizeServerComment(item))
      .filter((item): item is CommentItem => item !== null)
      .filter((item) => !item.postSlug || item.postSlug === activeSlug);
    comments.value = list;
    sortComments();
    commentsLoaded.value = true;
  } catch (error) {
    if (slug.value !== activeSlug) return;
    commentsError.value = messageOf(error, '暂时无法连接评论服务，请检查网络后重试。');
  } finally {
    commentsLoading.value = false;
  }
}

/* ---------------- 发表评论：乐观更新 + 幂等重试 ---------------- */
const draft = ref('');
const submitError = ref('');
const submitting = ref(false);
const pendingRetry = ref<PendingRetry | null>(null);
const recoveredPending = ref<PendingComment | null>(null);

const draftLength = computed(() => unicodeLength(validateCommentBody(draft.value).value));
const composerDisabled = computed(() => submitting.value || commentsLoading.value);
const willRetry = computed(
  () =>
    Boolean(pendingRetry.value) &&
    pendingRetry.value!.userId === currentUserId.value &&
    pendingRetry.value!.body === draft.value.trim(),
);
const submitLabel = computed(() => {
  if (submitting.value) return '发布中…';
  if (commentsLoading.value) return '评论加载中…';
  return willRetry.value ? '重新发送' : '发表评论';
});
const recoveredPreview = computed(() => {
  const body = recoveredPending.value?.body || '';
  return body.length > 90 ? `${body.slice(0, 90)}…` : body;
});

function onDraftInput(event: { detail: { value: string } }): void {
  draft.value = event.detail.value;
  if (submitError.value) submitError.value = '';
}

function syncRecoveredPending(): void {
  const uid = currentUserId.value;
  if (!hasNickname.value || !uid || !slug.value) {
    recoveredPending.value = null;
    return;
  }
  const skipId = pendingRetry.value && pendingRetry.value.userId === uid ? pendingRetry.value.clientId : '';
  const candidates = pendingForPost(slug.value).filter((item) => item.userId === uid && item.clientId !== skipId);
  recoveredPending.value = candidates.length ? candidates[candidates.length - 1] : null;
}

function restorePending(): void {
  const target = recoveredPending.value;
  if (!target) return;
  const apply = (): void => {
    const uid = currentUserId.value;
    if (!uid) return;
    pendingRetry.value = { clientId: target.clientId, body: target.body, userId: target.userId || uid };
    draft.value = target.body;
    submitError.value = '';
    recoveredPending.value = null;
    syncRecoveredPending();
    uni.showToast({ title: '已恢复到输入框，请确认后重新发送', icon: 'none', duration: 2400 });
  };
  if (draft.value.trim() && draft.value.trim() !== target.body) {
    uni.showModal({
      title: '替换当前草稿？',
      content: '恢复这条未同步的评论会用它的内容替换输入框里现有的草稿。',
      confirmText: '替换',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) apply();
      },
    });
    return;
  }
  apply();
}

function discardRecovered(): void {
  const target = recoveredPending.value;
  if (!target) return;
  uni.showModal({
    title: '放弃未同步的评论',
    content: '放弃后这条草稿会从本机删除，不会发布，也无法恢复。',
    confirmText: '放弃',
    confirmColor: '#B3443C',
    cancelText: '保留',
    success: (result) => {
      if (!result.confirm) return;
      removePendingComment(target.clientId);
      if (pendingRetry.value && pendingRetry.value.clientId === target.clientId) pendingRetry.value = null;
      if (draft.value.trim() === target.body.trim()) draft.value = '';
      recoveredPending.value = null;
      syncRecoveredPending();
      uni.showToast({ title: '已放弃未同步的评论', icon: 'none' });
    },
  });
}

async function submitComment(): Promise<void> {
  if (submitting.value) return;
  const current = post.value;
  if (!current) return;
  if (!isLoggedIn.value) {
    submitError.value = '请先登录后再发表评论。';
    return;
  }
  if (!hasNickname.value) {
    submitError.value = '请先到“我的”页面设置昵称，再发表评论。';
    return;
  }
  if (commentsLoading.value) {
    submitError.value = '评论正在加载，请稍候再试。';
    return;
  }
  const checked = validateCommentBody(draft.value);
  if (!checked.valid) {
    submitError.value = checked.message;
    return;
  }
  const uid = currentUserId.value;
  if (!uid) {
    submitError.value = '无法确认当前登录用户，请到“我的”页面重新登录。';
    return;
  }

  // 同一用户、同一份内容重试时复用 clientId；改了内容或换了账号才生成新的幂等键。
  const existing = pendingRetry.value;
  if (existing && (existing.userId !== uid || existing.body !== checked.value)) {
    if (existing.userId === uid) removePendingComment(existing.clientId);
    pendingRetry.value = null;
  }
  const clientId = pendingRetry.value ? pendingRetry.value.clientId : createClientId();
  const pending: PendingRetry = { clientId, body: checked.value, userId: uid };
  pendingRetry.value = pending;
  const createdAt = Date.now();
  upsertPendingComment({
    clientId,
    postSlug: current.slug,
    body: checked.value,
    createdAt,
    userId: uid,
  });

  submitError.value = '';
  recoveredPending.value = null;
  submitting.value = true;

  const optimisticId = `optimistic-${clientId}`;
  const optimistic: UiComment = {
    id: optimisticId,
    postSlug: current.slug,
    userId: uid,
    authorName: myDisplayName.value,
    body: checked.value,
    createdAt: new Date(createdAt).toISOString(),
    optimistic: true,
    clientId,
  };
  comments.value = [...comments.value, optimistic];

  try {
    const raw = await withAuth((token) =>
      createComment({ postSlug: current.slug, body: checked.value, clientId }, token),
    );
    const normalized = normalizeServerComment(raw);
    if (!normalized || normalized.id === '') {
      throw new ApiError('评论已提交，但响应内容不完整；请稍后重试同步。', 'BAD_RESPONSE', 0);
    }
    // 接口正常时会带上用户与时间；若旧数据缺字段，只补当前作者归属，方便本人删除，不伪造时间。
    if (normalized.userId === null || normalized.userId === undefined) normalized.userId = uid;
    if (!normalized.authorName && !normalized.user) normalized.authorName = myDisplayName.value;
    if (!normalized.postSlug) normalized.postSlug = current.slug;
    const saved: UiComment = { ...normalized };

    // 用服务端评论替换乐观条目，并按 id 去重（200 幂等返回已有评论时不会出现两条）。
    comments.value = comments.value
      .filter((item) => item.id !== optimisticId && String(item.id) !== String(saved.id))
      .concat(saved);
    sortComments();

    removePendingComment(clientId);
    if (pendingRetry.value && pendingRetry.value.clientId === clientId) pendingRetry.value = null;
    // 只在草稿仍是刚提交的内容时清空，避免误删用户在发送期间改过的新草稿。
    if (draft.value.trim() === checked.value) draft.value = '';
    submitError.value = '';
    uni.showToast({ title: '评论已发布', icon: 'success' });
  } catch (error) {
    comments.value = comments.value.filter((item) => item.id !== optimisticId);
    submitError.value = commentErrorMessage(error);
  } finally {
    submitting.value = false;
    syncRecoveredPending();
  }
}

/* ---------------- 删除自己的评论 ---------------- */
const deletingId = ref('');

function deleteOwn(comment: UiComment): void {
  if (comment.optimistic || deletingId.value || submitting.value || commentsLoading.value) return;
  const uid = currentUserId.value;
  if (!isOwnComment(comment, uid)) return;
  if (comment.id === '') return;
  uni.showModal({
    title: '删除这条评论？',
    content: '删除后无法恢复，其他读者将不再看到它。',
    confirmText: '删除',
    confirmColor: '#B3443C',
    cancelText: '保留',
    success: (result) => {
      if (result.confirm) void performDelete(comment);
    },
  });
}

async function performDelete(comment: UiComment): Promise<void> {
  if (deletingId.value || submitting.value || commentsLoading.value) return;
  if (!isOwnComment(comment, currentUserId.value)) return;
  const id = comment.id;
  deletingId.value = String(id);
  try {
    await withAuth((token) => deleteComment(id, token));
    comments.value = comments.value.filter((item) => String(item.id) !== String(id));
    uni.showToast({ title: '评论已删除', icon: 'none' });
  } catch (error) {
    uni.showModal({
      title: '删除没有完成',
      content: commentErrorMessage(error),
      showCancel: false,
      confirmText: '知道了',
    });
  } finally {
    deletingId.value = '';
  }
}

/* ---------------- 登录 / 导航 ---------------- */
const loggingIn = ref(false);
const loginError = ref('');

async function handleLogin(): Promise<void> {
  if (loggingIn.value || authState.busy) return;
  loggingIn.value = true;
  loginError.value = '';
  try {
    const user = await loginWithWechat();
    if (validateNickname(user.name || '').valid) {
      syncRecoveredPending();
      uni.showToast({ title: '登录成功，可以发表评论了', icon: 'none', duration: 2200 });
    } else {
      uni.showToast({ title: '登录成功，还需要先设置一个昵称', icon: 'none', duration: 2600 });
    }
  } catch (error) {
    loginError.value = messageOf(error, '微信登录失败，请检查网络后重试。');
  } finally {
    loggingIn.value = false;
  }
}

function goMine(): void {
  uni.switchTab({
    url: '/pages/mine/mine',
    success: () => {
      uni.showToast({ title: '请先在“我的”页面设置昵称', icon: 'none', duration: 2200 });
    },
    fail: () => {
      uni.showToast({ title: '页面跳转失败，请点击底部“我的”', icon: 'none' });
    },
  });
}

function goArticles(): void {
  uni.switchTab({ url: '/pages/articles/articles' });
}

function formatDate(value: string): string {
  return value.replace(/-/g, '.');
}

onLoad((options) => {
  const rawSlug = options && typeof options.slug === 'string' ? options.slug : '';
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  slug.value = decoded;
  ready.value = true;
  const current = post.value;
  uni.setNavigationBarTitle({
    title: current ? (current.category === '旅行' ? '旅行 · 海岸线' : '技术 · Rongon') : '文章未找到',
    fail: () => undefined,
  });
  if (current) {
    comments.value = [];
    commentsLoaded.value = false;
    commentsError.value = '';
    void loadComments();
    syncRecoveredPending();
  }
});

onShow(() => {
  applyNativeTheme();
  if (post.value) syncRecoveredPending();
});

onShareAppMessage(() => {
  const current = post.value;
  return {
    title: current ? `${current.title} · Rongon 博客` : 'Rongon 博客',
    path: current ? `/pages/article/detail?slug=${encodeURIComponent(current.slug)}` : '/pages/index/index',
  };
});
</script>

<template>
  <view :class="['page', 'page-stack', themeClass]">
    <!-- onLoad 之前的极短占位，避免误闪“文章不存在” -->
    <view v-if="!ready" class="shell detail-loading">
      <StateNotice mode="loading" title="正在打开文章…" />
    </view>

    <!-- 未找到文章 -->
    <view v-else-if="!post" class="shell missing-wrap">
      <StateNotice
        mode="empty"
        title="没有找到这篇文章"
        description="它可能被移动了，或者链接里的标识不完整。去文章列表看看其他内容吧。"
      />
      <button class="btn btn-ink missing-btn" hover-class="btn-hover" @tap="goArticles">返回文章列表</button>
    </view>

    <template v-else>
      <view class="detail-page">
        <!-- 封面 -->
        <view v-if="post.cover" class="cover-wrap">
          <image class="detail-cover" :src="post.cover" mode="aspectFill" />
        </view>

        <view class="detail-content">
          <text class="detail-meta">{{ post.category }} · {{ formatDate(post.date) }} · {{ post.readingMinutes }} 分钟</text>
          <text class="detail-title serif">{{ post.title }}</text>
          <text class="detail-summary">{{ post.summary }}</text>
          <text v-if="tagLine" class="detail-tags">{{ tagLine }}</text>
          <view class="detail-rule"></view>
          <view class="article-body">
            <MarkdownView :markdown="post.body" :selectable="true" />
          </view>
        </view>
      </view>

      <!-- 评论区 -->
      <view id="comments" class="comments-section">
        <view class="section-heading">
          <text class="comments-heading serif">评论</text>
          <text v-if="publishedCount > 0" class="comments-count">{{ publishedCount }}</text>
        </view>

        <view class="compose-card">
          <!-- 未登录 -->
          <view v-if="!isLoggedIn" class="compose-gate">
            <text class="compose-title serif">评论需要先登录</text>
            <text class="compose-desc">登录只用于确认评论作者身份和显示你的昵称。小程序不会获取或展示你的微信头像。</text>
            <view class="gate-actions">
              <button
                class="btn btn-ink gate-btn"
                hover-class="btn-hover"
                :loading="loggingIn || authState.busy"
                :disabled="loggingIn || authState.busy"
                @tap="handleLogin"
              >{{ loggingIn || authState.busy ? '正在登录…' : '微信登录' }}</button>
              <text class="gate-link" hover-class="link-hover" @tap="goMine">去“我的”页面登录 →</text>
            </view>
            <text class="gate-hint">只有点击登录后才会调用 wx.login 获取一次性凭证；不会读取或展示微信头像。</text>
            <view v-if="loginError" class="submit-error">
              <text class="submit-error-text">{{ loginError }}</text>
            </view>
          </view>

          <!-- 已登录但缺昵称 -->
          <view v-else-if="!hasNickname" class="compose-gate">
            <text class="compose-title serif">先设置一个昵称</text>
            <text class="compose-desc">你已登录，但还没有填写昵称。昵称会显示在评论旁边，设置之后才能发表评论。</text>
            <view class="gate-actions">
              <button class="btn btn-ink gate-btn" hover-class="btn-hover" @tap="goMine">去“我的”设置昵称</button>
              <text class="gate-hint gate-hint-inline">1–24 个字符，由你自己填写。</text>
            </view>
          </view>

          <!-- 可评论 -->
          <view v-else>
            <view class="compose-head">
              <text class="compose-title serif">留下你的想法</text>
              <text class="compose-as">以“{{ myDisplayName }}”的身份</text>
            </view>

            <!-- 上次未同步的评论：让用户决定是否恢复，不冒充已发布 -->
            <view v-if="recoveredPending && !submitting" class="recover-banner">
              <view class="recover-copy">
                <text class="recover-title">发现一条上次未同步的评论</text>
                <text class="recover-preview">{{ recoveredPreview }}</text>
                <text class="recover-note">它可能没有发送成功，并不代表已发布。恢复后会沿用同一个幂等标识重新发送；如果上次其实已经成功，服务端会返回原评论，不会重复发布。</text>
              </view>
              <view class="recover-actions">
                <button class="btn btn-ink btn-tiny recover-btn" hover-class="btn-hover" @tap="restorePending">恢复到输入框</button>
                <button class="btn btn-ghost btn-tiny recover-btn" hover-class="btn-hover" @tap="discardRecovered">放弃</button>
              </view>
            </view>

            <view :class="['compose-field', draftLength > 1000 ? 'compose-field-over' : '']">
              <textarea
                class="compose-textarea"
                :value="draft"
                :maxlength="-1"
                placeholder="说点什么…（最多 1000 字）"
                placeholder-class="field-placeholder"
                :disabled="submitting"
                :show-confirm-bar="false"
                :adjust-position="true"
                :cursor-spacing="24"
                @input="onDraftInput"
              />
              <view class="compose-toolbar">
                <text class="compose-rule">1–1000 字 · 禁止词由服务端判定</text>
                <text :class="['compose-count', draftLength > 1000 ? 'compose-count-over' : '']">{{ draftLength }}/1000</text>
              </view>
            </view>

            <view v-if="submitError" class="submit-error">
              <text class="submit-error-text">{{ submitError }}</text>
            </view>

            <view class="compose-actions">
              <button
                :class="['btn', 'btn-ink', 'compose-submit', composerDisabled ? 'btn-disabled' : '']"
                hover-class="btn-hover"
                :disabled="composerDisabled"
                :loading="submitting"
                @tap="submitComment"
              >{{ submitLabel }}</button>
              <text class="compose-note">请勿留下敏感个人信息；发表即表示同意公开展示这条评论。</text>
            </view>
          </view>
        </view>

        <!-- 评论列表状态 -->
        <view v-if="commentsLoading && !commentsLoaded" class="comments-state">
          <view class="comments-spinner"></view>
          <text class="comments-state-text">加载中…</text>
        </view>
        <view v-else-if="commentsError && comments.length === 0" class="comments-state">
          <text class="comments-state-title">评论加载失败</text>
          <text class="comments-state-desc">{{ commentsError }}</text>
          <button class="btn btn-ghost btn-small comments-retry" hover-class="btn-hover" @tap="loadComments">重新加载</button>
        </view>
        <view v-else-if="comments.length === 0" class="comments-state">
          <text class="comments-empty">还没有评论。第一条留给谁？</text>
        </view>
        <view v-else class="comment-list">
          <view
            v-for="comment in comments"
            :key="String(comment.id)"
            :class="['comment-item', comment.optimistic ? 'comment-optimistic' : '']"
          >
            <view class="comment-head">
              <view class="comment-author-wrap">
                <text class="comment-author">{{ commentDisplayName(comment) }}</text>
                <text v-if="isOwnComment(comment, currentUserId) && !comment.optimistic" class="comment-me">我</text>
                <text v-if="comment.optimistic" class="comment-pending">发送中…</text>
              </view>
              <view class="comment-side">
                <text v-if="!comment.optimistic && formatCommentTime(comment.createdAt)" class="comment-time">{{ formatCommentTime(comment.createdAt) }}</text>
                <text
                  v-if="isOwnComment(comment, currentUserId) && !comment.optimistic"
                  :class="['comment-delete', deletingId === String(comment.id) ? 'comment-delete-busy' : '']"
                  hover-class="link-hover"
                  @tap.stop="deleteOwn(comment)"
                >{{ deletingId === String(comment.id) ? '删除中…' : '删除' }}</text>
              </view>
            </view>
            <text class="comment-body">{{ commentBody(comment) }}</text>
          </view>
          <text v-if="submitting && hasOptimistic" class="comments-tip">评论正在发送；如果失败，这条临时评论会自动撤回，草稿仍会保留，可重新发送。</text>
        </view>
      </view>
    </template>
    <FloatingAi id="global-ai-fab" />
  </view>
</template>

<style scoped>
.detail-loading {
  padding-top: 100rpx;
}

.missing-wrap {
  padding-top: 90rpx;
}

.missing-btn {
  margin-top: 28rpx;
}

.detail-page {
  padding-bottom: 8rpx;
}

/* 3:2 头图，不在图片上叠标签 */
.cover-wrap {
  width: 100%;
  height: 500rpx;
  overflow: hidden;
  background-color: var(--surface-2);
  border-bottom: 2rpx solid var(--line-soft);
}

.detail-cover {
  display: block;
  width: 100%;
  height: 100%;
}

.detail-content {
  padding: 38rpx 28rpx 0;
}

.detail-meta {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--accent);
}

.detail-title {
  display: block;
  margin-top: 16rpx;
  font-size: 68rpx;
  font-weight: 700;
  line-height: 1.34;
  letter-spacing: 0.2rpx;
  color: var(--ink);
}

.detail-summary {
  display: block;
  margin-top: 22rpx;
  font-size: 28rpx;
  line-height: 1.82;
  color: var(--muted);
}

.detail-tags {
  display: block;
  margin-top: 18rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--warm);
}

.detail-rule {
  height: 4rpx;
  margin: 36rpx 0 40rpx;
  background-color: var(--ink);
  opacity: 0.88;
}

.article-body {
  width: 100%;
}

/* 评论区 */
.comments-section {
  padding: 76rpx 28rpx calc(72rpx + env(safe-area-inset-bottom));
}

.section-heading {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--line-soft);
}

.comments-heading {
  font-size: 48rpx;
  font-weight: 700;
  line-height: 1.3;
  color: var(--ink);
}

.comments-count {
  margin-left: 16rpx;
  padding: 0 14rpx;
  min-width: 44rpx;
  height: 40rpx;
  line-height: 40rpx;
  text-align: center;
  border-radius: 999rpx;
  background-color: var(--accent-soft);
  color: var(--accent);
  font-size: 22rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.compose-card {
  margin-top: 24rpx;
  padding: 26rpx 24rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.compose-gate {
  display: flex;
  flex-direction: column;
}

.compose-title {
  display: block;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.compose-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.75;
  color: var(--muted);
}

.gate-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 20rpx;
}

.gate-btn {
  height: 76rpx;
  margin: 0 20rpx 0 0;
  padding: 0 32rpx;
  border-radius: 22rpx;
  font-size: 26rpx;
}

.gate-link {
  padding: 8rpx 0;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--accent);
}

.gate-hint {
  display: block;
  margin-top: 14rpx;
  font-size: 21rpx;
  line-height: 1.68;
  color: var(--muted);
}

.gate-hint-inline {
  flex: 1;
  min-width: 220rpx;
  margin-top: 0;
}

.compose-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 14rpx;
}

.compose-as {
  margin-left: 12rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--muted);
}

.recover-banner {
  margin-bottom: 18rpx;
  padding: 18rpx 20rpx;
  border-radius: 20rpx;
  background-color: var(--warm-soft);
  border: 2rpx solid var(--line-soft);
}

.recover-copy {
  display: flex;
  flex-direction: column;
}

.recover-title {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.recover-preview {
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--ink-2);
  word-break: break-word;
}

.recover-note {
  margin-top: 8rpx;
  font-size: 21rpx;
  line-height: 1.7;
  color: var(--muted);
}

.recover-actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 14rpx;
}

.recover-btn {
  margin: 0 12rpx 0 0;
}

.compose-field {
  padding: 18rpx 20rpx 12rpx;
  border-radius: 24rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
}

.compose-field-over {
  border-color: var(--danger);
}

.compose-textarea {
  width: 100%;
  height: 156rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--ink);
}

.field-placeholder {
  color: var(--muted);
  opacity: 0.72;
}

.compose-toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 2rpx;
}

.compose-rule {
  flex: 1;
  min-width: 0;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
}

.compose-count {
  flex-shrink: 0;
  margin-left: 14rpx;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.compose-count-over {
  color: var(--danger);
  font-weight: 700;
}

.submit-error {
  margin-top: 16rpx;
  padding: 16rpx 20rpx;
  border-radius: 18rpx;
  background-color: var(--danger-soft);
}

.submit-error-text {
  display: block;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--danger);
  word-break: break-word;
}

.compose-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 18rpx;
}

.compose-submit {
  height: 76rpx;
  margin: 0;
  padding: 0 38rpx;
  border-radius: 22rpx;
  font-size: 27rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
}

.compose-note {
  flex: 1;
  min-width: 280rpx;
  margin-left: 18rpx;
  font-size: 21rpx;
  line-height: 1.65;
  color: var(--muted);
}

/* 评论加载 / 空 / 失败 */
.comments-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56rpx 20rpx 20rpx;
  text-align: center;
}

.comments-spinner {
  width: 40rpx;
  height: 40rpx;
  margin-bottom: 16rpx;
  border-radius: 50%;
  border: 4rpx solid var(--line-soft);
  border-top-color: var(--accent);
  animation: comments-spin 0.9s linear infinite;
}

@keyframes comments-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.comments-state-text {
  font-size: 25rpx;
  line-height: 1.7;
  color: var(--muted);
}

.comments-state-title {
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.comments-state-desc {
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.75;
  color: var(--muted);
}

.comments-retry {
  margin-top: 18rpx;
}

.comments-empty {
  padding: 22rpx 0 10rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--muted);
}

/* 评论列表 */
.comment-list {
  margin-top: 24rpx;
  padding: 0 26rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.comment-item {
  padding: 26rpx 0 28rpx;
  border-bottom: 2rpx solid var(--line-soft);
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-optimistic {
  opacity: 0.72;
}

.comment-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.comment-author-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
}

.comment-author {
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--accent);
  word-break: break-all;
}

.comment-me {
  margin-left: 10rpx;
  padding: 0 10rpx;
  height: 32rpx;
  line-height: 32rpx;
  border-radius: 999rpx;
  background-color: var(--accent-soft);
  color: var(--accent);
  font-size: 19rpx;
  font-weight: 700;
}

.comment-pending {
  margin-left: 10rpx;
  font-size: 21rpx;
  line-height: 1.5;
  color: var(--warm);
}

.comment-side {
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-left: 14rpx;
}

.comment-time {
  font-size: 21rpx;
  line-height: 1.5;
  color: var(--muted);
  white-space: nowrap;
}

.comment-delete {
  margin-left: 18rpx;
  padding: 4rpx 0;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--danger);
}

.comment-delete-busy {
  opacity: 0.5;
}

.comment-body {
  display: block;
  margin-top: 10rpx;
  font-size: 28rpx;
  line-height: 1.8;
  color: var(--ink);
  word-break: break-word;
  white-space: pre-wrap;
}

.comments-tip {
  display: block;
  padding: 16rpx 0 24rpx;
  font-size: 21rpx;
  line-height: 1.7;
  color: var(--muted);
}

.link-hover {
  opacity: 0.6;
}

@media (prefers-reduced-motion: reduce) {
  .comments-spinner {
    animation: none;
  }
}
</style>
