<script setup lang="ts">
withDefaults(
  defineProps<{
    section?: string;
    compact?: boolean;
  }>(),
  { section: '', compact: false },
);
</script>

<template>
  <view :class="['masthead-wrap', compact ? 'masthead-compact' : '']">
    <view class="masthead">
      <view class="masthead-brand">
        <view class="brand-mark">R</view>
        <view class="brand-text">
          <text class="brand-name">Rongon 的博客</text>
          <text class="brand-sub">写代码，也记录风景</text>
        </view>
      </view>
      <text v-if="section" class="masthead-section">{{ section }}</text>
    </view>
    <view class="masthead-rule"></view>
  </view>
</template>

<style scoped>
.masthead-wrap {
  width: 100%;
}

.masthead-compact .masthead {
  padding-top: 18rpx;
  padding-bottom: 16rpx;
}

.masthead-section {
  font-size: 20rpx;
  line-height: 1.4;
  letter-spacing: 3rpx;
  color: var(--muted);
  text-transform: uppercase;
  flex-shrink: 0;
  padding-left: 16rpx;
}
</style>
