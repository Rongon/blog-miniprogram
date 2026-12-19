<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
import ArticleCard from '@/components/ArticleCard.vue';
import MarkdownView from '@/components/MarkdownView.vue';
import StateNotice from '@/components/StateNotice.vue';
import { posts } from '@/data/posts.generated';
import type { Post } from '@/data/types';
import { ApiError } from '@/services/http';
import {
  commentBody,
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
const postIndex = computed(() => posts.findIndex((item) => item.slug === slug.value));
const prevPost = computed<Post | null>(() => (postIndex.value > 0 ? posts[postIndex.value - 1] : null));
const nextPost = computed<Post | null>(() =>
  postIndex.value >= 0 && postIndex.value < posts.length - 1 ? posts[postIndex.value + 1] : null,
);

function relatedScore(candidate: Post, current: Post): number {
  let score = candidate.category === current.category ? 3 : 0;
  for (const tag of candidate.tags) {
    if (current.tags.includes(tag)) score += 1;
  }
  return score;
}

const relatedPosts = computed<Post[]>(() => {
  const current = post.value;
  if (!current) return [];
  return posts
    .filter((item) => item.slug !== current.slug)
    .map((item) => ({ item, score: relatedScore(item, current) }))
    .sort((a, b) => b.score - a.score || (a.item.date < b.item.date ? 1 : -1))
    .slice(0, 3)
    .map((entry) => entry.item);
});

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

function openPost(target: Post | null): void {
  if (!target) return;
  uni.redirectTo({
    url: `/pages/article/detail?slug=${encodeURIComponent(target.slug)}`,
    fail: () => {
      uni.showToast({ title: '文章打开失败，请稍后重试', icon: 'none' });
    },
  });
}

function scrollToTop(): void {
  uni.pageScrollTo({ scrollTop: 0, duration: 300, fail: () => undefined });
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
    <view v-if="!ready" class="shell">
      <StateNotice mode="loading" title="正在打开文章…" />
    </view>

    <!-- 未找到文章 -->
    <view v-else-if="!post" class="shell missing-wrap">
      <StateNotice
        mode="empty"
        title="没有找到这篇文章"
        description="它可能被移动了，或者链接里的标识不完整。去文章列表看看其他内容吧。"
      />
      <button class="btn missing-btn" hover-class="btn-hover" @tap="goArticles">返回文章列表</button>
    </view>

    <template v-else>
      <view class="shell">
        <!-- 面包屑 -->
        <view class="crumbs">
          <text class="crumb-link" hover-class="link-hover" @tap="goArticles">文章</text>
          <text class="crumb-sep">/</text>
          <text class="crumb-text">{{ post.category }}</text>
        </view>

        <!-- 标题区 -->
        <view class="article-head">
          <view class="head-kicker">
            <text class="eyebrow">{{ post.category === '旅行' ? 'TRAVEL JOURNAL' : 'ENGINEERING NOTES' }}</text>
            <text class="head-date">{{ formatDate(post.date) }}</text>
          </view>
          <text class="detail-title serif">{{ post.title }}</text>
          <text class="detail-summary">{{ post.summary }}</text>
          <view class="detail-meta">
            <view class="meta-item">
              <text class="meta-key">作者</text>
              <text class="meta-value">Rongon</text>
            </view>
            <view class="meta-dot"></view>
            <view class="meta-item">
              <text class="meta-key">阅读</text>
              <text class="meta-value">{{ post.readingMinutes }} 分钟</text>
            </view>
            <view class="meta-dot"></view>
            <text class="meta-category">{{ post.category }}</text>
          </view>
        </view>

        <!-- 封面 -->
        <view v-if="post.cover" class="cover-wrap">
          <image class="detail-cover" :src="post.cover" mode="aspectFill" />
          <view class="cover-stamp">
            <text class="cover-stamp-text">Rongon · Blog</text>
          </view>
        </view>

        <!-- 正文：Markdown → 小程序 rich-text nodes -->
        <view class="article-paper">
          <view class="paper-top-rule">
            <view class="paper-top-dot"></view>
            <view class="paper-top-line"></view>
          </view>
          <MarkdownView :markdown="post.body" :selectable="true" />
          <view class="paper-end">
            <view class="paper-end-line"></view>
            <text class="paper-end-text">正文完</text>
            <view class="paper-end-line"></view>
          </view>
        </view>

        <!-- 标签 -->
        <view v-if="post.tags.length" class="tag-row">
          <text class="tag-row-label">TAGS</text>
          <view class="tag-row-list">
            <text v-for="tag in post.tags" :key="tag" class="tag-item"># {{ tag }}</text>
          </view>
        </view>

        <!-- 上一篇 / 下一篇 -->
        <view v-if="prevPost || nextPost" class="post-nav">
          <view
            v-if="prevPost"
            :class="['nav-card', 'nav-prev', nextPost ? 'nav-with-gap' : '']"
            hover-class="nav-hover"
            @tap="openPost(prevPost)"
          >
            <text class="nav-label">← 上一篇</text>
            <text class="nav-title serif">{{ prevPost.title }}</text>
            <text class="nav-meta">{{ prevPost.category }} · {{ prevPost.readingMinutes }} 分钟</text>
          </view>
          <view v-if="nextPost" class="nav-card nav-next" hover-class="nav-hover" @tap="openPost(nextPost)">
            <text class="nav-label">下一篇 →</text>
            <text class="nav-title serif">{{ nextPost.title }}</text>
            <text class="nav-meta">{{ nextPost.category }} · {{ nextPost.readingMinutes }} 分钟</text>
          </view>
        </view>

        <!-- 相关文章 -->
        <view v-if="relatedPosts.length" class="block">
          <view class="section-head related-head">
            <view class="section-head-copy">
              <text class="eyebrow">KEEP READING</text>
              <text class="section-title">继续阅读</text>
            </view>
          </view>
          <view class="related-list">
            <ArticleCard v-for="(item, index) in relatedPosts" :key="item.slug" :post="item" :index="index + 1" flat />
          </view>
        </view>

        <!-- 评论区 -->
        <view id="comments" class="comments-block">
          <view class="section-head comments-head">
            <view class="section-head-copy">
              <text class="eyebrow">DISCUSSION</text>
              <view class="comments-title-row">
                <text class="section-title">评论</text>
                <text v-if="publishedCount > 0" class="comments-count">{{ publishedCount }}</text>
              </view>
              <text class="section-sub">认真说话，友善交流。评论提交后对其他读者可见。</text>
            </view>
          </view>

          <!-- 评论输入：游客 / 缺昵称 / 可评论 -->
          <view class="compose-card">
            <!-- 未登录 -->
            <view v-if="!isLoggedIn" class="compose-gate">
              <view class="gate-mark">
                <text class="gate-mark-text serif">评</text>
              </view>
              <text class="compose-title serif">登录后参与讨论</text>
              <text class="compose-desc">登录只用于确认评论作者身份和显示你的昵称。小程序不会获取或展示你的微信头像。</text>
              <button
                class="btn compose-main-btn"
                hover-class="btn-hover"
                :loading="loggingIn || authState.busy"
                :disabled="loggingIn || authState.busy"
                @tap="handleLogin"
              >{{ loggingIn || authState.busy ? '正在登录…' : '微信登录' }}</button>
              <text class="gate-hint">登录时会调用 wx.login 获取一次性凭证；只有你点击按钮后才会调用。</text>
              <text v-if="loginError" class="submit-error">{{ loginError }}</text>
              <text class="gate-link" hover-class="link-hover" @tap="goMine">还没有昵称，或想去“我的”页面登录 →</text>
            </view>

            <!-- 已登录但缺昵称 -->
            <view v-else-if="!hasNickname" class="compose-gate">
              <view class="gate-mark gate-mark-warm">
                <text class="gate-mark-text serif">名</text>
              </view>
              <text class="compose-title serif">先设置一个昵称</text>
              <text class="compose-desc">你已登录，但还没有填写昵称。昵称会显示在评论旁边，设置之后才能发表评论，以后也可以在“我的”修改。</text>
              <button class="btn btn-warm compose-main-btn" hover-class="btn-hover" @tap="goMine">去“我的”设置昵称</button>
              <text class="gate-hint">昵称由你自己填写（1–24 个字符），不会自动读取微信昵称，也不需要上传头像。</text>
            </view>

            <!-- 可评论 -->
            <view v-else>
              <view class="compose-head">
                <text class="compose-title serif">留下你的想法</text>
                <text class="compose-as">以“{{ myDisplayName }}”的身份评论</text>
              </view>

              <!-- 上次未同步的评论：让用户决定是否恢复，不冒充已发布 -->
              <view v-if="recoveredPending && !submitting" class="recover-banner">
                <view class="recover-copy">
                  <text class="recover-title">发现一条上次未同步的评论</text>
                  <text class="recover-preview">{{ recoveredPreview }}</text>
                  <text class="recover-note">它可能没有发送成功，并不代表已发布。恢复后会沿用同一个幂等标识重新发送；如果上次其实已经成功，服务端会返回原评论，不会重复发布。</text>
                </view>
                <view class="recover-actions">
                  <button class="btn btn-warm btn-tiny recover-btn" hover-class="btn-hover" @tap="restorePending">恢复到输入框</button>
                  <button class="btn btn-ghost btn-tiny recover-btn" hover-class="btn-hover" @tap="discardRecovered">放弃</button>
                </view>
              </view>

              <view :class="['compose-field', draftLength > 1000 ? 'compose-field-over' : '']">
                <textarea
                  class="compose-textarea"
                  :value="draft"
                  :maxlength="-1"
                  placeholder="说说你的看法、补充或疑问……"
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
                  :class="['btn', 'compose-submit', composerDisabled ? 'btn-disabled' : '']"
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
            <StateNotice mode="loading" title="正在加载评论…" description="正在从站点获取大家的留言。" />
          </view>
          <view v-else-if="commentsError && comments.length === 0" class="comments-state">
            <StateNotice
              mode="error"
              title="评论加载失败"
              :description="commentsError"
              action-text="重新加载"
              @retry="loadComments"
            />
          </view>
          <view v-else-if="comments.length === 0" class="comments-state">
            <StateNotice mode="empty" title="还没有评论" description="成为第一个认真留言的人。" />
          </view>
          <view v-else class="comment-list">
            <view
              v-for="(comment, index) in comments"
              :key="String(comment.id)"
              :class="['comment-item', comment.optimistic ? 'comment-optimistic' : '']"
            >
              <view :class="['comment-mark', `comment-tone-${index % 3}`]">
                <text class="comment-mark-text serif">{{ commentInitial(comment) }}</text>
              </view>
              <view class="comment-main">
                <view class="comment-head">
                  <view class="comment-author-wrap">
                    <text class="comment-author">{{ commentDisplayName(comment) }}</text>
                    <text v-if="isOwnComment(comment, currentUserId) && !comment.optimistic" class="comment-me">我</text>
                    <text v-if="comment.optimistic" class="comment-pending">发送中…</text>
                  </view>
                  <text v-if="!comment.optimistic && formatCommentTime(comment.createdAt)" class="comment-time">{{ formatCommentTime(comment.createdAt) }}</text>
                </view>
                <text class="comment-body">{{ commentBody(comment) }}</text>
                <view v-if="isOwnComment(comment, currentUserId) && !comment.optimistic" class="comment-actions">
                  <text
                    :class="['comment-delete', deletingId === String(comment.id) ? 'comment-delete-busy' : '']"
                    hover-class="link-hover"
                    @tap.stop="deleteOwn(comment)"
                  >{{ deletingId === String(comment.id) ? '删除中…' : '删除' }}</text>
                </view>
              </view>
            </view>
            <text v-if="submitting && hasOptimistic" class="comments-tip">评论正在发送；如果失败，这条临时显示会自动撤回，草稿仍会保留，可重新发送。</text>
          </view>
        </view>

        <!-- 底部 -->
        <view class="article-foot">
          <text class="foot-mark serif">Rongon · Blog</text>
          <text class="back-top" hover-class="link-hover" @tap="scrollToTop">↑ 回到顶部</text>
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.missing-wrap {
  padding-top: 120rpx;
}

.missing-btn {
  width: 100%;
  max-width: 480rpx;
  margin: 12rpx auto 0;
}

/* 面包屑与标题 */
.crumbs {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding-top: 26rpx;
  font-size: 24rpx;
  line-height: 1.6;
}

.crumb-link {
  color: var(--accent);
  font-weight: 600;
  padding: 6rpx 0;
}

.crumb-sep {
  margin: 0 14rpx;
  color: var(--line);
}

.crumb-text {
  color: var(--muted);
}

.article-head {
  padding-top: 26rpx;
}

.head-kicker {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.head-date {
  font-size: 23rpx;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.detail-title {
  display: block;
  margin-top: 20rpx;
  font-size: 52rpx;
  font-weight: 700;
  line-height: 1.42;
  letter-spacing: 0.5rpx;
  color: var(--ink);
  word-break: break-word;
}

.detail-summary {
  display: block;
  margin-top: 22rpx;
  padding-left: 22rpx;
  border-left: 6rpx solid var(--warm);
  font-size: 28rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.detail-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 26rpx;
}

.meta-item {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.meta-key {
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--muted);
  margin-right: 10rpx;
}

.meta-value {
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ink-2);
}

.meta-dot {
  width: 6rpx;
  height: 6rpx;
  border-radius: 50%;
  margin: 0 18rpx;
  background-color: var(--line);
}

.meta-category {
  padding: 4rpx 18rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.5;
  color: var(--accent);
  background-color: var(--accent-soft);
}

/* 封面 */
.cover-wrap {
  position: relative;
  margin-top: 32rpx;
  height: 390rpx;
  border-radius: 30rpx;
  overflow: hidden;
  background-color: var(--surface-2);
  box-shadow: var(--shadow);
}

.detail-cover {
  display: block;
  width: 100%;
  height: 100%;
}

.cover-stamp {
  position: absolute;
  left: 22rpx;
  bottom: 20rpx;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: rgba(20, 18, 15, 0.56);
}

.cover-stamp-text {
  font-size: 21rpx;
  line-height: 1.5;
  letter-spacing: 2rpx;
  color: #fbf5ea;
}

/* 正文纸面 */
.article-paper {
  margin-top: 30rpx;
  padding: 32rpx 28rpx 30rpx;
  border-radius: 30rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.paper-top-rule {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 6rpx;
}

.paper-top-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background-color: var(--warm);
  flex-shrink: 0;
}

.paper-top-line {
  flex: 1;
  height: 2rpx;
  margin-left: 14rpx;
  background-color: var(--line-soft);
}

.paper-end {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 42rpx;
}

.paper-end-line {
  flex: 1;
  height: 2rpx;
  background-color: var(--line-soft);
}

.paper-end-text {
  margin: 0 20rpx;
  font-size: 22rpx;
  line-height: 1.6;
  letter-spacing: 3rpx;
  color: var(--muted);
}

/* 标签 */
.tag-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 28rpx;
}

.tag-row-label {
  flex-shrink: 0;
  margin-top: 10rpx;
  margin-right: 20rpx;
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.6;
  letter-spacing: 2rpx;
  color: var(--muted);
}

.tag-row-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}

.tag-item {
  margin-right: 12rpx;
  margin-bottom: 12rpx;
  padding: 8rpx 20rpx;
  border-radius: 14rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
  font-size: 24rpx;
  line-height: 1.55;
  color: var(--ink-2);
}

/* 上下篇 */
.post-nav {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  justify-content: space-between;
  margin-top: 30rpx;
}

.nav-card {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 26rpx 24rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.nav-with-gap {
  margin-right: 18rpx;
}

.nav-next {
  align-items: flex-end;
  text-align: right;
}

.nav-hover {
  opacity: 0.84;
}

.nav-label {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--accent);
}

.nav-title {
  margin-top: 10rpx;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.nav-meta {
  margin-top: 12rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
}

/* 相关文章 */
.block {
  margin-top: 8rpx;
}

.related-head {
  margin-top: 44rpx;
}

.section-head-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.related-list {
  border-radius: 28rpx;
  padding: 8rpx 26rpx 4rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

/* 评论区 */
.comments-block {
  margin-top: 8rpx;
}

.comments-title-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 2rpx;
}

.comments-count {
  margin-left: 14rpx;
  min-width: 46rpx;
  height: 38rpx;
  line-height: 38rpx;
  padding: 0 12rpx;
  border-radius: 999rpx;
  background-color: var(--warm-soft);
  color: var(--warm);
  font-size: 22rpx;
  font-weight: 700;
  text-align: center;
}

.compose-card {
  margin-top: 4rpx;
  padding: 30rpx 28rpx;
  border-radius: 30rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.compose-gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.gate-mark {
  width: 84rpx;
  height: 84rpx;
  border-radius: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--accent-soft);
  margin-bottom: 18rpx;
}

.gate-mark-warm {
  background-color: var(--warm-soft);
}

.gate-mark-text {
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--accent);
}

.gate-mark-warm .gate-mark-text {
  color: var(--warm);
}

.compose-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.compose-desc {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.compose-main-btn {
  width: 100%;
  margin-top: 24rpx;
}

.gate-hint {
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  line-height: 1.75;
  color: var(--muted);
}

.gate-link {
  margin-top: 18rpx;
  padding: 6rpx 0;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--accent);
}

.compose-head {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  margin-bottom: 20rpx;
}

.compose-as {
  margin-top: 4rpx;
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
}

/* 未同步恢复 */
.recover-banner {
  margin-bottom: 22rpx;
  padding: 24rpx 22rpx 20rpx;
  border-radius: 22rpx;
  background-color: var(--warm-soft);
  border: 2rpx solid var(--warm-soft);
}

.recover-copy {
  display: flex;
  flex-direction: column;
}

.recover-title {
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.recover-preview {
  margin-top: 8rpx;
  padding: 12rpx 16rpx;
  border-radius: 14rpx;
  background-color: var(--surface);
  font-size: 25rpx;
  line-height: 1.7;
  color: var(--ink-2);
  word-break: break-word;
}

.recover-note {
  margin-top: 10rpx;
  font-size: 22rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.recover-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 16rpx;
}

.recover-btn {
  margin-right: 14rpx;
}

/* 输入框 */
.compose-field {
  border-radius: 22rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
  overflow: hidden;
}

.compose-field-over {
  border-color: var(--danger);
}

.compose-textarea {
  display: block;
  width: 100%;
  height: 230rpx;
  padding: 22rpx 22rpx 8rpx;
  font-size: 29rpx;
  line-height: 1.75;
  color: var(--ink);
  background-color: transparent;
}

.compose-toolbar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 8rpx 22rpx 16rpx;
}

.compose-rule {
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--muted);
}

