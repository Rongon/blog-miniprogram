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

      <view class="foot-card">
        <text class="foot-label">联系方式与简历不上线，需要时我可以直接发。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.about-page {
  padding: 40rpx 32rpx 80rpx;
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
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.about-section {
  margin-top: 28rpx;
  padding: 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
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
  margin-bottom: 16rpx;
}

.bullet-mark {
  flex-shrink: 0;
  width: 10rpx;
  height: 10rpx;
  margin: 18rpx 20rpx 0 0;
  border-radius: 6rpx;
  background-color: var(--accent-warm);
}

.bullet-text {
  flex: 1;
  font-size: 28rpx;
  line-height: 46rpx;
  color: var(--ink);
}

.foot-card {
  margin-top: 28rpx;
  padding: 32rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.foot-label {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 38rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}
</style>
