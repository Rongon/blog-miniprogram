<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import ArticleCard from '@/components/ArticleCard.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import { posts } from '@/data/posts.generated';
import { siteSubtitle } from '@/data/site';
import { applyNativeTheme, useTheme } from '@/stores/theme';
import { markdownToPlainText } from '@/utils/markdown';

const { themeClass } = useTheme();

const PAGE_SIZE = 8;
const orderedPosts = [...posts].sort((a, b) => b.date.localeCompare(a.date));
const searchTextBySlug = new Map(
  orderedPosts.map((post) => [post.slug, markdownToPlainText(post.body).toLowerCase()]),
);
const categories = [
  { label: '全部', slug: null },
  { label: '技术', slug: 'tech' },
  { label: '旅行', slug: 'travel' },
];

const allTags = computed(() => {
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return Array.from(counts, ([name, postCount]) => ({ name, postCount })).sort(
    (a, b) => b.postCount - a.postCount,
  );
});

const activeCategory = ref<string | null>(null);
const activeTag = ref('');
const keyword = ref('');
const appliedKeyword = ref('');
const searchFocused = ref(false);
const currentPage = ref(1);
let searchTimer: ReturnType<typeof setTimeout> | null = null;

const filteredPosts = computed(() => {
  const query = appliedKeyword.value.trim().toLowerCase();
  return orderedPosts.filter((post) => {
    if (activeCategory.value === 'tech' && post.category !== '技术') return false;
    if (activeCategory.value === 'travel' && post.category !== '旅行') return false;
    if (activeTag.value && !post.tags.includes(activeTag.value)) return false;
    if (!query) return true;
    return (
      post.title.toLowerCase().includes(query) ||
      post.summary.toLowerCase().includes(query) ||
      (searchTextBySlug.get(post.slug) || '').includes(query) ||
      post.tags.some((tag) => tag.toLowerCase().includes(query))
    );
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filteredPosts.value.length / PAGE_SIZE)));
const pages = computed(() => Array.from({ length: pageCount.value }, (_, index) => index + 1));
const pagedPosts = computed(() =>
  filteredPosts.value.slice((currentPage.value - 1) * PAGE_SIZE, currentPage.value * PAGE_SIZE),
);
const hasFilter = computed(
  () => activeCategory.value !== null || Boolean(activeTag.value) || Boolean(appliedKeyword.value.trim()),
);

function cancelPendingSearch(): void {
  if (searchTimer !== null) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
}

function applyKeyword(value: string): void {
  cancelPendingSearch();
  keyword.value = value;
  appliedKeyword.value = value;
  currentPage.value = 1;
}

function selectCategory(slug: string | null): void {
  if (activeCategory.value === slug) return;
  activeCategory.value = slug;
  currentPage.value = 1;
}

function toggleTag(name: string): void {
  activeTag.value = activeTag.value === name ? '' : name;
  currentPage.value = 1;
}

function onKeywordInput(event: { detail: { value: string } }): void {
  keyword.value = event.detail.value;
  cancelPendingSearch();
  searchTimer = setTimeout(() => {
    searchTimer = null;
    appliedKeyword.value = keyword.value;
    currentPage.value = 1;
  }, 300);
}

function onKeywordConfirm(): void {
  applyKeyword(keyword.value);
}

function clearKeyword(): void {
  applyKeyword('');
}

function resetFilters(): void {
  cancelPendingSearch();
  keyword.value = '';
  appliedKeyword.value = '';
  activeCategory.value = null;
  activeTag.value = '';
  currentPage.value = 1;
}

function goToPage(page: number): void {
  if (page < 1 || page > pageCount.value || page === currentPage.value) return;
  currentPage.value = page;
}

onShow(() => {
  applyNativeTheme();
});

onUnmounted(() => {
  cancelPendingSearch();
});
</script>

<template>
  <view :class="['page', 'page-tab', themeClass]">
    <view class="articles-page">
      <view class="heading">
        <text class="site-title serif">技术博客</text>
        <text class="site-subtitle">{{ siteSubtitle }}</text>
        <view :class="['search-field', searchFocused ? 'search-field-focused' : '']">
          <view class="search-icon">
            <view class="search-lens"></view>
            <view class="search-handle"></view>
          </view>
          <input
            class="search-input"
            :value="keyword"
            placeholder="搜标题、摘要或标签…"
            placeholder-class="search-placeholder"
            confirm-type="search"
            type="text"
            @input="onKeywordInput"
            @confirm="onKeywordConfirm"
            @focus="searchFocused = true"
            @blur="searchFocused = false"
          />
          <text v-if="keyword" class="search-clear" @tap="clearKeyword">×</text>
        </view>
      </view>

      <view class="chip-area">
        <view
          v-for="category in categories"
          :key="category.label"
          :class="['filter-chip', activeCategory === category.slug ? 'filter-chip-active' : '']"
          hover-class="chip-hover"
          @tap="selectCategory(category.slug)"
        >{{ category.label }}</view>
      </view>

      <view v-if="allTags.length" class="tag-scroll-wrap">
        <scroll-view class="tag-scroll" scroll-x :show-scrollbar="false">
          <view class="tag-row">
            <view
              v-for="tag in allTags"
              :key="tag.name"
              :class="['tag-chip', activeTag === tag.name ? 'tag-chip-active' : '']"
              hover-class="chip-hover"
              @tap="toggleTag(tag.name)"
            >{{ tag.name }} {{ tag.postCount }}</view>
          </view>
        </scroll-view>
      </view>

      <view class="result-list">
        <view class="result-head">
          <text class="result-count">共 {{ filteredPosts.length }} 篇</text>
          <text v-if="hasFilter" class="result-reset" hover-class="pressed" @tap="resetFilters">清除全部筛选</text>
        </view>

        <template v-if="pagedPosts.length">
          <template v-for="(post, index) in pagedPosts" :key="post.slug">
            <view v-if="index > 0" class="rule"></view>
            <ArticleCard :post="post" />
          </template>
        </template>
        <view v-else class="empty-state">
          <text class="empty-text">没有匹配的文章。试试 清除全部筛选。</text>
        </view>

        <template v-if="pageCount > 1">
          <view class="page-gap-top"></view>
          <view class="rule"></view>
          <view class="page-gap-rule"></view>
          <view class="pagination">
            <view
              class="page-arrow page-arrow-left"
              :class="{ 'page-arrow-disabled': currentPage === 1 }"
              hover-class="pressed"
              aria-role="button"
              aria-label="上一页"
              @tap="goToPage(currentPage - 1)"
            >
              <view class="chevron chevron-left"></view>
            </view>
            <view
              v-for="number in pages"
              :key="number"
              :class="['page-number', number === currentPage ? 'page-number-active' : '']"
              hover-class="pressed"
              @tap="goToPage(number)"
            >
              <text class="page-number-text">{{ number }}</text>
            </view>
            <view
              class="page-arrow page-arrow-right"
              :class="{ 'page-arrow-disabled': currentPage === pageCount }"
              hover-class="pressed"
              aria-role="button"
              aria-label="下一页"
              @tap="goToPage(currentPage + 1)"
            >
              <view class="chevron chevron-right"></view>
            </view>
          </view>
        </template>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.articles-page {
  padding-bottom: 56rpx;
}

.heading {
  padding: 36rpx 40rpx 0;
}

.site-title {
  display: block;
  font-size: 60rpx;
  font-weight: 700;
  line-height: 1.15;
  color: var(--ink);
}

.site-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.search-field {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 24rpx;
  min-height: 88rpx;
  padding: 0 24rpx;
  border-radius: 4rpx;
  background-color: var(--paper-alt);
  border: 2rpx solid var(--rule);
}

.search-field-focused {
  border-color: var(--accent);
  border-width: 3rpx;
}

.search-icon {
  position: relative;
  flex-shrink: 0;
  width: 34rpx;
  height: 34rpx;
  margin-right: 12rpx;
  color: var(--muted);
}

.search-lens {
  position: absolute;
  left: 2rpx;
  top: 2rpx;
  width: 22rpx;
  height: 22rpx;
  border: 3rpx solid currentColor;
  border-radius: 50%;
}

.search-handle {
  position: absolute;
  right: 3rpx;
  bottom: 4rpx;
  width: 14rpx;
  height: 3rpx;
  background-color: currentColor;
  transform: rotate(45deg);
  transform-origin: right center;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 86rpx;
  padding: 0;
  color: var(--ink);
  font-size: 32rpx;
  line-height: 86rpx;
}

.search-placeholder {
  color: var(--muted);
  font-size: 26rpx;
}

.search-clear {
  flex-shrink: 0;
  padding: 12rpx 0 12rpx 18rpx;
  font-size: 34rpx;
  line-height: 1;
  color: var(--muted);
}

.chip-area {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 16rpx;
  padding: 20rpx 40rpx 0;
}

.filter-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 64rpx;
  padding: 0 24rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--rule);
  background-color: var(--paper-alt);
  color: var(--ink);
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.45;
  white-space: nowrap;
}

