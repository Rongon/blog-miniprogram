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
    <view class="article-row">
      <view class="article-main">
        <view class="article-meta">
          <text class="article-category">{{ post.category }}</text>
          <text class="article-date">{{ meta }}</text>
        </view>
        <text class="article-title serif">{{ post.title }}</text>
        <text class="article-summary">{{ post.summary }}</text>
        <text v-if="tags" class="article-tags">{{ tags }}</text>
      </view>
      <image v-if="post.cover" class="article-thumb" :src="post.cover" mode="aspectFill" lazy-load />
    </view>
  </view>
</template>

<style scoped>
.article-card {
  padding: 32rpx 0;
}

.article-hover {
  opacity: 0.72;
}

.article-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
}

.article-main {
  flex: 1;
  min-width: 0;
}

.article-meta {
  display: flex;
  flex-direction: row;
  align-items: center;
  min-width: 0;
}

.article-category {
  flex-shrink: 0;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--accent);
}

.article-date {
  margin-left: 16rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.article-title {
  display: -webkit-box;
  margin-top: 12rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  text-overflow: clip;
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.article-summary {
  display: -webkit-box;
  margin-top: 12rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 24rpx;
  line-height: 1.6;
  letter-spacing: 0.8rpx;
  color: var(--muted);
}

.article-tags {
  display: block;
  margin-top: 16rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.article-thumb {
  flex-shrink: 0;
  width: 240rpx;
  height: 160rpx;
  margin-left: 24rpx;
  border-radius: 0;
  background-color: var(--paper-alt);
}
</style>
