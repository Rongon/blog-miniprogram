<script setup lang="ts">
import { ref } from 'vue';

const props = defineProps<{ title: string }>();
const statusBarHeight = ref(uni.getSystemInfoSync().statusBarHeight || 0);

function goBack(): void {
  if (getCurrentPages().length > 1) {
    uni.navigateBack({ delta: 1 });
  } else {
    uni.switchTab({ url: '/pages/index/index' });
  }
}
</script>

<template>
  <view class="app-nav" :style="{ paddingTop: statusBarHeight + 'px' }">
    <view class="app-nav-bar">
      <view class="app-nav-leading" hover-class="app-nav-pressed" aria-role="button" aria-label="返回" @tap="goBack">
        <view class="app-nav-back"></view>
      </view>
      <text class="app-nav-title">{{ props.title }}</text>
    </view>
  </view>
</template>

<style scoped>
.app-nav {
  flex-shrink: 0;
  background-color: var(--paper);
}

.app-nav-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-height: 128rpx;
  padding: 20rpx 28rpx;
}

.app-nav-leading {
  width: 88rpx;
  height: 88rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--card-border);
  border-radius: 50%;
  background-color: var(--card);
}

.app-nav-pressed {
  opacity: 0.72;
}

.app-nav-back {
  width: 28rpx;
  height: 28rpx;
  margin-left: 8rpx;
  border-left: 3rpx solid var(--ink);
  border-bottom: 3rpx solid var(--ink);
  transform: rotate(45deg);
}

.app-nav-title {
  margin-left: 20rpx;
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 2.4rpx;
  line-height: 32rpx;
  color: var(--muted);
}
</style>
