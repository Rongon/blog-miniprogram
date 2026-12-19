<script setup lang="ts">
import { computed } from 'vue';
import type { Post } from '@/data/types';

const props = withDefaults(
  defineProps<{
    post: Post;
    index?: number;
    showCover?: boolean;
    flat?: boolean;
  }>(),
  { index: 0, showCover: false, flat: false },
);

const displayDate = computed(() => props.post.date.replace(/-/g, '.'));
const indexLabel = computed(() => (props.index > 0 ? (props.index < 10 ? `0${props.index}` : String(props.index)) : ''));
const visibleTags = computed(() => props.post.tags.slice(0, 3));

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
  <view :class="['article-card', flat ? 'article-flat' : '', showCover ? 'article-with-cover' : '']" hover-class="article-hover" @tap="open">
    <image v-if="showCover && post.cover" class="article-cover" :src="post.cover" mode="aspectFill" lazy-load />
    <view class="article-body">
      <view class="article-top">
        <text v-if="indexLabel" class="article-index serif">{{ indexLabel }}</text>
        <text class="article-category">{{ post.category }}</text>
        <text class="article-date">{{ displayDate }}</text>
      </view>
      <text class="article-title serif">{{ post.title }}</text>
      <text v-if="!showCover || index > 1" class="article-summary">{{ post.summary }}</text>
      <view class="article-foot">
        <view class="article-tags">
          <text v-for="tag in visibleTags" :key="tag" class="article-tag"># {{ tag }}</text>
        </view>
        <text class="article-read">{{ post.readingMinutes }} 分钟</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.article-card {
  position: relative;
  margin-bottom: 24rpx;
  overflow: hidden;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.article-flat {
  background-color: transparent;
  box-shadow: none;
  border-color: transparent;
  border-radius: 0;
  padding-bottom: 24rpx;
  margin-bottom: 8rpx;
  border-bottom: 2rpx solid var(--line-soft);
}

.article-flat:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.article-hover {
  opacity: 0.86;
}

.article-cover {
  display: block;
  width: 100%;
  height: 330rpx;
  background-color: var(--surface-2);
}

.article-body {
  padding: 28rpx 30rpx 26rpx;
}

.article-flat .article-body {
  padding: 12rpx 4rpx 12rpx;
}

.article-top {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-bottom: 14rpx;
}

.article-index {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1;
  color: var(--warm);
  margin-right: 18rpx;
}

.article-category {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 2rpx;
  color: var(--accent);
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  background-color: var(--accent-soft);
}

.article-date {
  margin-left: auto;
  padding-left: 16rpx;
  font-size: 23rpx;
  line-height: 1.4;
  color: var(--muted);
  letter-spacing: 1rpx;
  font-variant-numeric: tabular-nums;
}

.article-title {
  display: block;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.48;
  color: var(--ink);
  letter-spacing: 0.4rpx;
}

.article-flat .article-title {
  font-size: 36rpx;
}

.article-with-cover .article-title {
  font-size: 42rpx;
  line-height: 1.45;
}

.article-summary {
  display: block;
  margin-top: 14rpx;
  font-size: 27rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

.article-foot {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
}

.article-tags {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}

.article-tag {
  font-size: 23rpx;
  line-height: 1.5;
  color: var(--muted);
  margin-right: 20rpx;
}

.article-read {
  flex-shrink: 0;
  font-size: 23rpx;
  line-height: 1.5;
  color: var(--muted);
  padding-left: 16rpx;
}
</style>
