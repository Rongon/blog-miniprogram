<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import MarkdownInline from '@/components/MarkdownInline.vue';
import { useTheme } from '@/stores/theme';
import { parseMarkdown, type MarkdownBlock, type InlineToken, type TableAlign } from '@/utils/markdown';

const props = withDefaults(
  defineProps<{
    markdown: string;
    selectable?: boolean;
    /** 用于 AI 对话气泡：使用 Flutter ai_chat_page 的紧凑 Markdown 排版。 */
    compact?: boolean;
  }>(),
  { selectable: true, compact: false },
);

type CaptionBlock = { type: 'caption'; text: string };
type RenderBlock = MarkdownBlock | CaptionBlock;

const { themeClass } = useTheme();
const blocks = computed<RenderBlock[]>(() => {
  const parsed = parseMarkdown(props.markdown || '');
  if (props.compact) return parsed;
  return parsed.map((block): RenderBlock => {
    if (block.type !== 'paragraph' || !block.tokens.length) return block;
    const onlyItalic = block.tokens.every(
      (token) =>
        token.italic && !token.bold && !token.strike && token.type === 'text' && !token.href,
    );
    const text = block.tokens.map((token) => token.text).join('').trim();
    return onlyItalic && text.length >= 3 ? { type: 'caption', text } : block;
  });
});
const copiedIndex = ref(-1);
let copyResetTimer: ReturnType<typeof setTimeout> | null = null;

function copyText(data: string, index: number): void {
  uni.setClipboardData({
    data,
    success: () => {
      copiedIndex.value = index;
      if (copyResetTimer !== null) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        copiedIndex.value = -1;
        copyResetTimer = null;
      }, 2000);
    },
  });
}

onBeforeUnmount(() => {
  if (copyResetTimer !== null) clearTimeout(copyResetTimer);
});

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
  <view :class="['markdown', themeClass, compact ? 'markdown-chat' : '']">
    <template v-for="(block, blockIndex) in blocks" :key="blockIndex">
      <view v-if="block.type === 'heading'" :class="['md-heading', `md-h${block.level}`]">
        <MarkdownInline :tokens="block.tokens" />
      </view>

      <view v-else-if="block.type === 'paragraph'" class="md-p">
        <MarkdownInline :tokens="block.tokens" />
      </view>

      <view v-else-if="block.type === 'caption'" class="md-caption">
        <text :user-select="selectable">{{ block.text }}</text>
      </view>

      <view v-else-if="block.type === 'code'" class="md-code">
        <template v-if="compact">
          <view class="md-code-bar">
            <view class="md-code-lang">
              <view class="md-code-terminal"></view>
              <text class="md-code-lang-text">{{ block.lang || 'Code' }}</text>
            </view>
            <view
              class="md-code-copy"
              hover-class="md-copy-hover"
              aria-role="button"
              :aria-label="copiedIndex === blockIndex ? '已复制' : '复制代码'"
              @tap="copyText(block.code, blockIndex)"
            >
              <text v-if="copiedIndex === blockIndex" class="md-code-check">✓</text>
              <view v-else class="md-copy-icon md-code-copy-icon"></view>
            </view>
          </view>
        </template>
        <template v-else>
          <view class="md-code-accent"></view>
          <view
            class="md-copy-btn"
            hover-class="md-copy-hover"
            aria-role="button"
            aria-label="复制代码"
            @tap="copyText(block.code, blockIndex)"
          >
            <view :class="['md-copy-icon', copiedIndex === blockIndex ? 'md-copy-icon-done' : '']"></view>
          </view>
        </template>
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
          <view v-for="(row, rowIndex) in block.rows" :key="`r-${rowIndex}`" :class="['md-tr', rowIndex % 2 === 1 ? 'md-tr-zebra' : '']">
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
        <image class="md-image" :src="block.src" mode="widthFix" lazy-load />
      </view>
    </template>
  </view>
</template>

<style scoped>
/*
 * 文章正文与 Flutter `article_markdown.dart` 的 ArticleColors / GptMarkdown
 * 对齐：宋体 17、1.9 行高、h2 细底线、无竖线灰表头表格、斑马纹、蓝灰代码块。
 */
