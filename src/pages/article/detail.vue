<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
import AppNavBar from '@/components/AppNavBar.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import MarkdownView from '@/components/MarkdownView.vue';
import { posts } from '@/data/posts.generated';
import type { Post } from '@/data/types';
import { ApiError } from '@/services/http';
import {
  commentBody,
  commentAvatarUrl,
  commentDisplayName,
  commentErrorMessage,
  commentInitial,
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
const tagLine = computed(() => (post.value?.tags ?? []).join('  ·  '));

const currentUserId = computed(() => {
  const id = authState.user?.id;
  return id === null || id === undefined ? '' : String(id);
});
const myDisplayName = computed(() => validateNickname(authState.user?.name || '').value);
const hasNickname = computed(() => isLoggedIn.value && validateNickname(authState.user?.name || '').valid);
const myAvatarUrl = computed(() => authState.user?.avatarUrl || '');
const hasCompleteProfile = computed(() => isLoggedIn.value && hasNickname.value && Boolean(myAvatarUrl.value));

/* ---------------- 评论列表 ---------------- */
const comments = ref<UiComment[]>([]);
const commentsLoading = ref(false);
const commentsLoaded = ref(false);
const commentsError = ref('');

const publishedCount = computed(() => comments.value.length);

function timestampOf(comment: UiComment): number {
  if (!comment.createdAt) return 0;
  const value = new Date(comment.createdAt).getTime();
  return Number.isNaN(value) ? 0 : value;
}

function sortComments(): void {
  comments.value = comments.value.slice().sort((a, b) => {
    // Flutter：正在发送的评论立即置顶；其余按时间从新到旧。
    if (Boolean(a.optimistic) !== Boolean(b.optimistic)) return a.optimistic ? -1 : 1;
    return timestampOf(b) - timestampOf(a);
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
    commentsError.value = messageOf(error, '评论加载失败');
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
const submitLabel = computed(() => (submitting.value ? '发送中…' : '发表'));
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
  if (!hasCompleteProfile.value || !uid || !slug.value) {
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
  if (!hasCompleteProfile.value) {
    submitError.value = '请先到“我的”页面设置头像和昵称，再发表评论。';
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
    authorAvatarUrl: myAvatarUrl.value,
    body: checked.value,
    createdAt: new Date(createdAt).toISOString(),
    optimistic: true,
    clientId,
  };
  comments.value = [optimistic, ...comments.value];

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
    if (!normalized.authorAvatarUrl && !normalized.user?.avatarUrl && !normalized.user?.avatar_url) {
      normalized.authorAvatarUrl = myAvatarUrl.value;
    }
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
    title: '确认删除',
    content: '删掉这条评论？删了就找不回来了。',
    confirmText: '删掉',
    confirmColor: '#B3443C',
    cancelText: '算了',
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
  const previous = comments.value.slice();
  const previousIndex = previous.findIndex((item) => String(item.id) === String(id));
  // 与 Flutter 一致：先从界面移除，失败时回滚。
  comments.value = comments.value.filter((item) => String(item.id) !== String(id));
  try {
    await withAuth((token) => deleteComment(id, token));
  } catch (error) {
    if (!comments.value.some((item) => String(item.id) === String(id))) {
      const restored = comments.value.slice();
      restored.splice(Math.max(0, previousIndex), 0, comment);
      comments.value = restored;
    }
    uni.showToast({
      title: commentErrorMessage(error) === '评论操作失败，请稍后重试。' ? '删除失败了，稍后再试。' : commentErrorMessage(error),
      icon: 'none',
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
    if (validateNickname(user.name || '').valid && user.avatarUrl) {
      syncRecoveredPending();
      uni.showToast({ title: '登录成功，可以发表评论了', icon: 'none', duration: 2200 });
    } else {
      uni.switchTab({ url: '/pages/mine/mine' });
    }
  } catch (error) {
    loginError.value = messageOf(error, '微信登录失败，请检查网络后重试。');
  } finally {
    loggingIn.value = false;
  }
}

function goCompleteProfile(): void {
  uni.switchTab({ url: '/pages/mine/mine' });
}

function formatDate(value: string): string {
  return value.slice(0, 10);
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
  <view :class="['page', themeClass]">
    <AppNavBar title="文章" />
    <view v-if="!ready" class="fd-center fd-loading">
      <view class="fd-spinner"></view>
    </view>
    <view v-else-if="!post" class="fd-center">
      <view class="fd-missing-state">
        <text class="fd-missing-text">内容不存在或已被删除</text>
        <button class="outlined-button fd-retry-btn" hover-class="pressed" @tap="ready = true">重试</button>
      </view>
    </view>

    <view v-else class="fd-article">
      <view class="detail-card head-card">
        <view class="detail-cover-wrap">
          <image v-if="post.cover" class="fd-cover" :src="post.cover" mode="aspectFill" />
        </view>
        <view class="detail-head-body">
          <text class="fd-meta">{{ post.category }} · {{ formatDate(post.date) }} · {{ post.readingMinutes }} 分钟</text>
          <text class="fd-title serif">{{ post.title }}</text>
          <text class="fd-summary">{{ post.summary }}</text>
          <text v-if="tagLine" class="fd-tags">{{ tagLine }}</text>
        </view>
      </view>

      <view class="detail-card article-card">
        <view class="fd-body">
          <MarkdownView :markdown="post.body" :selectable="true" />
        </view>
      </view>

      <view class="detail-card comments-card">
        <view id="comments" class="fd-comments">
          <view class="fd-comment-heading-row">
            <text class="fd-comment-heading serif">评论</text>
            <text v-if="publishedCount > 0" class="fd-comment-count">{{ publishedCount }}</text>
          </view>

          <template v-if="isLoggedIn && hasCompleteProfile">
            <text class="fd-comment-as">以 <text class="fd-comment-as-name">{{ myDisplayName || '朋友' }}</text> 的身份发言</text>

            <view v-if="recoveredPending && !submitting" class="fd-recover">
              <text class="fd-recover-title">发现一条上次未同步的评论</text>
              <text class="fd-recover-preview">{{ recoveredPreview }}</text>
              <view class="fd-recover-actions">
                <button class="outlined-button fd-recover-btn" hover-class="pressed" @tap="restorePending">恢复到输入框</button>
                <button class="text-button fd-recover-btn" hover-class="pressed" @tap="discardRecovered">放弃</button>
              </view>
            </view>

            <view :class="['fd-field', draftLength > 1000 ? 'fd-field-over' : '']">
              <textarea
                class="fd-textarea"
                :value="draft"
                :maxlength="-1"
                placeholder="说点什么…（最多 1000 字）"
                placeholder-class="fd-placeholder"
                :disabled="submitting"
                :show-confirm-bar="false"
                :adjust-position="true"
                :cursor-spacing="24"
                @input="onDraftInput"
              />
            </view>
            <view class="fd-field-foot">
              <text v-if="submitError" class="fd-field-error">{{ submitError }}</text>
              <view v-else></view>
              <text :class="['fd-counter', draftLength > 1000 ? 'fd-counter-over' : '']">{{ draftLength }}/1000</text>
            </view>
            <view class="fd-submit-row">
              <button
                :class="['filled-button', 'fd-submit', composerDisabled ? 'fd-disabled' : '']"
                hover-class="pressed"
                :disabled="composerDisabled"
                @tap="submitComment"
              >{{ submitLabel }}</button>
            </view>
          </template>

          <view v-else-if="isLoggedIn" class="fd-login-box">
            <text class="fd-login-note">完善头像和昵称后即可参与评论。</text>
            <view class="fd-login-row">
              <button class="outlined-button fd-login-btn" hover-class="pressed" @tap="goCompleteProfile">去设置</button>
            </view>
          </view>
          <view v-else class="fd-login-box">
            <text class="fd-login-note">登录后完善头像和昵称，即可参与评论。</text>
            <view class="fd-login-row">
              <button
                class="outlined-button fd-login-btn"
                hover-class="pressed"
                :disabled="loggingIn || authState.busy"
                @tap="handleLogin"
              >{{ loggingIn || authState.busy ? '正在登录…' : '用微信登录' }}</button>
            </view>
            <text v-if="loginError" class="fd-error-text">{{ loginError }}</text>
          </view>

          <view v-if="commentsLoading && !commentsLoaded" class="fd-comments-state">
            <text class="fd-muted-text">加载中…</text>
          </view>
          <view v-else-if="commentsError" class="fd-comments-state fd-comments-error">
            <text class="fd-muted-text">{{ commentsError }}</text>
            <view class="fd-retry-row">
              <button class="outlined-button fd-retry-btn" hover-class="pressed" @tap="loadComments">重试</button>
            </view>
          </view>
          <view v-else-if="comments.length === 0" class="fd-comments-state">
            <text class="fd-muted-text">还没有评论。第一条留给谁？</text>
          </view>
          <view v-else class="fd-comment-list">
            <view v-for="comment in comments" :key="String(comment.id)" class="fd-comment-item">
              <view class="fd-comment-main">
                <view v-if="commentAvatarUrl(comment)" class="fd-comment-avatar">
                  <image class="fd-comment-avatar-img" :src="commentAvatarUrl(comment)" mode="aspectFill" />
                </view>
                <view v-else class="fd-comment-avatar">
                  <text class="fd-comment-avatar-fallback-text serif">{{ commentInitial(comment) }}</text>
                </view>
                <view class="fd-comment-content">
                  <view class="fd-comment-row">
                    <text class="fd-comment-author">{{ commentDisplayName(comment) }}</text>
                    <text class="fd-comment-dot">·</text>
                    <text class="fd-comment-time">{{ comment.optimistic ? '发送中…' : formatCommentTime(comment.createdAt) }}</text>
                    <view class="fd-comment-grow"></view>
                    <text
                      v-if="isOwnComment(comment, currentUserId) && !comment.optimistic"
                      :class="['fd-comment-delete', deletingId === String(comment.id) ? 'fd-comment-delete-busy' : '']"
                      hover-class="pressed"
                      @tap.stop="deleteOwn(comment)"
                    >删除</text>
                  </view>
                  <text class="fd-comment-body">{{ commentBody(comment) }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>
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

<style scoped>
/* 与 Flutter `ui/pages/detail_page.dart` 对齐：题图、报纸式正文、轻量评论区。 */
.fd-center {
  min-height: 70vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fd-missing-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
}

.fd-missing-icon {
  width: 64rpx;
  height: 64rpx;
  border: 3rpx solid var(--muted);
  border-radius: 50%;
  color: var(--muted);
  font-size: 36rpx;
  font-weight: 600;
  line-height: 60rpx;
  text-align: center;
}

.fd-missing-icon-small {
  width: 50rpx;
  height: 50rpx;
  font-size: 28rpx;
  line-height: 46rpx;
}

.fd-missing-text {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-spinner {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  border: 4rpx solid var(--rule);
  border-top-color: var(--muted);
  animation: fd-spin 0.9s linear infinite;
}

@keyframes fd-spin {
  to { transform: rotate(360deg); }
}

.fd-muted-text {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-article {
  padding-bottom: 96rpx;
}

.fd-cover {
  display: block;
  width: 100%;
  height: 500rpx;
  background-color: var(--paper-alt);
}

.fd-content {
  padding: 40rpx 40rpx 0;
}

.fd-meta {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--accent);
}

.fd-title {
  display: block;
  margin-top: 20rpx;
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.fd-summary {
  display: block;
  margin-top: 24rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
}

.fd-tags {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-rule-thick {
  width: 100%;
  height: 3rpx;
  margin-top: 36rpx;
  background-color: var(--rule);
}

.fd-body {
  margin-top: 36rpx;
  width: 100%;
}

.fd-rule {
  height: 2rpx;
  margin-top: 52rpx;
  background-color: var(--rule);
}

.fd-comments {
  margin-top: 28rpx;
}

.fd-comment-heading-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.fd-comment-heading {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.fd-comment-count {
  margin-left: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-comment-as {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-comment-as-name {
  font-weight: 600;
  color: var(--muted);
}

.fd-recover {
  margin-top: 16rpx;
  padding: 20rpx;
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
  background-color: var(--paper-alt);
}

.fd-recover-title {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

.fd-recover-preview {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--muted);
}

.fd-recover-actions {
  display: flex;
  flex-direction: row;
  gap: 16rpx;
  margin-top: 16rpx;
}

.fd-recover-btn {
  height: 60rpx;
  font-size: 24rpx;
}

.fd-field {
  margin-top: 16rpx;
  padding: 16rpx 24rpx;
  min-height: 190rpx;
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
  background-color: var(--paper-alt);
}

.fd-field:focus-within {
  border-color: var(--accent);
}

.fd-field-over {
  border-color: var(--danger);
}

.fd-textarea {
  display: block;
  width: 100%;
  height: 156rpx;
  padding: 0;
  color: var(--ink);
  font-size: 30rpx;
  line-height: 1.6;
  background-color: transparent;
}

.fd-placeholder {
  color: var(--muted);
  font-size: 28rpx;
}

.fd-field-foot {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: space-between;
  min-height: 44rpx;
  margin-top: 4rpx;
}

.fd-field-error {
  flex: 1;
  margin-right: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1rpx;
  color: var(--danger);
}

.fd-counter {
  flex-shrink: 0;
  margin-left: auto;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.fd-counter-over {
  color: var(--danger);
}

.fd-submit-row {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  margin-top: 8rpx;
}

.fd-submit {
  min-width: 128rpx;
  height: 80rpx;
  padding: 0 32rpx;
  font-size: 28rpx;
}

.fd-disabled {
  opacity: 0.55;
}

.fd-login-note {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-login-row {
  display: flex;
  flex-direction: row;
  margin-top: 16rpx;
}

.fd-login-btn {
  height: 80rpx;
  padding: 0 32rpx;
  border-color: var(--rule);
  color: var(--ink);
  font-size: 28rpx;
}

.fd-error-text {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1rpx;
  color: var(--danger);
}

.fd-comments-state {
  margin-top: 36rpx;
}

.fd-retry-row {
  display: flex;
  flex-direction: row;
  margin-top: 12rpx;
}

.fd-retry-btn {
  height: 72rpx;
  padding: 0 30rpx;
  font-size: 26rpx;
}

.fd-comment-list {
  margin-top: 36rpx;
}

.fd-comment-item {
  margin-bottom: 24rpx;
}

.fd-comment-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 44rpx;
}

.fd-comment-author {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--accent);
  word-break: break-all;
}

.fd-comment-dot {
  margin: 0 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  color: var(--muted);
}

.fd-comment-time {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 1.2rpx;
  color: var(--muted);
  white-space: nowrap;
}

.fd-comment-grow {
  flex: 1;
}

.fd-comment-delete {
  padding: 12rpx 0 12rpx 24rpx;
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.4;
  color: var(--accent);
}

.fd-comment-delete-busy {
  opacity: 0.55;
}

.fd-comment-body {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--muted);
  word-break: break-word;
}

.fd-comment-main {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
}

.fd-comment-avatar {
  flex-shrink: 0;
  width: 72rpx;
  height: 72rpx;
  margin-right: 20rpx;
  overflow: hidden;
  border: 2rpx solid var(--card-border);
  border-radius: 50%;
  background-color: var(--tag-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.fd-comment-avatar-img {
  display: block;
  width: 100%;
  height: 100%;
}

.fd-comment-avatar-fallback-text {
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--tag-ink);
}

.fd-comment-content {
  flex: 1;
  min-width: 0;
}
</style>

<style scoped>
/* 文章详情与评论：React Native 端卡片式布局 */
.detail-card {
  padding: 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.fd-center {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 80rpx 32rpx;
  box-sizing: border-box;
}

.fd-loading {
  min-height: 600rpx;
  padding-top: 0;
}

.fd-missing-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 72rpx 36rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
  text-align: center;
}

.fd-missing-text {
  display: block;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

.fd-retry-btn {
  margin-top: 24rpx;
}

.fd-article {
  padding: 8rpx 32rpx 96rpx;
}

.head-card {
  margin-top: 0;
  padding: 0;
  overflow: hidden;
}

.detail-cover-wrap {
  width: 100%;
  aspect-ratio: 3 / 2;
  overflow: hidden;
  border-top-left-radius: 42rpx;
  border-top-right-radius: 42rpx;
  background-color: var(--paper-alt);
}

.fd-cover {
  display: block;
  width: 100%;
  height: 100%;
}

.detail-head-body {
  padding: 36rpx 40rpx 40rpx;
}

.fd-meta {
  display: block;
  margin: 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 0.6rpx;
  color: var(--accent-warm);
}

.fd-title {
  display: block;
  margin-top: 20rpx;
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.fd-summary {
  display: block;
  margin-top: 24rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
}

.fd-tags {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.article-card {
  margin-top: 28rpx;
  padding: 36rpx;
}

.fd-body {
  margin: 0;
  padding: 0;
}

.comments-card {
  margin-top: 28rpx;
  padding: 36rpx;
}

.fd-comments {
  margin: 0;
  padding: 0;
}

.fd-comment-heading-row {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.fd-comment-heading {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 48rpx;
  color: var(--ink);
}

.fd-comment-count {
  margin-left: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-comment-as {
  display: block;
  margin-top: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-comment-as-name {
  font-weight: 700;
}

.fd-recover {
  margin-top: 16rpx;
  padding: 28rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 32rpx;
  background-color: var(--card-soft);
}

.fd-recover-title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 40rpx;
  color: var(--ink);
}

.fd-recover-preview {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 38rpx;
  color: var(--muted);
  word-break: break-word;
}

.fd-recover-actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 16rpx;
}

.fd-recover-btn {
  margin: 0 16rpx 12rpx 0;
}

.fd-field {
  min-height: 208rpx;
  margin-top: 16rpx;
  padding: 24rpx 28rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--card-border);
  border-radius: 32rpx;
  background-color: var(--card-soft);
}

.fd-field-over {
  border-color: var(--danger);
}

.fd-textarea {
  display: block;
  width: 100%;
  min-height: 154rpx;
  padding: 0;
  margin: 0;
  font-size: 28rpx;
  line-height: 44rpx;
  color: var(--ink);
}

.fd-placeholder {
  color: var(--muted);
}

.fd-field-foot {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: flex-start;
  margin-top: 8rpx;
}

.fd-field-error {
  flex: 1;
  margin-right: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--danger);
}

.fd-counter {
  margin-left: auto;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-counter-over {
  color: var(--danger);
}

.fd-submit-row {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  margin-top: 8rpx;
}

.fd-submit {
  margin: 0;
}

.fd-disabled {
  opacity: 0.45;
}

.fd-login-box {
  margin-top: 24rpx;
  padding: 28rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 32rpx;
  background-color: var(--card-soft);
}

.fd-login-note {
  display: block;
  margin: 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-login-row {
  display: flex;
  flex-direction: row;
  margin: 20rpx 0 0;
}

.fd-login-btn {
  margin: 0;
}

.fd-error-text {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--danger);
}

.fd-comments-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-top: 36rpx;
  padding: 0;
  font-size: 22rpx;
  line-height: 32rpx;
  color: var(--muted);
}

.fd-muted-text {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-retry-row {
  display: flex;
  flex-direction: row;
  margin-top: 12rpx;
}

.fd-comment-list {
  margin-top: 36rpx;
}

.fd-comment-item {
  margin-bottom: 20rpx;
  padding: 28rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 32rpx;
  background-color: var(--card-soft);
}

.fd-comment-item:last-child {
  margin-bottom: 0;
}

.fd-comment-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.fd-comment-author {
  flex-shrink: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--accent-warm);
}

.fd-comment-dot {
  margin-left: 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  color: var(--muted);
}

.fd-comment-time {
  margin-left: 6rpx;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.fd-comment-grow {
  flex: 1;
}

.fd-comment-delete {
  margin-left: auto;
  padding: 8rpx 0 8rpx 24rpx;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--accent-warm);
}

.fd-comment-delete-busy {
  opacity: 0.55;
}

.fd-comment-body {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 40rpx;
  color: var(--ink);
  word-break: break-word;
}
</style>
