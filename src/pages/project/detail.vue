<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app';
import FloatingAi from '@/components/FloatingAi.vue';
import MarkdownInline from '@/components/MarkdownInline.vue';
import StateNotice from '@/components/StateNotice.vue';
import { getProjectBySlug } from '@/data/projects';
import type { Project } from '@/data/types';
import { parseInline } from '@/utils/markdown';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();
const slug = ref('');
const ready = ref(false);
const project = computed<Project | undefined>(() => getProjectBySlug(slug.value));
const copiedUrl = ref('');

function goProjects(): void {
  uni.switchTab({ url: '/pages/projects/projects' });
}

function copyLink(url: string, label: string): void {
  if (!url) return;
  uni.setClipboardData({
    data: url,
    success: () => {
      copiedUrl.value = url;
      uni.showToast({ title: `已复制${label}，请在浏览器打开`, icon: 'none', duration: 2600 });
    },
    fail: () => {
      uni.showToast({ title: '复制失败，请稍后重试', icon: 'none' });
    },
  });
}

function openProjectLink(link: { label: string; url: string }): void {
  // 小程序 web-view 需要单独配置业务域名，且外站 GitHub 无法作为业务域名直接嵌入；
  // 因此这里如实提供“复制链接”，不伪装成可以直接打开网页。
  uni.showModal({
    title: '外部链接',
    content: `小程序不能直接打开外部网页。是否复制“${link.label}”的地址，在浏览器中打开？\n\n${link.url}`,
    confirmText: '复制链接',
    cancelText: '取消',
    success: (result) => {
      if (result.confirm) copyLink(link.url, `「${link.label}」链接`);
    },
  });
}

function scrollToTop(): void {
  uni.pageScrollTo({ scrollTop: 0, duration: 300, fail: () => undefined });
}

function formatDatePart(value: string): string {
  return value.replace(/-/g, '.');
}

onLoad((options) => {
  const raw = options && typeof options.slug === 'string' ? options.slug : '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  slug.value = decoded;
  ready.value = true;
  uni.setNavigationBarTitle({
    title: project.value ? project.value.name.split(' · ')[0] + ' 项目' : '项目未找到',
    fail: () => undefined,
  });
});

onShow(() => {
  applyNativeTheme();
});

onShareAppMessage(() => {
  const current = project.value;
  return {
    title: current ? `${current.name} · Rongon` : '项目 · Rongon 博客',
    path: current ? `/pages/project/detail?slug=${encodeURIComponent(current.slug)}` : '/pages/projects/projects',
  };
});
</script>