.markdown {
  --md-ink: #1f0909;
  --md-muted: #6b635e;
  --md-faint: #8a827c;
  --md-rule: #d6d2c9;
  --md-rule-soft: #e4e1d9;
  --md-link: #065588;
  --md-code-bg: #e7e5df;
  --md-th-bg: #dadada;
  --md-zebra: #e8e7e7;
  --md-image-bg: #fbfaf7;
  --md-inline-sans: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', 'STSong', 'Songti SC', monospace;
  --md-inline-radius: 4rpx;
  --md-inline-border: none;
  --md-inline-pad: 4rpx 12rpx;
  width: 100%;
  color: var(--md-ink);
  font-size: 34rpx;
  font-weight: 400;
  line-height: 1.9;
  word-break: break-word;
  overflow-wrap: break-word;
}

.markdown.theme-dark {
  --md-ink: #e8e6e1;
  --md-muted: #9a968f;
  --md-faint: #7c7a76;
  --md-rule: #2e323a;
  --md-rule-soft: #262a31;
  --md-link: #7fb4dd;
  --md-code-bg: #0f1216;
  --md-th-bg: #22262e;
  --md-zebra: #1d2027;
  --md-image-bg: #1d2027;
}

.markdown :deep(.md-text) {
  color: inherit;
}

.markdown :deep(.md-bold) {
  color: var(--md-ink);
}

.markdown :deep(.md-link) {
  color: var(--md-link);
}

.markdown :deep(.md-inline-code) {
  color: var(--md-ink);
  background-color: var(--md-code-bg);
  font-family: var(--md-inline-sans);
  font-size: 0.9em;
  font-weight: 400;
  border-radius: var(--md-inline-radius);
  border: var(--md-inline-border);
  padding: var(--md-inline-pad);
}

.md-heading {
  display: block;
  font-family: 'STSong', 'Songti SC', serif;
  font-weight: 700;
  color: var(--md-ink);
}

.md-h1 {
  margin-top: 60rpx;
  font-size: 60rpx;
  line-height: 1.3;
}

.md-h2 {
  margin-top: 60rpx;
  padding-bottom: 20rpx;
  font-size: 52rpx;
  line-height: 1.35;
  border-bottom: 2rpx solid var(--md-rule-soft);
}

.md-h3 {
  margin-top: 28rpx;
  font-size: 40rpx;
  line-height: 1.4;
}

.md-h4 {
  margin-top: 16rpx;
  font-size: 36rpx;
  line-height: 1.45;
}

.md-h5,
.md-h6 {
  margin-top: 16rpx;
  font-size: 34rpx;
  line-height: 1.5;
}

.md-h1 + .md-p,
.md-h2 + .md-p,
.md-h3 + .md-p,
.md-h4 + .md-p,
.md-h5 + .md-p,
.md-h6 + .md-p {
  margin-top: 22rpx;
}

.md-p {
  margin-bottom: 44rpx;
  color: var(--md-ink);
  font-size: 34rpx;
  font-weight: 400;
  line-height: 1.9;
  white-space: pre-wrap;
}

.md-list {
  margin-bottom: 44rpx;
}

.md-li {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
}

.md-li-marker {
  flex-shrink: 0;
  min-width: 28rpx;
  margin-right: 14rpx;
  color: var(--md-ink);
  font-size: 34rpx;
  font-weight: 400;
  line-height: 1.9;
}

.md-li-body {
  flex: 1;
  min-width: 0;
  color: var(--md-ink);
  font-size: 34rpx;
  font-weight: 400;
  line-height: 1.9;
  white-space: pre-wrap;
}

.md-quote {
  margin: 0;
  padding: 4rpx 0 4rpx 40rpx;
  border-left: 10rpx solid var(--md-rule);
  background-color: transparent;
}

.md-quote-p {
  margin: 0 0 16rpx;
  color: var(--md-muted);
  font-size: 34rpx;
  font-style: italic;
  line-height: 1.9;
  white-space: pre-wrap;
}

.md-quote-p:last-child {
  margin-bottom: 0;
}

.md-hr {
  height: 2rpx;
  margin: 44rpx 0;
  width: 100%;
  background-color: var(--md-rule);
}

.md-figure {
  margin: 20rpx 0 24rpx;
}

.md-image {
  display: block;
  width: 100%;
  border-radius: 0;
  border: 2rpx solid var(--md-rule-soft);
  background-color: var(--md-image-bg);
}

.md-figure-caption {
  display: block;
  margin-top: 0;
  padding: 0;
  color: var(--md-faint);
  font-size: 28rpx;
  line-height: 1.7;
  text-align: left;
}

