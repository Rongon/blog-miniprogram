<script setup lang="ts">
import { API_BASE } from '@/services/http';
import type { InlineToken } from '@/utils/markdown';

defineProps<{
  tokens: InlineToken[];
}>();

function copyText(data: string): void {
  // 小程序不能像桌面/移动浏览器那样直接 call 外部应用；保留链接内容到剪贴板，不额外弹出提示。
  uni.setClipboardData({ data });
}

function onTokenTap(token: InlineToken): void {
  const href = token.href;
  if (!href) return;
  if (href.startsWith('#')) {
    return;
  }
  if (href.startsWith('/pages/')) {
    uni.navigateTo({ url: href });
    return;
  }
  if (/^mailto:/i.test(href)) {
    copyText(href.replace(/^mailto:/i, ''));
    return;
  }
  const absolute = href.startsWith('/') ? `${API_BASE}${href}` : href;
  copyText(absolute);
}
</script>

<template>
  <text class="md-inline" :user-select="true">
    <text
      v-for="(token, index) in tokens"
      :key="index"
      :class="[
        token.type === 'code' ? 'md-inline-code' : 'md-text',
        token.bold ? 'md-bold' : '',
        token.italic ? 'md-italic' : '',
        token.strike ? 'md-strike' : '',
        token.href ? 'md-link' : '',
      ]"
      @tap="onTokenTap(token)"
    >{{ token.text }}</text>
  </text>
</template>

<style scoped>
.md-inline {
  color: inherit;
  font-size: inherit;
  line-height: inherit;
}

.md-text {
  color: inherit;
  font-size: inherit;
  line-height: inherit;
}

.md-bold {
  font-weight: 700;
  color: var(--md-ink, var(--ink));
}

.md-italic {
  font-style: italic;
}

.md-strike {
  text-decoration: line-through;
  opacity: 0.72;
}

.md-link {
  color: var(--md-link, var(--accent));
  text-decoration: underline;
}

.md-inline-code {
  font-family: var(--md-inline-sans, 'STSong', 'Songti SC', serif);
  font-size: 0.9em;
  font-weight: 400;
  line-height: inherit;
  color: var(--md-ink, var(--ink));
  background-color: var(--md-code-bg, var(--code-inline-bg));
  border-radius: var(--md-inline-radius, 8rpx);
  border: var(--md-inline-border, none);
  padding: var(--md-inline-pad, 2rpx 10rpx);
}
</style>