<template>
  <view :class="['page', 'page-stack', themeClass]">
    <view v-if="!ready" class="shell">
      <StateNotice mode="loading" title="正在打开项目…" />
    </view>

    <view v-else-if="!project" class="shell missing-wrap">
      <StateNotice
        mode="empty"
        title="没有找到这个项目"
        description="它可能被移动了，或者链接里的标识不完整。回项目列表看看已经落地的内容吧。"
      />
      <button class="btn missing-btn" hover-class="btn-hover" @tap="goProjects">返回项目列表</button>
    </view>

    <view v-else class="shell">
      <!-- 面包屑 -->
      <view class="crumbs">
        <text class="crumb-link" hover-class="link-hover" @tap="goProjects">项目</text>
        <text class="crumb-sep">/</text>
        <text class="crumb-text">{{ project.name.split(' · ')[0] }}</text>
      </view>

      <!-- 头部：项目名与定位 -->
      <view class="project-head">
        <text class="eyebrow">PROJECT NOTES · {{ formatDatePart(project.period) }}</text>
        <text class="project-name serif">{{ project.name }}</text>
        <text class="project-tagline serif">{{ project.tagline }}</text>
        <text class="project-summary">{{ project.summary }}</text>

        <view class="head-meta">
          <view class="meta-pill">
            <text class="meta-pill-key">角色</text>
            <text class="meta-pill-value">{{ project.role }}</text>
          </view>
          <view class="meta-pill">
            <text class="meta-pill-key">时间</text>
            <text class="meta-pill-value">{{ project.period }}</text>
          </view>
        </view>
      </view>

      <!-- 封面 -->
      <view class="cover-card">
        <image class="project-cover" :src="project.thumb" mode="aspectFill" />
        <view class="cover-caption">
          <view class="cover-dot"></view>
          <text class="cover-caption-text">项目封面 · {{ project.name.split(' · ')[0] }}</text>
        </view>
      </view>

      <!-- 项目亮点 -->
      <view v-if="project.highlights.length" class="highlights-card">
        <view class="highlights-head">
          <text class="highlights-label">HIGHLIGHTS</text>
          <text class="highlights-title serif">值得先说的几点</text>
        </view>
        <view v-for="(item, index) in project.highlights" :key="index" class="highlight-row">
          <text class="highlight-index serif">{{ index + 1 < 10 ? '0' + (index + 1) : index + 1 }}</text>
          <text class="highlight-text">{{ item }}</text>
        </view>
      </view>

      <!-- 技术栈 -->
      <view v-if="project.stack.length" class="stack-card">
        <text class="stack-label">技术栈</text>
        <view class="stack-list">
          <text v-for="item in project.stack" :key="item" class="stack-chip">{{ item }}</text>
        </view>
      </view>

      <!-- 正文分节 -->
      <view v-for="(section, index) in project.sections" :key="section.heading" class="note-card">
        <view class="note-head">
          <text class="note-index serif">{{ index + 1 < 10 ? '0' + (index + 1) : index + 1 }}</text>
          <text class="note-title serif">{{ section.heading }}</text>
        </view>

        <view v-if="section.paragraphs && section.paragraphs.length" class="note-paragraphs">
          <text v-for="(paragraph, pIndex) in section.paragraphs" :key="pIndex" class="note-paragraph">
            <MarkdownInline :tokens="parseInline(paragraph)" />
          </text>
        </view>

        <view v-if="section.bullets && section.bullets.length" class="note-bullets">
          <view v-for="(bullet, bIndex) in section.bullets" :key="bIndex" class="note-bullet">
            <text class="note-bullet-mark">✦</text>
            <text class="note-bullet-text">
              <MarkdownInline :tokens="parseInline(bullet)" />
            </text>
          </view>
        </view>
      </view>

      <!-- 外部链接：只能复制，不假装能直接打开 -->
      <view v-if="project.links.length" class="links-card">
        <text class="links-label">延伸查看</text>
        <text class="links-note">小程序无法直接打开外部网页，下面提供真实链接的复制入口，可粘贴到浏览器访问。</text>
        <view
          v-for="link in project.links"
          :key="link.url"
          class="link-button"
          hover-class="link-button-hover"
          @tap="openProjectLink(link)"
        >
          <view class="link-button-copy">
            <text class="link-button-label">{{ link.label }}</text>
            <text class="link-button-url">{{ link.url }}</text>
          </view>
          <text class="link-button-action">{{ copiedUrl === link.url ? '再次复制' : '复制链接' }}</text>
        </view>
      </view>

      <!-- 备注：如实说明小程序与 Web 的关系 -->
      <view class="foot-note">
        <text class="foot-note-text">项目资料来自站点现有内容；这里展示的是已经落地的部分。小程序的当前实现说明与已知不足，可在 README 与项目文章中查看。</text>
      </view>

      <view class="foot-actions">
        <button class="btn btn-ghost foot-btn" hover-class="btn-hover" @tap="goProjects">返回项目列表</button>
        <button class="btn foot-btn" hover-class="btn-hover" @tap="scrollToTop">回到顶部</button>
      </view>
      <text class="foot-mark serif">Rongon · Blog</text>
    </view>
    <FloatingAi id="global-ai-fab" />
  </view>
</template>

<style scoped>
.missing-wrap {
  padding-top: 120rpx;
}

.missing-btn {
  width: 100%;
  max-width: 480rpx;
  margin: 12rpx auto 0;
}

/* 面包屑 */
.crumbs {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding-top: 26rpx;
  font-size: 24rpx;
  line-height: 1.6;
}

.crumb-link {
  color: var(--accent);
  font-weight: 600;
  padding: 6rpx 0;
}

.crumb-sep {
  margin: 0 14rpx;
  color: var(--line);
}

.crumb-text {
  color: var(--muted);
}

/* 头部 */
.project-head {
  padding-top: 26rpx;
}

.project-name {
  display: block;
  margin-top: 16rpx;
  font-size: 52rpx;
  font-weight: 700;
  line-height: 1.38;
  letter-spacing: 0.5rpx;
  color: var(--ink);
  word-break: break-word;
}

.project-tagline {
  display: block;
  margin-top: 20rpx;
  font-size: 31rpx;
  font-weight: 600;
  line-height: 1.7;
  color: var(--accent);
}