.md-caption {
  margin: 0 0 44rpx;
  color: var(--md-faint);
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 28rpx;
  font-weight: 400;
  line-height: 1.7;
  text-align: left;
  white-space: pre-wrap;
}

/* 文章代码块：Flutter `_ArticleCodeBlock` —— 左边蓝线、细边框、右上复制图标。 */
.md-code {
  position: relative;
  margin: 0 0 44rpx;
  border-radius: 4rpx;
  border: 2rpx solid var(--md-rule-soft);
  overflow: hidden;
  background-color: var(--md-code-bg);
}

.md-code-accent {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 6rpx;
  background-color: var(--md-link);
}

.md-copy-btn {
  position: absolute;
  z-index: 2;
  top: 8rpx;
  right: 8rpx;
  width: 52rpx;
  height: 52rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--md-muted);
}

.md-copy-icon {
  position: relative;
  width: 24rpx;
  height: 28rpx;
  border: 2rpx solid currentColor;
  border-radius: 4rpx;
}

.md-copy-icon::before {
  content: '';
  position: absolute;
  left: 5rpx;
  top: -8rpx;
  width: 22rpx;
  height: 26rpx;
  border: 2rpx solid currentColor;
  border-radius: 4rpx;
  background-color: var(--md-code-bg);
}

.md-copy-icon-done {
  border-color: var(--md-link);
  color: var(--md-link);
}

.md-copy-hover {
  opacity: 0.6;
}

.md-code-scroll {
  width: 100%;
  background-color: transparent;
}

.md-code-inner {
  display: inline-block;
  min-width: 100%;
  padding: 32rpx 36rpx 32rpx 42rpx;
}

.md-code-text {
  display: block;
  color: var(--md-ink);
  font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 27rpx;
  line-height: 1.65;
  white-space: pre;
  word-break: normal;
  tab-size: 2;
}

.md-table-scroll {
  width: 100%;
  margin: 0 0 52rpx;
  border: none;
  border-radius: 0;
  background-color: transparent;
}

.md-table {
  width: 100%;
  border-bottom: 2rpx solid var(--md-rule-soft);
}

.md-tr {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  border-bottom: 2rpx solid var(--md-rule-soft);
}

.md-tr:last-child {
  border-bottom: none;
}

.md-thead {
  background-color: var(--md-th-bg);
}

.md-tr-zebra {
  background-color: var(--md-zebra);
}

.md-td {
  flex: 1;
  min-width: 0;
  padding: 16rpx 20rpx;
  color: var(--md-ink);
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 30rpx;
  font-weight: 400;
  line-height: 1.5;
  word-break: normal;
  white-space: nowrap;
}

