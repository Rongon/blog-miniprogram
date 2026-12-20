<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
import { API_BASE, ApiError } from '@/services/http';
import { unicodeLength, useAuth, validateNickname } from '@/stores/auth';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { state: authState, isLoggedIn, needsNickname, loginWithWechat, fetchMe, updateNickname, logout } = useAuth();
const { isDark, themeClass, setTheme } = useTheme();

const editingNickname = ref(false);
const nicknameDraft = ref('');
const nicknameError = ref('');
const savingNickname = ref(false);
const loggingIn = ref(false);
const refreshing = ref(false);
const refreshError = ref('');

const displayName = computed(() => {
  const checked = validateNickname(authState.user?.name || '');
  return checked.valid ? checked.value : '';
});

const avatarInitial = computed(() => {
  if (!isLoggedIn.value) return '?';
  const first = Array.from(displayName.value || '新')[0];
  return first ? first.toUpperCase() : '?';
});

const accountStatus = computed(() => {
  if (!isLoggedIn.value) return '微信登录后可评论';
  return displayName.value ? '已登录 · 可以评论' : '已登录 · 还差一个昵称';
});

const nicknameLength = computed(() => unicodeLength(nicknameDraft.value.trim()));

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message || fallback;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

async function refreshProfile(): Promise<void> {
  if (!authState.token) {
    refreshError.value = '';
    return;
  }
  if (refreshing.value) return;
  refreshing.value = true;
  refreshError.value = '';
  try {
    const user = await fetchMe();
    if (!user) {
      editingNickname.value = false;
      uni.showToast({ title: '登录已过期，请重新登录', icon: 'none', duration: 2400 });
    }
  } catch (error) {
    refreshError.value = messageOf(error, '暂时无法同步账号信息，请检查网络后重试。');
  } finally {
    refreshing.value = false;
  }
}

async function handleLogin(): Promise<void> {
  if (loggingIn.value || authState.busy) return;
  loggingIn.value = true;
  refreshError.value = '';
  try {
    const user = await loginWithWechat();
    if (!validateNickname(user.name || '').valid) {
      nicknameDraft.value = '';
      nicknameError.value = '';
      editingNickname.value = true;
      uni.showToast({ title: '登录成功，请先设置一个昵称', icon: 'none', duration: 2400 });
    } else {
      uni.showToast({ title: '登录成功', icon: 'success' });
    }
  } catch (error) {
    uni.showModal({
      title: '登录没有完成',
      content: messageOf(error, '微信登录失败，请稍后重试。'),
      showCancel: false,
      confirmText: '知道了',
    });
  } finally {
    loggingIn.value = false;
  }
}

function openNicknameEditor(): void {
  nicknameDraft.value = displayName.value;
  nicknameError.value = '';
  editingNickname.value = true;
}

function closeNicknameEditor(): void {
  if (savingNickname.value) return;
  editingNickname.value = false;
  nicknameError.value = '';
  nicknameDraft.value = '';
}

function onNicknameInput(event: { detail: { value: string } }): void {
  nicknameDraft.value = event.detail.value;
  if (nicknameError.value) nicknameError.value = '';
}

/** 微信昵称快捷填入在部分基础库版本中只在失焦时回传最终值，这里同步一次作为兜底。 */
function onNicknameBlur(event: { detail: { value?: string } }): void {
  if (typeof event.detail?.value === 'string') onNicknameInput({ detail: { value: event.detail.value } });
}

