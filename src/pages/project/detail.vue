<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
import AppNavBar from '@/components/AppNavBar.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import { blogProject } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();
const ready = ref(false);
const valid = ref(false);

function goProjects(): void {
  uni.switchTab({ url: '/pages/projects/projects' });
}

onLoad((options) => {
  const raw = options && typeof options.slug === 'string' ? options.slug : '';
  valid.value = raw === 'blog';
  ready.value = true;
});

onShow(() => {
  applyNativeTheme();
});

onShareAppMessage(() => ({
  title: valid.value ? `${blogProject.title} · Rongon` : '项目 · Rongon 博客',
  path: valid.value ? '/pages/project/detail?slug=blog' : '/pages/projects/projects',
}));
</script>

<template>
  <view :class="['page', themeClass]">
    <AppNavBar title="项目" />
    <view v-if="ready && valid" class="project-detail">
      <view class="detail-card hero-card">
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-title serif">{{ blogProject.title }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>
      </view>

      <view class="detail-card content-card">
        <text class="block-title">做了什么</text>
        <view class="bullets">
          <view v-for="item in blogProject.highlights" :key="item" class="bullet-row">
            <view class="bullet-mark"></view>
            <text class="bullet-text">{{ item }}</text>
          </view>
        </view>

        <text class="block-title stack-title">技术栈</text>
        <view class="tag-wrap">
          <text v-for="tech in blogProject.stack" :key="tech" class="tech-chip">{{ tech }}</text>
        </view>
      </view>

      <view class="detail-card note-card">
        <text class="detail-note">同一份内容的两个端：Web（Vue 3）与 uni-app。文章随小程序打包，离线也能读；登录与评论走同一套 Express + PostgreSQL 接口。</text>
      </view>
    </view>

    <view v-else-if="ready" class="missing-wrap">
      <view class="missing-card">
        <text class="missing-text">没有找到这个项目。</text>
        <button class="outlined-button missing-btn" hover-class="pressed" @tap="goProjects">项目</button>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" />
  </view>
</template>

<style scoped>
.project-detail {
  padding: 16rpx 32rpx 96rpx;
}

.detail-card {
  padding: 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.hero-card {
  margin-top: 0;
}

.project-meta {
  display: inline-block;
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
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 28rpx;
  font-size: 28rpx;
  line-height: 48rpx;
  color: var(--ink);
}

.content-card {
  margin-top: 28rpx;
}

.note-card {
  margin-top: 28rpx;
  padding: 32rpx;
}

.block-title {
  display: block;
  margin-bottom: 16rpx;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 48rpx;
  color: var(--ink);
}

.stack-title {
  margin-top: 36rpx;
  margin-bottom: 8rpx;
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
  font-size: 26rpx;
  line-height: 42rpx;
  color: var(--ink);
}

.tag-wrap {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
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

.detail-note {
  display: block;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--muted);
}

.missing-wrap {
  display: flex;
  justify-content: center;
  padding: 64rpx 32rpx 96rpx;
}

.missing-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 72rpx 36rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.missing-text {
  display: block;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

.missing-btn {
  margin-top: 32rpx;
}
</style>
