<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { onReady, onShow } from '@dcloudio/uni-app';
import MarkdownView from '@/components/MarkdownView.vue';
import { AI_MAX_MESSAGE_LENGTH } from '@/services/ai';
import { useAiChat } from '@/stores/aiChat';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();
const { state, send, stop, clear } = useAiChat();

const draft = ref('');
const inputFocused = ref(false);
const bottomAnchorId = ref('');
const scrollViewportHeight = ref(0);
let anchorFlip = false;
let scrollTimer: ReturnType<typeof setTimeout> | null = null;

const canSend = computed(() => !state.streaming && draft.value.trim().length > 0);
const showEmpty = computed(() => state.messages.length === 0 && state.error === null);

function scrollToBottomSoon(): void {
  if (scrollTimer !== null) return;
  scrollTimer = setTimeout(() => {
    scrollTimer = null;
    anchorFlip = !anchorFlip;
    bottomAnchorId.value = anchorFlip ? 'ai-bottom-b' : 'ai-bottom-a';
  }, 48);
}

function measureScrollViewport(): void {
  uni.createSelectorQuery()
    .in(pageInstance)
    .select('.ai-scroll')
    .boundingClientRect((rect) => {
      const info = Array.isArray(rect) ? rect[0] : rect;
      if (info && typeof info === 'object' && 'height' in info) {
        const height = Number((info as { height: number }).height);
        if (Number.isFinite(height) && height > 0) scrollViewportHeight.value = height;
      }
    })
    .exec();
}

const pageInstance = getCurrentPages()[getCurrentPages().length - 1] as unknown;

watch(
  state,
  () => {
    scrollToBottomSoon();
  },
  { deep: true },
);

function onDraftInput(event: { detail: { value: string } }): void {
  draft.value = event.detail.value;
}

function submitDraft(): void {
  if (state.streaming) return;
  if (send(draft.value)) draft.value = '';
}

function onConfirm(event?: { detail?: { value?: string } }): void {
  if (event && event.detail && typeof event.detail.value === 'string') draft.value = event.detail.value;
  submitDraft();
}

function stopGenerating(): void {
  stop();
}

function clearConversation(): void {
  clear();
  draft.value = '';
  inputFocused.value = true;
}

function goBack(): void {
  uni.navigateBack({
    fail: () => {
      uni.switchTab({ url: '/pages/index/index' });
    },
  });
}

onReady(() => {
  measureScrollViewport();
  if (state.messages.length > 0) scrollToBottomSoon();
});

onShow(() => {
  applyNativeTheme();
  setTimeout(() => measureScrollViewport(), 80);
});
</script>

