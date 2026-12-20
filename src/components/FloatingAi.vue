<script setup lang="ts">
import { ref } from 'vue';

/** 全局 AI 助手悬浮入口，与 Flutter shell.dart 的 ai_assistant_button.dart 对齐。 */
const props = withDefaults(defineProps<{ tab?: boolean }>(), { tab: false });
const opening = ref(false);

function openChat(): void {
  if (opening.value) return;
  opening.value = true;
  uni.navigateTo({
    url: '/pages/ai/chat',
    fail: () => {
      uni.showToast({ title: 'AI 助手暂时无法打开，请稍后重试', icon: 'none' });
    },
    complete: () => {
      opening.value = false;
    },
  });
}
</script>

<template>
  <button
    :class="['ai-fab', props.tab ? 'ai-fab-tab' : '']"
    hover-class="ai-fab-pressed"
    :hover-start-time="0"
    :hover-stay-time="120"
    aria-label="打开 AI 助手"
    @tap="openChat"
  >
    <text class="ai-fab-text">AI</text>
  </button>
</template>

<style scoped>
.ai-fab {
  position: fixed;
  right: 32rpx;
  bottom: calc(32rpx + env(safe-area-inset-bottom));
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 92rpx;
  height: 92rpx;
  min-width: 92rpx;
  margin: 0;
  padding: 0;
  border: 2rpx solid var(--ink);
  border-radius: 50%;
  background-color: var(--paper);
  color: var(--ink);
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.25);
  line-height: 1;
  overflow: visible;
}

.ai-fab-tab {
  bottom: 32rpx;
}

.ai-fab::after {
  border: none;
}

.ai-fab-text {
  display: block;
  font-family: 'STSong', 'Songti SC', 'SimSun', serif;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.6rpx;
  color: inherit;
}

.ai-fab-pressed {
  opacity: 0.9;
}

@media (prefers-reduced-motion: reduce) {
  .ai-fab-pressed {
    opacity: 0.9;
  }
}
</style>
