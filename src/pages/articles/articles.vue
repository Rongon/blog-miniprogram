<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import ArticleCard from '@/components/ArticleCard.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import { posts } from '@/data/posts.generated';
import { siteSubtitle } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

const categories = computed(() => ['全部', ...Array.from(new Set(posts.map((post) => post.category)))]);

const allTags = computed(() => {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return Array.from(counts, ([name, postCount]) => ({ name, postCount }));
});

const activeCategory = ref('全部');
const activeTag = ref('');
const keyword = ref('');

const filteredPosts = computed(() => {
  const query = keyword.value.trim().toLocaleLowerCase();
  return posts.filter((post) => {
    if (activeCategory.value !== '全部' && post.category !== activeCategory.value) return false;
    if (activeTag.value && !post.tags.includes(activeTag.value)) return false;
    if (!query) return true;
    const haystack = [post.title, post.summary, post.category, ...post.tags].join(' ').toLocaleLowerCase();
    return haystack.includes(query);
  });
});

const hasFilter = computed(() => activeCategory.value !== '全部' || Boolean(activeTag.value) || Boolean(keyword.value.trim()));

function selectCategory(category: string): void {
  activeCategory.value = category;
}

function toggleTag(tag: string): void {
  activeTag.value = activeTag.value === tag ? '' : tag;
}

function onKeywordInput(event: { detail: { value: string } }): void {
  keyword.value = event.detail.value;
}

function onSearchConfirm(): void {
  if (!filteredPosts.value.length) {
    uni.showToast({ title: '没有匹配的文章，试试其他关键词', icon: 'none' });
  }
}

function clearKeyword(): void {
  keyword.value = '';
}

function resetFilters(): void {
  activeCategory.value = '全部';
  activeTag.value = '';
  keyword.value = '';
}

onShow(() => {
  applyNativeTheme();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="articles-page">
      <view class="page-heading">
        <text class="display-title serif">技术博客</text>
        <text class="display-subtitle">{{ siteSubtitle }}</text>
      </view>

      <view class="search-box card">
        <text class="search-icon">⌕</text>
        <input
          class="search-input"
          :value="keyword"
          placeholder="搜标题、摘要或标签…"
          placeholder-class="search-placeholder"
          confirm-type="search"
          type="text"
          @input="onKeywordInput"
          @confirm="onSearchConfirm"
        />
        <text v-if="keyword" class="search-clear" @tap="clearKeyword">×</text>
      </view>

      <view class="category-row">
        <view
          v-for="category in categories"
          :key="category"
          :class="['filter-chip', activeCategory === category ? 'filter-chip-active' : '']"
          hover-class="filter-chip-hover"
          @tap="selectCategory(category)"
        >
          <text class="filter-chip-text">{{ category }}</text>
        </view>
      </view>

      <scroll-view class="tag-scroll" scroll-x :show-scrollbar="false">
        <view class="tag-row">
          <view
            v-for="tag in allTags"
            :key="tag.name"
            :class="['tag-chip', activeTag === tag.name ? 'tag-chip-active' : '']"
            hover-class="filter-chip-hover"
            @tap="toggleTag(tag.name)"
          >
            <text class="tag-chip-text">{{ tag.name }} {{ tag.postCount }}</text>
          </view>
        </view>
      </scroll-view>

      <view class="result-bar">
        <text class="result-count">共 {{ filteredPosts.length }} 篇</text>
        <text v-if="hasFilter" class="result-reset" hover-class="link-hover" @tap="resetFilters">清除全部筛选</text>
      </view>

      <view v-if="filteredPosts.length" class="article-list">
        <ArticleCard v-for="post in filteredPosts" :key="post.slug" :post="post" />
      </view>
      <view v-else class="empty-state">
        <text class="empty-text">没有匹配的文章。试试清除全部筛选。</text>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.articles-page {
  padding: 36rpx 28rpx 64rpx;
}

.page-heading {
  padding: 0 4rpx;
}

.display-title {
  display: block;
  font-size: 56rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.display-subtitle {
  display: block;
  margin-top: 9rpx;
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}

.search-box {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 84rpx;
  margin-top: 23rpx;
  padding: 0 24rpx;
  border-radius: 22rpx;
  box-shadow: var(--shadow-soft);
}

.search-icon {
  flex-shrink: 0;
  width: 38rpx;
  font-size: 38rpx;
  line-height: 1;
  color: var(--muted);
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 84rpx;
  font-size: 27rpx;
  line-height: 84rpx;
  color: var(--ink);
}

.search-placeholder {
  color: var(--muted);
  opacity: 0.75;
}

.search-clear {
  flex-shrink: 0;
  padding: 14rpx 4rpx 14rpx 20rpx;
  font-size: 34rpx;
  line-height: 1;
  color: var(--muted);
}

.category-row {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 19rpx;
}

.filter-chip {
  margin-right: 15rpx;
  margin-bottom: 15rpx;
  padding: 8rpx 24rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line);
  background-color: var(--surface-2);
  color: var(--ink-2);
}

.filter-chip-active {
  background-color: var(--ink);
  border-color: var(--ink);
  color: var(--surface);
}

.filter-chip-text {
  font-size: 23rpx;
  line-height: 1.45;
  font-weight: 600;
  color: inherit;
}

.filter-chip-hover {
  opacity: 0.72;
}

.tag-scroll {
  width: 100%;
  white-space: nowrap;
}

.tag-row {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  padding-bottom: 4rpx;
}

.tag-chip {
  flex-shrink: 0;
  margin-right: 15rpx;
  padding: 7rpx 22rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line);
  background-color: var(--surface-2);
  color: var(--ink-2);
}

.tag-chip-active {
  background-color: var(--ink);
  border-color: var(--ink);
  color: var(--surface);
}

.tag-chip-text {
  font-size: 21rpx;
  line-height: 1.45;
  font-weight: 600;
  letter-spacing: 0.6rpx;
  color: inherit;
}

.result-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 18rpx;
  margin-bottom: 10rpx;
  padding: 0 4rpx;
}

.result-count {
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 1.2rpx;
  color: var(--muted);
}

.result-reset {
  font-size: 24rpx;
  line-height: 1.45;
  color: var(--accent);
  font-weight: 600;
}

.link-hover {
  opacity: 0.6;
}

.empty-state {
  padding: 90rpx 20rpx;
  text-align: center;
}

.empty-text {
  font-size: 25rpx;
  line-height: 1.7;
  color: var(--muted);
}
</style>
