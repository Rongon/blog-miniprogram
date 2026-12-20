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
      <text class="project-meta">{{ blogProject.meta }}</text>
      <text class="project-title serif">{{ blogProject.title }}</text>
      <text class="project-desc">{{ blogProject.description }}</text>

      <text class="block-title">做了什么</text>
      <view class="bullets">
        <view v-for="item in blogProject.highlights" :key="item" class="bullet-row">
          <view class="bullet-mark"></view>
          <text class="bullet-text">{{ item }}</text>
        </view>
      </view>

      <text class="block-title stack-title">技术栈</text>
      <view class="tag-wrap">
        <text v-for="tech in blogProject.stack" :key="tech" class="rect-tag">{{ tech }}</text>
      </view>

      <view class="rule detail-rule"></view>
      <text class="detail-note">同一份内容的两个端：Web（Vue 3）与 uni-app。文章随小程序打包，离线也能读；登录与评论走同一套 Express + PostgreSQL 接口。</text>
    </view>

    <view v-else-if="ready" class="project-detail">
      <text class="detail-note">没有找到这个项目。</text>
      <button class="outlined-button missing-btn" hover-class="pressed" @tap="goProjects">项目</button>
    </view>
    <FloatingAi id="global-ai-fab" />
  </view>
</template>

<style scoped>
.project-detail {
  padding: 48rpx 40rpx 96rpx;
}

.project-meta {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--accent);
}

.project-title {
  display: block;
  margin-top: 16rpx;
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 28rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--ink);
}

.block-title {
  display: block;
  margin-top: 40rpx;
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.stack-title {
  margin-top: 36rpx;
}

.bullet-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding-bottom: 16rpx;
}

.bullets {
  margin-top: 20rpx;
}

.bullet-mark {
  flex-shrink: 0;
  width: 8rpx;
  height: 8rpx;
  margin: 16rpx 16rpx 0 0;
  background-color: var(--ink);
}

.bullet-text {
  flex: 1;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--muted);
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
  line-height: 1.45;
  letter-spacing: 2.4rpx;
}

.detail-rule {
  margin-top: 48rpx;
}

.detail-note {
  display: block;
  margin-top: 24rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--muted);
}

.missing-btn {
  margin-top: 24rpx;
}
</style>
