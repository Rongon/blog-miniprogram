<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import ArticleCard from '@/components/ArticleCard.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import SectionHeader from '@/components/SectionHeader.vue';
import { posts } from '@/data/posts.generated';
import { blogProject, site } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();
const recentPosts = computed(() => posts.slice(0, 8));
const gallery = computed(() => site.gallery);

function goTab(url: string): void {
  uni.switchTab({
    url,
    fail: () => {
      uni.showToast({ title: '页面暂时无法打开，请重试', icon: 'none' });
    },
  });
}

function goArticles(): void {
  goTab('/pages/articles/articles');
}

function goProjects(): void {
  goTab('/pages/projects/projects');
}

function openProject(): void {
  uni.navigateTo({
    url: '/pages/project/detail?slug=blog',
    fail: () => {
      uni.showToast({ title: '项目打开失败，请重试', icon: 'none' });
    },
  });
}

function previewPhoto(index: number): void {
  const urls = gallery.value.map((photo) => photo.src);
  uni.previewImage({
    urls,
    current: urls[index],
    fail: () => {
      uni.showToast({ title: '图片预览失败，请稍后重试', icon: 'none' });
    },
  });
}

onShow(() => {
  applyNativeTheme();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="home">
      <view class="hero">
        <view class="hero-text">
          <text class="hero-title serif">{{ site.heroTitle }}</text>
          <text class="hero-subtitle">{{ site.heroSubtitle }}</text>
        </view>
        <view class="hero-media">
          <image class="hero-image" :src="site.heroImage" mode="aspectFill" />
        </view>
        <text class="hero-caption">{{ site.heroCaption }}</text>
      </view>

      <view class="recent-section">
        <SectionHeader title="最近写的" trailing="全部文章 →" @trailing="goArticles" />
        <view class="article-list">
          <ArticleCard v-for="post in recentPosts" :key="post.slug" :post="post" />
        </view>
      </view>

      <view class="section-gap">
        <SectionHeader title="做过的项目" trailing="全部项目 →" @trailing="goProjects" />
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

      <view class="section-gap">
        <SectionHeader title="风景图片" />
        <view class="gallery-card">
          <view class="gallery-grid">
            <view v-for="(photo, index) in gallery" :key="photo.src" class="gallery-cell" @tap="previewPhoto(index)">
              <image class="gallery-image" :src="photo.src" mode="aspectFill" lazy-load />
            </view>
          </view>
        </view>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.home {
  padding: 28rpx 32rpx 80rpx;
}

.hero {
  padding-bottom: 4rpx;
  overflow: hidden;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.hero-text {
  padding: 44rpx 40rpx 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.hero-title {
  display: block;
  font-size: 72rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.hero-subtitle {
  display: block;
  margin-top: 24rpx;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
}

.hero-media {
  position: relative;
  margin: 32rpx 28rpx 0;
  aspect-ratio: 1.9;
  overflow: hidden;
  border-radius: 32rpx;
  background-color: var(--paper-alt);
}

.hero-image {
  display: block;
  width: 100%;
  height: 100%;
}

.hero-caption {
  display: block;
  padding: 20rpx 40rpx 28rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.recent-section {
  margin-top: 44rpx;
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
  margin-top: 12rpx;
}

.section-gap {
  margin-top: 44rpx;
}

.project {
  margin-top: 20rpx;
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
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--tag-bg);
  color: var(--tag-ink);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 0.6rpx;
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
  margin-top: 16rpx;
  font-size: 28rpx;
  line-height: 46rpx;
  color: var(--muted);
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

.gallery-card {
  margin-top: 12rpx;
  padding: 24rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.gallery-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
}

.gallery-cell {
  width: calc((100% - 32rpx) / 3);
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: 28rpx;
  background-color: var(--paper-alt);
}

.gallery-image {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
