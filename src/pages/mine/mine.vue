<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
import { ApiError, API_BASE } from '@/services/http';
import { unicodeLength, useAuth, validateNickname } from '@/stores/auth';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { state: authState, isLoggedIn, loginWithWechat, fetchMe, updateNickname, updateAvatar, logout } = useAuth();
const { isDark, modeLabel, themeClass, toggleTheme } = useTheme();

const editingProfile = ref(false);
const nicknameDraft = ref('');
const avatarDraft = ref('');
const nicknameError = ref('');
const avatarError = ref('');
const savingProfile = ref(false);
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

const profileAvatarPreview = computed(() => avatarDraft.value || authState.user?.avatarUrl || '');
const profileComplete = computed(
  () => isLoggedIn.value && Boolean(authState.user?.avatarUrl) && validateNickname(authState.user?.name || '').valid,
);
const canCloseProfileEditor = computed(() => profileComplete.value);
const accountStatus = computed(() => {
  if (!isLoggedIn.value) return '登录后可评论';
  return profileComplete.value ? '已登录 · 可以评论' : '请完善头像和昵称';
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
      editingProfile.value = false;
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
    if (!validateNickname(user.name || '').valid || !user.avatarUrl) {
      openProfileEditor();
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

function openProfileEditor(): void {
  if (!isLoggedIn.value || savingProfile.value) return;
  nicknameDraft.value = displayName.value;
  avatarDraft.value = '';
  nicknameError.value = '';
  avatarError.value = '';
  editingProfile.value = true;
}

function closeProfileEditor(): void {
  if (savingProfile.value || !canCloseProfileEditor.value) return;
  editingProfile.value = false;
  nicknameError.value = '';
  nicknameDraft.value = '';
  avatarDraft.value = '';
  avatarError.value = '';
}

function onChooseAvatar(event: { detail?: { avatarUrl?: string } }): void {
  const path = event?.detail?.avatarUrl;
  if (typeof path === 'string' && path.trim()) {
    avatarDraft.value = path;
    avatarError.value = '';
  }
}

function onNicknameInput(event: { detail: { value: string } }): void {
  nicknameDraft.value = event.detail.value;
  if (nicknameError.value) nicknameError.value = '';
}

function onNicknameBlur(event: { detail: { value?: string } }): void {
  if (typeof event.detail?.value === 'string') onNicknameInput({ detail: { value: event.detail.value } });
}

async function saveProfile(): Promise<void> {
  if (savingProfile.value) return;
  const checked = validateNickname(nicknameDraft.value);
  nicknameError.value = '';
  if (!checked.valid) nicknameError.value = checked.message;
  avatarError.value = '';
  if (!profileAvatarPreview.value) avatarError.value = '请选择头像。';
  if (!checked.valid || !profileAvatarPreview.value) return;

  const nextAvatar = avatarDraft.value;
  const changedNickname = checked.value !== displayName.value;
  if (!nextAvatar && !changedNickname) {
    closeProfileEditor();
    if (editingProfile.value) editingProfile.value = false;
    return;
  }

  savingProfile.value = true;
  try {
    if (nextAvatar) {
      try {
        await updateAvatar(nextAvatar);
        avatarDraft.value = '';
      } catch (error) {
        avatarError.value = messageOf(error, '头像保存失败，请稍后重试。');
        if (!authState.token) editingProfile.value = false;
        return;
      }
    }
    if (changedNickname) {
      try {
        await updateNickname(checked.value);
        nicknameDraft.value = checked.value;
      } catch (error) {
        nicknameError.value = messageOf(error, '昵称保存失败，请稍后重试。');
        if (!authState.token) editingProfile.value = false;
        return;
      }
    }
    editingProfile.value = false;
    nicknameDraft.value = '';
    avatarDraft.value = '';
    nicknameError.value = '';
    avatarError.value = '';
    uni.showToast({ title: '资料已保存', icon: 'success' });
  } finally {
    savingProfile.value = false;
  }
}

function onThemeTap(): void {
  toggleTheme();
  applyNativeTheme();
}

function doLogout(): void {
  logout();
  editingProfile.value = false;
  nicknameDraft.value = '';
  avatarDraft.value = '';
  nicknameError.value = '';
  avatarError.value = '';
  refreshError.value = '';
}

async function initializeProfile(): Promise<void> {
  await refreshProfile();
  if (isLoggedIn.value && !profileComplete.value && !editingProfile.value) openProfileEditor();
}

onShow(() => {
  applyNativeTheme();
  void initializeProfile();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="mine-page">
      <text class="page-title serif">我的</text>

      <view class="account-card">
        <view class="account-row">
          <view class="account-avatar" :hover-class="isLoggedIn ? 'pressed' : 'none'" @tap="isLoggedIn && openProfileEditor()">
            <image v-if="isLoggedIn && authState.user?.avatarUrl" class="account-avatar-img" :src="authState.user.avatarUrl" mode="aspectFill" />
            <text v-else class="account-avatar-text serif">{{ avatarInitial }}</text>
          </view>
          <view class="account-main">
            <view class="account-name-row" @tap="isLoggedIn && openProfileEditor()">
              <text class="account-name">{{ isLoggedIn ? (displayName || '匿名') : '未登录' }}</text>
            </view>
            <text class="account-status">{{ accountStatus }}</text>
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
        <text v-if="refreshError" class="error-text account-error">{{ refreshError }}</text>
      </view>

      <view class="group-card">
        <SectionHeader title="外观" />
        <view class="tile" hover-class="pressed" @tap="onThemeTap">
          <view class="tile-icon">
            <text class="tile-icon-glyph">{{ isDark ? '☾' : '☀' }}</text>
          </view>
          <view class="tile-copy">
            <text class="tile-title">深浅色</text>
            <text class="tile-subtitle">{{ modeLabel }}</text>
          </view>
          <text class="tile-chevron">›</text>
        </view>
      </view>

      <view class="group-card">
        <SectionHeader title="服务端" />
        <view class="tile">
          <view class="tile-icon">
            <text class="tile-icon-glyph dns-icon">▤</text>
          </view>
          <view class="tile-copy">
            <text class="tile-title">服务端地址</text>
            <text class="tile-subtitle">{{ API_BASE }}</text>
          </view>
        </view>
      </view>

      <view class="group-card about-card">
        <SectionHeader title="关于这个站" />
        <text class="about-site-text">uni-app 端与 Web 端同一份内容：文章随小程序打包，离线也能读；登录与评论走同一套 Express + PostgreSQL 接口（www.nognor.com/api）。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />

    <view v-if="isLoggedIn && editingProfile" class="dialog-mask" @tap="closeProfileEditor">
      <view class="dialog" @tap.stop>
        <text class="dialog-title serif">个人资料</text>

        <view class="profile-avatar-row">
          <button class="profile-avatar-btn" open-type="chooseAvatar" hover-class="none" @chooseavatar="onChooseAvatar">
            <image v-if="profileAvatarPreview" class="profile-avatar-img" :src="profileAvatarPreview" mode="aspectFill" />
            <text v-else class="profile-avatar-placeholder serif">{{ avatarInitial }}</text>
          </button>
          <view class="profile-avatar-copy">
            <text class="profile-field-label">头像</text>
            <text class="profile-field-hint">点击选择微信头像或相册图片</text>
          </view>
        </view>
        <text v-if="avatarError" class="error-text profile-field-error">{{ avatarError }}</text>

        <text class="profile-field-label profile-nickname-label">昵称</text>
        <view :class="['nickname-field', nicknameError ? 'nickname-field-error' : '']">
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
          />
          <text :class="['nickname-count', nicknameLength > 24 ? 'nickname-count-over' : '']">{{ nicknameLength }}/24</text>
        </view>
        <text v-if="nicknameError" class="error-text profile-field-error">{{ nicknameError }}</text>
        <view class="dialog-actions">
          <text v-if="canCloseProfileEditor" class="dialog-action" hover-class="pressed" @tap="closeProfileEditor">取消</text>
          <text :class="['dialog-action', 'primary', savingProfile ? 'profile-action-busy' : '']" hover-class="pressed" @tap="saveProfile">{{ savingProfile ? '保存中…' : '保存' }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.mine-page {
  padding: 40rpx 32rpx 80rpx;
}

.page-title {
  display: block;
  font-size: 60rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.account-card {
  margin-top: 28rpx;
  padding: 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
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
  overflow: hidden;
  border: 2rpx solid var(--card-border);
  border-radius: 29rpx;
  background-color: var(--paper-alt);
  display: flex;
  align-items: center;
  justify-content: center;
}

.account-avatar-img {
  display: block;
  width: 100%;
  height: 100%;
}

.account-avatar-text {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.2;
  color: var(--ink);
}

.account-main {
  flex: 1;
  min-width: 0;
  margin: 0 16rpx 0 24rpx;
}

.account-name-row {
  display: flex;
  align-items: center;
  max-width: 100%;
}

.account-name {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 48rpx;
  color: var(--ink);
}

.account-status {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.account-btn {
  flex-shrink: 0;
}

.error-text {
  display: block;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--danger);
}

.account-error {
  margin-top: 20rpx;
}

.group-card {
  margin-top: 28rpx;
  padding: 36rpx 36rpx 24rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.about-card {
  padding-bottom: 36rpx;
}

.tile {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 112rpx;
  padding: 20rpx 0;
  box-sizing: border-box;
}

.tile-icon {
  flex-shrink: 0;
  width: 76rpx;
  height: 76rpx;
  margin-right: 24rpx;
  border-radius: 24rpx;
  background-color: var(--tag-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.tile-icon-glyph {
  font-size: 32rpx;
  line-height: 1;
  color: var(--tag-ink);
}

.tile-copy {
  flex: 1;
  min-width: 0;
}

.tile-title {
  display: block;
  font-size: 32rpx;
  line-height: 48rpx;
  color: var(--ink);
}

.tile-subtitle {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
  word-break: break-all;
}

.tile-chevron {
  margin-left: 16rpx;
  font-size: 36rpx;
  line-height: 40rpx;
  color: var(--muted);
}

.about-site-text {
  display: block;
  margin-top: 4rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--muted);
}

.dialog-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40rpx;
  background-color: rgba(0, 0, 0, 0.45);
}

.dialog {
  width: 100%;
  max-width: 640rpx;
  padding: 48rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 48rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.dialog-title {
  display: block;
  margin-bottom: 28rpx;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 48rpx;
  color: var(--ink);
}

.profile-avatar-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 24rpx;
}

.profile-avatar-btn {
  flex-shrink: 0;
  width: 128rpx;
  height: 128rpx;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 2rpx solid var(--card-border);
  border-radius: 36rpx;
  background-color: var(--paper-alt);
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.profile-avatar-btn::after {
  border: none;
}

.profile-avatar-img {
  display: block;
  width: 100%;
  height: 100%;
}

.profile-avatar-placeholder {
  font-size: 52rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--ink);
}

.profile-avatar-copy {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

.profile-field-label {
  display: block;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 40rpx;
  color: var(--ink);
}

.profile-field-hint {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 36rpx;
  color: var(--muted);
}

.profile-field-error {
  margin-top: 12rpx;
}

.profile-nickname-label {
  margin-bottom: 14rpx;
}

.profile-action-busy {
  opacity: 0.6;
}

.nickname-field {
  padding: 24rpx 28rpx 16rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 32rpx;
  background-color: var(--card-soft);
}

.nickname-field-error {
  border-color: var(--danger);
}

.nickname-input {
  display: block;
  width: 100%;
  height: 56rpx;
  font-size: 32rpx;
  line-height: 48rpx;
  color: var(--ink);
}

.nickname-placeholder {
  color: var(--muted);
}

.nickname-count {
  display: block;
  margin-top: 8rpx;
  text-align: right;
  font-size: 24rpx;
  line-height: 32rpx;
  color: var(--muted);
}

.nickname-count-over {
  color: var(--danger);
}

.nickname-error {
  margin-top: 16rpx;
}

.dialog-actions {
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  margin-top: 28rpx;
}

.dialog-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 80rpx;
  margin-left: 16rpx;
  padding: 0 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 999rpx;
  background-color: var(--card);
  color: var(--accent-warm);
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.2;
}

.dialog-action.primary {
  border-color: var(--ink);
  background-color: var(--ink);
  color: var(--paper);
}
</style>
