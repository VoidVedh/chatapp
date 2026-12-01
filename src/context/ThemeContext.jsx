import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'color-scheme';

function getStoredTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyThemeToDocument(themeMode) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const metaContent = themeMode === 'system' ? 'light dark' : themeMode;
  if (meta) {
    meta.setAttribute('content', metaContent);
  }

  const resolved = themeMode === 'system' ? getSystemTheme() : themeMode;
  document.documentElement.dataset.theme = resolved;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getStoredTheme);
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const setTheme = useCallback((nextTheme) => {
    const normalized =
      nextTheme === 'dark' || nextTheme === 'light' ? nextTheme : 'system';
    setThemeState(normalized);
    try {
      if (normalized === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, normalized);
      }
    } catch {
      // Theme still applies in memory if storage is blocked
    }
    applyThemeToDocument(normalized);
  }, []);

  const toggleTheme = useCallback(() => {
    const currentResolved = theme === 'system' ? systemTheme : theme;
    const target = currentResolved === 'dark' ? 'light' : 'dark';
    setTheme(target === systemTheme ? 'system' : target);
  }, [theme, systemTheme, setTheme]);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme, systemTheme]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => {
      const nextSystem = media.matches ? 'light' : 'dark';
      setSystemTheme(nextSystem);
    };
    media.addEventListener('change', handleChange);

    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY) {
        setThemeState(getStoredTheme());
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      media.removeEventListener('change', handleChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const resolvedTheme = theme === 'system' ? systemTheme : theme;

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, systemTheme, setTheme, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return context;
}
