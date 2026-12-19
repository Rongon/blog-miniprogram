<script setup lang="ts">
import { computed } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import AppMasthead from '@/components/AppMasthead.vue';
import { aboutNow, aboutStack, contactEmail, site, skillGroups, timeline } from '@/data/site';
import { posts } from '@/data/posts.generated';
import { projects } from '@/data/projects';
import { applyNativeTheme, useTheme } from '@/stores/theme';

const { themeClass } = useTheme();

const gallery = computed(() => site.gallery);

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

function copyEmail(): void {
  uni.setClipboardData({
    data: contactEmail,
    success: () => {
      uni.showToast({ title: '邮箱已复制，可在邮件应用中联系', icon: 'none', duration: 2400 });
    },
    fail: () => {
      uni.showToast({ title: '复制失败，请稍后重试', icon: 'none' });
    },
  });
}

function goProjects(): void {
  uni.switchTab({ url: '/pages/projects/projects' });
}

function goArticles(): void {
  uni.switchTab({ url: '/pages/articles/articles' });
}

function goAi(): void {
  uni.navigateTo({
    url: '/pages/ai/chat',
    fail: () => {
      uni.showToast({ title: 'AI 助手暂时无法打开，请稍后重试', icon: 'none' });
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
      <AppMasthead section="关于 · ABOUT" />
    </view>

    <view class="shell">
      <!-- 关于头部 -->
      <view class="about-head">
        <view class="about-kicker-row">
          <text class="eyebrow">关于 Rongon</text>
          <text class="about-role">{{ site.role }}</text>
        </view>
        <text class="about-headline serif">{{ site.heroTitle }}</text>
        <text class="about-lede">{{ site.intro }}</text>
        <view class="about-tags">
          <text class="about-tag">大前端</text>
          <text class="about-tag">中后台系统</text>
          <text class="about-tag">性能实验</text>
        </view>
        <view class="about-dashboard">
          <view class="dash-item">
            <text class="dash-num serif">{{ posts.length }}</text>
            <text class="dash-label">篇文章</text>
          </view>
          <view class="dash-line"></view>
          <view class="dash-item">
            <text class="dash-num serif">{{ projects.length }}</text>
            <text class="dash-label">个开源项目</text>
          </view>
          <view class="dash-line"></view>
          <view class="dash-item">
            <text class="dash-num serif">{{ gallery.length }}</text>
            <text class="dash-label">张旅途照片</text>
          </view>
        </view>
      </view>

      <!-- 现在 -->
      <view class="about-section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">01 / NOW</text>
            <text class="section-title">现在在做什么</text>
          </view>
        </view>
        <view class="paper-card">
          <text v-for="(paragraph, index) in aboutNow" :key="index" class="body-text">{{ paragraph }}</text>
        </view>
      </view>

      <!-- 能力 -->
      <view class="about-section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">02 / TOOLBOX</text>
            <text class="section-title">常用技术栈</text>
          </view>
        </view>
        <view class="skill-card">
          <view v-for="group in skillGroups" :key="group.label" class="skill-row">
            <text class="skill-label">{{ group.label }}</text>
            <view class="skill-items">
              <text v-for="item in group.items" :key="item" class="skill-chip">{{ item }}</text>
            </view>
          </view>
        </view>
        <text class="footnote">以上是日常在用的技术，不代表“精通”；工具会换，把问题弄清楚的习惯不变。</text>
      </view>

      <!-- 经历 -->
      <view class="about-section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">03 / TIMELINE</text>
            <text class="section-title">工作与学习</text>
          </view>
        </view>
        <view class="timeline">
          <view v-for="(item, index) in timeline" :key="item.title" class="timeline-item">
            <view class="timeline-rail">
              <view :class="['timeline-dot', index === 0 ? 'timeline-dot-active' : '']"></view>
              <view v-if="index < timeline.length - 1" class="timeline-line"></view>
            </view>
            <view class="timeline-content">
              <text class="timeline-period">{{ item.period }}</text>
              <text class="timeline-title serif">{{ item.title }}</text>
              <text class="timeline-desc">{{ item.description }}</text>
            </view>
          </view>
        </view>
      </view>

      <!-- 这个站 -->
      <view class="about-section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">04 / THIS SITE</text>
            <text class="section-title">关于这个站和小程序</text>
          </view>
        </view>
        <view class="paper-card">
          <text class="body-text">这个站点本身就是一个可以反复验证的地方：同一份内容，优化前和优化后各部署一版，把数字摆在明面上。Web 端是主站；你现在看到的是它的 uni-app 微信小程序版本，内容与 Web 同源。</text>
          <view class="stack-list">
            <view v-for="item in aboutStack" :key="item.label" class="stack-row">
              <text class="stack-label">{{ item.label }}</text>
              <text class="stack-value">{{ item.value }}</text>
            </view>
          </view>
          <text class="footnote">小程序不提供头像上传或展示；登录仅用于评论和昵称。AI 助手回答由模型生成，不代表本站立场，涉及事实请自行核对。</text>
        </view>
      </view>

      <!-- 照片墙 -->
      <view class="about-section">
        <view class="section-head">
          <view class="section-head-copy">
            <text class="eyebrow">05 / OFF THE CLOCK</text>
            <text class="section-title">不只写代码</text>
            <text class="section-sub">一些海岸线的照片，来自真实旅途。点开可以看大图。</text>
          </view>
        </view>
        <view class="gallery">
          <view
            v-for="(photo, index) in gallery"
            :key="photo.src"
            :class="['gallery-item', index % 4 === 0 || index % 4 === 3 ? 'gallery-tall' : '']"
            @tap="previewPhoto(index)"
          >
            <image class="gallery-img" :src="photo.src" mode="aspectFill" lazy-load />
            <view class="gallery-shade"></view>
            <text class="gallery-caption">{{ photo.alt }}</text>
          </view>
        </view>
      </view>

      <!-- 联系 -->
      <view class="contact-card">
        <view class="contact-copy">
          <text class="eyebrow contact-eyebrow">SAY HELLO</text>
          <text class="contact-title serif">想聊聊技术，或者只是说声你好？</text>
          <text class="contact-text">欢迎发邮件。小程序里不能直接唤起邮件应用，可以复制地址后在邮件客户端联系。</text>
          <text class="contact-email">{{ contactEmail }}</text>
        </view>
        <view class="contact-actions">
          <button class="btn btn-warm btn-small" hover-class="btn-hover" @tap="copyEmail">复制邮箱地址</button>
          <button class="btn btn-ghost btn-small contact-btn" hover-class="btn-hover" @tap="goProjects">看看项目</button>
        </view>
      </view>

      <!-- AI 入口 -->
      <view class="ai-cta" hover-class="ai-cta-hover" @tap="goAi">
        <view class="ai-cta-head">
          <text class="ai-cta-mark">✦</text>
          <text class="ai-cta-eyebrow">博客 AI 助手</text>
        </view>
        <text class="ai-cta-title serif">{{ site.aiTitle }}</text>
        <text class="ai-cta-text">{{ site.aiDescription }}</text>
        <view class="ai-cta-action">
          <text class="ai-cta-action-text">去提问</text>
          <text class="ai-cta-arrow">→</text>
        </view>
      </view>

      <view class="about-foot">
        <view class="about-foot-line"></view>
        <text class="about-foot-text">写代码，也记录风景。</text>
        <text class="about-foot-link" hover-class="link-hover" @tap="goArticles">去读文章 →</text>
      </view>
    </view>
  </view>
</template>

<style scoped>
.about-head {
  padding: 10rpx 0 8rpx;
}

.about-kicker-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.about-role {
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
  padding: 4rpx 18rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line-soft);
  background-color: var(--bg-elev);
}

.about-headline {
  display: block;
  margin-top: 20rpx;
  font-size: 50rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 0.5rpx;
  color: var(--ink);
}

.about-lede {
  display: block;
  margin-top: 20rpx;
  font-size: 29rpx;
  line-height: 1.85;
  color: var(--ink-2);
}

.about-tags {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  margin-top: 22rpx;
}

.about-tag {
  margin-right: 14rpx;
  margin-bottom: 10rpx;
  padding: 8rpx 20rpx;
  border-radius: 14rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--accent);
  background-color: var(--accent-soft);
}

.about-dashboard {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
  padding: 28rpx 16rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.dash-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.dash-num {
  font-size: 46rpx;
  font-weight: 700;
  line-height: 1.2;
  color: var(--ink);
}

.dash-label {
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
  color: var(--muted);
}

.dash-line {
  width: 2rpx;
  height: 52rpx;
  background-color: var(--line-soft);
}

.about-section {
  margin-top: 44rpx;
}

.section-head-copy {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.paper-card {
  margin-top: 18rpx;
  padding: 34rpx 30rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
}

.body-text {
  display: block;
  font-size: 28rpx;
  line-height: 1.9;
  color: var(--ink-2);
}

.body-text + .body-text {
  margin-top: 22rpx;
}

.skill-card {
  margin-top: 18rpx;
  border-radius: 28rpx;
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  box-shadow: var(--shadow-soft);
  overflow: hidden;
}

.skill-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 24rpx 28rpx;
  border-bottom: 2rpx solid var(--line-soft);
}

.skill-row:last-child {
  border-bottom: none;
}

.skill-label {
  flex-shrink: 0;
  width: 112rpx;
  font-size: 23rpx;
  font-weight: 600;
  line-height: 52rpx;
  letter-spacing: 1rpx;
  color: var(--muted);
}

.skill-items {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
}

.skill-chip {
  margin-right: 12rpx;
  margin-bottom: 10rpx;
  padding: 6rpx 18rpx;
  border-radius: 12rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
  font-size: 24rpx;
  line-height: 1.55;
  color: var(--ink-2);
}

.footnote {
  display: block;
  margin-top: 16rpx;
  font-size: 23rpx;
  line-height: 1.8;
  color: var(--muted);
}

.timeline {
  margin-top: 20rpx;
  padding: 8rpx 0;
}

.timeline-item {
  display: flex;
  flex-direction: row;
  align-items: stretch;
}

.timeline-rail {
  width: 36rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 12rpx;
}

.timeline-dot {
  width: 18rpx;
  height: 18rpx;
  border-radius: 50%;
  background-color: var(--line);
  border: 4rpx solid var(--bg);
  box-shadow: 0 0 0 2rpx var(--line);
  flex-shrink: 0;
}

.timeline-dot-active {
  background-color: var(--warm);
  box-shadow: 0 0 0 2rpx var(--warm);
}

.timeline-line {
  width: 2rpx;
  flex: 1;
  min-height: 50rpx;
  background-color: var(--line-soft);
  margin: 8rpx 0;
}

.timeline-content {
  flex: 1;
  min-width: 0;
  margin-left: 20rpx;
  padding-bottom: 36rpx;
  display: flex;
  flex-direction: column;
}

.timeline-period {
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.6;
  letter-spacing: 1rpx;
  color: var(--warm);
}

.timeline-title {
  margin-top: 4rpx;
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.55;
  color: var(--ink);
}

.timeline-desc {
  margin-top: 8rpx;
  font-size: 27rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.stack-list {
  margin-top: 26rpx;
  padding-top: 8rpx;
  border-top: 2rpx solid var(--line-soft);
}

.stack-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  padding: 16rpx 0;
}

.stack-label {
  flex-shrink: 0;
  width: 150rpx;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.7;
  color: var(--muted);
}

.stack-value {
  flex: 1;
  min-width: 0;
  font-size: 25rpx;
  line-height: 1.7;
  color: var(--ink-2);
}

/* 照片墙 */
.gallery {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
  margin-top: 20rpx;
}

.gallery-item {
  position: relative;
  width: calc(50% - 10rpx);
  height: 300rpx;
  margin-bottom: 20rpx;
  border-radius: 24rpx;
  overflow: hidden;
  background-color: var(--surface-2);
  box-shadow: var(--shadow-soft);
}

.gallery-tall {
  height: 390rpx;
}

.gallery-img {
  display: block;
  width: 100%;
  height: 100%;
}

.gallery-shade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 46%;
  background: linear-gradient(180deg, rgba(10, 12, 16, 0) 0%, rgba(10, 12, 16, 0.72) 100%);
}

.gallery-caption {
  position: absolute;
  left: 20rpx;
  right: 20rpx;
  bottom: 16rpx;
  font-size: 23rpx;
  line-height: 1.5;
  color: #fff7e9;
  text-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.4);
}

/* 联系 */
.contact-card {
  margin-top: 22rpx;
  padding: 36rpx 30rpx 32rpx;
  border-radius: 30rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
}

.contact-eyebrow {
  color: var(--warm);
}

.contact-title {
  display: block;
  margin-top: 12rpx;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.55;
  color: var(--ink);
}

.contact-text {
  display: block;
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

.contact-email {
  display: block;
  margin-top: 14rpx;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.7;
  color: var(--accent);
  word-break: break-all;
}

.contact-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 24rpx;
}

.contact-btn {
  margin-left: 16rpx;
}

/* AI CTA */
.ai-cta {
  margin-top: 30rpx;
  padding: 34rpx 30rpx 30rpx;
  border-radius: 30rpx;
  background-color: var(--ink);
  color: var(--bg);
  box-shadow: 0 16rpx 36rpx rgba(24, 21, 17, 0.16);
}

.ai-cta-hover {
  opacity: 0.9;
}

.ai-cta-head {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.ai-cta-mark {
  width: 52rpx;
  height: 52rpx;
  line-height: 52rpx;
  text-align: center;
  border-radius: 16rpx;
  background-color: var(--warm);
  color: #fff8ec;
  font-size: 28rpx;
}

.ai-cta-eyebrow {
  margin-left: 14rpx;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: 2rpx;
  color: var(--warm);
}

.theme-dark .ai-cta-eyebrow {
  color: #cf8a65;
}

.ai-cta-title {
  display: block;
  margin-top: 20rpx;
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.5;
  color: var(--bg);
}

.ai-cta-text {
  display: block;
  margin-top: 10rpx;
  font-size: 26rpx;
  line-height: 1.75;
  color: var(--bg);
  opacity: 0.76;
}

.ai-cta-action {
  display: flex;
  flex-direction: row;
  align-items: center;
  margin-top: 22rpx;
}

.ai-cta-action-text {
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.6;
  color: var(--warm);
}

.theme-dark .ai-cta-action-text {
  color: #cf8a65;
}

.ai-cta-arrow {
  margin-left: 10rpx;
  font-size: 30rpx;
  line-height: 1.6;
  color: var(--warm);
}

.theme-dark .ai-cta-arrow {
  color: #cf8a65;
}

.about-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48rpx 0 28rpx;
}

.about-foot-line {
  width: 56rpx;
  height: 6rpx;
  border-radius: 6rpx;
  background-color: var(--warm);
  margin-bottom: 20rpx;
}

.about-foot-text {
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--ink-2);
}

.about-foot-link {
  margin-top: 10rpx;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.7;
  color: var(--accent);
}

.link-hover {
  opacity: 0.6;
}
</style>
