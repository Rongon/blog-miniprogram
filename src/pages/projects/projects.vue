<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import { blogProject } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

function openProject(): void {
  uni.navigateTo({
    url: '/pages/project/detail?slug=blog',
    fail: () => {
      uni.showToast({ title: '项目打开失败，请重试', icon: 'none' });
    },
  });
}

onShow(() => {
  applyNativeTheme();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="projects-page">
      <text class="page-title serif">项目</text>
      <text class="page-subtitle">做过的、以及正在做的</text>

      <view class="project" hover-class="card-pressed" @tap="openProject">
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-title serif">{{ blogProject.title }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>
        <view class="tag-wrap">
          <text v-for="tech in blogProject.stack" :key="tech" class="tech-chip">{{ tech }}</text>
        </view>
        <text class="project-more">看细节 →</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.projects-page {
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

.project {
  margin-top: 36rpx;
  padding: 40rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.card-pressed {
  opacity: 0.82;
}

.project-meta {
  display: inline-block;
  align-self: flex-start;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--tag-bg);
  color: var(--tag-ink);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
}

.project-title {
  display: block;
  margin-top: 20rpx;
  font-size: 44rpx;
  font-weight: 700;
  line-height: 55rpx;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 20rpx;
  font-size: 28rpx;
  line-height: 48rpx;
  color: var(--ink);
}

.tag-wrap {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
  margin-top: 24rpx;
}

.tech-chip {
  display: inline-block;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--tag-bg);
  color: var(--tag-ink);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
}

.project-more {
  display: block;
  margin-top: 28rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--accent-warm);
}
</style>