.md-th {
  font-family: sans-serif;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 1.5rpx;
  text-transform: uppercase;
  text-align: left !important;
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

/*
 * AI 对话气泡：Flutter `ai_chat_page.dart` 的 _markdownStyleSheet。
 * 正文 14.5、1.75；引用 paper 底 + accent 左线；代码/行内码方角细边。
 */
.markdown.markdown-chat {
  --md-ink: var(--ink);
  --md-muted: var(--muted);
  --md-faint: var(--muted);
  --md-rule: var(--rule);
  --md-rule-soft: var(--rule);
  --md-link: var(--accent);
  --md-code-bg: var(--paper);
  --md-th-bg: var(--paper);
  --md-zebra: transparent;
  --md-image-bg: var(--paper-alt);
  --md-inline-sans: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', 'STSong', 'Songti SC', monospace;
  --md-inline-radius: 4rpx;
  --md-inline-border: 2rpx solid var(--rule);
  --md-inline-pad: 2rpx 6rpx;
  color: var(--ink);
  font-size: 29rpx;
  line-height: 1.75;
}

.markdown-chat .md-heading {
  margin: 4rpx 0;
  color: var(--ink);
  line-height: 1.5;
}

.markdown-chat .md-h1 {
  margin-top: 4rpx;
  font-size: 44rpx;
  line-height: 1.25;
}

.markdown-chat .md-h2 {
  margin-top: 4rpx;
  padding-bottom: 0;
  font-size: 38rpx;
  border-bottom: none;
  line-height: 1.29;
}

.markdown-chat .md-h3 {
  margin-top: 4rpx;
  font-size: 34rpx;
  line-height: 1.2;
}

.markdown-chat .md-h4,
.markdown-chat .md-h5,
.markdown-chat .md-h6 {
  margin-top: 4rpx;
  font-weight: 700;
  line-height: 1.5;
}

.markdown-chat .md-h4 {
  font-size: 44rpx;
  line-height: 1.25;
}

.markdown-chat .md-h5 {
  font-size: 32rpx;
  letter-spacing: 0.3rpx;
}

.markdown-chat .md-h6 {
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.43;
  letter-spacing: 0.2rpx;
}

.markdown-chat .md-p {
  margin-bottom: 20rpx;
  color: var(--ink);
  font-size: 29rpx;
  line-height: 1.75;
}

.markdown-chat .md-p:last-child {
  margin-bottom: 0;
}

.markdown-chat .md-list {
  margin: 4rpx 0 20rpx;
}

.markdown-chat .md-li {
  margin-bottom: 0;
}

.markdown-chat .md-li-marker {
  color: var(--ink);
  font-size: 27rpx;
  line-height: 1.75;
}

.markdown-chat .md-li-body {
  color: var(--ink);
  font-size: 29rpx;
  line-height: 1.75;
}

.markdown-chat .md-quote {
  margin: 4rpx 0;
  padding: 0 0 0 20rpx;
  border-left: 4rpx solid var(--accent);
  background-color: var(--paper);
}

.markdown-chat .md-quote-p {
  margin-bottom: 20rpx;
  color: var(--ink);
  font-size: 29rpx;
  font-style: normal;
  line-height: 1.75;
}

.markdown-chat .md-hr {
  height: 2rpx;
  width: 100%;
  margin: 36rpx 0;
  background-color: var(--rule);
}

.markdown-chat .md-figure {
  margin: 20rpx 0;
}

.markdown-chat .md-image {
  border: none;
  border-radius: 0;
  background-color: transparent;
}

.markdown-chat .md-code {
  margin: 20rpx 0;
  border: 2rpx solid var(--rule);
  border-radius: 6rpx;
  background-color: var(--paper);
  overflow: hidden;
}

.markdown-chat .md-code-bar {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-height: 64rpx;
  padding: 12rpx 8rpx 0 16rpx;
  background-color: transparent;
  border-bottom: none;
}

.markdown-chat .md-code-lang {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  padding: 10rpx 18rpx;
  border-radius: 14rpx;
  background-color: var(--rule);
}

.markdown-chat .md-code-terminal {
  position: relative;
  width: 26rpx;
  height: 24rpx;
  margin-right: 10rpx;
  border: 2rpx solid var(--muted);
  border-radius: 4rpx;
  color: var(--muted);
}

.markdown-chat .md-code-terminal::after {
  content: '>';
  position: absolute;
  left: 3rpx;
  top: 0;
  font-family: monospace;
  font-size: 18rpx;
  font-weight: 700;
  line-height: 22rpx;
}

.markdown-chat .md-code-lang-text {
  color: var(--muted);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.6rpx;
}

.markdown-chat .md-code-copy {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background-color: var(--rule);
  color: var(--muted);
}

.markdown-chat .md-code-copy-icon {
  width: 30rpx;
  height: 32rpx;
  color: var(--muted);
}

.markdown-chat .md-code-copy-icon::before {
  left: 4rpx;
  top: -8rpx;
  width: 26rpx;
  height: 30rpx;
  background-color: var(--rule);
}

.markdown-chat .md-code-check {
  color: var(--muted);
  font-size: 34rpx;
  font-weight: 600;
  line-height: 1;
}

.markdown-chat .md-code-scroll {
  background-color: transparent;
}

.markdown-chat .md-code-inner {
  padding: 16rpx 24rpx 24rpx;
}

.markdown-chat .md-code-text {
  color: var(--ink);
  font-size: 25rpx;
  line-height: 1.7;
}

.markdown-chat .md-table-scroll {
  margin: 20rpx 0;
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
  background-color: transparent;
}

.markdown-chat .md-table {
  border-bottom: none;
}

.markdown-chat .md-tr {
  border-bottom-color: var(--rule);
}

.markdown-chat .md-thead {
  background-color: var(--paper);
}

.markdown-chat .md-td {
  padding: 10rpx 16rpx;
  color: var(--ink);
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 29rpx;
  line-height: 1.75;
  border-right: 2rpx solid var(--rule);
}

.markdown-chat .md-td:last-child {
  border-right: none;
}

.markdown-chat .md-th {
  font-family: 'STSong', 'Songti SC', serif;
  font-size: 29rpx;
  font-weight: 400;
  line-height: 1.75;
  letter-spacing: 0;
  text-transform: none;
}
</style>
