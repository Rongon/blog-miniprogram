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
      <text class="page-title serif">项目</text>
      <text class="page-subtitle">做过的、以及正在做的</text>

      <view class="project" hover-class="pressed" @tap="openProject">
        <SectionHeader :title="blogProject.title" />
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>
        <view class="tag-wrap">
          <text v-for="tech in blogProject.stack" :key="tech" class="rect-tag">{{ tech }}</text>
        </view>
        <text class="project-more">看细节 →</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.projects-page {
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

.project {
  margin-top: 16rpx;
}

.project-meta {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--accent);
}

.project-desc {
  display: block;
  margin-top: 20rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--ink);
}

.tag-wrap {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
}

.rect-tag {
  display: inline-block;
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--rule);
  border-radius: 0;
  background-color: var(--paper-alt);
  color: var(--muted);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
}

.project-more {
  display: block;
  margin-top: 24rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--accent);
}
</style>