<template>
  <view :class="['chat-page', themeClass]">
    <view class="ai-nav">
      <view class="ai-nav-inner">
        <view class="ai-back" hover-class="ai-tap-hover" aria-role="button" aria-label="返回" @tap="goBack">
          <view class="ai-back-glyph"></view>
        </view>
        <view class="ai-nav-title">
          <text class="ai-nav-kicker">ASK AI</text>
          <text class="ai-nav-heading">AI 助手</text>
        </view>
        <view class="ai-nav-actions">
          <view
            v-if="state.messages.length > 0"
            class="ai-clear"
            hover-class="ai-tap-hover"
            aria-role="button"
            @tap="clearConversation"
          >
            <text class="ai-clear-text">清空</text>
          </view>
        </view>
      </view>
      <view class="ai-rule"></view>
    </view>

    <scroll-view
      class="ai-scroll"
      scroll-y
      :scroll-into-view="bottomAnchorId"
      :scroll-with-animation="false"
      :enhanced="true"
      :show-scrollbar="false"
    >
      <view class="ai-stream" :style="{ minHeight: scrollViewportHeight > 0 ? scrollViewportHeight + 'px' : '100%' }">
        <view v-if="showEmpty" class="ai-empty">
          <text class="ai-empty-lead">随便问点什么，都会由这个网站背后的模型直接回答。</text>
          <text class="ai-empty-note">内容由 AI 生成，仅供参考。</text>
        </view>

        <template v-else>
          <view
            v-for="(message, index) in state.messages"
            :key="index"
            :class="['ai-message', message.role === 'user' ? 'ai-message-user' : 'ai-message-assistant']"
          >
            <text :class="['ai-role', message.role === 'user' ? 'ai-role-user' : 'ai-role-assistant']">
              {{ message.role === 'user' ? '你' : 'AI' }}
            </text>
            <view v-if="message.role === 'user'" class="ai-user-wrap">
              <view class="ai-user-bubble">
                <text class="ai-user-text" :user-select="true">{{ message.content }}</text>
              </view>
            </view>
            <view v-else class="ai-assistant-bubble">
              <text v-if="message.content.length === 0" class="ai-pending">···</text>
              <view v-else class="ai-markdown">
                <MarkdownView :markdown="message.content" :selectable="true" :compact="true" />
              </view>
            </view>
          </view>

          <view v-if="state.error !== null" class="ai-error">
            <text class="ai-error-text">{{ state.error }}</text>
          </view>
        </template>

        <view id="ai-bottom-a" class="ai-anchor"></view>
        <view id="ai-bottom-b" class="ai-anchor"></view>
      </view>
    </scroll-view>

    <view class="ai-composer">
      <view class="ai-rule"></view>
      <view class="ai-composer-row">
        <view :class="['ai-input-wrap', inputFocused ? 'ai-input-wrap-focused' : '']">
          <textarea
            class="ai-input"
            :value="draft"
            :maxlength="AI_MAX_MESSAGE_LENGTH"
            placeholder="说点什么…"
            placeholder-class="ai-input-placeholder"
            auto-height
            :show-confirm-bar="false"
            :adjust-position="true"
            :cursor-spacing="24"
            :confirm-hold="false"
            :focus="inputFocused"
            confirm-type="send"
            @focus="inputFocused = true"
            @blur="inputFocused = false"
            @input="onDraftInput"
            @confirm="onConfirm"
          />
        </view>
        <view
          v-if="state.streaming"
          class="ai-action ai-action-stop"
          hover-class="ai-tap-hover"
          aria-role="button"
          @tap="stopGenerating"
        >
          <text class="ai-action-text ai-action-text-stop">停止</text>
        </view>
        <view
          v-else
          :class="['ai-action', 'ai-action-send', canSend ? '' : 'ai-action-disabled']"
          :hover-class="canSend ? 'ai-tap-hover' : 'none'"
          aria-role="button"
          @tap="submitDraft"
        >
          <text class="ai-action-text ai-action-text-send">发送</text>
        </view>
      </view>
      <view class="ai-footer">
        <text class="ai-footer-text">内容由 AI 生成，仅供参考</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.chat-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--paper);
  color: var(--ink);
}

.chat-page.theme-light {
  --ai-bubble-bg: rgba(237, 232, 220, 0.55);
  --ai-bubble-border: rgba(213, 206, 190, 0.7);
  --ai-role: rgba(107, 102, 92, 0.75);
  --ai-kicker: rgba(107, 102, 92, 0.72);
  --ai-hint: rgba(107, 102, 92, 0.65);
  --ai-empty-note: rgba(107, 102, 92, 0.65);
  --ai-footer: rgba(107, 102, 92, 0.7);
  --ai-stop-border: rgba(26, 26, 26, 0.75);
}

.chat-page.theme-dark {
  --ai-bubble-bg: rgba(31, 32, 39, 0.55);
  --ai-bubble-border: rgba(52, 53, 61, 0.7);
  --ai-role: rgba(154, 148, 138, 0.75);
  --ai-kicker: rgba(154, 148, 138, 0.72);
  --ai-hint: rgba(154, 148, 138, 0.65);
  --ai-empty-note: rgba(154, 148, 138, 0.65);
  --ai-footer: rgba(154, 148, 138, 0.7);
  --ai-stop-border: rgba(233, 229, 218, 0.75);
}

.ai-tap-hover {
  opacity: 0.72;
}

.ai-rule {
  height: 2rpx;
  background-color: var(--rule);
}

/* 顶栏 */
.ai-nav {
  flex-shrink: 0;
  padding-top: var(--status-bar-height);
  background-color: var(--paper);
}

