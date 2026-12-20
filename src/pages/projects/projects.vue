<script setup lang="ts">
import { onShow } from '@dcloudio/uni-app';
import AppMasthead from '@/components/AppMasthead.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import StateNotice from '@/components/StateNotice.vue';
import { projects } from '@/data/projects';
import type { Project } from '@/data/types';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

function openProject(project: Project): void {
  uni.navigateTo({
    url: `/pages/project/detail?slug=${encodeURIComponent(project.slug)}`,
    fail: () => {
      uni.showToast({ title: '项目详情打开失败，请稍后重试', icon: 'none' });
    },
  });
}

function copyLink(url: string): void {
  uni.setClipboardData({
    data: url,
    success: () => {
      uni.showToast({ title: '链接已复制，可在浏览器打开', icon: 'none', duration: 2200 });
    },
    fail: () => {
      uni.showToast({ title: '复制失败，请稍后重试', icon: 'none' });
    },
  });
}

function goArticles(): void {
  uni.switchTab({ url: '/pages/articles/articles' });
}

onShow(() => {
  applyNativeTheme();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="shell">
      <AppMasthead section="项目 · PROJECTS" />
    </view>

    <view class="shell">
      <view class="list-head">
        <text class="eyebrow">选一个题目，把它做完</text>
        <text class="page-title serif">做过的东西，<br />都摊开来讲。</text>
        <text class="page-lead">这里放已经落地的项目：解决什么问题、做了哪些取舍、哪里还不够好。还没有做完的想法，不急着摆上来。</text>
      </view>

      <StateNotice v-if="!projects.length" mode="empty" title="项目正在整理中" description="已经完成的项目会陆续放到这里，先去读读文章吧。" />
      <view v-else>
        <view
          v-for="(project, index) in projects"
          :key="project.slug"
          class="project-card"
          hover-class="project-card-hover"
          @tap="openProject(project)"
        >
          <view class="project-media">
            <image class="project-cover" :src="project.thumb" mode="aspectFill" lazy-load />
            <view class="project-index"><text class="project-index-text serif">{{ index + 1 < 10 ? '0' + (index + 1) : index + 1 }}</text></view>
            <view class="project-badge"><text class="project-badge-text">独立开发</text></view>
          </view>
          <view class="project-body">
            <text class="eyebrow">{{ project.period }}</text>
            <text class="project-title serif">{{ project.name }}</text>
            <text class="project-tagline">{{ project.tagline }}</text>
            <text class="project-summary">{{ project.summary }}</text>

            <view class="project-highlights">
              <view v-for="(item, i) in project.highlights" :key="i" class="highlight-row">
                <text class="highlight-dot">✦</text>
                <text class="highlight-text">{{ item }}</text>
              </view>
            </view>

            <view class="project-stack">
              <text v-for="item in project.stack" :key="item" class="stack-chip">{{ item }}</text>
            </view>

            <view class="project-foot">
              <view class="project-more">
                <text class="project-more-text">查看项目详情</text>
                <text class="project-more-arrow">→</text>
              </view>
              <view class="project-link" @tap.stop="copyLink(project.links[0] ? project.links[0].url : '')">
                <text class="project-link-text">复制 GitHub 链接</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view class="note-card">
        <view class="note-mark"><text class="note-mark-text">“</text></view>
        <view class="note-copy">
          <text class="note-title serif">先把已经做完的写清楚</text>
          <text class="note-text">比把想法都挂出来更重要。更多实验还在路上，整理好之后会继续更新。</text>
        </view>
      </view>

      <view class="more-card">
        <view class="more-copy">
          <text class="eyebrow">过程都在文章里</text>
          <text class="more-title serif">项目背后的取舍与数字</text>
          <text class="more-text">为什么要这样做、当时怎么验证、哪些地方还没做好，都写在文章里。</text>
        </view>
        <button class="btn btn-soft btn-small more-btn" hover-class="btn-hover" @tap="goArticles">去读文章</button>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.list-head {
  padding: 8rpx 0 34rpx;
}

.list-head .page-title {
  display: block;
  margin-top: 16rpx;
}

.list-head .page-lead {
  display: block;
  margin-top: 18rpx;
}

.project-card {
  margin-bottom: 32rpx;
  overflow: hidden;
  border-radius: 34rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow);
}

.project-card-hover {
  opacity: 0.9;
}

.project-media {
  position: relative;
  width: 100%;
  height: 360rpx;
  background-color: #1b1d22;
}

.project-cover {
  display: block;
  width: 100%;
  height: 360rpx;
}

.project-index {
  position: absolute;
  left: 24rpx;
  top: 24rpx;
  width: 76rpx;
  height: 76rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 24rpx;
  background-color: rgba(15, 18, 23, 0.55);
  border: 1rpx solid rgba(255, 248, 235, 0.3);
}

.project-index-text {
  color: #fff7e9;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1;
}

.project-badge {
  position: absolute;
  right: 24rpx;
  bottom: 24rpx;
  padding: 8rpx 22rpx;
  border-radius: 999rpx;
  background-color: rgba(251, 245, 234, 0.92);
}

.project-badge-text {
  color: #223140;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.5;
}

.project-body {
  padding: 30rpx 30rpx 28rpx;
}

.project-title {
  display: block;
  margin-top: 10rpx;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.45;
  color: var(--ink);
}

.project-tagline {
  display: block;
  margin-top: 12rpx;
  font-size: 30rpx;
  font-weight: 600;
  line-height: 1.65;
  color: var(--accent);
}

.project-summary {
  display: block;
  margin-top: 14rpx;
  font-size: 28rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.project-highlights {
  margin-top: 24rpx;
  padding: 22rpx 24rpx;
  border-radius: 22rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
}

.highlight-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 12rpx;
}

.highlight-row:last-child {
  margin-bottom: 0;
}

.highlight-dot {
  flex-shrink: 0;
  width: 32rpx;
  font-size: 22rpx;
  line-height: 1.8;
  color: var(--warm);
}

.highlight-text {
  flex: 1;
  min-width: 0;
  font-size: 26rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.project-stack {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 22rpx;
}

.stack-chip {
  margin-right: 12rpx;
  margin-bottom: 12rpx;
  padding: 6rpx 18rpx;
  border-radius: 12rpx;
  font-size: 23rpx;
  line-height: 1.5;
  color: var(--accent);
  background-color: var(--accent-soft);
}

.project-foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 14rpx;
  padding-top: 22rpx;
  border-top: 2rpx solid var(--line-soft);
}

.project-more {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.project-more-text {
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink);
}

.project-more-arrow {
  margin-left: 10rpx;
  font-size: 30rpx;
  line-height: 1.6;
  color: var(--warm);
}

.project-link {
  padding: 10rpx 0 10rpx 20rpx;
}

.project-link-text {
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
  text-decoration: underline;
}

.note-card {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 8rpx;
  padding: 30rpx 28rpx;
  border-radius: 28rpx;
  background-color: var(--warm-soft);
}

.note-mark {
  flex-shrink: 0;
  margin-right: 16rpx;
}

.note-mark-text {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 68rpx;
  font-weight: 700;
  line-height: 0.9;
  color: var(--warm);
}

.note-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.note-title {
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.55;
  color: var(--ink);
}

.note-text {
  margin-top: 8rpx;
  font-size: 26rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.more-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin-top: 28rpx;
  padding: 32rpx 30rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
}

.more-title {
  display: block;
  margin-top: 10rpx;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.more-text {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.more-btn {
  margin-top: 22rpx;
  align-self: flex-start;
}
</style>
