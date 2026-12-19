<script setup lang="ts">
withDefaults(
  defineProps<{
    mode: 'loading' | 'empty' | 'error';
    title?: string;
    description?: string;
    actionText?: string;
  }>(),
  { title: '', description: '', actionText: '重新加载' },
);

const emit = defineEmits<{
  (event: 'retry'): void;
}>();
</script>

<template>
  <view :class="['state-box', `state-${mode}`]">
    <view v-if="mode === 'loading'" class="state-spinner"></view>
    <view v-else class="state-glyph">
      <text class="state-glyph-text">{{ mode === 'error' ? '!' : '…' }}</text>
    </view>
    <text class="state-title">{{ title || (mode === 'loading' ? '正在加载…' : mode === 'error' ? '加载遇到问题' : '这里暂时是空的') }}</text>
    <text v-if="description" class="state-desc">{{ description }}</text>
    <button
      v-if="mode === 'error'"
      class="btn btn-soft btn-small state-btn"
      hover-class="btn-hover"
      @tap="emit('retry')"
    >{{ actionText }}</button>
  </view>
</template>

<style scoped>
.state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 36rpx;
  text-align: center;
}

.state-glyph {
  width: 92rpx;
  height: 92rpx;
  border-radius: 30rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24rpx;
  background-color: var(--surface-2);
  border: 2rpx solid var(--line-soft);
}

.state-error .state-glyph {
  background-color: var(--danger-soft);
}

.state-glyph-text {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 46rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--muted);
}

.state-error .state-glyph-text {
  color: var(--danger);
}

.state-spinner {
  width: 64rpx;
  height: 64rpx;
  margin-bottom: 28rpx;
  border-radius: 50%;
  border: 6rpx solid var(--line-soft);
  border-top-color: var(--accent);
  animation: state-spin 0.9s linear infinite;
}

@keyframes state-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.state-title {
  color: var(--ink);
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.6;
}

.state-desc {
  margin-top: 10rpx;
  max-width: 560rpx;
  color: var(--muted);
  font-size: 25rpx;
  line-height: 1.75;
}

.state-btn {
  margin-top: 28rpx;
}
</style>
