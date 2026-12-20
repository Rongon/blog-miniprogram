<script setup lang="ts">
defineProps<{ title: string; trailing?: string }>();
const emit = defineEmits<{ (event: 'trailing'): void }>();
</script>

<template>
  <view class="section-header">
    <view class="section-mark"></view>
    <text class="section-name">{{ title }}</text>
    <text v-if="trailing" class="section-trailing" hover-class="section-link-hover" @tap="emit('trailing')">{{ trailing }}</text>
  </view>
</template>

<style scoped>
.section-header {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 16rpx 0;
}

.section-mark {
  width: 8rpx;
  height: 36rpx;
  margin-right: 20rpx;
  flex-shrink: 0;
  border-radius: 4rpx;
  background-color: var(--accent-warm);
}

.section-name {
  flex-shrink: 0;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 48rpx;
  letter-spacing: 0.4rpx;
  color: var(--ink);
}

.section-trailing {
  margin-left: auto;
  padding-left: 20rpx;
  flex-shrink: 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--accent-warm);
}

.section-link-hover {
  opacity: 0.7;
}
</style>
