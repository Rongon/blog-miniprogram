<script setup lang="ts">
defineProps<{ title: string; trailing?: string }>();
const emit = defineEmits<{ (event: 'trailing'): void }>();
</script>

<template>
  <view class="section-header">
    <view class="section-mark"></view>
    <text class="section-name">{{ title }}</text>
    <view class="section-rule"></view>
    <text v-if="trailing" class="section-trailing" hover-class="section-link-hover" @tap="emit('trailing')">{{ trailing }}</text>
  </view>
</template>

<style scoped>
.section-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 24rpx 0;
}

.section-mark {
  width: 6rpx;
  height: 28rpx;
  flex-shrink: 0;
  background-color: var(--ink);
}

.section-name {
  margin-left: 16rpx;
  flex-shrink: 0;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 1rpx;
  color: var(--ink);
}

.section-rule {
  flex: 1;
  height: 2rpx;
  margin-left: 24rpx;
  background-color: var(--rule);
}

.section-trailing {
  margin-left: 16rpx;
  flex-shrink: 0;
  padding: 8rpx 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.section-link-hover {
  opacity: 0.6;
}
</style>
