<script setup lang="ts">
import { onLaunch, onShow } from '@dcloudio/uni-app';
import { applyNativeTheme, initTheme } from '@/stores/theme';
import { fetchMe, hydrateAuth, useAuth } from '@/stores/auth';

onLaunch(() => {
  initTheme();
  hydrateAuth();
  const { state } = useAuth();
  // 有本地 token 时后台校验一次：401 会清登录态，网络失败不会误清。未登录不发起请求。
  if (state.token) {
    void fetchMe().catch(() => undefined);
  }
});

onShow(() => {
  applyNativeTheme();
});
</script>

<style>
/* ============================================================
   Rongon 博客小程序 · 全局主题与基础组件样式
   暖米白纸张 + 墨蓝 / 深炭色夜间阅读；不依赖任何 UI 组件库。
   ============================================================ */
.theme-light {
  --bg: #f6f1e7;
  --bg-elev: #fbf8f2;
  --surface: #fffdf8;
  --surface-2: #efe8da;
  --ink: #25231f;
  --ink-2: #4c4841;
  --muted: #7c7568;
  --line: #ded3c1;
  --line-soft: #eae1d2;
  --accent: #2f5d82;
  --accent-2: #456f93;
  --accent-soft: #e3ebf1;
  --accent-contrast: #ffffff;
  --warm: #b05a3c;
  --warm-soft: #f4e5db;
  --gold: #9a7a3f;
  --success: #3f715a;
  --danger: #b3443c;
  --danger-soft: #f8e7e4;
  --code-bg: #20252b;
  --code-bar: #181c21;
  --code-ink: #ebe5d8;
  --code-muted: #9ba4ad;
  --code-inline-bg: #efe7d8;
  --code-inline-ink: #8a3b28;
  --shadow: 0 12rpx 36rpx rgba(58, 42, 22, 0.08);
  --shadow-soft: 0 4rpx 16rpx rgba(58, 42, 22, 0.05);
  --glow-warm: rgba(214, 166, 118, 0.2);
  --glow-accent: rgba(112, 151, 184, 0.13);
  --hero-ink: #fbf5ea;
  --hero-sub: rgba(251, 245, 234, 0.82);
  --mask: rgba(24, 21, 17, 0.56);
}

.theme-dark {
  --bg: #15161a;
  --bg-elev: #1b1d22;
  --surface: #202228;
  --surface-2: #282b32;
  --ink: #f1ece1;
  --ink-2: #d4cec1;
  --muted: #9c978b;
  --line: #3a3d47;
  --line-soft: #2d3038;
  --accent: #8bb4d6;
  --accent-2: #a5c8e4;
  --accent-soft: #263544;
  --accent-contrast: #10212f;
  --warm: #e09573;
  --warm-soft: #3c2b24;
  --gold: #d1b171;
  --success: #88c2a6;
  --danger: #f09a91;
  --danger-soft: #3d2625;
  --code-bg: #0f1114;
  --code-bar: #0a0c0f;
  --code-ink: #ebe5d8;
  --code-muted: #88919b;
  --code-inline-bg: #2b3038;
  --code-inline-ink: #f0bd9f;
  --shadow: 0 12rpx 36rpx rgba(0, 0, 0, 0.3);
  --shadow-soft: 0 4rpx 16rpx rgba(0, 0, 0, 0.22);
  --glow-warm: rgba(224, 149, 115, 0.08);
  --glow-accent: rgba(139, 180, 214, 0.07);
  --hero-ink: #fbf5ea;
  --hero-sub: rgba(251, 245, 234, 0.84);
  --mask: rgba(0, 0, 0, 0.62);
}

page {
  background-color: #f6f1e7;
  color: #25231f;
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'STSong', 'SimSun', serif;
  font-size: 30rpx;
  line-height: 1.7;
  -webkit-font-smoothing: antialiased;
}

view,
text,
scroll-view,
input,
textarea,
button,
image {
  box-sizing: border-box;
}

.page {
  position: relative;
  min-height: 100vh;
  background-color: var(--bg);
  color: var(--ink);
  background-image: radial-gradient(circle at 8% 0%, var(--glow-warm) 0, transparent 42%), radial-gradient(circle at 96% 4%, var(--glow-accent) 0, transparent 38%);
  background-repeat: no-repeat;
  transition: background-color 0.24s ease, color 0.24s ease;
}

.page-tab {
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
}

.page-stack {
  padding-bottom: calc(64rpx + env(safe-area-inset-bottom));
}

.shell {
  padding-left: 32rpx;
  padding-right: 32rpx;
}

.serif {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'STSong', 'SimSun', serif;
}

.eyebrow {
  display: block;
  font-size: 21rpx;
  line-height: 1.5;
  letter-spacing: 5rpx;
  text-transform: uppercase;
  font-weight: 700;
  color: var(--warm);
}

.muted {
  color: var(--muted);
}

.ink-2 {
  color: var(--ink-2);
}

.meta {
  font-size: 24rpx;
  line-height: 1.65;
  color: var(--muted);
}

