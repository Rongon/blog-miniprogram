<script setup lang="ts">
import { ref } from 'vue';

/**
 * 全局 AI 助手悬浮入口。
 * 显式挂载在除问答页外的每个页面，避免依赖页面栈或原生 tabBar 的层级。
 * 默认按普通页面留底部安全间距；在带原生 tabBar 的页面传 tab。
 */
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
  <view class="ai-fab-layer">
    <!-- 固定按钮不占文档流，预留底部空白，滚到页尾时最后一块内容不会被它盖住。 -->
    <view class="ai-fab-spacer" aria-hidden="true"></view>
    <button
      :class="['ai-fab', props.tab ? 'ai-fab-tab' : '']"
      hover-class="ai-fab-pressed"
      :hover-start-time="0"
      :hover-stay-time="120"
      aria-label="打开 AI 助手"
      @tap="openChat"
    >
      <text class="ai-fab-text serif">AI</text>
    </button>
  </view>
</template>

<style scoped>
.ai-fab-spacer {
  height: 164rpx;
}

.ai-fab {
  position: fixed;
  right: 30rpx;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 108rpx;
  height: 108rpx;
  min-width: 108rpx;
  margin: 0;
  padding: 0;
  border: 2rpx solid rgba(255, 249, 239, 0.2);
  border-radius: 50%;
  background-color: #20242b;
  color: #fbf5ea;
  box-shadow:
    0 0 0 6rpx rgba(251, 245, 234, 0.07),
    0 18rpx 38rpx rgba(19, 17, 14, 0.28),
    inset 0 2rpx 2rpx rgba(255, 249, 239, 0.12);
  line-height: 1;
  overflow: visible;
}

/* 原生 tabBar 已在页面视口之外，这里只留一小段舒适间距，不再重复加底部安全区。 */
.ai-fab-tab {
  bottom: 34rpx;
}

.ai-fab::after {
  border: none;
}

.ai-fab-text {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 2rpx;
  color: inherit;
}

.ai-fab-pressed {
  opacity: 0.9;
  transform: scale(0.94);
}

@media (prefers-reduced-motion: reduce) {
  .ai-fab-pressed {
    transform: none;
  }
}
</style>
