<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
import { ApiError, API_BASE } from '@/services/http';
import { unicodeLength, useAuth, validateNickname } from '@/stores/auth';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { state: authState, isLoggedIn, loginWithWechat, fetchMe, updateNickname, logout } = useAuth();
const { isDark, modeLabel, themeClass, toggleTheme } = useTheme();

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
    const first = Array.from(displayName.value || '匿')[0];
  return first ? first.toUpperCase() : '?';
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
    closeNicknameEditor();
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
    if (!authState.token) editingNickname.value = false;
  } finally {
    savingNickname.value = false;
  }
}

function onThemeTap(): void {
  toggleTheme();
  applyNativeTheme();
}

function doLogout(): void {
  logout();
  editingNickname.value = false;
  nicknameDraft.value = '';
  nicknameError.value = '';
  refreshError.value = '';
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

      <view class="account-row">
        <view class="account-avatar">
          <text class="account-avatar-text serif">{{ avatarInitial }}</text>
        </view>
        <view class="account-main">
          <view class="account-name-row" @tap="isLoggedIn && openNicknameEditor()">
            <text class="account-name">{{ isLoggedIn ? (displayName || '匿名') : '未登录' }}</text>
          </view>
          <text class="account-status">{{ isLoggedIn ? '已登录 · 可以评论' : '登录后可评论' }}</text>
        </view>
        <button
          v-if="!isLoggedIn"
          class="filled-button account-btn"
          hover-class="pressed"
          :loading="loggingIn || authState.busy"
          :disabled="loggingIn || authState.busy"
          @tap="handleLogin"
        >用微信登录</button>
        <button v-else class="outlined-button account-btn" hover-class="pressed" @tap="doLogout">退出</button>
      </view>
      <text v-if="refreshError" class="error-text">{{ refreshError }}</text>

      <view class="rule section-rule"></view>
      <SectionHeader title="外观" />
      <view class="tile" hover-class="pressed" @tap="onThemeTap">
        <text class="tile-icon">{{ isDark ? '☾' : '☀' }}</text>
        <view class="tile-copy">
          <text class="tile-title">深浅色</text>
          <text class="tile-subtitle">{{ modeLabel }}</text>
        </view>
        <text class="tile-chevron">›</text>
      </view>

      <view class="rule section-rule"></view>
      <SectionHeader title="服务端" />
      <view class="tile">
        <text class="tile-icon dns-icon">▤</text>
        <view class="tile-copy">
          <text class="tile-title">服务端地址</text>
          <text class="tile-subtitle">{{ API_BASE }}</text>
        </view>
      </view>

      <view class="rule section-rule"></view>
      <SectionHeader title="关于这个站" />
      <text class="about-site-text">uni-app 端与 Web 端同一份内容：文章随小程序打包，离线也能读；登录与评论走同一套 Express + PostgreSQL 接口（www.nognor.com/api）。</text>
    </view>
    <FloatingAi id="global-ai-fab" tab />

    <view v-if="isLoggedIn && editingNickname" class="dialog-mask" @tap="closeNicknameEditor">
      <view class="dialog" @tap.stop>
        <text class="dialog-title serif">修改昵称</text>
        <view :class="['nickname-field', nicknameError ? 'nickname-field-error' : '']">
          <input
            class="nickname-input"
            type="nickname"
            :value="nicknameDraft"
            maxlength="-1"
            placeholder="1–24 个字符"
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
        <text v-if="nicknameError" class="error-text nickname-error">{{ nicknameError }}</text>
        <view class="dialog-actions">
          <text class="dialog-action" hover-class="pressed" @tap="closeNicknameEditor">算了</text>
          <text class="dialog-action primary" hover-class="pressed" @tap="saveNickname">{{ savingNickname ? '保存中…' : '保存' }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.mine-page {
  padding: 48rpx 40rpx 80rpx;
}

.mine-title {
  display: block;
  font-size: 60rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.account-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 32rpx;
}

.account-avatar {
  flex-shrink: 0;
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  border: 2rpx solid var(--rule);
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--paper-alt);
}

.account-avatar-text {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 0.3rpx;
  color: var(--ink);
}

.account-main {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
  display: flex;
  flex-direction: column;
}

.account-name-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.account-name {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 0.3rpx;
  color: var(--ink);
  word-break: break-all;
}

.account-status {
  margin-top: 4rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.account-btn {
  flex-shrink: 0;
  margin-left: 16rpx;
  height: 80rpx;
  padding: 0 24rpx;
  font-size: 28rpx;
}

.error-text {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--danger);
}

.section-rule {
  margin-top: 0;
}

.tile {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 112rpx;
  padding: 12rpx 0;
}

.tile-icon {
  flex-shrink: 0;
  width: 48rpx;
  margin-right: 32rpx;
  text-align: center;
  font-size: 34rpx;
  line-height: 1.4;
  color: var(--ink);
}

.dns-icon {
  font-size: 36rpx;
}

.tile-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.tile-title {
  font-size: 32rpx;
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--ink);
}

.tile-subtitle {
  margin-top: 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
  word-break: break-all;
}

.tile-chevron {
  flex-shrink: 0;
  margin-left: 12rpx;
  font-size: 42rpx;
  font-weight: 300;
  line-height: 1;
  color: var(--muted);
}

.about-site-text {
  display: block;
  padding: 16rpx 0 0;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--muted);
}

.dialog-mask {
  position: fixed;
  z-index: 100;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  background-color: rgba(0, 0, 0, 0.45);
}

.dialog {
  width: 100%;
  max-width: 640rpx;
  padding: 40rpx 36rpx 24rpx;
  background-color: var(--paper);
  border: 2rpx solid var(--rule);
  border-radius: 8rpx;
}

.dialog-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

.nickname-field {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 28rpx;
  padding: 0 24rpx;
  height: 88rpx;
  border-radius: 4rpx;
  background-color: var(--paper-alt);
  border: 2rpx solid var(--rule);
}

.nickname-field-error {
  border-color: var(--danger);
}

.nickname-input {
  flex: 1;
  min-width: 0;
  height: 84rpx;
  font-size: 28rpx;
  line-height: 84rpx;
  color: var(--ink);
}

.nickname-placeholder {
  color: var(--muted);
}

.nickname-count {
  flex-shrink: 0;
  margin-left: 16rpx;
  font-size: 22rpx;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.nickname-count-over {
  color: var(--danger);
  font-weight: 700;
}

.nickname-error {
  margin-top: 12rpx;
}

.dialog-actions {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  margin-top: 32rpx;
}

.dialog-action {
  padding: 16rpx 24rpx;
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.4;
  color: var(--muted);
}

.dialog-action.primary {
  color: var(--accent);
}
</style>
