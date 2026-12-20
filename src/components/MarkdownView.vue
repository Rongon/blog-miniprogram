<script setup lang="ts">
import { computed } from 'vue';
import MarkdownInline from '@/components/MarkdownInline.vue';
import { parseMarkdown, type MarkdownBlock, type InlineToken, type TableAlign } from '@/utils/markdown';

const props = withDefaults(
  defineProps<{
    markdown: string;
    selectable?: boolean;
    /** 用于 AI 对话气泡：缩小标题、段距与代码字号，保留完整 Markdown 能力。 */
    compact?: boolean;
  }>(),
  { selectable: true, compact: false },
);

type ImageBlock = Extract<MarkdownBlock, { type: 'image' }>;

const blocks = computed<MarkdownBlock[]>(() => parseMarkdown(props.markdown || ''));
const imageBlocks = computed<ImageBlock[]>(() =>
  blocks.value.filter((block): block is ImageBlock => block.type === 'image'),
);

function copyText(data: string, message: string): void {
  uni.setClipboardData({
    data,
    success: () => {
      uni.showToast({ title: message, icon: 'none', duration: 2200 });
    },
    fail: () => {
      uni.showToast({ title: '复制失败，请长按文本手动复制', icon: 'none' });
    },
  });
}

function previewImage(src: string): void {
  const urls = imageBlocks.value.map((item) => item.src);
  if (!urls.length) return;
  uni.previewImage({
    urls,
    current: src,
    fail: () => {
      uni.showToast({ title: '图片预览失败，请稍后重试', icon: 'none' });
    },
  });
}

function listMarker(block: Extract<MarkdownBlock, { type: 'list' }>, index: number): string {
  return block.ordered ? `${block.start + index}.` : '•';
}

function alignClass(align: TableAlign | undefined): string {
  return `md-align-${align || 'none'}`;
}

function tableStyle(columns: number): string {
  const minWidth = columns > 3 ? `${columns * 190}rpx` : '100%';
  return `min-width: ${minWidth};`;
}

function quoteTokens(block: Extract<MarkdownBlock, { type: 'quote' }>): InlineToken[][] {
  return block.paragraphs;
}
</script>

<template>
  <view :class="['markdown', compact ? 'markdown-chat' : '']">
    <template v-for="(block, blockIndex) in blocks" :key="blockIndex">
      <view v-if="block.type === 'heading'" :class="['md-heading', `md-h${block.level}`]">
        <MarkdownInline :tokens="block.tokens" />
      </view>

      <view v-else-if="block.type === 'paragraph'" class="md-p">
        <MarkdownInline :tokens="block.tokens" />
      </view>

      <view v-else-if="block.type === 'code'" class="md-code">
        <view class="md-code-bar">
          <text class="md-code-lang">{{ block.lang || '代码' }}</text>
          <text class="md-copy-btn" hover-class="md-copy-hover" @tap="copyText(block.code, '代码已复制')">复制</text>
        </view>
        <scroll-view class="md-code-scroll" scroll-x>
          <view class="md-code-inner">
            <text class="md-code-text" :user-select="selectable">{{ block.code }}</text>
          </view>
        </scroll-view>
      </view>

      <view v-else-if="block.type === 'list'" class="md-list">
        <view v-for="(item, itemIndex) in block.items" :key="itemIndex" class="md-li">
          <text class="md-li-marker">{{ listMarker(block, itemIndex) }}</text>
          <view class="md-li-body">
            <MarkdownInline :tokens="item" />
          </view>
        </view>
      </view>

      <view v-else-if="block.type === 'quote'" class="md-quote">
        <view v-for="(paragraph, quoteIndex) in quoteTokens(block)" :key="quoteIndex" class="md-quote-p">
          <MarkdownInline :tokens="paragraph" />
        </view>
      </view>

      <scroll-view v-else-if="block.type === 'table'" class="md-table-scroll" scroll-x>
        <view class="md-table" :style="tableStyle(block.header.length)">
          <view class="md-tr md-thead">
            <view
              v-for="(cell, cellIndex) in block.header"
              :key="`h-${cellIndex}`"
              :class="['md-td', 'md-th', alignClass(block.align[cellIndex])]"
            >
              <MarkdownInline :tokens="cell" />
            </view>
          </view>
          <view v-for="(row, rowIndex) in block.rows" :key="`r-${rowIndex}`" class="md-tr">
            <view
              v-for="(cell, cellIndex) in row"
              :key="`c-${rowIndex}-${cellIndex}`"
              :class="['md-td', alignClass(block.align[cellIndex])]"
            >
              <MarkdownInline :tokens="cell" />
            </view>
          </view>
        </view>
      </scroll-view>

      <view v-else-if="block.type === 'hr'" class="md-hr"></view>

      <view v-else-if="block.type === 'image'" class="md-figure">
        <image class="md-image" :src="block.src" mode="widthFix" lazy-load @tap="previewImage(block.src)" />
        <text v-if="block.alt" class="md-figure-caption">{{ block.alt }}</text>
      </view>
    </template>
  </view>