.header-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.gap-top-lg {
  margin-top: 48rpx;
}

/* 顶部刊头：所有主页面共享的纸张感报头 */
.masthead {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding-top: 28rpx;
  padding-bottom: 22rpx;
}

.masthead-brand {
  display: flex;
  flex-direction: row;
  align-items: center;
}

.brand-mark {
  width: 68rpx;
  height: 68rpx;
  border-radius: 20rpx;
  background-color: var(--ink);
  color: var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1;
}

.brand-text {
  margin-left: 18rpx;
  display: flex;
  flex-direction: column;
}

.brand-name {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 34rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
  line-height: 1.35;
  color: var(--ink);
}

.brand-sub {
  font-size: 20rpx;
  letter-spacing: 2rpx;
  color: var(--muted);
  line-height: 1.5;
}

.masthead-rule {
  height: 2rpx;
  background-color: var(--line);
  margin-bottom: 8rpx;
}

/* 按钮 */
.btn {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  width: auto;
  height: 88rpx;
  margin: 0;
  padding: 0 38rpx;
  border: none;
  border-radius: 24rpx;
  background-color: var(--accent);
  color: var(--accent-contrast);
  font-size: 29rpx;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 1rpx;
  text-align: center;
  overflow: visible;
}

.btn::after {
  border: none;
}

.btn-hover {
  opacity: 0.82;
  transform: translateY(1rpx);
}

.btn-block {
  display: flex;
  width: 100%;
}

.btn-ghost {
  background-color: transparent;
  color: var(--ink);
  border: 2rpx solid var(--line);
}

.btn-soft {
  background-color: var(--accent-soft);
  color: var(--accent);
}

.btn-ink {
  background-color: var(--ink);
  color: var(--surface);
  border: 2rpx solid var(--ink);
}

.btn-warm {
  background-color: var(--warm);
  color: #fffaf3;
}

.btn-danger {
  background-color: var(--danger-soft);
  color: var(--danger);
  border: 2rpx solid transparent;
}

.btn-small {
  height: 64rpx;
  padding: 0 26rpx;
  border-radius: 18rpx;
  font-size: 25rpx;
}

.btn-tiny {
  height: 56rpx;
  padding: 0 22rpx;
  border-radius: 16rpx;
  font-size: 24rpx;
}

.btn-disabled {
  opacity: 0.45;
}

.mini-link {
  display: inline-flex;
  align-items: center;
  color: var(--accent);
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.5;
}

/* 标签与卡片 */
.chip {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  padding: 8rpx 22rpx;
  border-radius: 999rpx;
  border: 2rpx solid var(--line);
  background-color: var(--bg-elev);
  color: var(--ink-2);
  font-size: 24rpx;
  line-height: 1.45;
  white-space: nowrap;
}

.chip-active {
  background-color: var(--accent);
  border-color: var(--accent);
  color: var(--accent-contrast);
  font-weight: 600;
}

.chip-warm {
  background-color: var(--warm-soft);
  border-color: transparent;
  color: var(--warm);
}

.chip-row {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
}

.chip-row .chip {
  margin-right: 14rpx;
  margin-bottom: 14rpx;
}

.card {
  background-color: var(--surface);
  border: 2rpx solid var(--line-soft);
  border-radius: 28rpx;
  box-shadow: var(--shadow);
}

.soft-card {
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line-soft);
  border-radius: 24rpx;
}

.section-head {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  margin: 52rpx 0 24rpx;
}

.section-title {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
}

.section-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--muted);
  line-height: 1.5;
}

.section-more {
  font-size: 25rpx;
  color: var(--accent);
  font-weight: 600;
  padding: 8rpx 0 6rpx 24rpx;
  flex-shrink: 0;
}

.divider {
  height: 2rpx;
  background-color: var(--line-soft);
}

.page-title {
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 58rpx;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: 1rpx;
  color: var(--ink);
}

.page-lead {
  margin-top: 16rpx;
  font-size: 28rpx;
  line-height: 1.8;
  color: var(--ink-2);
}

/* 表单 */
.field {
  width: 100%;
  height: 92rpx;
  padding: 0 24rpx;
  border-radius: 22rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
  color: var(--ink);
  font-size: 29rpx;
  line-height: 1.5;
}

.field-area {
  width: 100%;
  min-height: 190rpx;
  padding: 22rpx 24rpx;
  border-radius: 22rpx;
  background-color: var(--bg-elev);
  border: 2rpx solid var(--line);
  color: var(--ink);
  font-size: 29rpx;
  line-height: 1.7;
}

.field-placeholder {
  color: var(--muted);
  opacity: 0.7;
}

.avatar-badge {
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  background-color: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Songti SC', 'Noto Serif CJK SC', 'STSong', serif;
  font-size: 30rpx;
  font-weight: 700;
  flex-shrink: 0;
}

.pill-note {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background-color: var(--surface-2);
  color: var(--ink-2);
  font-size: 23rpx;
  line-height: 1.5;
}
</style>
