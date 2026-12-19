<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppMasthead from '@/components/AppMasthead.vue';
import ArticleCard from '@/components/ArticleCard.vue';
import { posts } from '@/data/posts.generated';
import { projects } from '@/data/projects';
import { site } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

const featuredPost = computed(() => posts[0]);
const moreRecent = computed(() => posts.slice(1, 3));
const homePhotos = computed(() => site.gallery.slice(0, 5));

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

function goAbout(): void {
  goTab('/pages/about/about');
}

function goAi(): void {
  uni.navigateTo({
    url: '/pages/ai/chat',
    fail: () => {
      uni.showToast({ title: 'AI 助手暂时无法打开，请重试', icon: 'none' });
    },
  });
}

function previewPhoto(index: number): void {
  const urls = homePhotos.value.map((photo) => photo.src);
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
    <view class="shell">
      <AppMasthead section="首页 · HOME" />
    </view>

    <!-- 主视觉：真实题图 + 站点定位 -->
    <view class="shell">
      <view class="hero-card">
        <image class="hero-image" :src="site.heroImage" mode="aspectFill" />
        <view class="hero-shade"></view>
        <view class="hero-caption">
          <text class="hero-caption-text">{{ site.heroCaption }}</text>
        </view>
        <view class="hero-content">
          <text class="hero-eyebrow"> {{ site.name }} · {{ site.positioning }}</text>
          <text class="hero-title serif">把代码写好，</text>
          <text class="hero-title serif">把路上的风景记下来。</text>
          <text class="hero-desc">这里记录前端性能、TypeScript 与工程化实践，也收藏旅行途中的照片和偶尔的思考。</text>
          <view class="hero-actions">
            <button class="btn hero-btn-primary" hover-class="btn-hover" @tap="goArticles">开始阅读</button>
            <button class="btn hero-btn-ghost" hover-class="btn-hover" @tap="goAi">问 AI 助手</button>
          </view>
        </view>
      </view>

      <view class="hero-stats">
        <view class="stat-item">
          <text class="stat-value serif">{{ posts.length }}</text>
          <text class="stat-label">篇原创文章</text>
        </view>
        <view class="stat-line"></view>
        <view class="stat-item">
          <text class="stat-value serif">{{ projects.length }}</text>
          <text class="stat-label">个开源项目</text>
        </view>
        <view class="stat-line"></view>
        <view class="stat-item">
          <text class="stat-value serif">2026</text>
          <text class="stat-label">仍在持续更新</text>
        </view>
      </view>
    </view>

    <!-- AI 助手入口 -->
    <view class="shell">
      <view class="ai-entry" hover-class="ai-entry-hover" @tap="goAi">
        <view class="ai-mark">
          <text class="ai-mark-text">✦</text>
        </view>
        <view class="ai-copy">
          <text class="ai-eyebrow">AI · 博客助手</text>
          <text class="ai-title serif">对文章、项目或技术有疑问？</text>
          <text class="ai-desc">{{ site.aiDescription }}</text>
        </view>
        <text class="ai-arrow">→</text>
      </view>
    </view>

    <!-- 最近文章 -->
    <view class="shell">
      <view class="section-head">
        <view class="section-head-copy">
          <text class="eyebrow">最近更新</text>
          <text class="section-title">新写下的文字</text>
        </view>
        <text class="section-more" hover-class="link-hover" @tap="goArticles">全部文章 →</text>
      </view>
      <ArticleCard :post="featuredPost" :index="1" :show-cover="true" />
      <ArticleCard v-for="(post, index) in moreRecent" :key="post.slug" :post="post" :index="index + 2" :flat="true" />
    </view>

    <!-- 站点简介 -->
    <view class="shell">
      <view class="about-card card">
        <text class="eyebrow">关于这个站</text>
        <text class="about-title serif">{{ site.heroTitle }}</text>
        <text class="about-text">{{ site.heroLede }}</text>
        <view class="about-links">
          <text class="mini-link" hover-class="link-hover" @tap="goAbout">认识 Rongon →</text>
          <text class="mini-link about-link-right" hover-class="link-hover" @tap="goProjects">看看项目 →</text>
        </view>
      </view>
    </view>

    <!-- 摄影：真实旅程照片 -->
    <view class="shell">
      <view class="section-head">
        <view class="section-head-copy">
          <text class="eyebrow">镜头里的间隙</text>
          <text class="section-title">不只写代码</text>
        </view>
        <text class="section-more" hover-class="link-hover" @tap="goAbout">关于与旅途 →</text>
      </view>
    </view>
    <scroll-view class="photo-strip" scroll-x>
      <view class="photo-strip-inner">
        <view v-for="(photo, index) in homePhotos" :key="photo.src" class="photo-card" @tap="previewPhoto(index)">
          <image class="photo-thumb" :src="photo.src" mode="aspectFill" lazy-load />
          <text class="photo-caption">{{ photo.alt }}</text>
        </view>
        <view class="photo-end">
          <text class="photo-end-text">更多照片</text>
          <text class="photo-end-link" @tap="goAbout">关于页 →</text>
        </view>
      </view>
    </scroll-view>

    <view class="shell">
      <view class="home-footer">
        <view class="footer-rule"></view>
        <text class="footer-text">© 2026 Rongon · 写代码，也记录风景</text>
        <text class="footer-sub">文章与照片均为原创记录 · 小程序版</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
/* 主视觉 */
.hero-card {
  position: relative;
  height: 800rpx;
  border-radius: 36rpx;
  overflow: hidden;
  background-color: #1b1d22;
  box-shadow: 0 22rpx 54rpx rgba(24, 21, 17, 0.24);
}

.hero-image {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.hero-shade {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: linear-gradient(180deg, rgba(15, 18, 23, 0.12) 0%, rgba(15, 18, 23, 0.34) 38%, rgba(14, 17, 22, 0.9) 100%);
}

.hero-caption {
  position: absolute;
  top: 26rpx;
  left: 26rpx;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: rgba(16, 19, 24, 0.45);
  border: 1rpx solid rgba(255, 250, 240, 0.3);
}

.hero-caption-text {
  color: rgba(255, 248, 235, 0.92);
  font-size: 21rpx;
  line-height: 1.5;
  letter-spacing: 1rpx;
}

.hero-content {
  position: absolute;
  left: 34rpx;
  right: 34rpx;
  bottom: 38rpx;
  display: flex;
  flex-direction: column;
}

.hero-eyebrow {
  color: #f2c9a8;
  font-size: 22rpx;
  line-height: 1.5;
  letter-spacing: 2rpx;
  margin-bottom: 16rpx;
}

.hero-title {
  display: block;
  color: #fff7e9;
  font-size: 52rpx;
  font-weight: 700;
  line-height: 1.38;
  letter-spacing: 1rpx;
  text-shadow: 0 4rpx 18rpx rgba(0, 0, 0, 0.28);
}

.hero-desc {
  margin-top: 20rpx;
  color: rgba(255, 248, 235, 0.86);
  font-size: 27rpx;
  line-height: 1.8;
}

.hero-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 30rpx;
}

.hero-btn-primary {
  height: 82rpx;
  padding: 0 36rpx;
  border-radius: 22rpx;
  background-color: #fbf5ea;
  color: #223140;
  font-size: 28rpx;
  font-weight: 700;
}

.hero-btn-ghost {
  margin-left: 18rpx;
  height: 82rpx;
  padding: 0 32rpx;
  border-radius: 22rpx;
  background-color: rgba(251, 245, 234, 0.1);
  border: 2rpx solid rgba(251, 245, 234, 0.48);
  color: #fbf5ea;
  font-size: 28rpx;
  font-weight: 600;
}

/* 数字栏 */
.hero-stats {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 26rpx;
  padding: 26rpx 18rpx 6rpx;
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.stat-value {
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.stat-label {
  margin-top: 6rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
  text-align: center;
}

.stat-line {
  width: 2rpx;
  height: 52rpx;
  background-color: var(--line-soft);
  flex-shrink: 0;
}

/* AI 入口 */
.ai-entry {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 34rpx;
  padding: 28rpx 26rpx;
  border-radius: 30rpx;
  background-color: var(--ink);
  color: var(--bg);
  box-shadow: 0 16rpx 36rpx rgba(24, 21, 17, 0.16);
}

.ai-entry-hover {
  opacity: 0.9;
}

.ai-mark {
  width: 88rpx;
  height: 88rpx;
  border-radius: 28rpx;
  background-color: var(--warm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ai-mark-text {
  color: #fff8ec;
  font-size: 42rpx;
  line-height: 1;
}

.ai-copy {
  flex: 1;
  min-width: 0;
  margin-left: 22rpx;
  display: flex;
  flex-direction: column;
}

.ai-eyebrow {
  color: var(--warm);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 3rpx;
}

.theme-dark .ai-eyebrow {
  color: #cf8a65;
}

.ai-title {
  margin-top: 4rpx;
  color: var(--bg);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.5;
}

.ai-desc {
  margin-top: 6rpx;
  color: var(--bg);
  opacity: 0.72;
  font-size: 23rpx;
  line-height: 1.65;
}

.ai-arrow {
  margin-left: 14rpx;
  color: var(--warm);
  font-size: 40rpx;
  line-height: 1;
  flex-shrink: 0;
}

.theme-dark .ai-arrow {
  color: #cf8a65;
}

.section-head-copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.link-hover {
  opacity: 0.6;
}

/* 站点简介 */
.about-card {
  margin-top: 34rpx;
  padding: 36rpx 32rpx 30rpx;
  background-image: linear-gradient(135deg, var(--surface) 0%, var(--bg-elev) 100%);
}

.about-title {
  display: block;
  margin-top: 14rpx;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.about-text {
  display: block;
  margin-top: 16rpx;
  font-size: 28rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.about-links {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 26rpx;
  padding-top: 22rpx;
  border-top: 2rpx solid var(--line-soft);
}

.about-link-right {
  margin-left: auto;
}

/* 横向照片带 */
.photo-strip {
  width: 100%;
  white-space: nowrap;
}

.photo-strip-inner {
  display: inline-flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 4rpx 32rpx 18rpx;
}

.photo-card {
  width: 300rpx;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.photo-thumb {
  display: block;
  width: 300rpx;
  height: 390rpx;
  border-radius: 24rpx;
  background-color: var(--surface-2);
  box-shadow: var(--shadow-soft);
}

.photo-caption {
  display: block;
  margin-top: 12rpx;
  font-size: 23rpx;
  line-height: 1.55;
  color: var(--muted);
  white-space: normal;
}

.photo-end {
  width: 220rpx;
  height: 390rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 24rpx;
  border: 2rpx dashed var(--line);
  background-color: var(--bg-elev);
}

.photo-end-text {
  font-size: 25rpx;
  color: var(--muted);
  line-height: 1.6;
}

.photo-end-link {
  margin-top: 10rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--accent);
  line-height: 1.6;
}

.home-footer {
  padding-top: 48rpx;
  padding-bottom: 20rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.footer-rule {
  width: 56rpx;
  height: 6rpx;
  border-radius: 6rpx;
  background-color: var(--warm);
  margin-bottom: 22rpx;
}

.footer-text {
  font-size: 24rpx;
  color: var(--ink-2);
  line-height: 1.7;
}

.footer-sub {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--muted);
  line-height: 1.7;
}
</style>
