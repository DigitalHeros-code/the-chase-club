'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { THEME_KEY, THEME_COLORS, CONNECT_COLORS, HOME_COLOR, HYBRID_COLOR } from '../lib/theme';

// Light (default) or dark, picked with the button in the header and
// remembered on this device. The inline script in app/layout.jsx applies the
// saved choice before the first paint; this keeps React in step with it.
const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });

// Before paint in the browser; plain useEffect on the server.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function ThemeProvider({ children }) {
  // Starts as light so the server and first client render match.
  const [theme, setTheme] = useState('light');
  const picked = useRef('light');
  const pathname = usePathname();

  // The homepage is always dark. Every other page follows the saved choice,
  // so it is put back when someone leaves the homepage.
  useIsoLayoutEffect(() => {
    let saved = picked.current;
    try {
      saved = localStorage.getItem(THEME_KEY) || saved;
    } catch {
      // storage blocked: use the choice made since the page loaded
    }
    const now = pathname === '/' || saved === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = now;
    setTheme(now);
  }, [pathname]);

  // Phone browser bar colour. Next can rewrite the tag on navigation.
  useEffect(() => {
    const applied = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const colour = pathname === '/' ? HOME_COLOR
      : pathname?.startsWith('/hybrid') ? HYBRID_COLOR
        : (pathname?.startsWith('/connect') ? CONNECT_COLORS : THEME_COLORS)[applied];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
  }, [theme, pathname]);

  const toggleTheme = useCallback(() => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    picked.current = next;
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
