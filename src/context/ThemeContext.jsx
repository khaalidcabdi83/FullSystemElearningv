import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import authService from '../services/authService';
import { THEME_STORAGE_KEY } from '../utils/constants';

const ThemeContext = createContext(null);

function userThemeKey(userId) {
  return userId ? `${THEME_STORAGE_KEY}_user_${userId}` : `${THEME_STORAGE_KEY}_guest`;
}

function readLocalTheme(key) {
  try {
    const val = localStorage.getItem(key);
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // ignore storage read error
  }
  return 'light';
}

export function ThemeProvider({ children }) {
  const { user, isAuthenticated, updateUserState } = useAuth();
  const activeUserId = isAuthenticated && user?.id ? user.id : null;

  const [theme, setThemeState] = useState(() => {
    const initialKey = userThemeKey(activeUserId);
    if (activeUserId && (user?.theme_preference === 'dark' || user?.theme_preference === 'light')) {
      return user.theme_preference;
    }
    return readLocalTheme(initialKey);
  });

  // Synchronize active DOM theme when authenticated user changes (login / logout / account switch)
  useEffect(() => {
    if (activeUserId) {
      const serverPref =
        user?.theme_preference === 'dark' || user?.theme_preference === 'light'
          ? user.theme_preference
          : null;
      const next = serverPref || readLocalTheme(userThemeKey(activeUserId));
      setThemeState(next);
      try {
        localStorage.setItem(userThemeKey(activeUserId), next);
      } catch {
        // ignore storage error
      }
    } else {
      setThemeState(readLocalTheme(userThemeKey(null)));
    }
  }, [activeUserId, user?.theme_preference]);

  // Apply theme class globally on <html> so every portal, sidebar, table, card, and modal switches cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    try {
      localStorage.setItem(userThemeKey(activeUserId), theme);
    } catch {
      // ignore storage error
    }
  }, [theme, activeUserId]);

  const setTheme = useCallback(
    async (nextTheme) => {
      const normalized = nextTheme === 'dark' ? 'dark' : 'light';
      setThemeState(normalized);
      try {
        localStorage.setItem(userThemeKey(activeUserId), normalized);
      } catch {
        // ignore storage error
      }

      if (activeUserId) {
        updateUserState?.({ theme_preference: normalized });
        try {
          await authService.updateTheme(normalized);
        } catch {
          // Local per-user cache already updated; keep UI responsive
        }
      }
    },
    [activeUserId, updateUserState]
  );

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark';
    void setTheme(next);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
