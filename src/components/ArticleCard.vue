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
  <view class="article-card card" hover-class="article-hover" @tap="open">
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
  margin-bottom: 22rpx;
  padding: 30rpx;
  overflow: hidden;
}

.article-hover {
  opacity: 0.86;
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
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--accent);
}

.article-date {
  margin-left: 15rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1rpx;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.article-title {
  display: -webkit-box;
  margin-top: 11rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 42rpx;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.article-summary {
  display: -webkit-box;
  margin-top: 11rpx;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
}

.article-tags {
  display: block;
  margin-top: 15rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 21rpx;
  line-height: 1.45;
  letter-spacing: 0.6rpx;
  color: var(--muted);
}

.article-thumb {
  flex-shrink: 0;
  width: 225rpx;
  height: 150rpx;
  margin-left: 22rpx;
  border-radius: 12rpx;
  background-color: var(--surface-2);
}
</style>
