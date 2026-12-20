import { computed, ref } from 'vue';

export type ThemeName = 'light' | 'dark';
export type ThemeMode = 'system' | ThemeName;

const STORAGE_KEY = 'nognor:theme';

function readSystemTheme(): ThemeName {
  try {
    const info = uni.getSystemInfoSync() as { theme?: string };
    return info.theme === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readStoredMode(): ThemeMode | null {
  try {
    const stored = uni.getStorageSync(STORAGE_KEY);
    return stored === 'dark' || stored === 'light' || stored === 'system' ? stored : null;
  } catch {
    return null;
  }
}

const systemTheme = ref<ThemeName>(readSystemTheme());
const mode = ref<ThemeMode>(readStoredMode() ?? 'system');
const theme = computed<ThemeName>(() => (mode.value === 'system' ? systemTheme.value : mode.value));

/** 与 Flutter 端 theme.dart 的浅/深两套日报色保持一致。 */
export const THEME_COLORS = {
  light: {
    background: '#F6F2E9',
    navBackground: '#F6F2E9',
    navFront: '#000000' as const,
    tabBackground: '#F6F2E9',
    tabBorder: '#D5CEBE',
    tabColor: '#6B665C',
    tabSelected: '#1F3A5F',
  },
  dark: {
    background: '#15161A',
    navBackground: '#15161A',
    navFront: '#ffffff' as const,
    tabBackground: '#15161A',
    tabBorder: '#34353D',
    tabColor: '#9A948A',
    tabSelected: '#9DB9DA',
  },
};

function safeCall(task: () => void): void {
  try {
    task();
  } catch {
    // 非 tabBar 页面不支持对应原生样式接口，失败不影响页面内容。
  }
}

/** 同步原生导航栏、窗口背景与 tabBar 配色。 */
export function applyNativeTheme(): void {
  const colors = THEME_COLORS[theme.value];
  safeCall(() =>
    uni.setNavigationBarColor({
      frontColor: colors.navFront,
      backgroundColor: colors.navBackground,
      animation: { duration: 180, timingFunc: 'easeInOut' },
      fail: () => undefined,
    }),
  );
  safeCall(() =>
    uni.setBackgroundColor({
      backgroundColor: colors.background,
      backgroundColorTop: colors.background,
      backgroundColorBottom: colors.background,
      fail: () => undefined,
    }),
  );
  safeCall(() =>
    uni.setTabBarStyle({
      color: colors.tabColor,
      selectedColor: colors.tabSelected,
      backgroundColor: colors.tabBackground,
      borderStyle: theme.value === 'dark' ? 'black' : 'white',
      fail: () => undefined,
    }),
  );
}

export function setTheme(name: ThemeMode): void {
  mode.value = name;
  try {
    uni.setStorageSync(STORAGE_KEY, name);
  } catch {
    // 持久化失败时仍允许本次会话切换主题。
  }
  applyNativeTheme();
}

/** 与 Flutter 一致：跟随系统 → 浅色 → 深色 → 跟随系统。 */
export function toggleTheme(): ThemeMode {
  const next: ThemeMode = mode.value === 'system' ? 'light' : mode.value === 'light' ? 'dark' : 'system';
  setTheme(next);
  return next;
}

export function initTheme(): void {
  systemTheme.value = readSystemTheme();
  mode.value = readStoredMode() ?? 'system';
  applyNativeTheme();
  safeCall(() =>
    uni.onThemeChange?.((result: { theme?: string }) => {
      systemTheme.value = result.theme === 'dark' ? 'dark' : 'light';
      if (mode.value === 'system') applyNativeTheme();
    }),
  );
}

const isDark = computed(() => theme.value === 'dark');
const themeClass = computed(() => (theme.value === 'dark' ? 'theme-dark' : 'theme-light'));
const modeLabel = computed(() => (mode.value === 'system' ? '跟随系统' : mode.value === 'light' ? '浅色' : '深色'));
const themeLabel = computed(() => (isDark.value ? '切换为浅色' : '切换为深色'));

export function useTheme() {
  return { theme, mode, isDark, themeClass, modeLabel, themeLabel, setTheme, toggleTheme };
}
