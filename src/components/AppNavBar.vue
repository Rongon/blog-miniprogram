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
      <view class="app-nav-leading" hover-class="pressed" aria-role="button" aria-label="返回" @tap="goBack">
        <view class="app-nav-back"></view>
      </view>
      <text class="app-nav-title">{{ props.title }}</text>
    </view>
    <view class="app-nav-rule"></view>
  </view>
</template>

<style scoped>
.app-nav {
  flex-shrink: 0;
  background-color: var(--paper);
}
.app-nav-bar {
  height: 112rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
}
.app-nav-leading {
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.app-nav-back {
  width: 32rpx;
  height: 32rpx;
  border-left: 3rpx solid var(--ink);
  border-bottom: 3rpx solid var(--ink);
  transform: rotate(45deg);
}
.app-nav-title {
  margin-left: 0;
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 2.4rpx;
  line-height: 1.45;
  color: var(--muted);
}
.app-nav-rule {
  height: 2rpx;
  background-color: var(--rule);
}
</style>
