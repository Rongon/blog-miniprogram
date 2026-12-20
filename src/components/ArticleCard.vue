<script setup lang="ts">
import { computed } from 'vue';
import type { Post } from '@/data/types';

const props = defineProps<{ post: Post }>();

const meta = computed(() => `${props.post.date} · ${props.post.readingMinutes} 分钟`);
const tags = computed(() => props.post.tags.join('  ·  '));

function open(): void {
  uni.navigateTo({
    url: `/pages/article/detail?slug=${encodeURIComponent(props.post.slug)}`,
    fail: () => {
      uni.showToast({ title: '文章打开失败，请重试', icon: 'none' });
    },
  });
}
</script>

<template>
  <view class="article-card" hover-class="article-hover" @tap="open">
    <view v-if="post.cover" class="article-cover-wrap">
      <image class="article-cover" :src="post.cover" mode="aspectFill" lazy-load />
    </view>
    <view class="article-body">
      <view class="article-meta">
        <text class="article-category">{{ post.category }}</text>
        <text class="article-date">{{ meta }}</text>
      </view>
      <text class="article-title serif">{{ post.title }}</text>
      <text class="article-summary">{{ post.summary }}</text>
      <text v-if="tags" class="article-tags">{{ tags }}</text>
    </view>
  </view>
</template>

<style scoped>
.article-card {
  overflow: hidden;
  border: 2rpx solid var(--card-border);
  border-radius: 44rpx;
  background-color: var(--card);
  box-shadow: var(--card-shadow);
}

.article-hover {
  opacity: 0.82;
}

.article-cover-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 1.9;
  overflow: hidden;
  background-color: var(--paper-alt);
}

.article-cover {
  display: block;
  width: 100%;
  height: 100%;
}

.article-body {
  padding: 32rpx 36rpx 36rpx;
}

.article-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-width: 0;
}

.article-category {
  flex-shrink: 0;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--tag-bg);
  color: var(--tag-ink);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 0.8rpx;
}

.article-date {
  margin-left: auto;
  padding-left: 20rpx;
  flex-shrink: 0;
  white-space: nowrap;
  text-align: right;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.article-title {
  display: -webkit-box;
  margin-top: 20rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  text-overflow: clip;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 56rpx;
  color: var(--ink);
}

.article-summary {
  display: -webkit-box;
  margin-top: 16rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 27rpx;
  line-height: 1.6;
  letter-spacing: 0.8rpx;
  color: var(--muted);
}

.article-tags {
  display: block;
  margin-top: 24rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 32rpx;
  letter-spacing: 0.4rpx;
  color: var(--muted);
}
</style>