</template>

<style scoped>
.markdown {
  width: 100%;
  color: var(--ink);
  font-size: 32rpx;
  line-height: 1.88;
  word-break: break-word;
  overflow-wrap: break-word;
}

.md-heading {
  margin-top: 54rpx;
  margin-bottom: 20rpx;
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'STSong', serif;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.45;
  letter-spacing: 0.5rpx;
}

.md-h1 {
  margin-top: 24rpx;
  font-size: 46rpx;
  line-height: 1.4;
}

.md-h2 {
  position: relative;
  padding-left: 26rpx;
  font-size: 40rpx;
}

.md-h2::before {
  content: '';
  position: absolute;
  left: 0;
  top: 14rpx;
  bottom: 14rpx;
  width: 8rpx;
  border-radius: 8rpx;
  background-color: var(--warm);
}

.md-h3 {
  font-size: 36rpx;
}

.md-h4,
.md-h5,
.md-h6 {
  font-size: 32rpx;
  margin-top: 38rpx;
}

.md-p {
  margin-bottom: 26rpx;
  color: var(--ink);
  font-size: 32rpx;
  line-height: 1.9;
  letter-spacing: 0.4rpx;
  white-space: pre-wrap;
}

.md-list {
  margin: 6rpx 0 28rpx;
}

.md-li {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  margin-bottom: 12rpx;
}

.md-li-marker {
  width: 48rpx;
  flex-shrink: 0;
  color: var(--warm);
  font-weight: 700;
  font-size: 30rpx;
  line-height: 1.9;
}

.md-li-body {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font-size: 31rpx;
  line-height: 1.9;
  white-space: pre-wrap;
}

.md-quote {
  margin: 28rpx 0;
  padding: 22rpx 28rpx;
  border-left: 8rpx solid var(--accent);
  border-radius: 0 20rpx 20rpx 0;
  background-color: var(--accent-soft);
}

.md-quote-p {
  color: var(--ink);
  font-size: 30rpx;
  line-height: 1.85;
  white-space: pre-wrap;
  margin-bottom: 10rpx;
}

.md-quote-p:last-child {
  margin-bottom: 0;
}

.md-hr {
  height: 2rpx;
  margin: 48rpx auto;
  width: 140rpx;
  background-color: var(--line);
}

.md-figure {
  margin: 34rpx 0 40rpx;
}

.md-image {
  width: 100%;
  border-radius: 22rpx;
  background-color: var(--surface-2);
  display: block;
}

.md-figure-caption {
  display: block;
  margin-top: 14rpx;
  padding: 0 6rpx;
  color: var(--muted);
  font-size: 24rpx;
  line-height: 1.65;
  text-align: center;
}

/* 代码块：深色终端感，允许横向滚动 + 一键复制 + 长按选择 */
.md-code {
  margin: 30rpx 0 38rpx;
  border-radius: 22rpx;
  overflow: hidden;
  background-color: var(--code-bg);
  box-shadow: 0 10rpx 28rpx rgba(0, 0, 0, 0.16);
}

.md-code-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 72rpx;
  padding: 0 24rpx;
  background-color: var(--code-bar);
  border-bottom: 1rpx solid rgba(255, 255, 255, 0.08);
}

.md-code-lang {
  color: var(--code-muted);
  font-size: 22rpx;
  line-height: 1.4;
  letter-spacing: 3rpx;
  text-transform: uppercase;
  font-family: 'SFMono-Regular', Menlo, Consolas, monospace;
}

.md-copy-btn {
  color: #e9e2d5;
  font-size: 23rpx;
  line-height: 1.4;
  padding: 10rpx 22rpx;
  border-radius: 999rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.24);
  background-color: rgba(255, 255, 255, 0.06);
}

.md-copy-hover {
  opacity: 0.65;
}

.md-code-scroll {
  width: 100%;
  background-color: var(--code-bg);
}

.md-code-inner {
  display: inline-block;
  min-width: 100%;
  padding: 26rpx 28rpx 30rpx;
}

.md-code-text {
  display: block;
  color: var(--code-ink);
  font-family: 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace;
  font-size: 25rpx;
  line-height: 1.75;
  white-space: pre;
  word-break: normal;
  tab-size: 2;
}

.md-table-scroll {
  width: 100%;
  margin: 28rpx 0 36rpx;
  border-radius: 20rpx;
  border: 2rpx solid var(--line-soft);
  background-color: var(--surface);
}

.md-table {
  width: 100%;
}

