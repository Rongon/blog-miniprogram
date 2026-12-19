<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppMasthead from '@/components/AppMasthead.vue';
import { posts } from '@/data/posts.generated';
import { projects } from '@/data/projects';
import { ApiError } from '@/services/http';
import { unicodeLength, useAuth, validateNickname } from '@/stores/auth';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { state: authState, isLoggedIn, needsNickname, loginWithWechat, fetchMe, updateNickname, logout } = useAuth();
const { isDark, themeClass, themeLabel, setTheme } = useTheme();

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

const nicknameLength = computed(() => unicodeLength(nicknameDraft.value.trim()));

const greeting = computed(() => {
  if (!isLoggedIn.value) return '你好，陌生的读者';
  return displayName.value ? `你好，${displayName.value}` : '你好，新朋友';
});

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

function goAbout(): void {
  uni.switchTab({ url: '/pages/about/about' });
}

function goAi(): void {
  uni.navigateTo({
    url: '/pages/ai/chat',
    fail: () => {
      uni.showToast({ title: 'AI 助手暂时无法打开，请稍后重试', icon: 'none' });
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
    <view class="shell">
      <AppMasthead section="我的 · ME" />

      <!-- 个人头部 -->
      <view class="profile-card">
        <view class="profile-pattern" aria-hidden="true">
          <text class="profile-ring profile-ring-one"></text>
          <text class="profile-ring profile-ring-two"></text>
        </view>
        <view class="profile-top">
          <view class="profile-mark">
            <text class="profile-mark-text serif">R.</text>
          </view>
          <view class="profile-heading">
            <text class="profile-kicker">{{ isLoggedIn ? '微信读者 · 已登录' : '访客 · 未登录' }}</text>
            <text class="profile-name serif">{{ greeting }}</text>
          </view>
        </view>
        <text class="profile-desc">
          {{ isLoggedIn
            ? '这里只保留一个昵称和登录凭证。小程序不提供头像上传或展示，也不读取你的微信头像和昵称。'
            : '登录只用于设置昵称、发表评论与管理自己的评论。小程序不获取你的微信头像或昵称，昵称由你自己填写。' }}
        </text>

        <!-- 已登录操作 -->
        <view v-if="isLoggedIn" class="profile-actions">
          <button class="btn btn-warm btn-small profile-btn" hover-class="btn-hover" :disabled="refreshing" @tap="openNicknameEditor">
            {{ displayName ? '修改昵称' : '设置昵称' }}
          </button>
          <button class="btn btn-ghost btn-small profile-btn" hover-class="btn-hover" @tap="confirmLogout">退出登录</button>
        </view>

        <!-- 未登录操作 -->
        <view v-else class="profile-actions">
          <button
            class="btn btn-warm profile-login-btn"
            hover-class="btn-hover"
            :loading="loggingIn || authState.busy"
            :disabled="loggingIn || authState.busy"
            @tap="handleLogin"
          >{{ loggingIn || authState.busy ? '正在登录…' : '微信登录' }}</button>
        </view>
        <text v-if="!isLoggedIn" class="profile-hint">登录时会调用 wx.login 获取一次性凭证，不会弹出头像或昵称授权框。</text>
      </view>

      <!-- 同步错误 / 未设置昵称提示 -->
      <view v-if="refreshError" class="sync-error">
        <text class="sync-error-text">{{ refreshError }}</text>
        <button class="btn btn-soft btn-small sync-btn" hover-class="btn-hover" :disabled="refreshing" @tap="refreshProfile">重新同步</button>
      </view>

      <view v-if="isLoggedIn && needsNickname && !editingNickname" class="nickname-banner">
        <view class="nickname-banner-copy">
          <text class="nickname-banner-title">还差一个昵称</text>
          <text class="nickname-banner-text">设置昵称后才能发表评论。评论会显示这个昵称，可以随时在“我的”修改。</text>
        </view>
        <button class="btn btn-warm btn-small nickname-banner-btn" hover-class="btn-hover" @tap="openNicknameEditor">设置昵称</button>
      </view>

      <!-- 昵称编辑面板 -->
      <view v-if="isLoggedIn && editingNickname" class="nickname-panel">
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
        <text v-else class="nickname-rule">1–24 个字符（按 Unicode 字符计数，一个汉字、一个 emoji 都算一个），首尾空格会自动去掉，不能包含换行等控制字符。以后端校验为准。</text>
        <view class="nickname-panel-actions">
          <button
            class="btn btn-accent btn-small nickname-save-btn"
            hover-class="btn-hover"
            :loading="savingNickname"
            :disabled="savingNickname"
            @tap="saveNickname"
          >{{ savingNickname ? '保存中…' : '保存昵称' }}</button>
          <button class="btn btn-ghost btn-small" hover-class="btn-hover" :disabled="savingNickname" @tap="closeNicknameEditor">取消</button>
          <text v-if="needsNickname" class="nickname-later">也可以先收起，浏览文章不受影响。</text>
        </view>
      </view>

      <!-- 登录后能做什么 -->
      <view class="section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">ACCOUNT</text>
            <text class="section-title">登录后可以做什么</text>
          </view>
        </view>
        <view class="perk-card">
          <view class="perk-row">
            <text class="perk-num serif">01</text>
            <view class="perk-copy">
              <text class="perk-title">设置或修改昵称</text>
              <text class="perk-desc">昵称保存在站点的用户资料里，不读取微信昵称，也不展示头像。</text>
            </view>
          </view>
          <view class="perk-row">
            <text class="perk-num serif">02</text>
            <view class="perk-copy">
              <text class="perk-title">发表评论</text>
              <text class="perk-desc">评论内容 1–1000 字，不能包含站点禁止词；30 秒内最多发表一条评论。</text>
            </view>
          </view>
          <view class="perk-row">
            <text class="perk-num serif">03</text>
            <view class="perk-copy">
              <text class="perk-title">管理自己的评论</text>
              <text class="perk-desc">只有登录后发表的评论才会显示作者身份；你可以删除自己发过的评论，删除前会再次确认。</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 外观 -->
      <view class="section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">APPEARANCE</text>
            <text class="section-title">外观与偏好</text>
          </view>
        </view>
        <view class="setting-card">
          <view class="setting-row">
            <view class="setting-copy">
              <text class="setting-title">深色模式</text>
              <text class="setting-desc">{{ isDark ? '现在是深色纸页，适合夜间阅读。' : '现在是暖米白纸页，接近纸张的阅读感。' }}首次使用会跟随系统，手动切换后会记住选择。</text>
            </view>
            <switch class="setting-switch" :checked="isDark" color="#2F5D82" @change="onThemeChange" />
          </view>
          <view class="setting-divider"></view>
          <view class="setting-row setting-row-link" hover-class="setting-row-hover" @tap="goAbout">
            <view class="setting-copy">
              <text class="setting-title">关于这个站</text>
              <text class="setting-desc">{{ posts.length }} 篇文章、{{ projects.length }} 个开源项目，以及这个站为什么一直在做性能实验。</text>
            </view>
            <text class="setting-arrow">→</text>
          </view>
          <view class="setting-divider"></view>
          <view class="setting-row setting-row-link" hover-class="setting-row-hover" @tap="goAi">
            <view class="setting-copy">
              <text class="setting-title">博客 AI 助手</text>
              <text class="setting-desc">匿名可用，不需要登录。回答由模型生成，请自行核对重要信息。</text>
            </view>
            <text class="setting-arrow">→</text>
          </view>
        </view>
      </view>

      <!-- 说明 -->
      <view class="privacy-note">
        <text class="privacy-title">关于账号与隐私</text>
        <text class="privacy-text">小程序没有注册表单，也不会读取或上传你的微信头像。登录凭证只保存在本机存储中，用于向站点证明你的身份；退出登录会立即清除。若登录状态失效，页面会提示重新登录。</text>
        <text class="privacy-text">评论提交后对其他读者可见，请不要在评论里留下敏感个人信息。站点会按评论规则检查长度、频率和禁止词。</text>
        <text class="privacy-sign serif">Rongon · {{ themeLabel }}</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.profile-card {
  position: relative;
  margin-top: 8rpx;
  padding: 36rpx 30rpx 30rpx;
  border-radius: 34rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
  overflow: hidden;
}

.profile-pattern {
  position: absolute;
  right: -70rpx;
  top: -84rpx;
  width: 320rpx;
  height: 320rpx;
  pointer-events: none;
}

.profile-ring {
  position: absolute;
  border-radius: 50%;
  border: 2rpx solid var(--line-soft);
}

.profile-ring-one {
  right: 0;
  top: 0;
  width: 280rpx;
  height: 280rpx;
}

.profile-ring-two {
  right: 46rpx;
  top: 46rpx;
  width: 188rpx;
  height: 188rpx;
  border-color: var(--warm-soft);
}

.profile-top {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.profile-mark {
  width: 108rpx;
  height: 108rpx;
  border-radius: 30rpx;
  background-color: var(--ink);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: inset 0 0 0 4rpx rgba(255, 255, 255, 0.08);
}

.profile-mark-text {
  font-size: 50rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--bg);
  letter-spacing: -2rpx;
}

.profile-heading {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
  display: flex;
  flex-direction: column;
}

.profile-kicker {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--warm);
}

.profile-name {
  margin-top: 6rpx;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.45;
  color: var(--ink);
  word-break: break-all;
}

.profile-desc {
  position: relative;
  display: block;
  margin-top: 24rpx;
  font-size: 26rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.profile-actions {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  margin-top: 26rpx;
}

.profile-btn {
  margin-right: 16rpx;
}

.profile-login-btn {
  width: 100%;
}

.profile-hint {
  position: relative;
  display: block;
  margin-top: 16rpx;
  font-size: 22rpx;
  line-height: 1.75;
  color: var(--muted);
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
  font-size: 25rpx;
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
  border-radius: 24rpx;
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
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--ink-2);
}

.nickname-banner-btn {
  flex-shrink: 0;
  margin-left: 18rpx;
}

.nickname-panel {
  margin-top: 20rpx;
  padding: 32rpx 28rpx 30rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--accent-line, rgba(47, 93, 130, 0.24));
  box-shadow: var(--shadow-soft);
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
  font-size: 25rpx;
  line-height: 1.6;
  color: var(--muted);
}

.nickname-help {
  display: block;
  margin-top: 14rpx;
  font-size: 25rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.nickname-input-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 22rpx;
  padding: 0 22rpx;
  height: 96rpx;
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
  height: 92rpx;
  font-size: 29rpx;
  line-height: 92rpx;
  color: var(--ink);
}

.nickname-placeholder {
  color: var(--muted);
  opacity: 0.72;
}

.nickname-count {
  flex-shrink: 0;
  margin-left: 16rpx;
  font-size: 23rpx;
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
  font-size: 23rpx;
  line-height: 1.75;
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
  font-size: 23rpx;
  line-height: 1.7;
  color: var(--muted);
}

.section {
  margin-top: 42rpx;
}

.section-head-copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.perk-card {
  margin-top: 18rpx;
  padding: 8rpx 28rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.perk-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 26rpx 0;
  border-bottom: 2rpx solid var(--line-soft);
}

.perk-row:last-child {
  border-bottom: none;
}

.perk-num {
  width: 64rpx;
  flex-shrink: 0;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--warm);
  letter-spacing: 1rpx;
}

.perk-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.perk-title {
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ink);
}