async function saveNickname(): Promise<void> {
  if (savingNickname.value) return;
  const checked = validateNickname(nicknameDraft.value);
  if (!checked.valid) {
    nicknameError.value = checked.message;
    return;
  }
  if (isLoggedIn.value && displayName.value && checked.value === displayName.value) {
    editingNickname.value = false;
    nicknameDraft.value = '';
    nicknameError.value = '';
    uni.showToast({ title: '昵称没有变化', icon: 'none' });
    return;
  }
  savingNickname.value = true;
  nicknameError.value = '';
  try {
    await updateNickname(checked.value);
    editingNickname.value = false;
    nicknameDraft.value = '';
    uni.showToast({ title: '昵称已保存', icon: 'success' });
  } catch (error) {
    nicknameError.value = messageOf(error, '昵称保存失败，请稍后重试。');
    if (!authState.token) {
      editingNickname.value = false;
    }
  } finally {
    savingNickname.value = false;
  }
}

function onThemeChange(event: { detail: { value: boolean } }): void {
  setTheme(event.detail.value ? 'dark' : 'light');
  applyNativeTheme();
}

function confirmLogout(): void {
  uni.showModal({
    title: '退出登录',
    content: '退出后需要重新登录才能发表评论，保存在本机的登录凭证会被清除。',
    confirmText: '退出',
    confirmColor: '#B23A2E',
    cancelText: '再想想',
    success: (result) => {
      if (!result.confirm) return;
      logout();
      editingNickname.value = false;
      nicknameDraft.value = '';
      nicknameError.value = '';
      refreshError.value = '';
      uni.showToast({ title: '已退出登录', icon: 'none' });
    },
  });
}