.compose-count {
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.compose-count-over {
  color: var(--danger);
  font-weight: 700;
}

.submit-error {
  display: block;
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  background-color: var(--danger-soft);
  color: var(--danger);
  font-size: 25rpx;
  line-height: 1.7;
  text-align: left;
}

.submit-error-text {
  color: var(--danger);
  font-size: 25rpx;
  line-height: 1.7;
}

.compose-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  margin-top: 20rpx;
}

.compose-submit {
  width: 100%;
}

.compose-note {
  margin-top: 14rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

/* 列表状态 */
.comments-state {
  margin-top: 12rpx;
}

.comment-list {
  margin-top: 24rpx;
}

.comment-item {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 28rpx 24rpx;
  margin-bottom: 18rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.comment-optimistic {
  border-style: dashed;
  background-color: var(--bg-elev);
  box-shadow: none;
}

.comment-mark {
  width: 68rpx;
  height: 68rpx;
  border-radius: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.comment-tone-0 {
  background-color: var(--accent-soft);
}

.comment-tone-0 .comment-mark-text {
  color: var(--accent);
}

.comment-tone-1 {
  background-color: var(--warm-soft);
}

.comment-tone-1 .comment-mark-text {
  color: var(--warm);
}

.comment-tone-2 {
  background-color: var(--surface-2);
}

.comment-tone-2 .comment-mark-text {
  color: var(--ink-2);
}

.comment-mark-text {
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1;
}

.comment-main {
  flex: 1;
  min-width: 0;
  margin-left: 20rpx;
}

.comment-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}

.comment-author-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  min-width: 0;
}

.comment-author {
  max-width: 100%;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
  word-break: break-all;
}

.comment-me {
  margin-left: 10rpx;
  padding: 0 12rpx;
  border-radius: 8rpx;
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.65;
  color: var(--accent);
  background-color: var(--accent-soft);
}

.comment-pending {
  margin-left: 12rpx;
  font-size: 21rpx;
  line-height: 1.6;
  color: var(--warm);
}

.comment-time {
  margin-left: 12rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--muted);
  flex-shrink: 0;
}

.comment-body {
  display: block;
  margin-top: 12rpx;
  font-size: 28rpx;
  line-height: 1.82;
  color: var(--ink-2);
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: break-word;
}

.comment-actions {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  margin-top: 14rpx;
}

.comment-delete {
  padding: 6rpx 0 6rpx 24rpx;
  font-size: 23rpx;
  line-height: 1.5;
  color: var(--muted);
}

.comment-delete-busy {
  opacity: 0.5;
}

.comments-tip {
  display: block;
  margin-top: 4rpx;
  padding: 0 8rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

/* 页脚 */
.article-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 52rpx 0 20rpx;
}

.foot-mark {
  font-size: 25rpx;
  font-style: italic;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--muted);
}

.back-top {
  margin-top: 18rpx;
  padding: 10rpx 24rpx;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--accent);
}

.link-hover {
  opacity: 0.6;
}
</style>