.perk-desc {
  margin-top: 6rpx;
  font-size: 25rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.setting-card {
  margin-top: 18rpx;
  padding: 0 28rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
  overflow: hidden;
}

.setting-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 28rpx 0;
}

.setting-row-link {
  margin: 0 -28rpx;
  padding: 28rpx;
}

.setting-row-hover {
  background-color: var(--bg-elev);
}

.setting-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.setting-title {
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.6;
  color: var(--ink);
}

.setting-desc {
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.75;
  color: var(--muted);
}

.setting-switch {
  flex-shrink: 0;
  margin-left: 20rpx;
  transform: scale(0.86);
  transform-origin: right center;
}

.setting-arrow {
  flex-shrink: 0;
  margin-left: 18rpx;
  font-size: 32rpx;
  line-height: 1.5;
  color: var(--muted);
}

.setting-divider {
  height: 2rpx;
  background-color: var(--line-soft);
}

.privacy-note {
  margin-top: 40rpx;
  padding: 30rpx 28rpx;
  border-radius: 26rpx;
  background-color: var(--bg-elev);
  border: 2rpx dashed var(--line);
}

.privacy-title {
  display: block;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.privacy-text {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.privacy-sign {
  display: block;
  margin-top: 22rpx;
  font-size: 23rpx;
  font-style: italic;
  line-height: 1.6;
  color: var(--muted);
  text-align: right;
}

.link-hover {
  opacity: 0.6;
}
</style>
