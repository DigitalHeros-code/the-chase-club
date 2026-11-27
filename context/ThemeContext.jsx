'use client';

import React, { createContext, useContext } from 'react';

// The site follows the Design Brief: dark only. The provider stays so any
// code that still calls useTheme() keeps working.
const ThemeContext = createContext({ theme: 'dark', toggleTheme: () => {} });

export function ThemeProvider({ children }) {
  return (
    <ThemeContext.Provider value={{ theme: 'dark', toggleTheme: () => {} }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
