'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { THEME_KEY, THEME_COLORS, CONNECT_COLORS, HYBRID_COLOR } from '../lib/theme';

// Light (default) or dark, picked with the button in the header and
// remembered on this device. The inline script in app/layout.jsx applies the
// saved choice before the first paint; this keeps React in step with it.
const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });

export function ThemeProvider({ children }) {
  // Starts as light so the server and first client render match.
  const [theme, setTheme] = useState('light');
  const pathname = usePathname();

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  }, []);

  // Phone browser bar colour. Next can rewrite the tag on navigation.
  useEffect(() => {
    const applied = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pathname?.startsWith('/hybrid') ? HYBRID_COLOR : (pathname?.startsWith('/connect') ? CONNECT_COLORS : THEME_COLORS)[applied]);
  }, [theme, pathname]);

  const toggleTheme = useCallback(() => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // storage blocked: the choice lasts until the page is reloaded
    }
    setTheme(next);
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
