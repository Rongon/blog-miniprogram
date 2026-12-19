import { computed, ref } from 'vue';

export type ThemeName = 'light' | 'dark';

const STORAGE_KEY = 'nognor:theme';

function systemTheme(): ThemeName {
  try {
    const info = uni.getSystemInfoSync() as { theme?: string };
    return info.theme === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readStoredTheme(): ThemeName | null {
  try {
    const stored = uni.getStorageSync(STORAGE_KEY);
    return stored === 'dark' || stored === 'light' ? stored : null;
  } catch {
    return null;
  }
}

const theme = ref<ThemeName>(readStoredTheme() ?? systemTheme());

export const THEME_COLORS = {
  light: {
    background: '#F6F1E7',
    navBackground: '#F6F1E7',
    navFront: '#000000' as const,
    tabBackground: '#FBF8F1',
    tabBorder: '#E2D8C7',
    tabColor: '#7C776D',
    tabSelected: '#2F5D82',
  },
  dark: {
    background: '#15161A',
    navBackground: '#15161A',
    navFront: '#ffffff' as const,
    tabBackground: '#1B1D22',
    tabBorder: '#2C2F37',
    tabColor: '#9A978F',
    tabSelected: '#8BB4D6',
  },
};

function safeCall(task: () => void): void {
  try {
    task();
  } catch {
    // 某些页面类型（例如非 tabBar 页面）不支持对应原生样式接口，失败不影响页面内容。
  }
}

/** 同步原生导航栏、窗口背景与 tabBar 配色；页面 onShow 和主题切换时调用。 */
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

export function setTheme(name: ThemeName): void {
  theme.value = name;
  try {
    uni.setStorageSync(STORAGE_KEY, name);
  } catch {
    // 持久化失败时仍允许本次会话切换主题。
  }
  applyNativeTheme();
}

export function toggleTheme(): ThemeName {
  const next: ThemeName = theme.value === 'dark' ? 'light' : 'dark';
  setTheme(next);
  return next;
}

/** 跟随系统只在用户从未手动选择过时生效。 */
export function initTheme(): void {
  const stored = readStoredTheme();
  theme.value = stored ?? systemTheme();
  applyNativeTheme();
  safeCall(() =>
    uni.onThemeChange?.((result: { theme?: string }) => {
      if (!readStoredTheme()) {
        theme.value = result.theme === 'dark' ? 'dark' : 'light';
        applyNativeTheme();
      }
    }),
  );
}

const isDark = computed(() => theme.value === 'dark');
const themeClass = computed(() => (theme.value === 'dark' ? 'theme-dark' : 'theme-light'));
const themeLabel = computed(() => (theme.value === 'dark' ? '切换为浅色' : '切换为深色'));

export function useTheme() {
  return { theme, isDark, themeClass, themeLabel, setTheme, toggleTheme };
}
