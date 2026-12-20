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
  padding: 24rpx 2rpx;
}

.section-mark {
  width: 6rpx;
  height: 26rpx;
  flex-shrink: 0;
  background-color: var(--ink);
}

.section-name {
  margin-left: 15rpx;
  flex-shrink: 0;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 1rpx;
  color: var(--ink);
}

.section-rule {
  flex: 1;
  height: 2rpx;
  margin-left: 22rpx;
  background-color: var(--line);
}

.section-trailing {
  margin-left: 15rpx;
  flex-shrink: 0;
  padding: 8rpx 0;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}

.section-link-hover {
  opacity: 0.6;
}
</style>
