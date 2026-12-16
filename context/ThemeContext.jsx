'use client';

import React, { createContext, useContext } from 'react';

// The site follows the Design Brief: light only (white theme, Dec 2026). The provider stays so any
// code that still calls useTheme() keeps working.
const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });

export function ThemeProvider({ children }) {
  return (
    <ThemeContext.Provider value={{ theme: 'light', toggleTheme: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
