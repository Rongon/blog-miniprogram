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
      <view class="page-heading">
        <text class="display-title serif">关于</text>
        <text class="display-subtitle">{{ aboutSubtitle }}</text>
      </view>

      <view v-for="section in aboutSections" :key="section.title" class="about-card card">
        <SectionHeader :title="section.title" />
        <view class="about-content">
          <text v-for="paragraph in section.paragraphs" :key="paragraph" class="about-paragraph">{{ paragraph }}</text>
          <view v-for="bullet in section.bullets || []" :key="bullet" class="bullet-row">
            <view class="bullet-mark"></view>
            <text class="bullet-text">{{ bullet }}</text>
          </view>
        </view>
      </view>

      <view class="about-foot">
        <view class="foot-rule"></view>
        <text class="foot-label">联系方式与简历不上线，需要时我可以直接发。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.about-page {
  padding: 45rpx 28rpx 64rpx;
}

.page-heading {
  padding: 0 4rpx 8rpx;
}

.display-title {
  display: block;
  font-size: 56rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.display-subtitle {
  display: block;
  margin-top: 11rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}

.about-card {
  margin-top: 24rpx;
  padding: 4rpx 32rpx 30rpx;
}

.about-content {
  display: flex;
  flex-direction: column;
}

.about-paragraph {
  display: block;
  margin-bottom: 18rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--ink);
}

.about-paragraph:last-child {
  margin-bottom: 0;
}

.bullet-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 14rpx;
}

.bullet-row:last-child {
  margin-bottom: 0;
}

.bullet-mark {
  flex-shrink: 0;
  width: 8rpx;
  height: 8rpx;
  margin: 16rpx 15rpx 0 0;
  background-color: var(--muted);
}

.bullet-text {
  flex: 1;
  font-size: 26rpx;
  line-height: 1.6;
  color: var(--ink);
}

.about-foot {
  padding: 34rpx 4rpx 0;
}

.foot-rule {
  height: 2rpx;
  background-color: var(--line);
}

.foot-label {
  display: block;
  margin-top: 22rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}
</style>