onShow(() => {
  applyNativeTheme();
  void refreshProfile();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="mine-page">
      <text class="mine-title serif">我的</text>

      <view class="account-card card">
        <view class="account-row">
          <view class="account-avatar">
            <text class="account-avatar-text serif">{{ avatarInitial }}</text>
          </view>
          <view class="account-main">
            <text class="account-name">{{ isLoggedIn ? (displayName || '新朋友') : '未登录' }}</text>
            <text class="account-status">{{ accountStatus }}</text>
          </view>
          <button
            v-if="!isLoggedIn"
            class="btn btn-ink account-btn"
            hover-class="btn-hover"
            :loading="loggingIn || authState.busy"
            :disabled="loggingIn || authState.busy"
            @tap="handleLogin"
          >{{ loggingIn || authState.busy ? '登录中…' : '微信登录' }}</button>
          <button v-else class="btn btn-ghost account-btn" hover-class="btn-hover" @tap="confirmLogout">退出</button>
        </view>

        <view v-if="isLoggedIn" class="account-links">
          <text class="account-link" hover-class="link-hover" @tap="openNicknameEditor">
            {{ displayName ? '修改昵称' : '设置昵称' }}
          </text>
          <text class="account-note">登录只用于确认评论身份和显示昵称，不在小程序里展示微信头像。</text>
        </view>
        <text v-else class="account-note">登录只用于确认评论身份和显示昵称，不获取或展示你的微信头像。</text>
      </view>

      <view v-if="refreshError" class="sync-error">
        <text class="sync-error-text">{{ refreshError }}</text>
        <button class="btn btn-ghost btn-small sync-btn" hover-class="btn-hover" :disabled="refreshing" @tap="refreshProfile">重新同步</button>
      </view>

      <view v-if="isLoggedIn && needsNickname && !editingNickname" class="nickname-banner">
        <view class="nickname-banner-copy">
          <text class="nickname-banner-title serif">还差一个昵称</text>
          <text class="nickname-banner-text">设置昵称后才能发表评论，可以随时在“我的”修改。</text>
        </view>
        <button class="btn btn-ink btn-small nickname-banner-btn" hover-class="btn-hover" @tap="openNicknameEditor">设置昵称</button>
      </view>

      <view v-if="isLoggedIn && editingNickname" class="nickname-panel card">
        <view class="nickname-panel-head">
          <view class="nickname-panel-titles">
            <text class="eyebrow">NICKNAME</text>
            <text class="nickname-panel-title serif">{{ displayName ? '修改昵称' : '给自己起个昵称' }}</text>
          </view>
          <text class="nickname-close" hover-class="link-hover" @tap="closeNicknameEditor">收起</text>
        </view>
        <text class="nickname-help">点击输入框后，可以直接使用微信提供的“使用微信昵称”快捷填入，也可以手动输入。保存后会立即用于之后发表的评论。</text>
        <view :class="['nickname-input-wrap', nicknameError ? 'nickname-input-error' : '']">
          <input
            class="nickname-input"
            type="nickname"
            :value="nicknameDraft"
            maxlength="-1"
            placeholder="填写 1–24 个字符的昵称"
            placeholder-class="nickname-placeholder"
            confirm-type="done"
            :adjust-position="true"
            :cursor-spacing="24"
            @input="onNicknameInput"
            @blur="onNicknameBlur"
            @confirm="saveNickname"
          />
          <text :class="['nickname-count', nicknameLength > 24 ? 'nickname-count-over' : '']">{{ nicknameLength }}/24</text>
        </view>
        <text v-if="nicknameError" class="nickname-error-text">{{ nicknameError }}</text>
        <text v-else class="nickname-rule">1–24 个字符（按 Unicode 字符计数），首尾空格会自动去掉，不能包含换行等控制字符。以后端校验为准。</text>
        <view class="nickname-panel-actions">
          <button
            class="btn btn-ink btn-small nickname-save-btn"
            hover-class="btn-hover"
            :loading="savingNickname"
            :disabled="savingNickname"
            @tap="saveNickname"
          >{{ savingNickname ? '保存中…' : '保存昵称' }}</button>
          <button class="btn btn-ghost btn-small" hover-class="btn-hover" :disabled="savingNickname" @tap="closeNicknameEditor">取消</button>
          <text v-if="needsNickname" class="nickname-later">也可以先收起，浏览文章不受影响。</text>
        </view>
      </view>

      <view class="mine-section card">
        <SectionHeader title="外观" />
        <view class="setting-row">
          <view class="list-icon">
            <text class="list-icon-text serif">{{ isDark ? '☾' : '☀' }}</text>
          </view>
          <view class="setting-copy">
            <text class="setting-title">深浅色</text>
            <text class="setting-desc">{{ isDark ? '深色 · 适合夜间阅读' : '浅色 · 暖米白纸页' }}</text>
          </view>
          <switch class="setting-switch" :checked="isDark" color="#2F5D82" @change="onThemeChange" />
        </view>
      </view>

      <view class="mine-section card">
        <SectionHeader title="服务端" />
        <view class="setting-row">
          <view class="list-icon">
            <text class="list-icon-text serif">▤</text>
          </view>
          <view class="setting-copy">
            <text class="setting-title">服务端地址</text>
            <text class="setting-desc setting-url">{{ API_BASE }}/api</text>
          </view>
        </view>
      </view>

      <view class="mine-section card">
        <SectionHeader title="关于这个站" />
        <text class="about-site-text">小程序端与 Web 端同一份内容：文章随小程序打包，离线也能读；微信登录与评论走同一套 Express + PostgreSQL 接口（www.nognor.com/api）。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.mine-page {
  padding: 36rpx 28rpx 64rpx;
}

.mine-title {
  display: block;
  padding: 0 4rpx;
  font-size: 56rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.account-card {
  margin-top: 28rpx;
  padding: 30rpx 28rpx 26rpx;
}

.account-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.account-avatar {
  flex-shrink: 0;
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  border: 2rpx solid var(--line);
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--surface-2);
}

.account-avatar-text {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--ink);
}

.account-main {
  flex: 1;
  min-width: 0;
  margin-left: 22rpx;
  display: flex;
  flex-direction: column;
}

.account-name {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.4;
  color: var(--ink);
  word-break: break-all;
}

.account-status {
  margin-top: 4rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--muted);
}

.account-btn {
  flex-shrink: 0;
  margin-left: 16rpx;
}

.btn-ink {
  background-color: var(--ink);
  color: var(--surface);
  border: 2rpx solid var(--ink);
}

