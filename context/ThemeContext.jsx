'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

// Status-bar / browser-chrome colour for each theme (matches --bg-base).
const CHROME_COLOR = { logo: '#eef0f4', dark: '#0d0f13' };

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', CHROME_COLOR[theme]));
}

export function ThemeProvider({ children }) {
  // 'logo' (Light) or 'dark' (Dark)
  const [theme, setTheme] = useState('logo');

  useEffect(() => {
    let saved = null;
    try { saved = localStorage.getItem('chase_theme'); } catch (e) {}
    // No saved choice yet → follow the phone's system setting.
    const initial = saved === 'dark' || saved === 'logo'
      ? saved
      : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'logo');
    setTheme(initial);
    applyTheme(initial);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'logo' ? 'dark' : 'logo';
    setTheme(next);
    try { localStorage.setItem('chase_theme', next); } catch (e) {}
    applyTheme(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
