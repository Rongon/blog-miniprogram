<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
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
      <view class="page-heading">
        <text class="display-title serif">项目</text>
        <text class="display-subtitle">做过的、以及正在做的</text>
      </view>

      <SectionHeader :title="blogProject.title" />
      <view class="project-card card" hover-class="tap-hover" @tap="openProject">
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>
        <view class="project-stack">
          <text v-for="tech in blogProject.stack" :key="tech" class="stack-tag">{{ tech }}</text>
        </view>
        <text class="project-more">看细节 →</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.projects-page {
  padding: 45rpx 28rpx 64rpx;
}

.page-heading {
  padding: 0 4rpx;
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

.project-card {
  padding: 32rpx;
  margin-bottom: 24rpx;
}

.tap-hover {
  opacity: 0.86;
}

.project-meta {
  display: block;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--accent);
}

.project-desc {
  display: block;
  margin-top: 19rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--ink);
}

.project-stack {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 19rpx;
}

.stack-tag {
  margin-right: 11rpx;
  margin-bottom: 11rpx;
  padding: 6rpx 15rpx;
  border: 2rpx solid var(--line);
  border-radius: 6rpx;
  background-color: var(--surface-2);
  color: var(--ink-2);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1rpx;
}

.project-more {
  display: block;
  margin-top: 11rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--accent);
}
</style>
