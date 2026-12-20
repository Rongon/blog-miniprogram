<script setup lang="ts">
import { API_BASE } from '@/services/http';
import type { InlineToken } from '@/utils/markdown';

defineProps<{
  tokens: InlineToken[];
}>();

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

function onTokenTap(token: InlineToken): void {
  const href = token.href;
  if (!href) return;
  if (href.startsWith('#')) {
    uni.showToast({ title: '文内锚点跳转暂未支持，可长按或滚动查找', icon: 'none' });
    return;
  }
  if (href.startsWith('/pages/')) {
    uni.navigateTo({
      url: href,
      fail: () => {
        uni.showToast({ title: '页面暂不可用', icon: 'none' });
      },
    });
    return;
  }
  if (/^mailto:/i.test(href)) {
    copyText(href.replace(/^mailto:/i, ''), '邮箱地址已复制');
    return;
  }
  const absolute = href.startsWith('/') ? `${API_BASE}${href}` : href;
  copyText(absolute, href.startsWith('/') ? '站内链接已复制，可在浏览器打开' : '链接已复制，可在浏览器打开');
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
