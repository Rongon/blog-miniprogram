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
        <text class="hero-title serif">{{ site.heroTitle }}</text>
        <text class="hero-subtitle">{{ site.heroSubtitle }}</text>
      </view>
      <image class="hero-image" :src="site.heroImage" mode="aspectFill" />
      <text class="hero-caption">{{ site.heroCaption }}</text>

      <view class="section-pad recent-section">
        <SectionHeader title="最近写的" trailing="全部文章 →" @trailing="goArticles" />
      </view>
      <view v-for="(post, index) in recentPosts" :key="post.slug" class="row-pad">
        <ArticleCard :post="post" />
        <view v-if="index < recentPosts.length - 1" class="rule"></view>
      </view>

      <view class="section-gap section-pad">
        <SectionHeader title="做过的项目" trailing="全部项目 →" @trailing="goProjects" />
      </view>
      <view class="row-pad">
        <view class="project" hover-class="pressed" @tap="openProject">
          <text class="label accent-text">{{ blogProject.meta }}</text>
          <text class="project-title serif">{{ blogProject.title }}</text>
          <text class="project-desc">{{ blogProject.description }}</text>
          <view class="tag-wrap">
            <text v-for="tech in blogProject.stack" :key="tech" class="rect-tag">{{ tech }}</text>
          </view>
          <text class="label accent-text project-more">看细节 →</text>
        </view>
      </view>

      <view class="section-gap-l section-pad">
        <SectionHeader title="风景图片" />
      </view>
      <view class="row-pad gallery-grid">
        <view v-for="(photo, index) in gallery" :key="photo.src" class="gallery-cell" @tap="previewPhoto(index)">
          <image class="gallery-image" :src="photo.src" mode="aspectFill" lazy-load />
        </view>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.home {
  padding-bottom: 40rpx;
}

.hero {
  padding: 56rpx 40rpx 0;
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

.hero-image {
  display: block;
  width: 100%;
  height: 375rpx;
  margin-top: 40rpx;
  background-color: var(--paper-alt);
}

.hero-caption {
  display: block;
  padding: 16rpx 40rpx 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.row-pad {
  padding-left: 40rpx;
  padding-right: 40rpx;
}

.section-pad {
  padding-left: 40rpx;
  padding-right: 40rpx;
}

.recent-section {
  margin-top: 16rpx;
}

.section-gap {
  margin-top: 32rpx;
}

.section-gap-l {
  margin-top: 48rpx;
}

.label {
  display: block;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 2.4rpx;
}

.accent-text {
  color: var(--accent);
}

.project {
  padding: 32rpx 0;
  border-top: 2rpx solid var(--rule);
}

.project-title {
  display: block;
  margin-top: 12rpx;
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.project-desc {
  display: block;
  margin-top: 16rpx;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--muted);
}

.tag-wrap {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  column-gap: 12rpx;
  row-gap: 12rpx;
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
  margin-top: 20rpx;
}

.gallery-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 12rpx;
}

.gallery-cell {
  width: calc((100% - 24rpx) / 3);
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background-color: var(--paper-alt);
}

.gallery-image {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