.filter-chip-active {
  background-color: var(--ink);
  border-color: var(--ink);
  color: var(--paper);
}

.chip-hover {
  opacity: 0.72;
}

.tag-scroll-wrap {
  margin-top: 16rpx;
}

.tag-scroll {
  width: 100%;
  height: 68rpx;
  white-space: nowrap;
}

.tag-row {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  height: 68rpx;
  padding: 0 40rpx;
  gap: 16rpx;
}

.tag-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  padding: 6rpx 22rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--rule);
  background-color: var(--paper-alt);
  color: var(--muted);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
}

.tag-chip-active {
  background-color: var(--ink);
  border-color: var(--ink);
  color: var(--paper);
}

.result-list {
  padding: 24rpx 40rpx 0;
}

.result-head {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-height: 64rpx;
}

.result-count {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 2.4rpx;
  color: var(--muted);
}

.result-reset {
  padding: 8rpx 0 8rpx 24rpx;
  color: var(--accent);
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.4;
}

.empty-state {
  display: flex;
  justify-content: center;
  padding: 96rpx 64rpx;
}

.empty-text {
  display: block;
  font-size: 28rpx;
  line-height: 1.7;
  color: var(--muted);
  text-align: center;
}

.page-gap-top {
  height: 40rpx;
}

.page-gap-rule {
  height: 16rpx;
}

.pagination {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
}

.page-arrow {
  width: 96rpx;
  height: 96rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.page-arrow-disabled {
  opacity: 0.32;
}

.chevron {
  width: 20rpx;
  height: 20rpx;
  border-left: 3rpx solid var(--ink);
  border-bottom: 3rpx solid var(--ink);
}

.chevron-left {
  transform: rotate(45deg);
}

.chevron-right {
  transform: rotate(225deg);
}

.page-number {
  width: 60rpx;
  height: 60rpx;
  margin: 0 4rpx;
  border-radius: 6rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.page-number-active {
  background-color: var(--ink);
}

.page-number-text {
  font-size: 22rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
  line-height: 1.45;
  color: var(--ink);
}

.page-number-active .page-number-text {
  color: var(--paper);
}
</style>
