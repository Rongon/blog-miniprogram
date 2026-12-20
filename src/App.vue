<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { applyNativeTheme, initTheme } from '@/stores/theme';
import { fetchMe, hydrateAuth, useAuth } from '@/stores/auth';

onLaunch(() => {
  initTheme();
  hydrateAuth();
  const { state } = useAuth();
  if (state.token) {
    void fetchMe().catch(() => undefined);
  }
});

onShow(() => {
  applyNativeTheme();
});
</script>

<style>
/* 页面底色与文章/AI 正文沿用现有主题；内容卡片和控件对齐 React Native 端的圆角卡片体系。 */
.theme-light {
  --paper: #f6f2e9;
  --paper-alt: #ede8dc;
  --ink: #1a1a1a;
  --muted: #6b665c;
  --rule: #d5cebe;
  --accent: #1f3a5f;
  --danger: #b3261e;
  --card: #fffdf8;
  --card-soft: #f7f1e7;
  --card-border: #e7ddcc;
  --accent-warm: #9e4a30;
  --tag-bg: #e8eef4;
  --tag-ink: #2c4a62;
  --card-shadow: 0 10rpx 28rpx rgba(74, 52, 32, 0.08);
  --bg: var(--paper);
  --bg-elev: var(--paper-alt);
  --surface: var(--paper);
  --surface-2: var(--paper-alt);
  --ink-2: var(--ink);
  --line: var(--rule);
  --line-soft: var(--rule);
  --accent-2: var(--accent);
  --accent-soft: var(--paper-alt);
  --accent-contrast: var(--paper);
  --warm: var(--accent);
  --warm-soft: var(--paper-alt);
  --success: var(--accent);
  --danger-soft: var(--paper-alt);
  --code-bg: #f6f2e9;
  --code-bar: #f6f2e9;
  --code-ink: #1a1a1a;
  --code-muted: #6b665c;
  --code-inline-bg: #f6f2e9;
  --code-inline-ink: #1a1a1a;
  --shadow: none;
  --shadow-soft: none;
}

.theme-dark {
  --paper: #15161a;
  --paper-alt: #1f2027;
  --ink: #e9e5da;
  --muted: #9a948a;
  --rule: #34353d;
  --accent: #9db9da;
  --danger: #f2b8b5;
  --card: #22232b;
  --card-soft: #1b1c22;
  --card-border: #343640;
  --accent-warm: #e6a886;
  --tag-bg: #26323e;
  --tag-ink: #b7cee2;
  --card-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.28);
  --bg: var(--paper);
  --bg-elev: var(--paper-alt);
  --surface: var(--paper);
  --surface-2: var(--paper-alt);
  --ink-2: var(--ink);
  --line: var(--rule);
  --line-soft: var(--rule);
  --accent-2: var(--accent);
  --accent-soft: var(--paper-alt);
  --accent-contrast: var(--paper);
  --warm: var(--accent);
  --warm-soft: var(--paper-alt);
  --success: var(--accent);
  --danger-soft: var(--paper-alt);
  --code-bg: #15161a;
  --code-bar: #15161a;
  --code-ink: #e9e5da;
  --code-muted: #9a948a;
  --code-inline-bg: #15161a;
  --code-inline-ink: #e9e5da;
  --shadow: none;
  --shadow-soft: none;
}

page {
  background-color: #f6f2e9;
  color: #1a1a1a;
  font-family: 'STSong', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
  font-size: 28rpx;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

view, text, scroll-view, input, textarea, button, image {
  box-sizing: border-box;
}

.page {
  position: relative;
  min-height: 100vh;
  background-color: var(--paper);
  color: var(--ink);
  font-family: 'STSong', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
}

.serif {
  font-family: 'STSong', 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'SimSun', serif;
}

.page-tab {
  padding-top: var(--status-bar-height);
}

.page-stack {
  padding-bottom: 96rpx;
}

/* 报纸风的最小公共件：细线、按钮、文本域。 */
.rule {
  height: 2rpx;
  background-color: var(--rule);
}

.text-field {
  width: 100%;
  background-color: var(--paper-alt);
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
  color: var(--ink);
  font-family: inherit;
}

.text-field-focus {
  border-color: var(--accent);
}

.placeholder {
  color: var(--muted);
}

.link-button {
  display: inline-block;
  padding: 8rpx 4rpx;
  color: var(--accent);
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.4;
  background: transparent;
}

.text-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 14rpx;
  min-height: 46rpx;
  width: auto;
  background: transparent;
  border: 2rpx solid var(--rule);
  border-radius: 4rpx;
  color: var(--ink);
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.2;
}

.text-button::after,
.outlined-button::after,
.filled-button::after {
  border: none;
}

.outlined-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto;
  margin: 0;
  padding: 0 44rpx;
  height: 88rpx;
  border: 2rpx solid var(--card-border);
  border-radius: 999rpx;
  background-color: var(--card);
  color: var(--accent-warm);
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.2;
}

.filled-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto;
  margin: 0;
  padding: 0 44rpx;
  height: 88rpx;
  border: 2rpx solid var(--ink);
  border-radius: 999rpx;
  background-color: var(--ink);
  color: var(--paper);
  font-size: 28rpx;
  font-weight: 500;
  line-height: 1.2;
}

.pressed {
  opacity: 0.72;
}
</style>