.md-tr {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  border-bottom: 2rpx solid var(--line-soft);
}

.md-tr:last-child {
  border-bottom: none;
}

.md-thead {
  background-color: var(--surface-2);
}

.md-td {
  flex: 1;
  min-width: 0;
  padding: 20rpx 20rpx;
  font-size: 25rpx;
  line-height: 1.7;
  color: var(--ink);
  word-break: break-word;
}

.md-th {
  font-weight: 700;
  color: var(--ink);
}

.md-align-left {
  text-align: left;
}

.md-align-center {
  text-align: center;
}

.md-align-right {
  text-align: right;
}

/* AI 对话气泡：纸面正文、墨色标题，代码/引用都留在纸面体系内 */
.markdown.markdown-chat {
  font-size: 27rpx;
  line-height: 1.78;
  letter-spacing: 0.2rpx;
  color: var(--ink);
}

.markdown-chat .md-heading {
  margin-top: 26rpx;
  margin-bottom: 12rpx;
  letter-spacing: 0;
  color: var(--ink);
}

.markdown-chat .md-heading:first-child {
  margin-top: 0;
}

.markdown-chat .md-h1 {
  margin-top: 4rpx;
  font-size: 34rpx;
  line-height: 1.45;
}

.markdown-chat .md-h2 {
  padding-left: 0;
  font-size: 31rpx;
  line-height: 1.5;
}

.markdown-chat .md-h2::before {
  display: none;
}

.markdown-chat .md-h3 {
  font-size: 29rpx;
}

.markdown-chat .md-h4,
.markdown-chat .md-h5,
.markdown-chat .md-h6 {
  margin-top: 20rpx;
  font-size: 27rpx;
}

.markdown-chat .md-p {
  margin-bottom: 16rpx;
  color: var(--ink);
  font-size: 27rpx;
  line-height: 1.78;
  letter-spacing: 0.2rpx;
}

.markdown-chat .md-p:last-child {
  margin-bottom: 0;
}

.markdown-chat .md-list {
  margin: 6rpx 0 16rpx;
}

.markdown-chat .md-li {
  margin-bottom: 8rpx;
}

.markdown-chat .md-li-marker {
  width: 34rpx;
  font-size: 25rpx;
  line-height: 1.8;
  color: var(--muted);
}

.markdown-chat .md-li-body {
  color: var(--ink);
  font-size: 27rpx;
  line-height: 1.8;
}

.markdown-chat .md-quote {
  margin: 18rpx 0;
  padding: 16rpx 20rpx;
  border-left: 6rpx solid var(--accent);
  border-radius: 0;
  background-color: var(--bg-elev);
}

.markdown-chat .md-quote-p {
  margin-bottom: 8rpx;
  color: var(--ink);
  font-size: 25rpx;
  line-height: 1.75;
}

.markdown-chat .md-hr {
  width: 100%;
  height: 2rpx;
  margin: 26rpx 0;
  background-color: var(--line-soft);
}

.markdown-chat .md-figure {
  margin: 18rpx 0 20rpx;
}

.markdown-chat .md-image {
  border-radius: 16rpx;
  border: 2rpx solid var(--line-soft);
}

.markdown-chat .md-figure-caption {
  margin-top: 10rpx;
  font-size: 22rpx;
  text-align: left;
}

.markdown-chat .md-code {
  margin: 18rpx 0 20rpx;
  border-radius: 18rpx;
  border: 2rpx solid var(--line);
  background-color: var(--bg-elev);
  box-shadow: none;
}

.markdown-chat .md-code-bar {
  height: 58rpx;
  padding: 0 18rpx;
  background-color: var(--surface-2);
  border-bottom: 2rpx solid var(--line-soft);
}

.markdown-chat .md-code-lang {
  color: var(--muted);
  font-size: 21rpx;
  letter-spacing: 2rpx;
}

.markdown-chat .md-copy-btn {
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line);
  background-color: var(--surface);
  color: var(--ink-2);
  font-size: 22rpx;
  line-height: 1.4;
}

.markdown-chat .md-code-scroll {
  background-color: var(--bg-elev);
}

.markdown-chat .md-code-inner {
  padding: 20rpx 22rpx 24rpx;
}

.markdown-chat .md-code-text {
  color: var(--ink);
  font-size: 22rpx;
  line-height: 1.72;
}

.markdown-chat .md-table-scroll {
  margin: 18rpx 0 20rpx;
  border-radius: 16rpx;
  border-color: var(--line);
  background-color: var(--bg-elev);
}

.markdown-chat .md-thead {
  background-color: var(--surface-2);
}

.markdown-chat .md-tr {
  border-bottom-color: var(--line-soft);
}

.markdown-chat .md-td {
  padding: 14rpx 14rpx;
  font-size: 23rpx;
  color: var(--ink);
}
</style>