.account-links {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 20rpx;
}

.account-link {
  margin-right: 18rpx;
  padding: 6rpx 0;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--accent);
}

.account-note {
  flex: 1;
  min-width: 280rpx;
  margin-top: 16rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
}

.account-links .account-note {
  margin-top: 0;
}

.sync-error {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 20rpx;
  padding: 22rpx 24rpx;
  border-radius: 22rpx;
  background-color: var(--danger-soft);
  border: 2rpx solid var(--danger-line, rgba(178, 58, 46, 0.2));
}

.sync-error-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--danger);
}

.sync-btn {
  flex-shrink: 0;
  margin-left: 16rpx;
}

.nickname-banner {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 20rpx;
  padding: 26rpx 24rpx;
  border-radius: 26rpx;
  background-color: var(--warm-soft);
  border: 2rpx solid var(--warm-line, rgba(180, 106, 67, 0.22));
}

.nickname-banner-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.nickname-banner-title {
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.nickname-banner-text {
  margin-top: 6rpx;
  font-size: 23rpx;
  line-height: 1.7;
  color: var(--ink-2);
}

.nickname-banner-btn {
  flex-shrink: 0;
  margin-left: 18rpx;
}

.nickname-panel {
  margin-top: 22rpx;
  padding: 30rpx 28rpx;
}

.nickname-panel-head {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: space-between;
}

.nickname-panel-titles {
  display: flex;
  flex-direction: column;
}

.nickname-panel-title {
  margin-top: 4rpx;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.nickname-close {
  flex-shrink: 0;
  padding: 8rpx 0 8rpx 24rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--muted);
}

.nickname-help {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.nickname-input-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 22rpx;
  padding: 0 22rpx;
  height: 92rpx;
  border-radius: 20rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
}

.nickname-input-error {
  border-color: var(--danger);
}

.nickname-input {
  flex: 1;
  min-width: 0;
  height: 88rpx;
  font-size: 28rpx;
  line-height: 88rpx;
  color: var(--ink);
}

.nickname-placeholder {
  color: var(--muted);
  opacity: 0.72;
}

.nickname-count {
  flex-shrink: 0;
  margin-left: 16rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.nickname-count-over {
  color: var(--danger);
  font-weight: 700;
}

.nickname-error-text {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--danger);
}

.nickname-rule {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
}

.nickname-panel-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 24rpx;
}

.nickname-save-btn {
  margin-right: 16rpx;
}

.nickname-later {
  width: 100%;
  margin-top: 14rpx;
  font-size: 22rpx;
  line-height: 1.7;
  color: var(--muted);
}

.mine-section {
  margin-top: 24rpx;
  padding: 4rpx 28rpx 10rpx;
}

.setting-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 104rpx;
  padding: 12rpx 0 20rpx;
  border-top: 2rpx solid var(--line-soft);
}

.list-icon {
  flex-shrink: 0;
  width: 54rpx;
  height: 54rpx;
  margin-right: 18rpx;
  border-radius: 14rpx;
  background-color: var(--surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.list-icon-text {
  font-size: 30rpx;
  line-height: 1;
  color: var(--ink);
}

.setting-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.setting-title {
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.55;
  color: var(--ink);
}

.setting-desc {
  margin-top: 2rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--muted);
  word-break: break-all;
}

.setting-url {
  letter-spacing: 0;
  word-break: break-all;
}

.setting-switch {
  flex-shrink: 0;
  margin-left: 18rpx;
  transform: scale(0.86);
  transform-origin: right center;
}

.about-site-text {
  display: block;
  padding: 6rpx 2rpx 24rpx;
  border-top: 2rpx solid var(--line-soft);
  padding-top: 22rpx;
  font-size: 23rpx;
  line-height: 1.75;
  color: var(--muted);
}

.link-hover {
  opacity: 0.6;
}
</style>