.ai-nav-inner {
  height: 112rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.ai-back {
  width: 92rpx;
  height: 112rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ai-back-glyph {
  position: relative;
  width: 40rpx;
  height: 40rpx;
}

.ai-back-glyph::before {
  content: '';
  position: absolute;
  left: 3rpx;
  top: 19rpx;
  width: 34rpx;
  height: 4rpx;
  border-radius: 2rpx;
  background-color: var(--ink);
}

.ai-back-glyph::after {
  content: '';
  position: absolute;
  left: 4rpx;
  top: 10rpx;
  width: 20rpx;
  height: 20rpx;
  border-left: 4rpx solid var(--ink);
  border-bottom: 4rpx solid var(--ink);
  transform: rotate(45deg);
}

.ai-nav-title {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  min-width: 0;
}

.ai-nav-kicker {
  font-family: -apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif;
  font-size: 20rpx;
  line-height: 1;
  letter-spacing: 2.8rpx;
  color: var(--ai-kicker);
  white-space: nowrap;
}

.ai-nav-heading {
  margin-left: 16rpx;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.3;
  color: var(--ink);
  white-space: nowrap;
}

.ai-nav-actions {
  flex: 1;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding-right: 8rpx;
}

.ai-clear {
  height: 112rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ai-clear-text {
  font-size: 25rpx;
  line-height: 1.2;
  color: var(--muted);
}

/* 消息区 */
.ai-scroll {
  flex: 1;
  height: 0;
  min-height: 0;
  width: 100%;
}

.ai-stream {
  box-sizing: border-box;
  width: 100%;
  padding: 28rpx;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.ai-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 24rpx;
}

.ai-empty-lead {
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

.ai-empty-note {
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--ai-empty-note);
  text-align: center;
}

.ai-message {
  width: 100%;
  display: flex;
  flex-direction: column;
}

.ai-message + .ai-message,
.ai-message + .ai-error {
  margin-top: 24rpx;
}

.ai-message-user {
  align-items: flex-end;
}

.ai-message-assistant {
  align-items: flex-start;
}

.ai-role {
  margin-bottom: 8rpx;
  font-family: -apple-system, 'PingFang SC', 'Helvetica Neue', sans-serif;
  font-size: 20rpx;
  line-height: 1.3;
  letter-spacing: 2.8rpx;
  color: var(--ai-role);
}

.ai-role-user {
  padding-right: 4rpx;
}

.ai-role-assistant {
  padding-left: 4rpx;
}

.ai-user-wrap {
  width: 100%;
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
}

.ai-user-bubble {
  max-width: 86%;
  padding: 16rpx 22rpx;
  border-radius: 4rpx;
  background-color: var(--ink);
}

.ai-user-text {
  font-size: 29rpx;
  line-height: 1.7;
  color: var(--paper);
  word-break: break-word;
}

.ai-assistant-bubble {
  width: 100%;
  padding: 18rpx 22rpx;
  border-radius: 4rpx;
  background-color: var(--ai-bubble-bg);
  border: 2rpx solid var(--ai-bubble-border);
}

.ai-pending {
  font-size: 29rpx;
  line-height: 1.7;
  letter-spacing: 4rpx;
  color: var(--muted);
}

.ai-markdown {
  width: 100%;
  min-width: 0;
}

.ai-error {
  padding: 8rpx 0;
  margin-top: 24rpx;
}

.ai-message + .ai-error {
  margin-top: 24rpx;
}

.ai-error-text {
  display: block;
  font-size: 25rpx;
  line-height: 1.6;
  color: var(--danger);
  text-align: center;
}

.ai-anchor {
  width: 100%;
  height: 1rpx;
  flex-shrink: 0;
}

/* 输入区 */
.ai-composer {
  flex-shrink: 0;
  background-color: var(--paper);
}

.ai-composer-row {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  padding: 20rpx 24rpx 0;
}

.ai-input-wrap {
  flex: 1;
  min-width: 0;
  padding: 22rpx 24rpx;
  background-color: var(--paper);
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
}

.ai-input-wrap-focused {
  border-color: var(--accent);
  box-shadow: inset 0 0 0 1rpx var(--accent);
}

.ai-input {
  width: 100%;
  min-height: 42rpx;
  max-height: 168rpx;
  padding: 0;
  margin: 0;
  font-family: 'STSong', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
  font-size: 29rpx;
  line-height: 42rpx;
  color: var(--ink);
  background-color: transparent;
}

.ai-input-placeholder {
  font-family: 'STSong', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
  font-size: 29rpx;
  color: var(--ai-hint);
}

.ai-action {
  flex-shrink: 0;
  min-width: 104rpx;
  min-height: 92rpx;
  margin-left: 16rpx;
  padding: 0 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4rpx;
  box-sizing: border-box;
}

.ai-action-send {
  background-color: var(--ink);
  border: 2rpx solid var(--ink);
}

.ai-action-stop {
  background-color: var(--paper);
  border: 2rpx solid var(--ai-stop-border);
}

.ai-action-disabled {
  opacity: 0.35;
}

.ai-action-text {
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.ai-action-text-send {
  color: var(--paper);
}

.ai-action-text-stop {
  color: var(--ink);
}

.ai-footer {
  padding: 12rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  text-align: center;
}

.ai-footer-text {
  font-size: 21rpx;
  line-height: 1.5;
  color: var(--ai-footer);
}
</style>