.project-summary {
  display: block;
  margin-top: 18rpx;
  padding-left: 22rpx;
  border-left: 6rpx solid var(--warm);
  font-size: 28rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.head-meta {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 24rpx;
}

.meta-pill {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-right: 16rpx;
  margin-bottom: 12rpx;
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
}

.meta-pill-key {
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
  margin-right: 10rpx;
}

.meta-pill-value {
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

/* 封面 */
.cover-card {
  margin-top: 28rpx;
  border-radius: 30rpx;
  overflow: hidden;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow);
}

.project-cover {
  display: block;
  width: 100%;
  height: 380rpx;
}

.cover-caption {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 18rpx 24rpx;
}

.cover-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background-color: var(--warm);
  margin-right: 14rpx;
}

.cover-caption-text {
  font-size: 23rpx;
  line-height: 1.6;
  color: var(--muted);
}

/* 亮点卡 */
.highlights-card {
  margin-top: 28rpx;
  padding: 30rpx 28rpx;
  border-radius: 30rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.highlights-head {
  display: flex;
  flex-direction: column;
  margin-bottom: 10rpx;
}

.highlights-label {
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.6;
  letter-spacing: 3rpx;
  color: var(--warm);
}

.highlights-title {
  margin-top: 4rpx;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.highlight-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 18rpx;
  padding-top: 18rpx;
  border-top: 2rpx solid var(--line-soft);
}

.highlight-index {
  flex-shrink: 0;
  width: 54rpx;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.7;
  color: var(--warm);
}

.highlight-text {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  line-height: 1.75;
  color: var(--ink-2);
}

/* 技术栈 */
.stack-card {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 22rpx;
}

.stack-label {
  flex-shrink: 0;
  margin-top: 12rpx;
  margin-right: 20rpx;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--muted);
}

.stack-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}

.stack-chip {
  margin-right: 12rpx;
  margin-bottom: 12rpx;
  padding: 8rpx 20rpx;
  border-radius: 14rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  font-size: 24rpx;
  line-height: 1.55;
  color: var(--ink-2);
}

/* 分节卡片 */
.note-card {
  margin-top: 26rpx;
  padding: 32rpx 28rpx 30rpx;
  border-radius: 30rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.note-head {
  display: flex;
  flex-direction: row;
  align-items: baseline;
}

.note-index {
  flex-shrink: 0;
  width: 64rpx;
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.4;
  color: var(--warm);
}

.note-title {
  flex: 1;
  min-width: 0;
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.note-paragraphs {
  margin-top: 18rpx;
}

.note-paragraph {
  display: block;
  margin-top: 14rpx;
  font-size: 30rpx;
  line-height: 1.9;
  color: var(--ink-2);
  word-break: break-word;
}

.note-bullets {
  margin-top: 16rpx;
}

.note-bullet {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-top: 18rpx;
  padding: 18rpx 18rpx 18rpx 16rpx;
  border-radius: 18rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
}

.note-bullet-mark {
  flex-shrink: 0;
  margin-right: 14rpx;
  font-size: 24rpx;
  line-height: 1.9;
  color: var(--warm);
}

.note-bullet-text {
  flex: 1;
  min-width: 0;
  font-size: 28rpx;
  line-height: 1.82;
  color: var(--ink-2);
  word-break: break-word;
}

/* 链接卡 */
.links-card {
  margin-top: 28rpx;
  padding: 30rpx 28rpx;
  border-radius: 30rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.links-label {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
  letter-spacing: 0.5rpx;
}

.links-note {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.8;
  color: var(--muted);
}

.link-button {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding: 22rpx 22rpx;
  border-radius: 22rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
}

.link-button-hover {
  opacity: 0.8;
}

.link-button-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  margin-right: 18rpx;
}

.link-button-label {
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--ink);
}

.link-button-url {
  margin-top: 4rpx;
  font-size: 23rpx;
  line-height: 1.55;
  color: var(--muted);
  word-break: break-all;
}

.link-button-action {
  flex-shrink: 0;
  padding: 12rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--accent-soft);
  color: var(--accent);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.5;
}

/* 备注与底部 */
.foot-note {
  margin-top: 24rpx;
  padding: 22rpx 24rpx;
  border-radius: 22rpx;
  background-color: var(--warm-soft);
}

.foot-note-text {
  display: block;
  font-size: 24rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.foot-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
}

.foot-btn {
  flex: 1;
  margin: 0 8rpx;
}

.foot-mark {
  display: block;
  margin-top: 40rpx;
  padding-bottom: 16rpx;
  font-size: 25rpx;
  font-style: italic;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--muted);
  text-align: center;
}

.link-hover {
  opacity: 0.6;
}
</style>
