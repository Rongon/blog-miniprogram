<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
import { aboutSections, aboutSubtitle } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

onShow(() => {
  applyNativeTheme();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="about-page">
      <text class="page-title serif">关于</text>
      <text class="page-subtitle">{{ aboutSubtitle }}</text>

      <view v-for="section in aboutSections" :key="section.title" class="about-section">
        <SectionHeader :title="section.title" />
        <text v-for="paragraph in section.paragraphs" :key="paragraph" class="about-paragraph">{{ paragraph }}</text>
        <view v-for="bullet in section.bullets || []" :key="bullet" class="bullet-row">
          <view class="bullet-mark"></view>
          <text class="bullet-text">{{ bullet }}</text>
        </view>
      </view>

      <view class="rule foot-rule"></view>
      <text class="foot-label">联系方式与简历不上线，需要时我可以直接发。</text>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.about-page {
  padding: 48rpx 40rpx 80rpx;
}

.page-title {
  display: block;
  font-size: 60rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.page-subtitle {
  display: block;
  margin-top: 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.about-paragraph {
  display: block;
  margin-bottom: 20rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--ink);
}

.bullet-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 14rpx;
}

.bullet-mark {
  flex-shrink: 0;
  width: 8rpx;
  height: 8rpx;
  margin: 19rpx 16rpx 0 0;
  background-color: var(--muted);
}

.bullet-text {
  flex: 1;
  font-size: 28rpx;
  line-height: 1.6;
  color: var(--ink);
}

.foot-rule {
  margin-top: 24rpx;
}

.foot-label {
  display: block;
  margin-top: 24rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}
</style>
