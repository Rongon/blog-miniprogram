<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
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
  uni.setNavigationBarTitle({ title: valid.value ? '项目' : '项目未找到', fail: () => undefined });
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
  <view :class="['page', 'page-stack', themeClass]">
    <view v-if="!ready" class="project-detail">
      <text class="loading-text">正在打开项目…</text>
    </view>

    <view v-else-if="!valid" class="project-detail">
      <view class="missing-card card">
        <text class="missing-title serif">没有找到这个项目</text>
        <text class="missing-desc">它可能被移动了，或者链接里的标识不完整。</text>
        <button class="btn missing-btn" hover-class="btn-hover" @tap="goProjects">返回项目列表</button>
      </view>
    </view>

    <view v-else class="project-detail">
      <view class="detail-card card">
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-title serif">{{ blogProject.title }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>

        <text class="block-title">做了什么</text>
        <view v-for="item in blogProject.highlights" :key="item" class="bullet-row">
          <view class="bullet-mark"></view>
          <text class="bullet-text">{{ item }}</text>
        </view>

        <text class="block-title stack-title">技术栈</text>
        <view class="stack-list">
          <text v-for="tech in blogProject.stack" :key="tech" class="stack-tag">{{ tech }}</text>
        </view>

        <view class="detail-rule"></view>
        <text class="detail-note">同一份内容的两个端：Web（Vue 3）与小程序（uni-app）。文章数据随小程序打包，离线也能读；登录与评论走同一套 Express + PostgreSQL 接口。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" />
  </view>
</template>

<style scoped>
.project-detail {
  padding: 45rpx 28rpx 72rpx;
}

.loading-text {
  display: block;
  text-align: center;
  padding-top: 120rpx;
  font-size: 23rpx;
  color: var(--muted);
}

.missing-card {
  padding: 44rpx 34rpx;
  display: flex;
  flex-direction: column;
}

.missing-title {
  font-size: 44rpx;
  font-weight: 700;
  color: var(--ink);
}

.missing-desc {
  margin-top: 14rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--muted);
}

.missing-btn {
  margin-top: 30rpx;
  align-self: flex-start;
}

.detail-card {
  padding: 38rpx 34rpx 36rpx;
}

.project-meta {
  display: block;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--accent);
}

.project-title {
  display: block;
  margin-top: 15rpx;
  font-size: 62rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 26rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--ink);
}

.block-title {
  display: block;
  margin-top: 38rpx;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
}

.bullet-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 19rpx;
}

.bullet-mark {
  flex-shrink: 0;
  width: 8rpx;
  height: 8rpx;
  margin: 14rpx 15rpx 0 0;
  background-color: var(--ink);
}

.bullet-text {
  flex: 1;
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
}

.stack-title {
  margin-top: 34rpx;
}

.stack-list {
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

.detail-rule {
  height: 2rpx;
  margin-top: 34rpx;
  background-color: var(--line);
}

.detail-note {
  display: block;
  margin-top: 22rpx;
  font-size: 23rpx;
  line-height: 1.7;
  color: var(--muted);
}
</style>
