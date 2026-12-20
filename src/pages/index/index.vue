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
      <!-- 首页：标题、题图与近作，版式与 Flutter 端一致 -->
      <view class="hero-card card">
        <view class="hero-head">
          <text class="hero-title serif">{{ site.heroTitle }}</text>
          <text class="hero-subtitle">{{ site.heroSubtitle }}</text>
        </view>
        <image class="hero-image" :src="site.heroImage" mode="aspectFill" />
        <text class="hero-caption">{{ site.heroCaption }}</text>
      </view>

      <SectionHeader title="最近写的" trailing="全部文章 →" @trailing="goArticles" />
      <ArticleCard v-for="post in recentPosts" :key="post.slug" :post="post" />

      <SectionHeader title="做过的项目" trailing="全部项目 →" @trailing="goProjects" />
      <view class="project-card card" hover-class="tap-hover" @tap="openProject">
        <text class="project-meta">{{ blogProject.meta }}</text>
        <text class="project-title serif">{{ blogProject.title }}</text>
        <text class="project-desc">{{ blogProject.description }}</text>
        <view class="project-stack">
          <text v-for="tech in blogProject.stack" :key="tech" class="stack-tag">{{ tech }}</text>
        </view>
        <text class="project-more">看细节 →</text>
      </view>

      <SectionHeader title="风景图片" />
      <view class="gallery-card card">
        <view class="gallery-grid">
          <view v-for="(photo, index) in gallery" :key="photo.src" class="gallery-cell" @tap="previewPhoto(index)">
            <image class="gallery-image" :src="photo.src" mode="aspectFill" lazy-load />
          </view>
        </view>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.home {
  padding: 28rpx 28rpx 52rpx;
}

.hero-card {
  overflow: hidden;
}

.hero-head {
  padding: 38rpx 34rpx 0;
}

.hero-title {
  display: block;
  font-size: 68rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.hero-subtitle {
  display: block;
  margin-top: 22rpx;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--muted);
}

.hero-image {
  display: block;
  width: 100%;
  height: 347rpx;
  margin-top: 36rpx;
  background-color: var(--surface-2);
}

.hero-caption {
  display: block;
  padding: 15rpx 34rpx 30rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}

.project-card {
  padding: 32rpx;
  margin-bottom: 4rpx;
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

.project-title {
  display: block;
  margin-top: 11rpx;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 15rpx;
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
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
  margin-top: 8rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--accent);
}

.gallery-card {
  padding: 14rpx;
}

.gallery-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
}

.gallery-cell {
  width: calc((100% - 24rpx) / 3);
  height: 212rpx;
  margin-bottom: 12rpx;
  overflow: hidden;
  border-radius: 14rpx;
  background-color: var(--surface-2);
}

.gallery-image {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
