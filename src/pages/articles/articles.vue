<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppMasthead from '@/components/AppMasthead.vue';
import ArticleCard from '@/components/ArticleCard.vue';
import FloatingAi from '@/components/FloatingAi.vue';
import StateNotice from '@/components/StateNotice.vue';
import { posts } from '@/data/posts.generated';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

const categories = computed(() => ['全部', ...Array.from(new Set(posts.map((post) => post.category)))]);
const allTags = computed(() => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const post of posts) {
    for (const tag of post.tags) {
      if (!seen.has(tag)) {
        seen.add(tag);
        result.push(tag);
      }
    }
  }
  return result;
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

const resultSummary = computed(() => {
  if (!hasFilter.value) return `共 ${posts.length} 篇，按时间从新到旧排列`;
  return `找到 ${filteredPosts.value.length} 篇匹配「${keyword.value.trim() || activeTag.value || activeCategory.value}」的文章`;
});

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
    <view class="shell">
      <AppMasthead section="文章 · ARTICLES" />
    </view>

    <view class="shell">
      <view class="list-head">
        <text class="eyebrow">WRITING / 持续记录</text>
        <text class="page-title serif">把踩过的坑，<br />写成能复用的地图。</text>
        <text class="page-lead">前端性能、TypeScript、工程化，还有一路上的风景。按分类、标签或关键词，找到你现在想读的那一篇。</text>
      </view>

      <!-- 搜索 -->
      <view class="search-box">
        <text class="search-icon">⌕</text>
        <input
          class="search-input"
          :value="keyword"
          placeholder="搜索标题、摘要或标签"
          placeholder-class="search-placeholder"
          confirm-type="search"
          type="text"
          @input="onKeywordInput"
          @confirm="onSearchConfirm"
        />
        <text v-if="keyword" class="search-clear" @tap="keyword = ''">清除</text>
      </view>

      <!-- 分类 -->
      <view class="filter-block">
        <text class="filter-label">分类</text>
        <view class="chip-row">
          <view
            v-for="category in categories"
            :key="category"
            :class="['chip', activeCategory === category ? 'chip-active' : '']"
            hover-class="chip-hover"
            @tap="selectCategory(category)"
          >
            <text class="chip-text">{{ category }}</text>
          </view>
        </view>
      </view>

      <!-- 标签 -->
      <view class="filter-block">
        <text class="filter-label">标签</text>
        <scroll-view class="tag-scroll" scroll-x :show-scrollbar="false">
          <view class="tag-row">
            <view
              v-for="tag in allTags"
              :key="tag"
              :class="['tag-chip', activeTag === tag ? 'tag-chip-active' : '']"
              hover-class="chip-hover"
              @tap="toggleTag(tag)"
            >
              <text class="tag-chip-text"># {{ tag }}</text>
            </view>
          </view>
        </scroll-view>
      </view>

      <view class="result-bar">
        <text class="result-text">{{ resultSummary }}</text>
        <text v-if="hasFilter" class="result-reset" hover-class="link-hover" @tap="resetFilters">清除筛选</text>
      </view>

      <view v-if="filteredPosts.length" class="article-list">
        <ArticleCard
          v-for="(post, index) in filteredPosts"
          :key="post.slug"
          :post="post"
          :index="index + 1"
          :show-cover="index === 0"
        />
        <view class="list-end">
          <view class="list-end-line"></view>
          <text class="list-end-text">{{ hasFilter ? '以上是符合筛选条件的文章' : '已经读到最早的一篇了' }}</text>
          <view class="list-end-line"></view>
        </view>
      </view>

      <view v-else class="empty-wrap">
        <StateNotice mode="empty" title="没有找到匹配的文章" description="换一个关键词，或者清除标签与分类限制，再看看全部内容。" />
        <button class="btn btn-soft btn-small empty-action" hover-class="btn-hover" @tap="resetFilters">查看全部文章</button>
      </view>
    </view>
    <FloatingAi id="global-ai-fab" tab />
  </view>
</template>

<style scoped>
.list-head {
  padding: 8rpx 0 30rpx;
}

.list-head .page-title {
  display: block;
  margin-top: 16rpx;
}

.list-head .page-lead {
  display: block;
  margin-top: 18rpx;
}

/* 搜索框 */
.search-box {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 92rpx;
  padding: 0 26rpx;
  border-radius: 26rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.search-icon {
  font-size: 40rpx;
  line-height: 1;
  color: var(--muted);
  margin-right: 14rpx;
  margin-top: -4rpx;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 92rpx;
  font-size: 28rpx;
  line-height: 92rpx;
  color: var(--ink);
}

.search-placeholder {
  color: var(--muted);
  font-size: 28rpx;
}

.search-clear {
  flex-shrink: 0;
  padding-left: 20rpx;
  font-size: 24rpx;
  color: var(--accent);
  line-height: 1.5;
}

.filter-block {
  margin-top: 28rpx;
}

.filter-label {
  display: block;
  margin-bottom: 14rpx;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.5;
  letter-spacing: 2rpx;
  color: var(--muted);
}

.chip-hover {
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
  margin-right: 14rpx;
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line-soft);
  background-color: var(--bg-elev);
}

.tag-chip-active {
  border-color: var(--warm);
  background-color: var(--warm-soft);
}

.tag-chip-text {
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--ink-2);
}

.tag-chip-active .tag-chip-text {
  color: var(--warm);
  font-weight: 600;
}

.result-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 32rpx;
  margin-bottom: 18rpx;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--line-soft);
}

.result-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  line-height: 1.6;
  color: var(--muted);
}

.result-reset {
  flex-shrink: 0;
  margin-left: 20rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--accent);
  line-height: 1.6;
}

.link-hover {
  opacity: 0.6;
}

.article-list {
  padding-top: 4rpx;
}

.list-end {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  padding: 36rpx 0 26rpx;
}

.list-end-line {
  width: 52rpx;
  height: 2rpx;
  background-color: var(--line);
}

.list-end-text {
  margin: 0 18rpx;
  font-size: 22rpx;
  line-height: 1.6;
  color: var(--muted);
}

.empty-wrap {
  padding: 12rpx 0 30rpx;
}

.empty-action {
  display: block;
  margin: 0 auto;
}
</style>
